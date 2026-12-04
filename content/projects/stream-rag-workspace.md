---
title: StreamRAG Workspace · 可中断流式私有知识库问答工作台
summary: 面向技术团队文档与工单沉淀构建的私有 RAG 问答工作台，实现混合检索引用溯源与毫秒级流式中断控制。
category: app
status: live
year: "2026-11"
stack:
  - Next.js
  - TypeScript
  - pgvector
  - SSE
metric: 首字延迟 P50 420ms · 引用命中率 94.2% · 中断无效 Token < 3%
featured: true
repoUrl: https://github.com/2211825733p-debug/stream-rag-workspace
order: 1
---

## 1. 业务目标与约束

内部研发文档分散在 Markdown 仓库与历史工单中，团队成员排查线上问题时经常需要跨目录全文搜索。项目目标是搭建一套轻量私有问答工作台，满足三项硬约束：

- **可验证溯源**：每条回答必须附带原始文档标题、段落锚点与命中片段，禁止无依据“编造参数”。
- **低首字延迟与可控中断**：问答采用 SSE 流式渲染，用户随时点击中断必须同步终止上游推理，避免 Token 浪费。
- **低运维复杂度**：不引入独立向量数据库集群，直接复用现有 PostgreSQL + `pgvector` 完成存储与检索。

## 2. 数据流与架构拆解

整个链路划分为离线索引管道与在线问答管道两部分，前端与 API 层均收敛在 Next.js App Router 内：

| 模块层 | 核心技术选型 | 关键职责 | 关键指标 / 边界 |
| --- | --- | --- | --- |
| 文档切分与索引 | TypeScript + `pgvector` + `tsvector` | 按 Markdown 标题层级切片（450–650 tokens，重叠 80 tokens） | 单次增量索引 200 篇文档 < 18s |
| 混合检索层 | PostgreSQL RRF 融合查询 | 合并向量余弦检索（Top 15）与词法全文检索（Top 15）取 Top 5 | 检索 P95 耗时 64ms |
| 流式接口层 | Next.js Route Handler + Zod + 限流 | 校验载荷、IP 滑动窗口限流、透传 `AbortSignal` 与 SSE 分事件下发 | 首字延迟 P50 420ms |
| 交互渲染层 | React Client Leaf + `AbortController` | 先渲染 `meta` 来源引用，再逐块渲染流式正文并支持一键中断 | 中断后连接释放 < 80ms |

核心 SSE 事件帧协议如下：

```typescript
export type RagStreamEvent =
  | { type: "meta"; sources: Array<{ title: string; url: string; score: number }> }
  | { type: "delta"; text: string }
  | { type: "done"; usage?: { promptTokens: number; completionTokens: number } }
  | { type: "error"; code: string; message: string };
```

## 3. 关键踩坑与调优

1. **代码块被截断导致召回失真**：早期按固定字符数切分经常把一段完整 SQL 或配置切在两块里，改用按 `h2`/`h3` 结构边界感知切分并保留父级标题前缀后，测试集引用命中率从 81.5% 提升至 94.2%。
2. **中英混合术语纯向量召回偏弱**：遇到专有环境变量名（如 `LLM_BASE_URL`）或 HTTP 状态码时，纯向量检索排名靠后；叠加 PostgreSQL `tsvector` 与 RRF 融合后，精确符号类查询 Top-3 命中率提升 22%。
3. **上游流未随浏览器断连取消**：初版实现仅在客户端取消 `fetch`，服务端 `reader` 仍持续读完整个回复；将 `request.signal` 与 `AbortSignal.timeout` 合并透传后，断连场景的无效输出 Token 降至 3% 以下。

## 4. 当前局限与后续迭代

- **当前局限**：尚未接入多轮对话的查询改写（Query Rewriting），连续追问指代词（如“它支持限流吗”）时检索召回会下降；表格类文档尚未做结构化行列摘要。
- **后续迭代**：计划在检索前增加轻量历史对话改写节点，并补充基于固定问题集的 CI 自动化检索召回回归评测。
