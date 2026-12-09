---
pubDate: "2026-12-04 12:45"
tags:
  - Next.js
  - Upstash
  - RateLimit
---

给本站 `/api/chat` 接入 `@upstash/ratelimit` 后，专门把 `X-RateLimit-Backend`（`upstash` 或 `memory`）和 `/api/health` 的 `rateLimit` 字段透了出来，方便本地开发和线上部署一眼确认限流后端是否生效。

限流层的设计底线是“宁可降级到本机滑动窗口，也绝不因为 Redis 抖动把主问答接口拖成 500”，同时对 `x-forwarded-for` 做了字符集清洗和 64 字符截断，避免脏 header 污染 Redis key。
