import fs from "node:fs";
import path from "node:path";
import type { Metadata } from "next";
import Link from "next/link";
import { ProjectRow } from "@/components/content/ProjectRow";
import { HireActions } from "@/components/hire/HireActions";
import { siteConfig } from "@/config/site";
import { getFeaturedProjects } from "@/lib/content";

export const metadata: Metadata = {
  title: "求职与简历",
  description: `${siteConfig.author.name} · ${siteConfig.hire.targetRole} 求职主页，包含代表工程作品、全栈技能矩阵与教育实践经历。`,
  alternates: {
    canonical: "/hire",
  },
};

interface SkillEvidence {
  /** 可验证证据跳转目标（站内项目页、工程长文、公开仓库或线上健康探测接口） */
  href: string;
  /** 极简来源标注（如 Smart Lab / 工程长文 / 线上实测 / GitHub） */
  label: string;
  /** 外部链接或 API JSON 端点在新窗口打开 */
  external?: boolean;
}

interface SkillItem {
  name: string;
  evidence: SkillEvidence;
}

interface SkillGroup {
  category: string;
  items: readonly SkillItem[];
}

const SMART_LAB_REPO =
  "https://github.com/2211825733p-debug/smart-lab-booking-agent";
const STREAM_RAG_REPO =
  "https://github.com/2211825733p-debug/stream-rag-workspace";

// 核心技能分组与证据锚点（严禁进度条/百分比/星级；每项均对应真实公开代码或线上可测能力）
const SKILL_GROUPS: readonly SkillGroup[] = [
  {
    category: "前端与交互工程",
    items: [
      {
        name: "TypeScript · React / Next.js App Router",
        evidence: {
          href: "/projects/ai-portfolio-editorial-rag",
          label: "本站作品",
        },
      },
      {
        name: "Vue 3 / Vite 8",
        evidence: {
          href: "/projects/smart-lab-booking-agent",
          label: "Smart Lab",
        },
      },
      {
        name: "Tailwind CSS v4",
        evidence: {
          href: "/projects/ai-portfolio-editorial-rag",
          label: "本站作品",
        },
      },
      {
        name: "SSE 流式渲染与 AbortController 中断",
        evidence: {
          href: "/articles/nextjs-sse-rag-and-upstash-ratelimit",
          label: "工程长文",
        },
      },
      {
        name: "Markdown / DOMPurify 安全渲染",
        evidence: {
          href: SMART_LAB_REPO,
          label: "GitHub",
          external: true,
        },
      },
    ],
  },
  {
    category: "后端与数据层",
    items: [
      {
        name: "Python / FastAPI",
        evidence: {
          href: "/projects/smart-lab-booking-agent",
          label: "Smart Lab",
        },
      },
      {
        name: "Node.js / Next.js Route Handlers",
        evidence: {
          href: "/articles/nextjs-sse-rag-and-upstash-ratelimit",
          label: "工程长文",
        },
      },
      {
        name: "SQLAlchemy 2.0 / MySQL & PostgreSQL / pgvector",
        evidence: {
          href: "/projects/stream-rag-workspace",
          label: "StreamRAG",
        },
      },
      {
        name: "Upstash Redis 分布式限流 + 内存双层降级",
        evidence: {
          href: "/api/health",
          label: "线上实测",
          external: true,
        },
      },
      {
        name: "RBAC / JWT token_version 实时撤销与悲观行锁",
        evidence: {
          href: "/articles/langgraph-nonce-gate-and-row-locks",
          label: "工程长文",
        },
      },
      {
        name: "Zod / Pydantic 数据校验",
        evidence: {
          href: "/articles/nextjs-sse-rag-and-upstash-ratelimit",
          label: "工程长文",
        },
      },
    ],
  },
  {
    category: "AI 应用与 Agent 工程",
    items: [
      {
        name: "LangGraph 业务工具编排",
        evidence: {
          href: "/projects/smart-lab-booking-agent",
          label: "Smart Lab",
        },
      },
      {
        name: "服务端一次性 Nonce 两阶段写操作确认门控",
        evidence: {
          href: "/articles/langgraph-nonce-gate-and-row-locks",
          label: "工程长文",
        },
      },
      {
        name: "ChromaDB + BGE 中文知识库 RAG 增量同步",
        evidence: {
          href: "/projects/smart-lab-booking-agent",
          label: "Smart Lab",
        },
      },
      {
        name: "BM25 + 向量 + RRF 混合检索与 4 策略离线评测（Hit@K / MRR）",
        evidence: {
          href: STREAM_RAG_REPO,
          label: "GitHub",
          external: true,
        },
      },
      {
        name: "DeepSeek / OpenAI 兼容流式 SSE 与降级容错",
        evidence: {
          href: "/articles/nextjs-sse-rag-and-upstash-ratelimit",
          label: "工程长文",
        },
      },
    ],
  },
  {
    category: "工程与部署",
    items: [
      {
        name: "Git / GitHub Actions CI（并行测试与构建）",
        evidence: {
          href: SMART_LAB_REPO,
          label: "GitHub",
          external: true,
        },
      },
      {
        name: "Docker / Docker Compose 全栈编排",
        evidence: {
          href: "/projects/smart-lab-booking-agent",
          label: "Smart Lab",
        },
      },
      {
        name: "Nginx SSE 禁缓冲代理",
        evidence: {
          href: "/projects/smart-lab-booking-agent",
          label: "Smart Lab",
        },
      },
      {
        name: "pytest 并发与安全回归 / Node 原生自动化测试",
        evidence: {
          href: "/projects/smart-lab-booking-agent",
          label: "Smart Lab",
        },
      },
      {
        name: "Vercel 生产部署与安全响应头治理",
        evidence: {
          href: "/projects/ai-portfolio-editorial-rag",
          label: "本站作品",
        },
      },
    ],
  },
] as const;

