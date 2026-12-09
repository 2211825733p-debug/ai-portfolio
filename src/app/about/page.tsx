import type { Metadata } from "next";
import Link from "next/link";
import { siteConfig } from "@/config/site";

export const metadata: Metadata = {
  title: "关于",
  description:
    "个人技术关注点、写作原则以及本站方案 B（冷底社论风）视觉与工程规格说明。",
  alternates: {
    canonical: "/about",
  },
};

interface SwatchSpec {
  label: string;
  cssVar: string;
  light: string;
  dark: string;
}

const COLOPHON_SWATCHES: readonly SwatchSpec[] = [
  { label: "主画布", cssVar: "--bg-canvas", light: "#FFFFFF", dark: "#0F1115" },
  { label: "侧边栏", cssVar: "--bg-sidebar", light: "#F7F8FA", dark: "#16181D" },
  { label: "代码块", cssVar: "--bg-code", light: "#F6F8FA", dark: "#14171D" },
  { label: "主文字", cssVar: "--text-primary", light: "#0F1419", dark: "#E7E9EA" },
  { label: "次文字", cssVar: "--text-secondary", light: "#536471", dark: "#8B949E" },
  { label: "分割线", cssVar: "--border-subtle", light: "#E5E7EB", dark: "#262930" },
  { label: "强调色", cssVar: "--accent", light: "#4D6BFE", dark: "#5B7BFF" },
  { label: "主按钮", cssVar: "--btn-primary-bg", light: "#0F1419", dark: "#EFF3F4" },
] as const;

const ARCHITECTURE_SPECS = [
  {
    label: "框架与渲染",
    detail: "Next.js 16 App Router（Server Components 优先，局部交互叶子使用 Client Component）",
  },
  {
    label: "样式系统",
    detail: "Tailwind CSS v4 + 语义化 CSS 变量（亮色 #FFFFFF / 暗色 #0F1115，首帧防 FOUC 脚本）",
  },
  {
    label: "内容与高亮",
    detail: "本地 Markdown + gray-matter + Zod 强校验 + unified/remark/rehype + Shiki 双主题高亮",
  },
  {
    label: "流式接口与限流",
    detail:
      "Web Standard ReadableStream + AbortSignal 中断透传 + DeepSeek 真流式问答与 Upstash Redis 分布式限流（故障自动降级为进程内存滑动窗口）",
  },
] as const;

