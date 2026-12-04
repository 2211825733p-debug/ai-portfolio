---
pubDate: "2026-11-15 16:20"
tags:
  - FastAPI
  - n8n
  - Architecture
---

最近把一条业务自动化链路拆成了两层：用 n8n 承接外部 Webhook 触发、飞书/Slack 通知、定时重试和人工审批分支；把核心的鉴权、Zod/Pydantic 强校验、pgvector 检索与模型调用封装进独立 FastAPI 服务。

工程边界划清楚之后维护体验好太多——编排工具负责“连线和可视可观测”，代码后端负责“状态、类型契约和单测覆盖”，避免在可视化画布里塞进几百行无法做 Git Code Review 的脚本节点。
