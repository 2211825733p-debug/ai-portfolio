---
title: Next.js Route Handler 实现可控中断的 SSE 流式 RAG 全栈实践
description: 围绕 PostgreSQL/pgvector 混合检索、Web ReadableStream 分块下发、AbortController 端到端中断透传与限流降级，拆解一套生产可用的流式 RAG 架构。
pubDate: 2026-12-01
tags:
  - Next.js
  - SSE
  - RAG
  - pgvector
draft: false
---

在面向真实用户的 AI 问答应用里，“能跑通大模型流式输出”只是起点。只要并发稍有上升，或者用户在生成中途频繁切换问题、关闭标签页，就会暴露出三类典型工程故障：**上游 Token 在断连后持续空转扣费**、**检索慢查询拖垮接口响应**，以及**异常状态下前端流状态机卡死**。本文记录基于 Next.js App Router + PostgreSQL（`pgvector`）的完整全栈实现方案。

> 流式 RAG 的稳定性不只取决于向量召回率，更取决于取消信号（`AbortSignal`）是否从浏览器一路穿透到数据库检索与上游模型请求。

## 1. 端到端数据流与混合检索设计

单靠余弦相似度向量检索在中文技术文档场景下存在明显盲区——例如用户直接搜 `X-Stream-Mode`、`pgvector` 或错误码 `429` 时，纯语义检索容易漏掉精确字面匹配。实践中最稳妥的轻量方案是在同一张 PostgreSQL 表内完成 **向量检索 + 关键词全文检索 + RRF（Reciprocal Rank Fusion）融合排序**。

### 1.1 pgvector 混合检索 SQL 范式

将文档切片、Embedding 向量和 `tsvector` 索引收敛在同一个 PostgreSQL 实例内，可以省去独立向量数据库的运维与一致性同步成本：

```sql
WITH semantic_hits AS (
  SELECT
    id,
    title,
    url,
    content,
    ROW_NUMBER() OVER (ORDER BY embedding <=> $1::vector) AS sem_rank
  FROM knowledge_chunks
  WHERE published = true
  ORDER BY embedding <=> $1::vector
  LIMIT 15
),
lexical_hits AS (
  SELECT
    id,
    title,
    url,
    content,
    ROW_NUMBER() OVER (
      ORDER BY ts_rank_cd(search_vector, plainto_tsquery('simple', $2)) DESC
    ) AS lex_rank
  FROM knowledge_chunks
  WHERE published = true
    AND search_vector @@ plainto_tsquery('simple', $2)
  LIMIT 15
)
SELECT
  COALESCE(s.id, l.id) AS id,
  COALESCE(s.title, l.title) AS title,
  COALESCE(s.url, l.url) AS url,
  COALESCE(s.content, l.content) AS content,
  (
    COALESCE(1.0 / (60 + s.sem_rank), 0) +
    COALESCE(1.0 / (60 + l.lex_rank), 0)
  ) AS rrf_score
FROM semantic_hits s
FULL OUTER JOIN lexical_hits l ON s.id = l.id
ORDER BY rrf_score DESC
LIMIT 5;
```

### 1.2 引用溯源协议与分阶段事件

为了兼顾首屏响应速度与可信度，SSE 流中建议显式区分 `meta`、`delta`、`done` 与 `error` 四类事件：检索完成后先立刻推送命中文档的 `meta` 引用列表，让前端在模型首字到达前就能渲染来源锚点，随后逐块流式下发 `delta` 文本。

## 2. Route Handler 中断透传与限流防线

Next.js App Router 的 Route Handler 原生暴露 Web Standard `Request` 与 `ReadableStream`。关键点在于：**不要把上游流读取逻辑脱离 `request.signal` 单独运行**，否则用户点击「停止生成」或刷新页面后，Node.js 仍会把整段上游回复读完并消耗全部输出 Token。

### 2.1 透传 `request.signal` 的服务端桥接代码

