"use client";

import { useMemo, useState } from "react";
import { ProjectRow } from "@/components/content/ProjectRow";
import type { ProjectCategory, ProjectMeta } from "@/lib/content";

type FilterValue = "all" | ProjectCategory;

interface FilterOption {
  value: FilterValue;
  label: string;
}

const FILTER_OPTIONS: readonly FilterOption[] = [
  { value: "all", label: "全部" },
  { value: "agent", label: "Agent" },
  { value: "workflow", label: "工作流" },
  { value: "app", label: "应用" },
  { value: "benchmark", label: "实测研究" },
] as const;

interface ProjectsClientProps {
  projects: ProjectMeta[];
}

export function ProjectsClient({ projects }: ProjectsClientProps) {
  const [selected, setSelected] = useState<FilterValue>("all");

  const counts = useMemo(() => {
    const map: Record<FilterValue, number> = {
      all: projects.length,
      agent: 0,
      workflow: 0,
      app: 0,
      benchmark: 0,
    };
    for (const project of projects) {
      map[project.category] += 1;
    }
    return map;
  }, [projects]);

  // 仅展示「全部」与当前有真实作品的分类，避免线上出现 0 条作品的空筛选胶囊
  const visibleOptions = useMemo(
    () =>
      FILTER_OPTIONS.filter(
        (option) => option.value === "all" || counts[option.value] > 0
      ),
    [counts]
  );

  const filtered = useMemo(() => {
    if (selected === "all") return projects;
    return projects.filter((project) => project.category === selected);
  }, [projects, selected]);

  return (
    <div>
      {/* 无阴影 1px 细线胶囊筛选栏 */}
      <div
        role="group"
        aria-label="按工程类别筛选作品"
        className="flex flex-wrap items-center gap-2 py-5"
        style={{ borderBottom: "1px solid var(--border-subtle)" }}
      >
        {visibleOptions.map((option) => {
          const isActive = selected === option.value;
          return (
            <button
              key={option.value}
              type="button"
              onClick={() => setSelected(option.value)}
              aria-pressed={isActive}
              className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[13px] transition-colors duration-150 [transition-timing-function:var(--ease-editorial)] hover:bg-[var(--bg-hover)]"
              style={
                isActive
                  ? {
                      backgroundColor: "var(--btn-primary-bg)",
                      color: "var(--btn-primary-text)",
                      border: "1px solid var(--btn-primary-bg)",
                      fontWeight: 500,
                    }
                  : {
                      backgroundColor: "transparent",
                      color: "var(--text-secondary)",
                      border: "1px solid var(--border-subtle)",
                    }
              }
            >
              <span>{option.label}</span>
              <span
                className="font-meta text-[11px]"
                style={{
                  opacity: isActive ? 0.8 : 0.7,
                }}
              >
                {counts[option.value]}
              </span>
            </button>
          );
        })}
      </div>

      {/* 作品列表或极简无框空状态 */}
      {filtered.length > 0 ? (
        <div>
          {filtered.map((project) => (
            <ProjectRow key={project.slug} project={project} />
          ))}
        </div>
      ) : (
        <div className="py-14">
          <p className="text-[14.5px]" style={{ color: "var(--text-secondary)" }}>
            当前分类下暂无已公开的工程复盘，相关项目正在整理脱敏文档。
          </p>
          <button
            type="button"
            onClick={() => setSelected("all")}
            className="font-meta mt-3 text-[12.5px] transition-colors duration-150 hover:underline"
            style={{ color: "var(--accent)" }}
          >
            查看全部作品 ({projects.length})
          </button>
        </div>
      )}
    </div>
  );
}
