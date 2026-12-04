# 项目全局开发规范（AI 全栈与 AI 应用开发求职个人站）

本规范由 `.cursorrules`、`AGENTS.md`、`CLAUDE.md` 同步锁定，所有后续阶段开发必须严格遵守。

## 1. 项目定位与表达口径

- **项目定位**：面向 **AI 全栈开发 + AI 应用开发** 求职的个人博客、工程作品集与求职主页。核心模块包含：深度长文（Articles）、类 X 短动态（Notes）、全栈/AI 作品集（Projects）、求职页（Hire）、全局命令面板（Cmd+K）以及内置流式站内问答。
- **定位口径**：所有文案、示例与占位数据统一聚焦于 AI 全栈工程实践：
  - Next.js (App Router) / React / TypeScript
  - Python / FastAPI 或 Node.js 后端工程
  - SSE / `ReadableStream` 流式渲染与中断控制
  - RAG 检索增强生成、Function Calling、JSON Schema 结构化输出
  - PostgreSQL / `pgvector` 向量与混合检索
  - Dify / n8n 混合编排与主流大模型评测实测
- **口径红线**：严禁传统通用建站模板废话（如“专注全栈开发十年，热爱代码与生活”），严禁无工程依据的底层算法科学家或预训练专家夸大表述。

## 2. 视觉体系：方案 B · 冷底社论风

融合 X 与 DeepSeek 的冷中性固定左侧栏应用骨架，以及长文与页面主标题的社论级衬线排版。

### 2.1 亮色色板（`html[data-theme="light"]`，默认）

| 语义角色 | CSS 变量 | 色值 |
| --- | --- | --- |
| 主画布 | `--bg-canvas` | `#FFFFFF` |
| 侧边栏 | `--bg-sidebar` | `#F7F8FA` |
| 悬停底色 | `--bg-hover` | `#F1F3F5` |
| 代码块背景 | `--bg-code` | `#F6F8FA` |
| 代码块顶栏 | `--bg-code-header` | `#EEF1F5` |
| 主文字 | `--text-primary` | `#0F1419` |
| 次文字 | `--text-secondary` | `#536471` |
| 弱化文字 | `--text-muted` | `#8B949E` |
| 分割线 | `--border-subtle` | `#E5E7EB` |
| 强调线 | `--border-strong` | `#CBD5E1` |
| 强调色 | `--accent` | `#4D6BFE` |
| 强调浅底 | `--accent-soft` | `rgba(77, 107, 254, 0.08)` |
| 主按钮背景 | `--btn-primary-bg` | `#0F1419` |
| 主按钮文字 | `--btn-primary-text` | `#FFFFFF` |

### 2.2 暗色色板（`html[data-theme="dark"]`）

| 语义角色 | CSS 变量 | 色值 |
| --- | --- | --- |
| 主画布 | `--bg-canvas` | `#0F1115` |
| 侧边栏 | `--bg-sidebar` | `#16181D` |
| 悬停底色 | `--bg-hover` | `#1C1F26` |
| 代码块背景 | `--bg-code` | `#14171D` |
| 代码块顶栏 | `--bg-code-header` | `#1B1F27` |
| 主文字 | `--text-primary` | `#E7E9EA` |
| 次文字 | `--text-secondary` | `#8B949E` |
| 弱化文字 | `--text-muted` | `#6E7681` |
| 分割线 | `--border-subtle` | `#262930` |
| 强调线 | `--border-strong` | `#393E4A` |
| 强调色 | `--accent` | `#5B7BFF` |
| 强调浅底 | `--accent-soft` | `rgba(91, 123, 255, 0.13)` |
| 主按钮背景 | `--btn-primary-bg` | `#EFF3F4` |
| 主按钮文字 | `--btn-primary-text` | `#0F1115` |

### 2.3 字体栈规范

- **UI / 列表 / 正文**：无衬线 `Inter` + 中文系统无衬线兜底（`--font-sans`）。
- **页面与文章主标题（仅限 `h1`）**：社论衬线 `Instrument Serif` + 中文系统宋体兜底（`--font-serif`），固定 `letter-spacing: -0.025em` 与 `text-wrap: balance`。
- **代码 / 日期 / 指标 / 标签**：等宽 `JetBrains Mono`（`--font-mono`），统一开启 `font-variant-numeric: tabular-nums`。

### 2.4 布局骨架规范

- 桌面端：`248px` 固定左侧栏 + 中央 `700px` 主内容流容器；宽屏文章详情页支持 `680px` 正文 + `200px` 目录（TOC）双栏布局。
- 移动端（`< 820px`）：切换为精简顶栏 + 左侧滑出抽屉（支持点击遮罩与 `ESC` 键关闭）。
- 动效曲线：统一 `cubic-bezier(0.22, 1, 0.36, 1)`，时长严格控制在 `150ms–220ms`。

## 3. 绝对禁用清单

1. **严禁**蓝紫/粉青渐变、渐变文字、模糊发光球、粒子动画、闪烁/呼吸状态灯（如 `animate-pulse` / `animate-ping` 状态点）。
2. **严禁**混入暖米白/暖棕色；暗色底色严格锁定 `#0F1115`，禁用纯黑 `#000000`。
3. **严禁** `rounded-2xl shadow-lg` 独立悬浮卡片、大面积 `backdrop-blur` 毛玻璃和重投影；统一用全宽排版行 + `1px` 细线组织层级。
4. **严禁**在导航、标题、列表、按钮中使用任何 Emoji；图标仅限必要的功能性 `1.5px` 线框 SVG。
5. **严禁** `hover:scale-105` 或卡片弹跳上浮；过渡统一使用 `cubic-bezier(0.22, 1, 0.36, 1)`，时长 `150ms–220ms`。
6. **求职页严禁**使用技能进度条、百分比圆环或星级打分。

## 4. Next.js App Router 工程纪律

1. **Server Components 优先**：页面（`page.tsx`）与布局（`layout.tsx`）默认保持为 Server Components，仅将需要浏览器状态、事件监听或 Web API 的叶子交互组件标记 `'use client'`。
2. **服务端 API 安全底线**：所有后端 API 路由（`src/app/api/**`）必须：
   - 使用 `zod` 严格校验输入载荷与关键环境变量；
   - 严禁将任何服务端密钥暴露到 `NEXT_PUBLIC_*` 或客户端组件；
   - 显式监听并透传 `request.signal`（`AbortSignal`）取消信号；
   - 内置基础滑动窗口限流并规范返回 `429`。
3. **语义化样式变量约束**：组件与样式中禁止散落硬编码色值，统一引用 `src/app/globals.css` 中定义的语义化 CSS 变量。
4. **Tailwind CSS v4 规范**：`src/app/globals.css` 顶部使用 `@import "tailwindcss";`，全局基础重置必须放在 `@layer base` 内，严禁覆盖 Tailwind v4 工具类，且不得重新引入废弃的 `tailwind.config.js/ts`。

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
