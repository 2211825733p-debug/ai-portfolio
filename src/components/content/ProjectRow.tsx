import Link from "next/link";
import type { ProjectCategory, ProjectMeta, ProjectStatus } from "@/lib/content";

interface ProjectRowProps {
  project: ProjectMeta;
}

const CATEGORY_LABELS: Record<ProjectCategory, string> = {
  agent: "Agent",
  workflow: "工作流",
  app: "应用",
  benchmark: "实测研究",
};

const STATUS_META: Record<ProjectStatus, { label: string; accent: boolean }> = {
  live: { label: "live", accent: true },
  building: { label: "building", accent: false },
  archived: { label: "archived", accent: false },
};

export function ProjectRow({ project }: ProjectRowProps) {
  const statusInfo = STATUS_META[project.status];
  const visibleStack = project.stack.slice(0, 4);

  return (
    <article
      style={{ borderBottom: "1px solid var(--border-subtle)" }}
      className="group -mx-3 px-3 py-5 transition-colors duration-150 [transition-timing-function:var(--ease-editorial)] hover:bg-[var(--bg-hover)]"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1.5">
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={`/projects/${project.slug}`}
            className="text-[16.5px] font-semibold leading-[1.4] tracking-[-0.015em] text-[var(--text-primary)] transition-colors duration-150 [transition-timing-function:var(--ease-editorial)] group-hover:text-[var(--accent)]"
          >
            {project.title}
          </Link>
        </div>

        <div className="font-meta flex shrink-0 items-center gap-2 text-[11.5px]">
          <span style={{ color: "var(--text-muted)" }}>
            {CATEGORY_LABELS[project.category]}
          </span>
          <span style={{ color: "var(--border-strong)" }} aria-hidden="true">
            ·
          </span>
          <span style={{ color: "var(--text-muted)" }}>{project.year}</span>
          <span
            className="rounded px-1.5 py-0.5 text-[11px] leading-none"
            style={
              statusInfo.accent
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
            {statusInfo.label}
          </span>
        </div>
      </div>

      <p
        className="mt-2 text-[14px] leading-[1.68]"
        style={{ color: "var(--text-secondary)" }}
      >
        {project.summary}
      </p>

      {/* 独立一行的等宽量化指标 */}
      <p
        className="font-meta mt-2.5 text-[12.5px] leading-[1.55]"
        style={{ color: "var(--text-primary)" }}
      >
        {project.metric}
      </p>

      {/* 技术栈标签 + 右侧直达外链 */}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {visibleStack.map((tech) => (
            <span
              key={tech}
              className="font-meta rounded px-2 py-0.5 text-[11.5px] leading-snug"
              style={{
                border: "1px solid var(--border-subtle)",
                backgroundColor: "var(--bg-canvas)",
                color: "var(--text-secondary)",
              }}
            >
              {tech}
            </span>
          ))}
        </div>

        <div className="font-meta no-print flex shrink-0 items-center gap-3 text-[12px]">
          <Link
            href={`/projects/${project.slug}`}
            className="transition-colors duration-150 [transition-timing-function:var(--ease-editorial)] hover:text-[var(--accent)]"
            style={{ color: "var(--text-primary)" }}
          >
            复盘
          </Link>
          {project.demoUrl && (
            <a
              href={project.demoUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 transition-colors duration-150 [transition-timing-function:var(--ease-editorial)] hover:text-[var(--accent)]"
              style={{ color: "var(--text-secondary)" }}
            >
              <span>在线演示</span>
              <svg
                width="11"
                height="11"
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
              className="inline-flex items-center gap-1 transition-colors duration-150 [transition-timing-function:var(--ease-editorial)] hover:text-[var(--accent)]"
              style={{ color: "var(--text-secondary)" }}
            >
              <span>GitHub Release</span>
              <svg
                width="11"
                height="11"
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
              className="inline-flex items-center gap-1 transition-colors duration-150 [transition-timing-function:var(--ease-editorial)] hover:text-[var(--accent)]"
              style={{ color: "var(--text-secondary)" }}
            >
              <span>源码</span>
              <svg
                width="11"
                height="11"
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
        </div>
      </div>
    </article>
  );
}
