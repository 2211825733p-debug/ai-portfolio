import type { Metadata } from "next";
import Link from "next/link";
import { getAllArticles, type ArticleMeta } from "@/lib/content";

export const metadata: Metadata = {
  title: "时间归档",
  description: "按年份倒序归档全部 AI 全栈与 AI 应用工程笔记。",
  alternates: {
    canonical: "/archive",
  },
};

interface YearGroup {
  year: string;
  items: ArticleMeta[];
}

function groupArticlesByYear(articles: ArticleMeta[]): YearGroup[] {
  const map = new Map<string, ArticleMeta[]>();

  for (const article of articles) {
    const year = article.pubDate.slice(0, 4);
    const list = map.get(year) ?? [];
    list.push(article);
    map.set(year, list);
  }

  return Array.from(map.entries())
    .sort(([yearA], [yearB]) => yearB.localeCompare(yearA))
    .map(([year, items]) => ({ year, items }));
}

export default function ArchivePage() {
  const articles = getAllArticles();
  const yearGroups = groupArticlesByYear(articles);

  return (
    <div className="page-container">
      <header
        className="pb-6"
        style={{ borderBottom: "1px solid var(--border-subtle)" }}
      >
        <div className="flex items-baseline justify-between gap-4">
          <h1 className="text-[34px] leading-[1.16] sm:text-[40px]">
            时间归档
          </h1>
          <span
            className="font-meta text-[12px]"
            style={{ color: "var(--text-muted)" }}
          >
            {articles.length} 篇长文
          </span>
        </div>
        <p
          className="mt-2.5 text-[14.5px] leading-[1.7]"
          style={{ color: "var(--text-secondary)" }}
        >
          按发布年份倒序索引全部技术长文，聚焦 Agent 安全门控、并发事务治理、SSE 流式问答与 AI 全栈工程复盘。
        </p>
      </header>

      <div className="mt-8 space-y-10">
        {yearGroups.map((group) => (
          <section key={group.year} aria-labelledby={`year-${group.year}`}>
            <div
              className="flex items-baseline justify-between pb-2.5"
              style={{ borderBottom: "1px solid var(--border-strong)" }}
            >
              <h2
                id={`year-${group.year}`}
                className="font-meta text-[14px] font-medium"
                style={{ color: "var(--text-primary)" }}
              >
                {group.year}
              </h2>
              <span
                className="font-meta text-[12px]"
                style={{ color: "var(--text-muted)" }}
              >
                {group.items.length} 篇
              </span>
            </div>

            <ul className="archive-group-list">
              {group.items.map((article) => {
                const monthDay = article.pubDate.slice(5);
                return (
                  <li
                    key={article.slug}
                    className="archive-row"
                    style={{ borderBottom: "1px solid var(--border-subtle)" }}
                  >
                    <Link
                      href={`/articles/${article.slug}`}
                      className="-mx-2.5 flex items-baseline justify-between gap-6 px-2.5 py-3.5 transition-colors duration-150 [transition-timing-function:var(--ease-editorial)] hover:bg-[var(--bg-hover)]"
                    >
                      <span
                        className="min-w-0 text-[15px] font-medium leading-[1.5]"
                        style={{ color: "var(--text-primary)" }}
                      >
                        {article.title}
                      </span>
                      <time
                        dateTime={article.pubDate}
                        className="font-meta shrink-0 text-[12.5px]"
                        style={{ color: "var(--text-muted)" }}
                      >
                        {monthDay}
                      </time>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}