interface TimelineEntry {
  period: string;
  title: string;
  organization: string;
  highlights: readonly string[];
}

// 工程实践经历（仅保留真实可点开验证的开源仓库与上线站点，不展示任何占位模板文本）
const TIMELINE_ENTRIES: readonly TimelineEntry[] = [
  {
    period: "2026.12",
    title: "Smart Lab Booking Agent（v0.1.0 开源发布）",
    organization: "独立全栈 AI Agent 项目 · FastAPI + LangGraph + ChromaDB + Vue 3",
    highlights: [
      "独立完成并开源智能实验室预约与管理系统：实现整室/设备左闭右开区间冲突检测、labs → equipments → reservations 升序悲观行锁防超卖，以及基于原子 token_version 的 JWT 实时撤销。",
      "落地 LangGraph 7 业务工具与 ChromaDB + BAAI/bge-small-zh-v1.5 本地中文 RAG；写操作通过服务端 5 分钟一次性 Nonce 二次确认门控物理隔离，避免大模型直接写库。",
      "补齐 11 项 pytest 并发/安全/RAG 回归测试与 GitHub Actions 3 路并行 CI（MySQL pytest + Vite 8 构建 + Docker Compose 全栈冒烟），均稳定通过。",
    ],
  },
  {
    period: "2026.12",
    title: "StreamRAG Workspace（v0.1.0 开源发布）",
    organization: "独立全栈 RAG 工作台 · FastAPI + PostgreSQL/pgvector + Next.js 16",
    highlights: [
      "实现多格式文档解析（PDF/MD/TXT/CSV/XLSX）、结构感知切片与 SHA-256 幂等去重，支持 SQLite 零依赖开发与 PostgreSQL/pgvector（HNSW + GIN）双存储自适应。",
      "落地 BM25 + 1536 维向量 + RRF 融合 + 多信号重排溯源、可控中断 SSE 问答（request.is_disconnected 止损）与 4 策略离线评测看板，通过 10 项 pytest + 真实 pgvector 容器 CI 与 Next.js 构建验证。",
    ],
  },
  {
    period: "2026.12",
    title: "AI 全栈个人站与站内流式问答系统（开源上线）",
    organization: "独立工程站点 · Next.js 16 + TypeScript + Tailwind v4 + Upstash Redis",
    highlights: [
      "构建强类型本地 Markdown（gray-matter + Zod + Shiki 双主题）内容层与响应式冷中性社论界面，支持全局 Cmd+K 快捷检索与 Ask AI 站内引用问答。",
      "基于 Web Standard ReadableStream + AbortSignal 实现 DeepSeek 真流式站内 RAG 问答与故障自动降级，接入 Upstash Redis 跨实例分布式限流与内存双层兜底（通过 X-RateLimit-Backend 与 /api/health 实时可观测），并配套 11 项 Node 原生自动化测试与 GitHub Actions CI。",
    ],
  },
  {
    period: "2025.09 – 2028.06",
    title: "广西外国语学院",
    organization: "计算机应用技术 · 专科（普通全日制在读）",
    highlights: [
      "系统学习计算机基础与前后端工程实践，课余独立落地 AI Agent 安全门控与全栈流式 RAG 生产项目。",
    ],
  },
] as const;

