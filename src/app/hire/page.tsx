import type { Metadata } from "next";
import Link from "next/link";
import { ProjectRow } from "@/components/content/ProjectRow";
import { HireActions } from "@/components/hire/HireActions";
import { siteConfig } from "@/config/site";
import { getFeaturedProjects } from "@/lib/content";

export const metadata: Metadata = {
  title: "求职与简历",
  description: `${siteConfig.author.name} · ${siteConfig.hire.targetRole} 求职主页，包含代表工程作品、全栈技能矩阵与教育实践经历。`,
};

interface SkillGroup {
  category: string;
  items: readonly string[];
}

// 核心技能分组（严禁进度条/百分比/星级；按 AI 全栈与 AI 应用真实 JD 维度对齐）
const SKILL_GROUPS: readonly SkillGroup[] = [
  {
    category: "前端与交互工程",
    items: [
      "TypeScript",
      "React / Next.js App Router",
      "Vue 3 / Vite",
      "Tailwind CSS",
      "SSE 流式渲染与中断控制",
      "Markdown / DOMPurify 安全渲染",
    ],
  },
  {
    category: "后端与数据层",
    items: [
      "Python / FastAPI",
      "Node.js / Route Handlers",
      "SQLAlchemy 2.0 / MySQL / PostgreSQL (pgvector)",
      "Upstash Redis 分布式限流",
      "RBAC / JWT 实时撤销与悲观行锁",
      "Zod / Pydantic 校验",
    ],
  },
  {
    category: "AI 应用与 Agent 工程",
    items: [
      "LangGraph 工具编排与两阶段 Nonce 确认门控",
      "RAG 混合检索与引用溯源（ChromaDB / pgvector）",
      "Function Calling / JSON Schema 结构化输出",
      "Dify / n8n 混合编排",
      "模型延迟与准确率回归评测",
    ],
  },
  {
    category: "工程与部署",
    items: [
      "Git / GitHub Actions CI 全栈冒烟",
      "Docker / Docker Compose",
      "Nginx SSE 代理配置",
      "Vercel / Cloudflare 边缘部署",
      "pytest 并发与安全回归测试",
    ],
  },
] as const;

interface TimelineEntry {
  period: string;
  title: string;
  organization: string;
  highlights: readonly string[];
}

const TIMELINE_ENTRIES: readonly TimelineEntry[] = [
  {
    period: "2025.07 – 2026.06",
    title: "AI 应用全栈开发实习生",
    organization: "某 SaaS 研发团队 · 智能知识库与工作流组",
    highlights: [
      "基于 Next.js App Router 与 PostgreSQL/pgvector 搭建内部文档混合检索问答工作台，实现引用溯源与 AbortController 端到端流式中断。",
      "使用 FastAPI + n8n 构建事件驱动工单结构化抽取流水线，以 JSON Schema + Pydantic 强校验替代纯 Prompt 抽取，入库一次通过率达 99.1%。",
      "编写轻量 TypeScript CLI 评测脚本，在模型版本切换前自动回归 200 条核心样本的 Schema 合规率与 TTFT 延迟。",
    ],
  },
  {
    period: "2024.09 – 2025.06",
    title: "高校实验室 / 工程实践项目负责人",
    organization: "软件工程与智能系统实践小组",
    highlights: [
      "主导课程与科研资料问答原型系统落地，完成 Markdown 切片、混合检索排序与前后端接口契约设计。",
      "统一团队 TypeScript / Python 接口规范与 Git 提交检查，减少联调阶段字段漂移问题。",
    ],
  },
  {
    period: "2022.09 – 2026.06",
    title: "计算机科学与技术 · 本科",
    organization: "某高校计算机学院（可按个人实际学历替换）",
    highlights: [
      "主修数据结构与算法、数据库系统、计算机网络、操作系统与软件工程。",
    ],
  },
] as const;

export default function HirePage() {
  const featuredProjects = getFeaturedProjects();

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
              全职 / 校招 · AI 全栈 / AI 应用开发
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
              <p
                className="text-[13.5px] leading-[1.75]"
                style={{ color: "var(--text-secondary)" }}
              >
                {group.items.join(" · ")}
              </p>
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
            教育与实践经历
          </h2>
          <span
            className="font-meta text-[11.5px]"
            style={{ color: "var(--text-muted)" }}
          >
            Timeline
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
