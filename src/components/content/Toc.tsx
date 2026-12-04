"use client";

import { useEffect, useState } from "react";
import type { MarkdownHeading } from "@/lib/markdown";

interface TocProps {
  headings: MarkdownHeading[];
}

export function Toc({ headings }: TocProps) {
  const [activeId, setActiveId] = useState<string>(headings[0]?.id ?? "");

  useEffect(() => {
    if (headings.length === 0) return;

    const elements = headings
      .map((heading) => document.getElementById(heading.id))
      .filter((el): el is HTMLElement => el !== null);

    if (elements.length === 0) return;

    const visibleIds = new Set<string>();

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            visibleIds.add(entry.target.id);
          } else {
            visibleIds.delete(entry.target.id);
          }
        });

        if (visibleIds.size > 0) {
          const firstVisible = headings.find((h) => visibleIds.has(h.id));
          if (firstVisible) {
            setActiveId(firstVisible.id);
          }
        }
      },
      {
        rootMargin: "-16px 0px -72% 0px",
        threshold: [0, 1],
      }
    );

    elements.forEach((el) => observer.observe(el));

    // 滚动兜底：当所有标题位于观察窗口上方时，锁定最后一个已滚过的章节
    const onScroll = () => {
      const scrollY = window.scrollY;
      let current = headings[0]?.id ?? "";
      for (const el of elements) {
        if (el.getBoundingClientRect().top <= 112) {
          current = el.id;
        } else {
          break;
        }
      }
      if (scrollY < 40 && headings[0]) {
        current = headings[0].id;
      }
      setActiveId(current);
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", onScroll);
    };
  }, [headings]);

  if (headings.length === 0) {
    return null;
  }

  return (
    <aside className="detail-toc" aria-label="文章目录">
      <p
        className="font-meta text-[11px] font-medium tracking-[0.06em]"
        style={{ color: "var(--text-muted)" }}
      >
        ON THIS PAGE
      </p>

      <nav className="mt-3">
        <ul className="space-y-1.5">
          {headings.map((heading) => {
            const isActive = activeId === heading.id;
            return (
              <li
                key={heading.id}
                className={heading.depth === 3 ? "pl-3" : undefined}
              >
                <a
                  href={`#${heading.id}`}
                  onClick={() => setActiveId(heading.id)}
                  className="block py-0.5 text-[12.5px] leading-[1.45] transition-colors duration-150 [transition-timing-function:var(--ease-editorial)] hover:text-[var(--text-primary)]"
                  style={{
                    color: isActive ? "var(--accent)" : "var(--text-secondary)",
                    fontWeight: isActive ? 500 : 400,
                  }}
                >
                  {heading.text}
                </a>
              </li>
            );
          })}
        </ul>
      </nav>
    </aside>
  );
}
