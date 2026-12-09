import { siteConfig } from "@/config/site";
import { getAllArticles, getArticleBySlug } from "@/lib/content";

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function wrapCdata(value: string): string {
  return `<![CDATA[${value.replace(/\]\]>/g, "]]]]><![CDATA[>")}]]>`;
}

/**
 * 生成标准 RSS 2.0 XML，并通过 content:encoded 输出完整编译后正文 HTML
 */
export async function GET() {
  const baseUrl = (process.env.SITE_URL || siteConfig.url).replace(/\/+$/, "");
  const articles = getAllArticles();
  const latestPubDate = articles[0]
    ? new Date(`${articles[0].pubDate}T00:00:00Z`).toUTCString()
    : new Date().toUTCString();

  const detailedItems = await Promise.all(
    articles.map(async (article) => {
      const detail = await getArticleBySlug(article.slug);
      return { article, html: detail?.html ?? "" };
    })
  );

  const itemsXml = detailedItems
    .map(({ article, html }) => {
      const link = `${baseUrl}/articles/${article.slug}`;
      const pubDate = new Date(`${article.pubDate}T00:00:00Z`).toUTCString();
      const categories = article.tags
        .map((tag) => `      <category>${escapeXml(tag)}</category>`)
        .join("\n");

      return [
        "    <item>",
        `      <title>${wrapCdata(article.title)}</title>`,
        `      <link>${escapeXml(link)}</link>`,
        `      <guid isPermaLink="true">${escapeXml(link)}</guid>`,
        `      <pubDate>${escapeXml(pubDate)}</pubDate>`,
        `      <description>${wrapCdata(article.description)}</description>`,
        html ? `      <content:encoded>${wrapCdata(html)}</content:encoded>` : "",
        categories,
        "    </item>",
      ]
        .filter(Boolean)
        .join("\n");
    })
    .join("\n");

  const xml = [
    `<?xml version="1.0" encoding="UTF-8"?>`,
    `<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:content="http://purl.org/rss/1.0/modules/content/">`,
    `  <channel>`,
    `    <title>${escapeXml(siteConfig.title)}</title>`,
    `    <link>${escapeXml(baseUrl)}</link>`,
    `    <description>${escapeXml(siteConfig.description)}</description>`,
    `    <language>${escapeXml(siteConfig.locale)}</language>`,
    `    <lastBuildDate>${escapeXml(latestPubDate)}</lastBuildDate>`,
    `    <atom:link href="${escapeXml(`${baseUrl}/rss.xml`)}" rel="self" type="application/rss+xml" />`,
    itemsXml,
    `  </channel>`,
    `</rss>`,
  ].join("\n");

  return new Response(xml, {
    status: 200,
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400",
    },
  });
}
