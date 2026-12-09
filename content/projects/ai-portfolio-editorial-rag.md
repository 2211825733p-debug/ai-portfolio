---
title: AI Portfolio & Ask AI · 个人技术站与站内流式问答系统
summary: 基于 Next.js 16 App Router 与 Tailwind CSS v4 构建的个人工程站，集成强类型 Markdown 管线、全局检索面板、DeepSeek 真流式 SSE 站内问答、Upstash Redis 分布式限流（含内存双层降级）以及 11 项 Node 原生自动化测试与 GitHub Actions CI。
category: app
status: live
year: "2026-12"
stack:
  - Next.js
  - TypeScript
  - Tailwind v4
  - SSE / Upstash Redis
metric: DeepSeek 真流式 RAG · Upstash 分布式限流 · 11 项 Node 测试 + CI 全绿
featured: true
repoUrl: https://github.com/2211825733p-debug/ai-portfolio
demoUrl: https://ai-portfolio-azure-eight.vercel.app
order: 2
---

## 1. 业务目标与约束

为了将工程复盘、技术短动态与求职简历统一收敛在同一个可验证线上入口，本站采用纯工程化自研方案而非套用现成博客主题，核心约束包括：

- **零重型运行时依赖**：文章与项目复盘全部在服务端/构建期完成 Markdown 编译与 Shiki 双主题高亮，客户端仅对交互叶子（Tab、筛选、代码复制、目录高亮、命令面板）注入最小 JS。
- **双模式站内问答与可观测降级**：配置 `LLM_API_KEY` 时通过原生 `fetch` 转发 OpenAI 兼容 SSE 流；未配置密钥时不报错，自动切换本地切片检索降级模式，并在 UI 明确区分“模型总结”与“本地检索结果”。
- **Serverless 安全边界**：接口必须具备同源防盗刷、16 KB 请求体上限、Zod 输入校验与跨实例限流（支持 Upstash Redis 故障自动降级至内存滑动窗口）。

## 2. 数据流与架构拆解

![AI Portfolio SSE 流式站内问答与双层降级限流架构图](/diagrams/portfolio-sse-rag-flow.svg)

整站按 Server Components 优先与 Node.js Route Handlers 分层设计：

| 模块层 | 核心技术选型 | 关键职责与边界 |
| --- | --- | --- |
| 强类型内容层 | `gray-matter` + `zod` + `unified` + `@shikijs/rehype` | 构建期严格校验 Frontmatter，生成双主题代码高亮与 `github-slugger` 一致目录锚点 |
| 视觉与排版系统 | Tailwind CSS v4 + 语义 CSS 变量 | 冷中性亮/暗主题（首帧内联脚本防 FOUC）、宽屏 `680px + 200px` 双栏 TOC、`@media print` A4 打印简历 |
| 站内检索引擎 | 纯 TypeScript 段落切片 + 英文词元 / 中文 bigram 打分 | `next.config.ts` 配置 `outputFileTracingIncludes` 将 `./content/**/*` 随 Serverless 函数打包 |
| 流式接口与防护 | Web `ReadableStream` + `AbortSignal` + `@upstash/ratelimit` | 统一 `sources` / `delta` / `done` / `error` SSE 协议，支持跨站 `403`、大包 `413`、超限 `429` 与 `X-RateLimit-Backend` 响应头 |

生产部署后可通过公开端点直接验证运行状态：

- `GET /api/health`：返回当前问答运行模式（`live` / `fallback`）、限流后端（`upstash` / `memory`）与已索引文档数。
- `GET /sitemap.xml`、`GET /robots.txt`、`GET /rss.xml`：自动聚合全站已发布文章与作品复盘，线上自动解析生产域名避免出现 `localhost`。

## 3. 关键踩坑与调优

1. **Next.js 16 静态预渲染与 Node.js 路由兼容**：为了在 `/api/chat` 显式声明 `runtime = "nodejs"` 与 `dynamic = "force-dynamic"` 并打包本地 `content/` 语料，调整 `next.config.ts` 的 `outputFileTracingIncludes` 并保持标准 SSG 静态预渲染，确保所有文章与作品页在 Vercel 边缘直接命中 `PRERENDER`。
2. **Serverless 限流防雪崩**：将原进程内 Map 限流升级为 `@upstash/redis` + `@upstash/ratelimit` 滑动窗口（12 req/min）并开启 `ephemeralCache`；同时在配置缺失或 Upstash 异常时捕获错误自动回退本地滑动窗口，确保 `/api/chat` 绝不因外部依赖抖动返回 `500`。
3. **跨站盗刷与安全响应头**：在 `next.config.ts` 统一配置 `X-Frame-Options: DENY`、`X-Content-Type-Options: nosniff`、`Referrer-Policy` 与 `Permissions-Policy` 并关闭 `X-Powered-By`；在 `/api/chat` 前置同源 `Origin` 校验，拦截第三方网站跨域调用（返回 `403`）。

## 4. 当前局限与后续迭代

- **当前局限**：站内检索目前采用轻量级中文 bigram + 英文词元打分（面向十余篇量级的个人站足够高效且零向量库运维成本，但语料扩大到千篇级后需引入向量检索与混合重排）；线上暂使用 Vercel 默认子域，尚未绑定独立个人域名。
- **后续迭代**：持续将新开源项目（如基于 PostgreSQL + pgvector 的混合检索流式 RAG 工作台）沉淀进本站作品集与长文知识库，并在后续按需绑定个人独立域名。
