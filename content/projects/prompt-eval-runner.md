---
title: PromptEval Runner · 大模型结构化输出与延迟 CLI 回归评测工具
summary: 面向 AI 应用研发的轻量命令行评测工具，自动化批量回归测试多模型在 JSON Schema 合规率、TTFT 与单位成本上的表现。
category: benchmark
status: live
year: "2026-09"
stack:
  - TypeScript
  - Zod
  - OpenAI API
  - CLI
metric: 并发回放 200 用例耗时 38s · 100% 覆盖 Schema/TTFT/成本基线
featured: false
repoUrl: https://github.com/2211825733p-debug/prompt-eval-runner
order: 4
---

## 1. 业务目标与约束

每次调整系统提示词、升级模型版本或切换供应商时，靠手工点几条对话很难发现隐蔽回归——比如某个边界样本突然不再遵守枚举约束，或者 P95 首字延迟悄悄上涨了 400ms。

项目目标是打造一个零重型平台依赖、可直接放进 Git 仓库与 CI 流水线的 CLI 工具，满足：

- **声明式用例集**：用 JSONL 管理输入样本、期望字段约束与业务断言，支持 Diff 评审。
- **确定性指标优先**：优先统计可量化工程指标（Schema 一次通过率、修复后通过率、TTFT P50/P95、单用例估算成本），不盲目依赖高成本 LLM-as-a-Judge。

## 2. 数据流与架构拆解

工具采用单包 TypeScript CLI 架构，内置并发池、超时熔断与 Markdown/JSON 双格式报告输出：

| 组件 | 实现方式 | 核心能力 |
| --- | --- | --- |
| Runner 并发调度器 | Promise 并发信号量 + `AbortSignal` | 控制每供应商并发上限（默认 8），防止触发上游 `429` 污染延迟数据 |
| 流式探针 | 原生 `fetch` + `ReadableStream` 计时 | 精确捕获首个非空增量 Token 到达时间（TTFT）与总耗时 |
| 断言引擎 | `zod` + 自定义字段级规则函数 | 输出字段级失败路径汇总，便于定位高频违规字段 |
| 报告生成器 | GFM 表格 + JSON 基线快照 | 与上次基线对比，超过阈值时返回非零退出码阻断合并 |

单条评测探针的流式 TTFT 统计核心片段：

```typescript
export interface ProbeMetrics {
  ttftMs: number | null;
  totalMs: number;
  rawOutput: string;
}

export async function measureStreamResponse(
  response: Response
): Promise<ProbeMetrics> {
  const startedAt = performance.now();
  const reader = response.body?.getReader();
  if (!reader) {
    return { ttftMs: null, totalMs: 0, rawOutput: "" };
  }

  const decoder = new TextDecoder();
  let ttftMs: number | null = null;
  let rawOutput = "";

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    const chunk = decoder.decode(value, { stream: true });
    if (ttftMs === null && chunk.trim().length > 0) {
      ttftMs = Math.round(performance.now() - startedAt);
    }
    rawOutput += chunk;
  }

  return {
    ttftMs,
    totalMs: Math.round(performance.now() - startedAt),
    rawOutput,
  };
}
```

## 3. 关键踩坑与调优

1. **高并发触发上游限流导致延迟失真**：早期并发设为 30 时，后半段样本全部因服务端排队和重试拉高 P95；改为按供应商独立限速 + 将限流重试样本单独标记后，跨模型对比数据稳定可复现。
2. **冷启动首条请求拉偏均值**：Strict Schema 模式下首条样本因文法缓存编译偏慢，新增 2 条 warmup 预热请求（不计入最终统计）后，P50/P95 指标波动缩小到 5% 以内。

## 4. 当前局限与后续迭代

- **当前局限**：目前仅支持 OpenAI 兼容 HTTP 协议，对多步 Tool Calling 轨迹评测和检索召回率（Recall@K）指标尚未内置。
- **后续迭代**：计划增加多轮 Function Calling 轨迹断言与 RAG 检索 Recall@K/MRR 评测模块，统一产出单页静态 HTML 对比报告。