export default function AboutPage() {
  return (
    <div className="page-container">
      <header
        className="pb-6"
        style={{ borderBottom: "1px solid var(--border-subtle)" }}
      >
        <h1 className="text-[34px] leading-[1.16] sm:text-[40px]">关于</h1>
        <p
          className="mt-2.5 text-[15px] leading-[1.75]"
          style={{ color: "var(--text-secondary)" }}
        >
          {siteConfig.author.name}（{siteConfig.author.handle}）·{" "}
          {siteConfig.hire.targetRole}
        </p>
      </header>

      {/* 技术关注点 */}
      <section
        aria-labelledby="about-focus-heading"
        className="mt-8 space-y-3.5 text-[15px] leading-[1.8]"
        style={{ color: "var(--text-primary)" }}
      >
        <h2
          id="about-focus-heading"
          className="text-[16px] font-semibold tracking-tight"
        >
          技术关注点
        </h2>
        <p style={{ color: "var(--text-secondary)" }}>
          我关注的是如何把大模型能力可靠地接入真实 Web 产品与自动化业务链路，而非停留在单次 Prompt 演示。日常工作主要围绕三类问题展开：
        </p>
        <ul
          className="list-disc space-y-2 pl-5 text-[14.5px]"
          style={{ color: "var(--text-secondary)" }}
        >
          <li>
            <strong style={{ color: "var(--text-primary)" }}>
              AI Agent 安全门控与本地 RAG
            </strong>
            ：使用 FastAPI、LangGraph、ChromaDB 与 BGE 中文向量模型构建带工具过程的流式智能体，并通过服务端一次性 Nonce 两阶段确认物理隔离 AI 写库风险。
          </li>
          <li>
            <strong style={{ color: "var(--text-primary)" }}>
              并发一致性与鉴权治理
            </strong>
            ：基于 SQLAlchemy 2.0 + MySQL 统一升序悲观行锁防并发超卖，结合原子 token_version 实现 JWT 实时撤销，并用 pytest 与 Docker Compose CI 固化回归验证。
          </li>
          <li>
            <strong style={{ color: "var(--text-primary)" }}>
              流式 Web 交互与服务降级
            </strong>
            ：Next.js / Vue 3 前端 SSE 增量渲染与 XSS 过滤，服务端严格做 Zod / Pydantic 校验、AbortSignal 端到端中断透传，以及 Upstash Redis 分布式限流与内存双层故障降级。
          </li>
        </ul>
      </section>

      {/* 写作原则 */}
      <section
        aria-labelledby="about-principles-heading"
        className="mt-10 pt-8"
        style={{ borderTop: "1px solid var(--border-subtle)" }}
      >
        <h2
          id="about-principles-heading"
          className="text-[16px] font-semibold tracking-tight"
          style={{ color: "var(--text-primary)" }}
        >
          写作原则
        </h2>
        <ol
          className="mt-3 list-decimal space-y-2 pl-5 text-[14.5px] leading-[1.78]"
          style={{ color: "var(--text-secondary)" }}
        >
          <li>只记录真实跑通并有源码可查的架构设计、并发加固与排障过程，不虚构未落地的实验指标。</li>
          <li>每一篇复盘都尽量对应到具体开源仓库、自动化测试用例与已知单进程/部署边界。</li>
          <li>长文用于沉淀完整系统设计，短动态用于记录真实踩坑时的工程取舍。</li>
        </ol>

        <p
          className="mt-4 text-[14px]"
          style={{ color: "var(--text-secondary)" }}
        >
          如正在招聘 AI 全栈开发或 AI 应用开发岗位，欢迎直接查看{" "}
          <Link
            href="/hire"
            className="underline underline-offset-4 transition-colors duration-150 hover:text-[var(--accent)]"
            style={{
              color: "var(--text-primary)",
              textDecorationColor: "var(--border-strong)",
            }}
          >
            求职与简历页
          </Link>{" "}
          或发送邮件至{" "}
          <a
            href={`mailto:${siteConfig.author.email}`}
            className="font-meta underline underline-offset-4 transition-colors duration-150 hover:text-[var(--accent)]"
            style={{
              color: "var(--text-primary)",
              textDecorationColor: "var(--border-strong)",
            }}
          >
            {siteConfig.author.email}
          </a>
          。
        </p>
      </section>

      {/* Colophon：本站规格说明 */}
      <section
        aria-labelledby="about-colophon-heading"
        className="mt-10 pt-8"
        style={{ borderTop: "1px solid var(--border-subtle)" }}
      >
        <div className="flex items-baseline justify-between gap-2">
          <h2
            id="about-colophon-heading"
            className="text-[16px] font-semibold tracking-tight"
            style={{ color: "var(--text-primary)" }}
          >
            Colophon · 本站规格
          </h2>
          <span
            className="font-meta text-[11.5px]"
            style={{ color: "var(--text-muted)" }}
          >
            Scheme B · Cold Neutral
          </span>
        </div>

        {/* 1px 细线色块网格 */}
        <div
          className="mt-4 grid grid-cols-2 sm:grid-cols-4"
          style={{
            borderTop: "1px solid var(--border-subtle)",
            borderLeft: "1px solid var(--border-subtle)",
          }}
        >
          {COLOPHON_SWATCHES.map((swatch) => (
            <div
              key={swatch.cssVar}
              className="p-3"
              style={{
                borderRight: "1px solid var(--border-subtle)",
                borderBottom: "1px solid var(--border-subtle)",
              }}
            >
              <div
                className="h-6 w-full rounded-[3px]"
                style={{
                  backgroundColor: `var(${swatch.cssVar})`,
                  border: "1px solid var(--border-strong)",
                }}
                aria-hidden="true"
              />
              <div
                className="mt-2 text-[12.5px] font-medium"
                style={{ color: "var(--text-primary)" }}
              >
                {swatch.label}
              </div>
              <div
                className="font-meta mt-0.5 text-[11px]"
                style={{ color: "var(--text-muted)" }}
              >
                {swatch.light} / {swatch.dark}
              </div>
            </div>
          ))}
        </div>

        {/* 字体栈 */}
        <dl
          className="mt-6 divide-y divide-[var(--border-subtle)]"
          style={{
            borderTop: "1px solid var(--border-subtle)",
            borderBottom: "1px solid var(--border-subtle)",
          }}
        >
          <div className="grid grid-cols-1 gap-1 py-3 sm:grid-cols-[140px_minmax(0,1fr)] sm:gap-4">
            <dt
              className="font-meta text-[12px]"
              style={{ color: "var(--text-muted)" }}
            >
              标题衬线 (H1)
            </dt>
            <dd
              className="font-editorial text-[16px]"
              style={{ color: "var(--text-primary)" }}
            >
              Instrument Serif + 中文系统宋体（letter-spacing: -0.025em）
            </dd>
          </div>
          <div className="grid grid-cols-1 gap-1 py-3 sm:grid-cols-[140px_minmax(0,1fr)] sm:gap-4">
            <dt
              className="font-meta text-[12px]"
              style={{ color: "var(--text-muted)" }}
            >
              界面与正文
            </dt>
            <dd
              className="text-[13.5px]"
              style={{ color: "var(--text-primary)" }}
            >
              Inter + PingFang SC / Microsoft YaHei / Noto Sans CJK SC
            </dd>
          </div>
          <div className="grid grid-cols-1 gap-1 py-3 sm:grid-cols-[140px_minmax(0,1fr)] sm:gap-4">
            <dt
              className="font-meta text-[12px]"
              style={{ color: "var(--text-muted)" }}
            >
              代码与指标
            </dt>
            <dd
              className="font-meta text-[12.5px]"
              style={{ color: "var(--text-primary)" }}
            >
              JetBrains Mono（font-variant-numeric: tabular-nums）
            </dd>
          </div>
        </dl>

        {/* 工程架构 */}
        <dl
          className="mt-6 divide-y divide-[var(--border-subtle)]"
          style={{
            borderTop: "1px solid var(--border-subtle)",
            borderBottom: "1px solid var(--border-subtle)",
          }}
        >
          {ARCHITECTURE_SPECS.map((item) => (
            <div
              key={item.label}
              className="grid grid-cols-1 gap-1 py-3 sm:grid-cols-[140px_minmax(0,1fr)] sm:gap-4"
            >
              <dt
                className="font-meta text-[12px]"
                style={{ color: "var(--text-muted)" }}
              >
                {item.label}
              </dt>
              <dd
                className="text-[13.5px] leading-[1.65]"
                style={{ color: "var(--text-secondary)" }}
              >
                {item.detail}
              </dd>
            </div>
          ))}
        </dl>
      </section>
    </div>
  );
}
