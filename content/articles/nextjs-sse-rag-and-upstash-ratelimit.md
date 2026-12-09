---
title: 本站工程实践：Next.js 16 SSE 流式站内问答与 Upstash Redis 双层降级限流
description: 复盘本站（ai-portfolio）的服务端设计：如何零重型框架实现本地 Markdown 切片检索、标准 SSE 协议中断透传与 Upstash Redis 故障自动降级限流。
pubDate: 2026-12-04
tags:
  - Next.js
  - TypeScript
  - SSE
  - Redis
draft: false
---

开发本站（`ai-portfolio`）的全局 `Cmd+K` 检索与 `Ask AI` 站内问答时，目标很明确：**不引入 LangChain 或重型弹窗库**，仅靠 Next.js App Router、TypeScript、Zod、标准 Web `ReadableStream` 与 Upstash Redis REST 客户端，跑通一套在有无大模型 Key、有无 Redis 配置下都能稳定工作的服务端链路。

> Serverless 环境下，安全边界与降级能力比“堆组件”更重要：限流不能因外部 Redis 抖动导致主接口 500，流式转发也不能在客户端断开后继续空耗上游 Token。

## 1. 统一 SSE 帧协议与双模式流式响应

![AI Portfolio SSE 流式站内问答与双层降级限流架构图](/diagrams/portfolio-sse-rag-flow.svg)

在 `src/app/api/chat/route.ts` 中，`/api/chat` 显式声明 `runtime = "nodejs"` 与 `dynamic = "force-dynamic"`，并在 `next.config.ts` 通过 `outputFileTracingIncludes` 将 `./content/**/*` 随 Serverless 函数一起打包，避免部署到 Vercel 后读不到本地 Markdown 语料。

### 1.1 四类标准 SSE 事件帧

响应头固定为 `Content-Type: text/event-stream; charset=utf-8`、`Cache-Control: no-cache, no-transform` 与 `X-Accel-Buffering: no`，按顺序输出 4 类事件帧：

| 事件名 | 载荷结构 | 触发时机与前端作用 |
| --- | --- | --- |
| `sources` | `Array<{ index, docId, title, url, type }>` | 流建立后立刻发送，首字未到前即可渲染引用列表 |
| `delta` | `{ text: string }` | 增量文本分块，前端实时解析 `[1]` `[2]` 为可点击跳转角标 |
| `done` | `{ mode: "live" \| "fallback", latencyMs, model }` | 流正常结束，驱动底部状态栏显示 `LIVE` 或 `LOCAL FALLBACK` 与耗时 |
| `error` | `{ message: string }` | 上游模型异常或 25 秒超时时优雅通知前端并保留重试入口 |

### 1.2 `AbortSignal` 端到端中断与 25 秒超时组合

在 `live` 模式下，后端直接使用原生 `fetch` 对接任意 OpenAI 兼容 `/chat/completions` 接口，并通过 `AbortSignal.any` 将客户端断连信号与服务端 25 秒超时合并：

```typescript
const timeoutSignal = AbortSignal.timeout(UPSTREAM_TIMEOUT_MS);
const combinedSignal = AbortSignal.any([request.signal, timeoutSignal]);

const upstream = await fetch(endpoint, {
  method: "POST",
  headers: {
    "Content-Type": "application/json",
    Authorization: `Bearer ${apiKey}`,
  },
  body: JSON.stringify({
    model,
    stream: true,
    temperature: 0.2,
    messages: [
      { role: "system", content: buildSystemPrompt(retrievedChunks) },
      ...trimmedHistory,
      { role: "user", content: prompt },
    ],
  }),
  signal: combinedSignal,
});
```

前端在点击「停止生成」或按 `ESC` 关闭面板时触发 `AbortController.abort()`，服务端监听 `request.signal` 的 `abort` 事件立即调用 `reader.cancel()` 并关闭下游流；未配置 `LLM_API_KEY` 时则自动切入 `fallback` 模式，基于 `src/lib/rag.ts` 的中英混合（英文词元 + 中文 bigram）打分切片流式输出带 `[1]` `[2]` 引用的站内检索摘要。

## 2. Upstash Redis 分布式限流与双层降级

纯进程内 Map 限流在本地开发够用，但部署到 Vercel Serverless 多实例环境时无法跨实例共享计数。在 `src/lib/rate-limit.ts` 中，我们引入基于 HTTP REST 的 `@upstash/redis` 与 `@upstash/ratelimit`（无需维护 TCP 长连接）：

- **滑动窗口与热缓存**：采用 `Ratelimit.slidingWindow(12, "1 m")` 与统一键前缀 `site:ratelimit:chat`，并开启实例内 `ephemeralCache: new Map()` 拦截短时间高频重复流量，降低免费层 Redis 命令消耗。
- **双层自动降级**：未配置 `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN` 时自动使用带过期键清理的本地滑动窗口；即使线上 Upstash 发生网络抖动，也仅输出不含任何密钥的简短 `console.warn` 并无感回退至内存限流，绝不抛出 HTTP 500。
- **可观测响应头与当前部署态说明**：所有 `/api/chat` 响应均附带 `X-RateLimit-Limit`、`X-RateLimit-Remaining`、`X-RateLimit-Reset` 与 `X-RateLimit-Backend`（`upstash` 或 `memory`），超限时返回 `HTTP 429` 与 `Retry-After`；`/api/health` 同步暴露 `mode`、`rateLimit` 与 `indexedDocs`。线上公开演示环境在未配置外部 Redis 与模型密钥时，会如实对外显示 `rateLimit: "memory"` 与 `mode: "fallback"`，填入对应环境变量即可零改代码切入分布式限流与实时模型总结。