```typescript
import { NextResponse } from "next/server";
import { z } from "zod";

const ragQuerySchema = z.object({
  query: z.string().trim().min(2).max(1000),
});

export async function POST(request: Request) {
  const payload = ragQuerySchema.safeParse(await request.json().catch(() => null));
  if (!payload.success) {
    return NextResponse.json({ error: "无效查询参数" }, { status: 400 });
  }

  // 将客户端中止信号与服务端超时控制组合，避免上游挂死
  const timeoutSignal = AbortSignal.timeout(30_000);
  const combinedSignal = AbortSignal.any([request.signal, timeoutSignal]);

  const upstream = await fetch(`${process.env.LLM_BASE_URL}/chat/completions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${process.env.LLM_API_KEY}`,
    },
    body: JSON.stringify({
      model: process.env.LLM_MODEL,
      stream: true,
      messages: [{ role: "user", content: payload.data.query }],
    }),
    signal: combinedSignal,
  });

  if (!upstream.ok || !upstream.body) {
    return NextResponse.json({ error: "上游推理服务暂不可用" }, { status: 502 });
  }

  const reader = upstream.body.getReader();

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const onAbort = () => {
        void reader.cancel();
        try {
          controller.close();
        } catch {
          // 下游已关闭
        }
      };

      combinedSignal.addEventListener("abort", onAbort, { once: true });

      try {
        while (!combinedSignal.aborted) {
          const { done, value } = await reader.read();
          if (done) break;
          controller.enqueue(value);
        }
      } finally {
        combinedSignal.removeEventListener("abort", onAbort);
        reader.releaseLock();
        try {
          controller.close();
        } catch {
          // 忽略重复关闭
        }
      }
    },
    cancel() {
      void reader.cancel();
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}
```

### 2.2 故障分类与降级策略对照表

在生产环境里，流式问答接口必须针对检索层、限流层、模型层和客户端断连分别定义明确降级动作，而不是统一抛出 `500`：

| 故障节点 | 典型触发条件 | HTTP / SSE 响应约定 | 降级与恢复策略 |
| --- | --- | --- | --- |
| 请求校验层 | 空查询、超长输入、非法 JSON | `400 Bad Request` | 返回 Zod 精简字段错误，前端原地提示不清空输入框 |
| 限流保护层 | 单 IP 超出每分钟滑动窗口阈值 | `429 Too Many Requests` + `Retry-After` | 生产切换 Upstash Redis；前端按秒倒计时解锁提交 |
| 向量检索层 | Embedding API 超时或 `pgvector` 慢查询 | `200` 流内发 `meta(degraded)` | 自动回退纯词法全文检索或静态摘要，不阻塞问答主链路 |
| 上游模型层 | 上游 `429`/`5xx` 或 30s 超时 | 首包前 `502`；流中途发 `error` 事件 | 保留已输出内容，展示明确错误原因与「保留上下文重试」 |
| 客户端断连 | 用户点击中断、切换路由、关闭页面 | `AbortSignal` 触发并释放 `reader` | 立即取消上游 `fetch`，记录实际已下发字符数用于成本审计 |

## 3. 前端消费端的状态机约束

前端在消费 `fetch` 返回的 `ReadableStream` 时，容易因为用户快速连续点击发送导致两个流交错写入同一个状态。工程上应遵守三条底线：

1. **发新请求前强制中止旧控制器**：在触发新请求第一行先调用 `abortControllerRef.current?.abort()`，并在 `finally` 中仅当 `abortControllerRef.current === controller` 时才置空引用。
2. **显式区分 `AbortError` 与真实异常**：`DOMException` 且 `name === "AbortError"` 属于正常用户行为，应进入 `aborted` 状态并保留已生成内容，绝不能弹出红色报错条。
3. **组件卸载自动清理**：在 `useEffect` 清理函数中调用 `abort()`，避免页面跳转后残留后台读取循环触发状态更新。
