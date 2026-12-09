---
pubDate: "2026-12-09 08:15"
quote: "Prompt 只是软约束，涉及数据库写入的 Agent 工具必须由服务端两阶段门控做硬隔离。"
tags:
  - LangGraph
  - Security
  - FastAPI
---

给 `smart-lab-booking-agent` 做安全加固时，把预约提交和取消两个写工具从“AI 直接调写库”改成了两阶段确认：工具只生成 5 分钟有效、绑定 `user_id` 的随机 Nonce 确认单，用户点前端确认按钮后再由服务端验权并原子 `pop` 消费。

顺手加了一条容易漏掉的细节：必须**先核对归属人再弹出 Nonce**，否则如果先 `pop` 再验权，别人拿着猜到或截获的 ID 也能把原用户的确认单白白消耗掉。
