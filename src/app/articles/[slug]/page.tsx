import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ProseContent } from "@/components/content/ProseContent";
import { Toc } from "@/components/content/Toc";
import { siteConfig } from "@/config/site";
import { getAllArticles, getArticleBySlug } from "@/lib/content";

interface ArticlePageProps {
  params: Promise<{ slug: string }>;
}

export async function generateStaticParams() {
  return getAllArticles().map((article) => ({
    slug: article.slug,
  }));
}

export async function generateMetadata({
  params,
}: ArticlePageProps): Promise<Metadata> {
  const { slug } = await params;
  const article = await getArticleBySlug(slug);
  if (!article) {
    return { title: "未找到文章" };
  }

  const canonicalPath = `/articles/${article.slug}`;
  return {
    title: article.title,
    description: article.description,
    alternates: {
      canonical: canonicalPath,
    },
    openGraph: {
      type: "article",
      locale: "zh_CN",
      url: canonicalPath,
      title: article.title,
      description: article.description,
      publishedTime: `${article.pubDate}T00:00:00Z`,
      modifiedTime: `${article.updatedDate ?? article.pubDate}T00:00:00Z`,
      tags: article.tags,
    },
    twitter: {
      card: "summary_large_image",
      title: article.title,
      description: article.description,
    },
  };
}

export default async function ArticleDetailPage({ params }: ArticlePageProps) {
  const { slug } = await params;
  const article = await getArticleBySlug(slug);

  if (!article) {
    notFound();
  }

  // 文章页 Article 结构化数据（JSON-LD）
  const articleUrl = `${siteConfig.url.replace(/\/+$/, "")}/articles/${article.slug}`;
  const articleJsonLd = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: article.title,
    description: article.description,
    datePublished: `${article.pubDate}T00:00:00Z`,
    dateModified: `${article.updatedDate ?? article.pubDate}T00:00:00Z`,
    inLanguage: siteConfig.locale,
    keywords: article.tags.join(", "),
    mainEntityOfPage: articleUrl,
    author: {
      "@type": "Person",
      name: siteConfig.author.name,
      url: siteConfig.url,
    },
  };

  return (
    <div className="detail-layout">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(articleJsonLd) }}
      />
      <article className="min-w-0">
        {/* 返回链接 */}
        <Link
          href="/#articles"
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
          <span>返回文章流</span>
        </Link>

        {/* 文章头部元信息 + 衬线主标题 */}
        <header
          className="mt-6 pb-6"
          style={{ borderBottom: "1px solid var(--border-subtle)" }}
        >
          <div className="font-meta flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[12px]">
            <time
              dateTime={article.pubDate}
              style={{ color: "var(--text-secondary)" }}
            >
              {article.pubDate}
            </time>
            {article.updatedDate && (
              <>
                <span
                  style={{ color: "var(--border-strong)" }}
                  aria-hidden="true"
                >
                  ·
                </span>
                <span style={{ color: "var(--text-muted)" }}>
                  更新于 {article.updatedDate}
                </span>
              </>
            )}
            <span style={{ color: "var(--border-strong)" }} aria-hidden="true">
              ·
            </span>
            <span style={{ color: "var(--text-muted)" }}>
              {article.readingTime}
            </span>
          </div>

          <h1 className="mt-3 text-[30px] leading-[1.2] sm:text-[38px]">
            {article.title}
          </h1>

          <p
            className="mt-3.5 text-[15.5px] leading-[1.75]"
            style={{ color: "var(--text-secondary)" }}
          >
            {article.description}
          </p>

          <div className="mt-4 flex flex-wrap items-center gap-1.5">
            {article.tags.map((tag) => (
              <span
                key={tag}
                className="font-meta rounded px-2 py-0.5 text-[11.5px]"
                style={{
                  border: "1px solid var(--border-subtle)",
                  color: "var(--text-secondary)",
                }}
              >
                {tag}
              </span>
            ))}
          </div>
        </header>

        {/* 正文（含 DeepSeek 风格代码块增强与可滚动 GFM 表格） */}
        <div className="mt-8">
          <ProseContent html={article.html} />
        </div>

        {/* 文末上一篇 / 下一篇导航 */}
        {(article.prev || article.next) && (
          <nav
            aria-label="相邻文章导航"
            className="mt-14 grid grid-cols-1 gap-4 pt-6 sm:grid-cols-2"
            style={{ borderTop: "1px solid var(--border-subtle)" }}
          >
            <div>
              {article.prev && (
                <Link
                  href={`/articles/${article.prev.slug}`}
                  className="group block rounded-md p-3 transition-colors duration-150 [transition-timing-function:var(--ease-editorial)] hover:bg-[var(--bg-hover)]"
                  style={{ border: "1px solid var(--border-subtle)" }}
                >
                  <span
                    className="font-meta block text-[11px]"
                    style={{ color: "var(--text-muted)" }}
                  >
                    PREVIOUS · {article.prev.pubDate}
                  </span>
                  <span className="mt-1 block text-[14px] font-medium leading-[1.45] text-[var(--text-primary)] transition-colors duration-150 group-hover:text-[var(--accent)]">
                    {article.prev.title}
                  </span>
                </Link>
              )}
            </div>

            <div>
              {article.next && (
                <Link
                  href={`/articles/${article.next.slug}`}
                  className="group block rounded-md p-3 text-left transition-colors duration-150 [transition-timing-function:var(--ease-editorial)] hover:bg-[var(--bg-hover)] sm:text-right"
                  style={{ border: "1px solid var(--border-subtle)" }}
                >
                  <span
                    className="font-meta block text-[11px]"
                    style={{ color: "var(--text-muted)" }}
                  >
                    NEXT · {article.next.pubDate}
                  </span>
                  <span className="mt-1 block text-[14px] font-medium leading-[1.45] text-[var(--text-primary)] transition-colors duration-150 group-hover:text-[var(--accent)]">
                    {article.next.title}
                  </span>
                </Link>
              )}
            </div>
          </nav>
        )}
      </article>

      {/* 宽屏右侧 200px 粘性静默目录 */}
      <Toc headings={article.headings} />
    </div>
  );
}
