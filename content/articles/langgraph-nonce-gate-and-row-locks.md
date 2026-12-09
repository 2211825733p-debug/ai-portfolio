---
title: Smart Lab Booking Agent 工程复盘：两阶段 Nonce 门控、悲观行锁与 JWT 实时撤销
description: 结合开源仓库 smart-lab-booking-agent (v0.1.0) 真实代码，拆解 AI 写操作两阶段确认、MySQL 统一升序行锁防超卖与原子 token_version 鉴权撤销。
pubDate: 2026-12-09
tags:
  - FastAPI
  - LangGraph
  - MySQL
  - Security
draft: false
---

在给业务系统接入大模型 Agent 时，最容易出事故的环节往往不是“模型能不能听懂自然语言”，而是**写操作的权限边界**与**底层数据库的并发一致性**。本文基于开源仓库 [`smart-lab-booking-agent` (`v0.1.0`)](https://github.com/2211825733p-debug/smart-lab-booking-agent) 的真实源码，复盘三个核心工程加固点的设计与取舍。

> Prompt 只是软约束，数据库与鉴权边界必须是硬约束：绝不能让大模型工具直接写业务主表，也不能把并发防超卖寄托在“先查后插”的普通读事务上。

## 1. AI 写操作为什么必须做两阶段 Nonce 门控

![Smart Lab Booking Agent 两阶段 Nonce 确认门控与悲观行锁架构图](/diagrams/nonce-gate-flow.svg)

如果直接把 `create_reservation` 暴露给 LangGraph Agent，即便 System Prompt 里写满“必须等用户二次确认后再调用”，一旦遇到提示词注入、多轮对话幻觉误判或客户端伪造历史消息，模型仍可能绕过真实用户直接修改 `reservations` 表。

### 1.1 物理隔离与一次性 Nonce 消费

在 `backend/app/services/action_confirm_service.py` 中，我们将所有写操作拆为两个物理隔离的阶段：

1. **阶段 1（AI 生成草案）**：LangGraph 写工具只做参数校验，在服务端生成一条绑定 `user_id`、有效期 5 分钟（`ACTION_TTL_SECONDS = 300`）、高强度随机 `action_id = secrets.token_urlsafe(24)` 的待确认单，**不触碰 `reservations` 表**。
2. **阶段 2（用户显式确认落库）**：前端渲染确认卡片，用户点击「确认执行」后直接请求 `POST /api/ai/actions/{action_id}/confirm`；服务端重新执行 JWT 鉴权、核对 `record.user_id == current_user.id`，再原子 `pop` 消费该 Nonce 后才调用 `reservation_service` 真正落库。

```python
with _store_lock:
    _purge_expired_locked(now)
    record = _pending_actions.get(action_id)
    if not record:
        raise BusinessException(
            message="该确认单不存在、已处理或已过期，请让 AI 重新生成",
            code=404,
        )
    # 先验归属人再弹出消费，防止他人探测并消耗本人待确认票据
    if record.user_id != current_user.id:
        raise BusinessException(message="无权确认他人的待执行操作", code=403)
    if record.expires_at <= now:
        _pending_actions.pop(action_id, None)
        raise BusinessException(message="该确认单已过期，请让 AI 重新生成", code=400)

    # 原子弹出消费一次性 Nonce：即使连点两次确认，第二次也会立刻返回 404
    _pending_actions.pop(action_id, None)
```

### 1.2 单进程边界与演进路径

当前待确认表放在进程内线程安全字典 `_pending_actions` 中，适合单进程与 Docker Compose 本地复现；若扩展为多 Worker / 多实例部署，需迁移至 Redis（`SETEX` + Lua 原子验权删除）或独立数据库表。

## 2. 预约并发防超卖与跨资源互斥

实验室预约业务同时包含“整间实验室预约”和“单台设备预约”，规则上存在交叉互斥，同时必须避免 MySQL `REPEATABLE READ` 隔离级别下的快照读幻读与死锁。

### 2.1 半开区间冲突算法与统一升序行锁

- **左闭右开 `[s1, e1)` 冲突判定**：已有预约 `[s1, e1)` 与目标预约 `[s2, e2)` 重叠的充要条件为 `s1 < e2 AND e1 > s2`，这样 `09:00–10:00` 与 `10:00–11:00` 端点相接不会被误判冲突，且前置校验严格用 `end_time <= start_time` 拦截零分钟预约。
- **统一加锁顺序防死锁**：在 `reservation_service.py` 中，事务首条 SQL 先用 `.with_for_update()` 锁住父表 `labs` 行，再按 `labs → equipments → reservations` 固定顺序锁子表设备并做冲突当前读，并与设备更新接口保持一致的加锁顺序，既串行化同一实验室的并发抢约，又避免循环等待死锁。

### 2.2 跨资源互斥与验证矩阵

| 预约场景 | 与同实验室已有有效预约的互斥规则 | 回归测试覆盖（`test_reservation_concurrency.py`） |
| --- | --- | --- |
| 整间实验室预约 | 与当天重叠时段内的**任何**整室或设备预约互斥 | 已覆盖（整室占满后拦截同室任意设备） |
| 单台设备预约 | 与**同一设备**或**整间实验室**重叠预约互斥；同室其他设备放行 | 已覆盖（同室 A/B 两台设备并发预约互不干扰） |
| 端点相接时段 | `[09:00, 10:00)` 与 `[10:00, 11:00)` 允许连续预约 | 已覆盖 |
| 设备归属错配 | 校验 `equipment.lab_id == data.lab_id` 与设备正常状态 | 已覆盖（拦截前端/大模型混搭跨室设备） |

## 3. JWT 实时撤销与 3 路并行 CI 闭环

传统纯无状态 JWT 在用户主动登出、修改密码或被管理员禁用后，旧 Token 在过期前仍然可用。我们在 `User` 表维护原子自增字段 `token_version`，签发 Token 时写入 `tv` 声明，在 `get_current_user` 鉴权依赖中实时比对 `payload.get("tv") == user.token_version`，任一安全状态变更都会让旧凭证立即失效返回 `401`。

同时，仓库通过 GitHub Actions 配置了 3 路并行验证（`Backend pytest (MySQL 8.0)`、`Frontend Vite Build`、`Docker Compose & Full-Stack Smoke`），在无大模型 Key 与 `RAG_WARMUP_ON_STARTUP=false` 条件下真实拉起 MySQL + FastAPI + Nginx 走通登录、建单与取消闭环，本地全量 `pytest` 11 项（含本地 `BAAI/bge-small-zh-v1.5` 中文 RAG 召回）全部通过。
