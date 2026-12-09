import type { MetadataRoute } from "next";
import { siteConfig } from "@/config/site";
import { getAllArticles, getAllProjects } from "@/lib/content";

/**
 * 将项目 frontmatter 中的 year（YYYY-MM 或 YYYY）解析为稳定 UTC 日期，避免全站共用同一时间戳
 */
function parseProjectDate(year: string, fallback: Date): Date {
  if (/^\d{4}-\d{2}-\d{2}$/.test(year)) {
    return new Date(`${year}T00:00:00Z`);
  }
  if (/^\d{4}-\d{2}$/.test(year)) {
    return new Date(`${year}-01T00:00:00Z`);
  }
  if (/^\d{4}$/.test(year)) {
    return new Date(`${year}-01-01T00:00:00Z`);
  }
  return fallback;
}

export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = (process.env.SITE_URL || siteConfig.url).replace(/\/+$/, "");
  const articles = getAllArticles();
  const projects = getAllProjects();

  const latestArticleDate = articles[0]
    ? new Date(`${articles[0].updatedDate ?? articles[0].pubDate}T00:00:00Z`)
    : new Date("2026-12-01T00:00:00Z");

  const projectRoutes: MetadataRoute.Sitemap = projects.map((project) => ({
    url: `${baseUrl}/projects/${project.slug}`,
    lastModified: parseProjectDate(project.year, latestArticleDate),
    changeFrequency: "monthly",
    priority: 0.8,
  }));

  const latestProjectDate =
    projectRoutes[0]?.lastModified instanceof Date
      ? projectRoutes[0].lastModified
      : latestArticleDate;

  const staticRoutes: MetadataRoute.Sitemap = [
    {
      url: `${baseUrl}/`,
      lastModified: latestArticleDate,
      changeFrequency: "weekly",
      priority: 1.0,
    },
    {
      url: `${baseUrl}/projects`,
      lastModified: latestProjectDate,
      changeFrequency: "weekly",
      priority: 0.9,
    },
    {
      url: `${baseUrl}/hire`,
      lastModified: latestArticleDate,
      changeFrequency: "monthly",
      priority: 0.9,
    },
    {
      url: `${baseUrl}/archive`,
      lastModified: latestArticleDate,
      changeFrequency: "weekly",
      priority: 0.7,
    },
    {
      url: `${baseUrl}/about`,
      lastModified: latestProjectDate,
      changeFrequency: "monthly",
      priority: 0.7,
    },
  ];

  const articleRoutes: MetadataRoute.Sitemap = articles.map((article) => ({
    url: `${baseUrl}/articles/${article.slug}`,
    lastModified: new Date(
      `${article.updatedDate ?? article.pubDate}T00:00:00Z`
    ),
    changeFrequency: "monthly",
    priority: 0.8,
  }));

  return [...staticRoutes, ...articleRoutes, ...projectRoutes];
}
