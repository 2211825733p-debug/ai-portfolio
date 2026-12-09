import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ProseContent } from "@/components/content/ProseContent";
import { Toc } from "@/components/content/Toc";
import {
  getAllProjects,
  getProjectBySlug,
  type ProjectCategory,
} from "@/lib/content";

interface ProjectPageProps {
  params: Promise<{ slug: string }>;
}

const CATEGORY_LABELS: Record<ProjectCategory, string> = {
  agent: "Agent",
  workflow: "工作流",
  app: "应用",
  benchmark: "实测研究",
};

export async function generateStaticParams() {
  return getAllProjects().map((project) => ({
    slug: project.slug,
  }));
}

export async function generateMetadata({
  params,
}: ProjectPageProps): Promise<Metadata> {
  const { slug } = await params;
  const project = await getProjectBySlug(slug);
  if (!project) {
    return { title: "未找到作品" };
  }

  const canonicalPath = `/projects/${project.slug}`;
  return {
    title: project.title,
    description: project.summary,
    alternates: {
      canonical: canonicalPath,
    },
    openGraph: {
      type: "article",
      locale: "zh_CN",
      url: canonicalPath,
      title: project.title,
      description: project.summary,
    },
    twitter: {
      card: "summary_large_image",
      title: project.title,
      description: project.summary,
    },
  };
}

export default async function ProjectDetailPage({ params }: ProjectPageProps) {
  const { slug } = await params;
  const project = await getProjectBySlug(slug);

  if (!project) {
    notFound();
  }

  return (
    <div className="detail-layout">
      <article className="min-w-0">
        {/* 返回作品集 */}
        <Link
          href="/projects"
          className="font-meta inline-flex items-center gap-1.5 text-[12px] transition-colors duration-150 [transition-timing-function:var(--ease-editorial)] hover:text-[var(--accent)]"
          style={{ color: "var(--text-muted)" }}
        >
          <svg
            width="13"
            height="13"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M19 12H5" />
            <path d="m12 19-7-7 7-7" />
          </svg>
          <span>返回作品集</span>
        </Link>

        {/* 标题与一句话摘要 */}
        <header className="mt-6">
          <h1 className="text-[30px] leading-[1.2] sm:text-[38px]">
            {project.title}
          </h1>
          <p
            className="mt-3 text-[15.5px] leading-[1.75]"
            style={{ color: "var(--text-secondary)" }}
          >
            {project.summary}
          </p>
        </header>

        {/* 极简 1px 细线规格信息栏 */}
        <dl
          aria-label="项目工程规格"
          className="mt-6 grid grid-cols-1 sm:grid-cols-2"
          style={{
            borderTop: "1px solid var(--border-subtle)",
            borderBottom: "1px solid var(--border-subtle)",
          }}
        >
          <div
            className="py-3 sm:pr-4"
            style={{ borderBottom: "1px solid var(--border-subtle)" }}
          >
            <dt
              className="font-meta text-[11px]"
              style={{ color: "var(--text-muted)" }}
            >
              CATEGORY
            </dt>
            <dd
              className="mt-1 text-[13.5px] font-medium"
              style={{ color: "var(--text-primary)" }}
            >
              {CATEGORY_LABELS[project.category]}
            </dd>
          </div>

          <div
            className="py-3 sm:pl-4"
            style={{ borderBottom: "1px solid var(--border-subtle)" }}
          >
            <dt
              className="font-meta text-[11px]"
              style={{ color: "var(--text-muted)" }}
            >
              STATUS &amp; YEAR
            </dt>
            <dd className="font-meta mt-1 flex items-center gap-2 text-[13px]">
              <span
                className="rounded px-1.5 py-0.5 text-[11px] leading-none"
                style={
                  project.status === "live"
                    ? {
                        backgroundColor: "var(--accent-soft)",
                        color: "var(--accent)",
                      }
                    : {
                        border: "1px solid var(--border-subtle)",
                        color: "var(--text-secondary)",
                      }
                }
              >
                {project.status}
              </span>
              <span style={{ color: "var(--text-primary)" }}>
                {project.year}
              </span>
            </dd>
          </div>

          <div
            className="py-3 sm:col-span-2"
            style={{ borderBottom: "1px solid var(--border-subtle)" }}
          >
            <dt
              className="font-meta text-[11px]"
              style={{ color: "var(--text-muted)" }}
            >
              KEY METRIC
            </dt>
            <dd
              className="font-meta mt-1 text-[13px] leading-[1.6]"
              style={{ color: "var(--text-primary)" }}
            >
              {project.metric}
            </dd>
          </div>

          <div
            className="py-3 sm:pr-4"
            style={{ borderBottom: "1px solid var(--border-subtle)" }}
          >
            <dt
              className="font-meta text-[11px]"
              style={{ color: "var(--text-muted)" }}
            >
              TECH STACK
            </dt>
            <dd className="mt-1.5 flex flex-wrap gap-1.5">
              {project.stack.map((tech) => (
                <span
                  key={tech}
                  className="font-meta rounded px-2 py-0.5 text-[11.5px]"
                  style={{
                    border: "1px solid var(--border-subtle)",
                    color: "var(--text-secondary)",
                  }}
                >
                  {tech}
                </span>
              ))}
            </dd>
          </div>

          <div className="py-3 sm:pl-4">
            <dt
              className="font-meta text-[11px]"
              style={{ color: "var(--text-muted)" }}
            >
              LINKS
            </dt>
            <dd className="font-meta mt-1.5 flex flex-wrap items-center gap-4 text-[12.5px]">
              {project.demoUrl && (
                <a
                  href={project.demoUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 transition-colors duration-150 hover:underline"
                  style={{ color: "var(--accent)" }}
                >
                  <span>在线演示</span>
                  <svg
                    width="12"
                    height="12"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M7 17 17 7" />
                    <path d="M8 7h9v9" />
                  </svg>
                </a>
              )}
              {project.releaseUrl && (
                <a
                  href={project.releaseUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 transition-colors duration-150 hover:underline"
                  style={{ color: "var(--accent)" }}
                >
                  <span>版本发布页 (Release)</span>
                  <svg
                    width="12"
                    height="12"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M7 17 17 7" />
                    <path d="M8 7h9v9" />
                  </svg>
                </a>
              )}
              {project.repoUrl && (
                <a
                  href={project.repoUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 transition-colors duration-150 hover:text-[var(--accent)]"
                  style={{ color: "var(--text-primary)" }}
                >
                  <span>源码 (GitHub)</span>
                  <svg
                    width="12"
                    height="12"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M7 17 17 7" />
                    <path d="M8 7h9v9" />
                  </svg>
                </a>
              )}
              {!project.demoUrl && !project.releaseUrl && !project.repoUrl && (
                <span style={{ color: "var(--text-muted)" }}>内部项目文档</span>
              )}
            </dd>
          </div>
        </dl>

        {/* 四段式工程复盘正文 */}
        <div className="mt-8">
          <ProseContent html={project.html} />
        </div>
      </article>

      {/* 宽屏右侧粘性目录 */}
      <Toc headings={project.headings} />
    </div>
  );
}
