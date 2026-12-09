import type { Metadata } from "next";
import Link from "next/link";
import { HomeFeed } from "@/components/home/HomeFeed";
import { siteConfig } from "@/config/site";
import { getAllArticles, getAllNotes } from "@/lib/content";

export const metadata: Metadata = {
  alternates: {
    canonical: "/",
  },
};

// 首屏核心技术栈速览（全部对应公开仓库与线上实测能力，纯文本等宽渲染，严禁胶囊/进度条）
const HERO_STACK = [
  "FastAPI",
  "LangGraph",
  "PostgreSQL / pgvector",
  "ChromaDB",
  "SQLAlchemy 2.0",
  "MySQL",
  "Next.js 16",
  "TypeScript",
  "Tailwind CSS v4",
  "SSE / ReadableStream",
  "Upstash Redis",
  "Docker Compose",
  "GitHub Actions",
] as const;

// 首屏可验证事实条（严格对应真实仓库与线上运行状态，无虚构指标）
const HERO_HIGHLIGHTS = [
  {
    label: "3 个开源项目 · 全绿 CI",
    detail: "Smart Lab · StreamRAG · 本站均公开可查",
  },
  {
    label: "Nonce 门控 + pgvector 评测",
    detail: "AI 写库物理隔离与 BM25/RRF 离线评测",
  },
  {
    label: "DeepSeek SSE + Upstash 限流",
    detail: "真流式站内 RAG 与双层故障降级",
  },
] as const;

export default async function HomePage() {
  const articles = getAllArticles();
  const notes = await getAllNotes();

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebSite",
        name: siteConfig.title,
        url: siteConfig.url,
        description: siteConfig.description,
        inLanguage: siteConfig.locale,
      },
      {
        "@type": "Person",
        name: siteConfig.author.name,
        alternateName: siteConfig.author.handle,
        jobTitle: siteConfig.hire.targetRole,
        description: siteConfig.author.bio,
        url: siteConfig.url,
        sameAs: [siteConfig.author.github],
      },
    ],
  };

  return (
    <div className="page-container-feed">
      {/* 首页结构化数据：WebSite + Person */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      {/* 首屏精简社论 Hero：3 秒建立定位、可验证事实与核心转化入口 */}
      <header
        className="pt-8 pb-6 sm:pt-10"
        style={{ borderBottom: "1px solid var(--border-subtle)" }}
      >
        <div className="font-meta flex flex-wrap items-center gap-2 text-[11.5px]">
          <span
            className="inline-flex items-center gap-1.5 rounded px-2 py-0.5"
            style={{
              backgroundColor: "var(--accent-soft)",
              color: "var(--accent)",
            }}
          >
            <span
              className="inline-block h-[5px] w-[5px] rounded-full"
              style={{ backgroundColor: "var(--accent)" }}
              aria-hidden="true"
            />
            <span>{siteConfig.hire.status} · {siteConfig.hire.targetRole}</span>
          </span>
        </div>

        <h1 className="mt-3 text-[30px] leading-[1.18] sm:text-[38px]">
          {siteConfig.author.name} · AI 全栈与 Agent 工程实践
        </h1>

        <p
          className="mt-2.5 max-w-[60ch] text-[14.5px] leading-[1.72]"
          style={{ color: "var(--text-secondary)" }}
        >
          {siteConfig.author.bio}
        </p>

        {/* 首屏等宽纯文本技术栈速览（方案 A：无胶囊、无底色块、无进度条，移动端自然换行） */}
        <ul
          aria-label="核心技术栈"
          className="font-meta mt-3 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-[12px] leading-[1.65]"
          style={{ color: "var(--text-muted)" }}
        >
          {HERO_STACK.map((tech, index) => (
            <li key={tech} className="inline-flex items-center gap-1.5">
              <span>{tech}</span>
              {index < HERO_STACK.length - 1 ? (
                <span aria-hidden="true" style={{ color: "var(--border-strong)" }}>
                  ·
                </span>
              ) : null}
            </li>
          ))}
        </ul>

        {/* 3 项真实可查的核心工程事实 */}
        <dl
          className="mt-4 grid grid-cols-1 gap-3 pt-4 sm:grid-cols-3"
          style={{ borderTop: "1px solid var(--border-subtle)" }}
        >
          {HERO_HIGHLIGHTS.map((item) => (
            <div key={item.label}>
              <dt
                className="font-meta text-[12px] font-medium"
                style={{ color: "var(--text-primary)" }}
              >
                {item.label}
              </dt>
              <dd
                className="mt-0.5 text-[12px]"
                style={{ color: "var(--text-muted)" }}
              >
                {item.detail}
              </dd>
            </div>
          ))}
        </dl>

        {/* 核心转化按钮 */}
        <div className="mt-5 flex flex-wrap items-center gap-2.5">
          <Link
            href="/projects"
            className="btn-primary rounded-md px-3.5 py-1.5 text-[13px] font-medium"
          >
            查看作品集
          </Link>
          <Link
            href="/hire"
            className="btn-secondary rounded-md px-3.5 py-1.5 text-[13px] font-medium"
          >
            求职与 A4 简历
          </Link>
        </div>
      </header>

      <HomeFeed articles={articles} notes={notes} />
    </div>
  );
}
