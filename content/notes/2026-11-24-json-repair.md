---
pubDate: "2026-11-24 19:45"
quote: "把所有字段改成 optional 不是健壮性，而是把结构化解析故障延迟到了下游数据库写入阶段。"
tags:
  - JSON Schema
  - Zod
  - Latency
---

实测了一组 300 条工单抽取回归集：开启引擎层 Strict `json_schema` 能把一次 Zod 通过率从 93.7% 拉到 99.3%，但首次编译 Schema 缓存会引入约 600ms–1000ms 的冷启动 TTFT 抖动。

现在的折中做法很明确：异步批处理和 Webhook 入库一律走 Strict Schema；直接面向用户的实时交互卡片优先 `json_object` 搭配轻量 JSON 围栏剥离 + Zod 校验，仅在失败时把精确字段错误喂回模型做最多 1 次定向纠偏。
