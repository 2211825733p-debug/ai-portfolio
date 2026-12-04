import Link from "next/link";
import type { ArticleMeta } from "@/lib/content";

interface ArticleRowProps {
  article: ArticleMeta;
}

export function ArticleRow({ article }: ArticleRowProps) {
  const primaryTag = article.tags[0] ?? "Engineering";
  const secondaryTags = article.tags.slice(1, 3);

  return (
    <article
      style={{ borderBottom: "1px solid var(--border-subtle)" }}
      className="group"
    >
      <Link
        href={`/articles/${article.slug}`}
        className="-mx-3 block px-3 py-5 transition-colors duration-150 [transition-timing-function:var(--ease-editorial)] hover:bg-[var(--bg-hover)]"
      >
        <div className="font-meta flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[12px]">
          <span style={{ color: "var(--accent)" }}>{primaryTag}</span>
          <span style={{ color: "var(--border-strong)" }} aria-hidden="true">
            /
          </span>
          <time
            dateTime={article.pubDate}
            style={{ color: "var(--text-muted)" }}
          >
            {article.pubDate}
          </time>
          <span style={{ color: "var(--border-strong)" }} aria-hidden="true">
            ·
          </span>
          <span style={{ color: "var(--text-muted)" }}>
            {article.readingTime}
          </span>
          {secondaryTags.length > 0 && (
            <span
              className="hidden sm:inline"
              style={{ color: "var(--text-muted)" }}
            >
              · {secondaryTags.join(" / ")}
            </span>
          )}
        </div>

        <h2 className="mt-2 text-[17px] font-semibold leading-[1.45] tracking-[-0.015em] text-[var(--text-primary)] transition-colors duration-150 [transition-timing-function:var(--ease-editorial)] group-hover:text-[var(--accent)]">
          {article.title}
        </h2>

        <p
          className="mt-1.5 line-clamp-2 text-[14px] leading-[1.68]"
          style={{ color: "var(--text-secondary)" }}
        >
          {article.description}
        </p>
      </Link>
    </article>
  );
}