export default function HirePage() {
  const featuredProjects = getFeaturedProjects();
  // 在服务端检测真实 PDF 简历是否存在，避免未放入文件时渲染会 404 的死链按钮
  const hasResumePdf = fs.existsSync(
    path.join(process.cwd(), "public", siteConfig.hire.resumePath.replace(/^\/+/, ""))
  );

  return (
    <div className="page-container">
      {/* 仅打印模式可见的纯文本联系头 */}
      <div
        className="print-only font-meta mb-4 pb-3 text-[11.5px]"
        style={{
          borderBottom: "1px solid var(--border-strong)",
          color: "var(--text-secondary)",
        }}
      >
        <span>Email: {siteConfig.author.email}</span>
        <span className="mx-3">|</span>
        <span>Web: {siteConfig.url}</span>
        <span className="mx-3">|</span>
        <span>GitHub: {siteConfig.author.github}</span>
      </div>

      {/* 首屏意向决策区 */}
      <header
        className="pb-7"
        style={{ borderBottom: "1px solid var(--border-subtle)" }}
      >
        <div className="font-meta flex flex-wrap items-center gap-2 text-[12px]">
          <span
            className="inline-flex items-center gap-1.5 rounded px-2 py-0.5 text-[11px]"
            style={{
              backgroundColor: "var(--accent-soft)",
              color: "var(--accent)",
            }}
          >
            <span
              className="inline-block h-[6px] w-[6px] rounded-full"
              style={{ backgroundColor: "var(--accent)" }}
              aria-hidden="true"
            />
            <span>{siteConfig.hire.status} to Work</span>
          </span>
          <span style={{ color: "var(--text-muted)" }}>
            {siteConfig.author.email}
          </span>
        </div>

        {/* 姓名与目标岗位分两行排布，避免宽屏下中文岗位名在词中生硬断行 */}
        <h1 className="mt-3 text-[32px] leading-[1.18] sm:text-[40px]">
          <span className="block">{siteConfig.author.name}</span>
          <span
            className="mt-1 block text-[22px] leading-[1.3] sm:text-[26px]"
            style={{ color: "var(--text-secondary)" }}
          >
            {siteConfig.hire.targetRole}
          </span>
        </h1>

        <p
          className="mt-3 text-[15px] leading-[1.75]"
          style={{ color: "var(--text-secondary)" }}
        >
          {siteConfig.author.bio}
        </p>

        {/* 结构化求职意向信息 */}
        <dl
          className="mt-5 grid grid-cols-1 gap-3 pt-4 sm:grid-cols-3"
          style={{ borderTop: "1px solid var(--border-subtle)" }}
        >
          <div>
            <dt
              className="font-meta text-[11px]"
              style={{ color: "var(--text-muted)" }}
            >
              求职类型 / 目标岗位
            </dt>
            <dd
              className="mt-1 text-[13.5px] font-medium"
              style={{ color: "var(--text-primary)" }}
            >
              {siteConfig.hire.targetRole}
            </dd>
          </div>
          <div>
            <dt
              className="font-meta text-[11px]"
              style={{ color: "var(--text-muted)" }}
            >
              意向城市
            </dt>
            <dd
              className="mt-1 text-[13.5px] font-medium"
              style={{ color: "var(--text-primary)" }}
            >
              {siteConfig.hire.cities.join(" / ")}
            </dd>
          </div>
          <div>
            <dt
              className="font-meta text-[11px]"
              style={{ color: "var(--text-muted)" }}
            >
              到岗时间
            </dt>
            <dd
              className="mt-1 text-[13.5px] font-medium"
              style={{ color: "var(--text-primary)" }}
            >
              {siteConfig.hire.availability}
            </dd>
          </div>
        </dl>

        <HireActions
          email={siteConfig.author.email}
          resumePath={siteConfig.hire.resumePath}
          hasResumePdf={hasResumePdf}
        />
      </header>

      {/* 精选代表作品（单源复用 getFeaturedProjects + ProjectRow） */}
      <section aria-labelledby="hire-projects-heading" className="mt-10">
        <div
          className="flex items-baseline justify-between pb-3"
          style={{ borderBottom: "1px solid var(--border-strong)" }}
        >
          <h2
            id="hire-projects-heading"
            className="text-[16px] font-semibold tracking-tight"
            style={{ color: "var(--text-primary)" }}
          >
            精选代表作品
          </h2>
          <Link
            href="/projects"
            className="font-meta no-print text-[12px] transition-colors duration-150 hover:text-[var(--accent)]"
            style={{ color: "var(--text-muted)" }}
          >
            全部作品 →
          </Link>
        </div>

        <div>
          {featuredProjects.map((project) => (
            <ProjectRow key={project.slug} project={project} />
          ))}
        </div>
      </section>

      {/* 核心技能清单（纯 1px 细线分组表格，严禁进度条/百分比/星级） */}
      <section aria-labelledby="hire-skills-heading" className="mt-10">
        <div
          className="flex items-baseline justify-between pb-3"
          style={{ borderBottom: "1px solid var(--border-strong)" }}
        >
          <h2
            id="hire-skills-heading"
            className="text-[16px] font-semibold tracking-tight"
            style={{ color: "var(--text-primary)" }}
          >
            核心技能清单
          </h2>
          <span
            className="font-meta text-[11.5px]"
            style={{ color: "var(--text-muted)" }}
          >
            AI Full-Stack Matrix
          </span>
        </div>

        <div className="divide-y divide-[var(--border-subtle)] border-b border-[var(--border-subtle)]">
          {SKILL_GROUPS.map((group) => (
            <div
              key={group.category}
              className="grid grid-cols-1 gap-2 py-4 sm:grid-cols-[180px_minmax(0,1fr)] sm:gap-6"
            >
              <h3
                className="text-[13.5px] font-semibold"
                style={{ color: "var(--text-primary)" }}
              >
                {group.category}
              </h3>
              <ul className="space-y-2">
                {group.items.map((skill) => (
                  <li
                    key={skill.name}
                    className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5 text-[13.5px] leading-[1.65]"
                  >
                    <span style={{ color: "var(--text-secondary)" }}>
                      {skill.name}
                    </span>
                    {skill.evidence.external ? (
                      <a
                        href={skill.evidence.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-meta shrink-0 text-[11.5px] text-[var(--text-muted)] transition-colors duration-150 hover:text-[var(--accent)]"
                      >
                        {skill.evidence.label} ↗
                      </a>
                    ) : (
                      <Link
                        href={skill.evidence.href}
                        className="font-meta shrink-0 text-[11.5px] text-[var(--text-muted)] transition-colors duration-150 hover:text-[var(--accent)]"
                      >
                        {skill.evidence.label} →
                      </Link>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>

      {/* 教育与实践经历（时间倒序 1px 时间线） */}
      <section aria-labelledby="hire-timeline-heading" className="mt-10">
        <div
          className="flex items-baseline justify-between pb-3"
          style={{ borderBottom: "1px solid var(--border-strong)" }}
        >
          <h2
            id="hire-timeline-heading"
            className="text-[16px] font-semibold tracking-tight"
            style={{ color: "var(--text-primary)" }}
          >
            工程实践与教育背景
          </h2>
          <span
            className="font-meta text-[11.5px]"
            style={{ color: "var(--text-muted)" }}
          >
            Experience &amp; Education
          </span>
        </div>

        <ol className="divide-y divide-[var(--border-subtle)] border-b border-[var(--border-subtle)]">
          {TIMELINE_ENTRIES.map((entry) => (
            <li
              key={`${entry.period}-${entry.title}`}
              className="grid grid-cols-1 gap-2 py-5 sm:grid-cols-[164px_minmax(0,1fr)] sm:gap-6"
            >
              <div
                className="font-meta text-[12px] leading-[1.6]"
                style={{ color: "var(--text-muted)" }}
              >
                {entry.period}
              </div>

              <div className="min-w-0">
                <h3
                  className="text-[15px] font-semibold leading-[1.45]"
                  style={{ color: "var(--text-primary)" }}
                >
                  {entry.title}
                </h3>
                <p
                  className="mt-0.5 text-[13px]"
                  style={{ color: "var(--text-secondary)" }}
                >
                  {entry.organization}
                </p>
                <ul
                  className="mt-2.5 list-disc space-y-1.5 pl-4 text-[13.5px] leading-[1.7]"
                  style={{ color: "var(--text-secondary)" }}
                >
                  {entry.highlights.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </div>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
