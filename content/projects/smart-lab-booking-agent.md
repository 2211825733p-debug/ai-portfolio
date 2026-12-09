---
title: Smart Lab Booking Agent · 智能实验室预约与安全门控 Agent 系统
summary: 基于 FastAPI + LangGraph + ChromaDB + Vue 3 的全栈 AI 实验室预约系统，实现行锁防超卖、服务端一次性 Nonce 二次确认门控与 3 路并行 CI 冒烟闭环。
category: agent
status: live
year: "2026-12"
stack:
  - FastAPI
  - LangGraph
  - ChromaDB
  - Vue 3
metric: 11 项并发/安全 pytest 全通过 · 3 路 GitHub Actions CI 全绿 · 一次性 Nonce 零直写门控
featured: true
releaseUrl: https://github.com/2211825733p-debug/smart-lab-booking-agent/releases/tag/v0.1.0
repoUrl: https://github.com/2211825733p-debug/smart-lab-booking-agent
order: 1
---

## 1. 业务目标与约束

高校与科研实验室的设备预约同时存在两类工程难点：一方面，传统预约后台需要严格防范并发超卖、整间实验室与单台设备的跨资源时间冲突以及鉴权失效滞后；另一方面，接入大模型 Agent 后，如果直接把数据库写权限交给 Tool Calling，一旦出现模型幻觉或提示词注入就会产生越权写库风险。

项目围绕四条硬约束重构并交付首个开源版本（`v0.1.0`）：

- **AI 写操作物理隔离**：Agent 工具不得直接写入 `reservations` 表，涉及创建或取消预约的写操作必须通过服务端两阶段确认门控。
- **并发一致性与防死锁**：支持整室预约与单台设备预约的左闭右开 `[s1, e1)` 区间冲突校验，并在高并发提交下通过统一顺序悲观行锁杜绝超卖与死锁。
- **可即时撤销的权限体系**：支持学生 / 管理员双角色 RBAC，用户登出、修改密码或被禁用后旧 JWT 必须立即失效。
- **可复现交付**：提供 `docker-compose.yml` 一键编排与 GitHub Actions 全栈冒烟 CI，不填 `LLM_API_KEY` 也可验证全部传统业务与鉴权链路。

## 2. 数据流与架构拆解

![Smart Lab Booking Agent 两阶段 Nonce 确认门控与悲观行锁架构图](/diagrams/nonce-gate-flow.svg)

系统采用前后端分离与三层服务架构（FastAPI + SQLAlchemy 2.0 + MySQL 8.0 + ChromaDB + Vue 3 / Nginx）：

| 模块层 | 核心技术选型 | 关键职责与安全机制 |
| --- | --- | --- |
| 鉴权与安全层 | PyJWT + bcrypt + `token_version` | bcrypt 校验含 UTF-8 72 字节检查；登出/改密/禁用原子自增 `token_version` 实现 JWT 实时撤销 |
| 预约并发核心 | SQLAlchemy 2.0 + MySQL 行锁 | 按 `labs → equipments → reservations` 升序加悲观行锁 + 左闭右开区间跨资源互斥检测 |
| 本地中文 RAG | ChromaDB (`cosine`) + `BAAI/bge-small-zh-v1.5` | 规章制度 Markdown 增量同步，启动阶段后台异步预热模型，不阻塞 `/api/health` 探活 |
| Agent 与门控 | LangGraph（7 独立短连接工具）+ Nonce 确认服务 | 写工具仅生成 5 分钟有效 `secrets.token_urlsafe(24)` 待确认单；用户点击确认后验权并原子消费落库 |
| 前端与代理 | Vue 3 + Vite 8 + `DOMPurify` + Nginx | SSE 逐字流式与工具轨迹展示、Markdown XSS 过滤、Nginx 禁用缓冲保障 SSE 实时推送 |

服务端一次性 Nonce 二次确认门控的核心流程如下：

```python
# 阶段 1：LangGraph 工具仅校验参数并生成绑定 user_id 的 5 分钟一次性确认单，物理上不写 reservations 表
# 阶段 2：用户显式点击「确认执行」调用 POST /api/ai/actions/{action_id}/confirm
with _store_lock:
    _purge_expired_locked(now)
    record = _pending_actions.get(action_id)
    if not record:
        raise BusinessException(message="该确认单不存在、已处理或已过期", code=404)
    # 先验归属人再弹出消费，防止他人探测并消耗本人待确认票据
    if record.user_id != current_user.id:
        raise BusinessException(message="无权确认他人的待执行操作", code=403)
    _pending_actions.pop(action_id, None)
```

### 真实运行界面与 30 秒 AI 预约演示

![Smart Lab Booking Agent 30 秒真实 AI 预约与二次确认演示](/projects/smart-lab/ai-booking-demo.gif)

![AI 智能助手流式对话与确认卡片真实界面](/projects/smart-lab/ai-agent-chat.png)

![实验室管理与预约聚合数据看板真实界面](/projects/smart-lab/home-dashboard.png)

## 3. 关键踩坑与调优

1. **避免仅靠 System Prompt 约束写操作**：早期依赖提示词要求模型“先询问再调用创建接口”，在多轮追问与边界输入下仍存在误触发风险；改为两阶段确认单 + 服务端原子 `pop` 消费后，彻底切断 AI 绕过人工审批直接写库的路径，且连点两次确认按钮第二次会直接返回 `404`。
2. **并发抢约死锁与长连接占池**：多个并发请求同时校验整室与设备状态时容易产生锁顺序倒置；统一按 `labs → equipments → reservations` 升序加锁，并让 LangGraph 7 个工具各自使用独立短连接 `SessionLocal()`，避免流式推理期间长占数据库连接池。
3. **CI 镜像体积与 RAG 冷启动阻塞**：早期 Docker 构建拉取带 CUDA 的 PyTorch 导致 CI 超时，且同步加载 BGE 模型会拖慢健康检查；切换为纯 CPU 版 PyTorch 并将 RAG 预热改为后台非阻塞任务后，GitHub Actions 3 路并行 CI（MySQL `pytest` + Vite 8 构建 + Docker Compose 全栈冒烟）稳定在 `1m30s` 内全绿通过。

## 4. 当前局限与后续迭代

- **当前局限**：待确认 Nonce 暂存表（`action_confirm_service.py`）与 `lifespan` 60 秒过期预约扫描协程当前面向单进程部署，多 Worker / 多实例环境下无法跨进程共享确认单且会重复扫描；公网部署还需在网关层补充入口限流与 Alembic 迁移脚本。
- **后续迭代**：计划将一次性确认单迁移至 Redis（`SETEX` + Lua 原子验权消费），以分布式锁接管过期预约扫描任务，并补充面向 RAG 规章召回的固定评测集回归指标。
