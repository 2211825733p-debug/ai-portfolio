import type { Metadata } from "next";
import { ProjectsClient } from "@/components/projects/ProjectsClient";
import { getAllProjects } from "@/lib/content";

export const metadata: Metadata = {
  title: "作品集",
  description:
    "AI 全栈与 AI 应用真实工程作品集：包含 Smart Lab Booking Agent 与本站 AI Portfolio & Ask AI 的源码、发布页与架构复盘。",
  alternates: {
    canonical: "/projects",
  },
};

export default function ProjectsPage() {
  const projects = getAllProjects();

  return (
    <div className="page-container">
      <header
        className="pb-6"
        style={{ borderBottom: "1px solid var(--border-subtle)" }}
      >
        <div className="flex items-baseline justify-between gap-4">
          <h1 className="text-[34px] leading-[1.16] sm:text-[40px]">作品集</h1>
          <span
            className="font-meta text-[12px]"
            style={{ color: "var(--text-muted)" }}
          >
            {projects.length} 个工程项目
          </span>
        </div>
        <p
          className="mt-2.5 text-[14.5px] leading-[1.7]"
          style={{ color: "var(--text-secondary)" }}
        >
          围绕 AI 应用落地的端到端工程实践，每个项目均附带可量化指标、架构拆解与四段式工程复盘。
        </p>
      </header>

      <ProjectsClient projects={projects} />
    </div>
  );
}
