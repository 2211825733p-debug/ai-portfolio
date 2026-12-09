# AI Portfolio & Editorial RAG System

面向 **AI 全栈开发 / AI 应用开发** 求职的个人技术博客、工程作品集与站内流式问答站点。

- **线上生产地址**：https://ai-portfolio-azure-eight.vercel.app
- **技术栈**：Next.js 16（App Router + Turbopack）· React 19 · TypeScript · Tailwind CSS v4 · Shiki · Zod · Web Standard SSE · Upstash Redis（支持本地内存自动降级）

---

## 架构概览

![AI Portfolio SSE 流式站内问答与双层降级限流架构图](public/diagrams/portfolio-sse-rag-flow.svg)

### 核心工程特性

1. **强类型本地内容层（零重型客户端 MDX 运行时）**
   - `content/articles`、`content/notes`、`content/projects` 在构建期经 `gray-matter` + `zod` 严格校验，非法字段直接阻断构建。
   - 服务端通过 `unified` + `remark-gfm` + `rehype-slug` + `@shikijs/rehype` 产出亮/暗双主题代码高亮，前端仅在叶子组件挂载代码块复制栏与 `IntersectionObserver` 目录高亮。
2. **全局 `Ctrl+K` / `⌘K` 与双模式 SSE 站内问答**
   - 自动按平台展示快捷键，支持本地即时检索全站长文、作品与短动态。
   - `/api/chat` 声明 Node.js 运行时并通过 `outputFileTracingIncludes` 打包 `./content/**/*`，统一输出 `sources` → `delta` → `done` / `error` 四类 SSE 帧，按 `docId` 严格去重引用并透传 `AbortSignal` + 25 秒超时。
   - **诚实降级设计**：配置 `LLM_API_KEY` 时转发 OpenAI 兼容模型流式总结；未配置时自动以本地检索片段降级运行，并在 UI 显式标注「本地检索摘录 · 非大模型生成」。
3. **API 防线与双层可观测限流**
   - 前置同源 `Origin` 校验（跨站返回 `403`）、`16 KB` 请求体上限（`413`）、Zod 载荷校验（`400`）与每 IP `12 req/min` 滑动窗口限流（`429` + `Retry-After`）。
   - 配置 Upstash Redis REST 环境变量时自动启用分布式限流（含 `ephemeralCache`）；未配置或 Upstash 故障时无感回退至进程内滑动窗口，绝不返回 `500`，并通过 `X-RateLimit-Backend` 与 `/api/health` 如实可观测。
4. **生产级 SEO、安全与打印支持**
   - 动态 OpenGraph 分享卡片（`/opengraph-image`）、全站 `canonical` / `OpenGraph` / `Twitter Card`、`WebSite`/`Person`/`Article` JSON-LD、全文 RSS 2.0（`<content:encoded>`）、基于 frontmatter 真实日期的 `sitemap.xml` 与 `robots.txt`。
   - 全站安全响应头：`Content-Security-Policy`、`X-Frame-Options: DENY`、`X-Content-Type-Options: nosniff`、`Referrer-Policy`、`Permissions-Policy`，关闭 `X-Powered-By`。
   - `/hire` 求职页支持 `@media print` A4 简历排版，服务端自动检测 `public/resume.pdf` 是否存在以决定是否渲染下载按钮。

---

## API 与站点端点

| 路径 | 方法 | 说明 |
| --- | --- | --- |
| `/api/health` | `GET` | 返回 `{ status, mode: "live" \| "fallback", rateLimit: "upstash" \| "memory", indexedDocs, timestamp }` |
| `/api/chat` | `POST` | SSE 站内流式问答，校验 `Origin` / `16KB` / 限流 / Zod，返回 `sources` → `delta` → `done` / `error` |
| `/rss.xml` | `GET` | RSS 2.0 订阅源（含 `<content:encoded>` 完整文章 HTML） |
| `/sitemap.xml` | `GET` | 自动汇总静态页、文章与作品路由及真实 frontmatter 日期 |
| `/robots.txt` | `GET` | 允许爬取公开页，禁止爬取 `/api/`，指向 `sitemap.xml` |
| `/opengraph-image` | `GET` | `next/og` 动态生成的 `1200×630` 分享卡片 PNG |

---

## 环境变量说明

复制 `.env.example` 为 `.env.local`（切勿提交真实密钥）：

| 变量名 | 是否必填 | 说明 |
| --- | --- | --- |
| `SITE_URL` | 可选 | 自定义生产域名（末尾不加斜杠）；Vercel 上未填时自动读取 `VERCEL_PROJECT_PRODUCTION_URL` / `VERCEL_URL` |
| `LLM_API_KEY` | 可选 | OpenAI 兼容模型 API Key；留空自动运行本地检索 `fallback` 模式 |
| `LLM_BASE_URL` | 可选 | 模型接口地址（如 `https://api.deepseek.com/v1`，默认 `https://api.openai.com/v1`） |
| `LLM_MODEL` | 可选 | 模型名称（如 `deepseek-chat`，默认 `gpt-4o-mini`） |
| `UPSTASH_REDIS_REST_URL` | 可选 | Upstash Redis REST 地址；留空自动降级内存滑动窗口限流 |
| `UPSTASH_REDIS_REST_TOKEN` | 可选 | Upstash Redis REST 令牌 |

---

## 本地开发、测试与构建

环境要求：Node.js `>= 24`（内置 `node:test` 与原生 TS 测试运行能力）。

```powershell
# 安装依赖
npm ci

# 启动本地开发服务（http://localhost:3000）
npm run dev

# 依次运行类型检查、代码规范、自动化测试与生产构建
npx tsc --noEmit
npm run lint
npm test
npm run build
```

## 质量门禁（GitHub Actions CI）

仓库配置了 `.github/workflows/ci.yml`，每次推送或 PR 到 `main` 分支均自动执行四段检查：`tsc --noEmit` → `npm run lint` → `npm test`（覆盖 RAG 去重、短动态索引、IP 清洗与限流、`/api/chat` 403/413/400/SSE 帧序）→ `npm run build`。
