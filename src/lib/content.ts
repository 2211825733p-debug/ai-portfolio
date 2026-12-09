import fs from "node:fs";
import path from "node:path";
import matter from "gray-matter";
import { z } from "zod";
import {
  estimateReadingTime,
  extractHeadings,
  renderMarkdownToHtml,
  stripMarkdown,
  type MarkdownHeading,
} from "./markdown";

const CONTENT_ROOT = path.join(process.cwd(), "content");
const ARTICLES_DIR = path.join(CONTENT_ROOT, "articles");
const NOTES_DIR = path.join(CONTENT_ROOT, "notes");
const PROJECTS_DIR = path.join(CONTENT_ROOT, "projects");

/* ============================================================================
 * 三套强类型 Frontmatter Zod Schema
 * ============================================================================ */

export const articleSchema = z.object({
  title: z.string().trim().min(1, "title 不能为空"),
  description: z.string().trim().min(1, "description 不能为空"),
  pubDate: z.coerce.date(),
  updatedDate: z.coerce.date().optional(),
  tags: z.array(z.string().trim().min(1)).min(1).max(4),
  readingTime: z.string().trim().min(1).optional(),
  draft: z.boolean().default(false),
});

export const noteSchema = z.object({
  pubDate: z.string().trim().min(1, "pubDate 不能为空"),
  quote: z.string().trim().min(1).optional(),
  tags: z.array(z.string().trim().min(1)).max(3).optional(),
});

export const projectSchema = z.object({
  title: z.string().trim().min(1, "title 不能为空"),
  summary: z.string().trim().min(1, "summary 不能为空"),
  category: z.enum(["agent", "workflow", "app", "benchmark"]),
  status: z.enum(["live", "building", "archived"]),
  year: z.string().trim().min(4, "year 长度至少为 4 位"),
  stack: z.array(z.string().trim().min(1)).min(1).max(4),
  metric: z.string().trim().min(1, "metric 不能为空"),
  featured: z.boolean().default(false),
  /** 仅当存在真实可访问的在线运行站点时填写 */
  demoUrl: z.string().trim().url().optional(),
  /** 版本发布页链接（如 GitHub Releases），与在线演示严格区分 */
  releaseUrl: z.string().trim().url().optional(),
  repoUrl: z.string().trim().url().optional(),
  order: z.number().int().default(99),
});

/* ============================================================================
 * 导出领域类型
 * ============================================================================ */

export interface ArticleMeta {
  slug: string;
  title: string;
  description: string;
  /** 统一格式化为 YYYY-MM-DD 等宽字符串 */
  pubDate: string;
  updatedDate?: string;
  tags: string[];
  readingTime: string;
  draft: boolean;
}

export interface ArticleSummary {
  slug: string;
  title: string;
  pubDate: string;
}

export interface ArticleDetail extends ArticleMeta {
  html: string;
  headings: MarkdownHeading[];
  prev: ArticleSummary | null;
  next: ArticleSummary | null;
}

export interface NoteItem {
  slug: string;
  pubDate: string;
  quote?: string;
  tags: string[];
  html: string;
}

export type ProjectCategory = z.infer<typeof projectSchema>["category"];
export type ProjectStatus = z.infer<typeof projectSchema>["status"];

export interface ProjectMeta {
  slug: string;
  title: string;
  summary: string;
  category: ProjectCategory;
  status: ProjectStatus;
  year: string;
  stack: string[];
  metric: string;
  featured: boolean;
  demoUrl?: string;
  releaseUrl?: string;
  repoUrl?: string;
  order: number;
}

export interface ProjectDetail extends ProjectMeta {
  html: string;
  headings: MarkdownHeading[];
}

export interface NoteSummary {
  slug: string;
  title: string;
  pubDate: string;
  summary: string;
  tags: string[];
}

export interface KnowledgeBaseDoc {
  id: string;
  type: "article" | "project" | "note";
  title: string;
  url: string;
  summary: string;
  tags: string[];
  plainText: string;
}

/* ============================================================================
 * 内部文件读取与严格校验辅助函数
 * ============================================================================ */

function formatDateYmd(date: Date): string {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const day = String(date.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function listMarkdownFiles(dirPath: string): string[] {
  if (!fs.existsSync(dirPath)) {
    return [];
  }

  return fs
    .readdirSync(dirPath, { withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith(".md"))
    .map((entry) => entry.name)
    .sort();
}

function readAndValidateFile<TSchema extends z.ZodTypeAny>(
  dirPath: string,
  fileName: string,
  schema: TSchema
): { slug: string; data: z.infer<TSchema>; body: string; relPath: string } {
  const fullPath = path.join(dirPath, fileName);
  const relPath = path.relative(process.cwd(), fullPath).replace(/\\/g, "/");
  const raw = fs.readFileSync(fullPath, "utf8");
  const parsedMatter = matter(raw);

  const result = schema.safeParse(parsedMatter.data);
  if (!result.success) {
    const details = result.error.issues
      .map((issue) => `  - ${issue.path.join(".") || "(root)"}: ${issue.message}`)
      .join("\n");
    throw new Error(
      `[Content Validation Error] 文件 "${relPath}" Frontmatter 校验失败：\n${details}`
    );
  }

  return {
    slug: fileName.replace(/\.md$/, ""),
    data: result.data,
    body: parsedMatter.content.trim(),
    relPath,
  };
}

function parseArticleEntries(): Array<{ meta: ArticleMeta; body: string }> {
  const isProd = process.env.NODE_ENV === "production";
  const files = listMarkdownFiles(ARTICLES_DIR);

  const entries = files.map((fileName) => {
    const { slug, data, body } = readAndValidateFile(
      ARTICLES_DIR,
      fileName,
      articleSchema
    );

    const meta: ArticleMeta = {
      slug,
      title: data.title,
      description: data.description,
      pubDate: formatDateYmd(data.pubDate),
      updatedDate: data.updatedDate ? formatDateYmd(data.updatedDate) : undefined,
      tags: data.tags,
      readingTime: data.readingTime ?? estimateReadingTime(body),
      draft: data.draft,
    };

    return { meta, body };
  });

  return entries
    .filter((entry) => !(isProd && entry.meta.draft))
    .sort((a, b) => {
      const dateCmp = b.meta.pubDate.localeCompare(a.meta.pubDate);
      return dateCmp !== 0 ? dateCmp : a.meta.slug.localeCompare(b.meta.slug);
    });
}

function parseProjectEntries(): Array<{ meta: ProjectMeta; body: string }> {
  const files = listMarkdownFiles(PROJECTS_DIR);

  const entries = files.map((fileName) => {
    const { slug, data, body } = readAndValidateFile(
      PROJECTS_DIR,
      fileName,
      projectSchema
    );

    const meta: ProjectMeta = {
      slug,
      title: data.title,
      summary: data.summary,
      category: data.category,
      status: data.status,
      year: data.year,
      stack: data.stack,
      metric: data.metric,
      featured: data.featured,
      demoUrl: data.demoUrl,
      releaseUrl: data.releaseUrl,
      repoUrl: data.repoUrl,
      order: data.order,
    };

    return { meta, body };
  });

  return entries.sort((a, b) => {
    if (a.meta.order !== b.meta.order) {
      return a.meta.order - b.meta.order;
    }
    const yearCmp = b.meta.year.localeCompare(a.meta.year);
    return yearCmp !== 0 ? yearCmp : a.meta.slug.localeCompare(b.meta.slug);
  });
}

/* ============================================================================
 * 对外导出的纯服务端查询 API（支持 SSG generateStaticParams）
 * ============================================================================ */

/**
 * 获取全部已发布长文元数据列表（生产环境过滤 draft: true，按 pubDate 倒序）
 */
export function getAllArticles(): ArticleMeta[] {
  return parseArticleEntries().map((entry) => entry.meta);
}

/**
 * 按 slug 获取单篇长文详情、编译 HTML、目录锚点以及按时间顺序对应的上一篇/下一篇摘要
 */
export async function getArticleBySlug(
  slug: string
): Promise<ArticleDetail | null> {
  const entries = parseArticleEntries();
  const index = entries.findIndex((entry) => entry.meta.slug === slug);
  if (index === -1) {
    return null;
  }

  const current = entries[index];
  // 列表为 pubDate 倒序（索引 0 最新）：时间上更早的为 prev（index + 1），更新的为 next（index - 1）
  const prevEntry = entries[index + 1] ?? null;
  const nextEntry = entries[index - 1] ?? null;

  const [html, headings] = await Promise.all([
    renderMarkdownToHtml(current.body),
    Promise.resolve(extractHeadings(current.body)),
  ]);

  return {
    ...current.meta,
    html,
    headings,
    prev: prevEntry
      ? {
          slug: prevEntry.meta.slug,
          title: prevEntry.meta.title,
          pubDate: prevEntry.meta.pubDate,
        }
      : null,
    next: nextEntry
      ? {
          slug: nextEntry.meta.slug,
          title: nextEntry.meta.title,
          pubDate: nextEntry.meta.pubDate,
        }
      : null,
  };
}

function parseNoteEntries() {
  const files = listMarkdownFiles(NOTES_DIR);

  return files
    .map((fileName) => readAndValidateFile(NOTES_DIR, fileName, noteSchema))
    .sort((a, b) => {
      const dateCmp = b.data.pubDate.localeCompare(a.data.pubDate);
      return dateCmp !== 0 ? dateCmp : a.slug.localeCompare(b.slug);
    });
}

/**
 * 为无显式 title 的短动态提炼简洁可读标题（优先取引用句或正文首句前 32 字）
 */
function deriveNoteTitle(plainText: string, quote?: string, pubDate?: string): string {
  const source = (quote || plainText.split(/\n+/)[0] || "").trim();
  if (!source) {
    return pubDate ? `工程短动态 · ${pubDate}` : "工程短动态";
  }
  const firstSentence = source.split(/[。！？；]/)[0]?.trim() || source;
  return firstSentence.length > 34
    ? `${firstSentence.slice(0, 34)}...`
    : firstSentence;
}

/**
 * 获取全部类 X 短动态（按 pubDate 倒序，含编译后 HTML）
 */
export async function getAllNotes(): Promise<NoteItem[]> {
  const parsed = parseNoteEntries();

  return Promise.all(
    parsed.map(async (entry) => ({
      slug: entry.slug,
      pubDate: entry.data.pubDate,
      quote: entry.data.quote,
      tags: entry.data.tags ?? [],
      html: await renderMarkdownToHtml(entry.body),
    }))
  );
}

/**
 * 同步获取短动态轻量摘要列表（供根布局 Cmd+K 索引使用，不含正文 HTML）
 */
export function getAllNoteSummaries(): NoteSummary[] {
  return parseNoteEntries().map((entry) => {
    const plain = stripMarkdown(entry.body);
    const title = deriveNoteTitle(plain, entry.data.quote, entry.data.pubDate);
    const summarySource = entry.data.quote ?? plain.replace(/\n+/g, " ");
    const summary =
      summarySource.length > 96
        ? `${summarySource.slice(0, 96)}...`
        : summarySource;

    return {
      slug: entry.slug,
      title,
      pubDate: entry.data.pubDate,
      summary,
      tags: entry.data.tags ?? [],
    };
  });
}

/**
 * 获取全部作品集元数据（按 order 升序、year 倒序）
 */
export function getAllProjects(): ProjectMeta[] {
  return parseProjectEntries().map((entry) => entry.meta);
}

/**
 * 获取精选作品列表（featured: true，供 /hire 求职页单源复用）
 */
export function getFeaturedProjects(): ProjectMeta[] {
  return getAllProjects().filter((project) => project.featured);
}

/**
 * 按 slug 获取单个作品详情、编译后的复盘 HTML 与目录锚点
 */
export async function getProjectBySlug(
  slug: string
): Promise<ProjectDetail | null> {
  const entry = parseProjectEntries().find((item) => item.meta.slug === slug);
  if (!entry) {
    return null;
  }

  const [html, headings] = await Promise.all([
    renderMarkdownToHtml(entry.body),
    Promise.resolve(extractHeadings(entry.body)),
  ]);

  return {
    ...entry.meta,
    html,
    headings,
  };
}

/**
 * 汇总全部已发布 articles、projects 与 notes，输出供 Cmd+K 检索与 /api/chat RAG 注入的统一文档集
 */
export function getKnowledgeBaseDocs(): KnowledgeBaseDoc[] {
  const articleDocs: KnowledgeBaseDoc[] = parseArticleEntries().map(
    ({ meta, body }) => ({
      id: `article:${meta.slug}`,
      type: "article",
      title: meta.title,
      url: `/articles/${meta.slug}`,
      summary: meta.description,
      tags: meta.tags,
      plainText: stripMarkdown(body),
    })
  );

  const projectDocs: KnowledgeBaseDoc[] = parseProjectEntries().map(
    ({ meta, body }) => ({
      id: `project:${meta.slug}`,
      type: "project",
      title: meta.title,
      url: `/projects/${meta.slug}`,
      summary: `${meta.summary}（${meta.metric}）`,
      tags: [meta.category, ...meta.stack],
      plainText: stripMarkdown(body),
    })
  );

  const noteDocs: KnowledgeBaseDoc[] = parseNoteEntries().map((entry) => {
    const plainBody = stripMarkdown(entry.body);
    const combinedPlain = entry.data.quote
      ? `${entry.data.quote}\n\n${plainBody}`
      : plainBody;
    const title = deriveNoteTitle(plainBody, entry.data.quote, entry.data.pubDate);
    const summaryText = entry.data.quote ?? plainBody.replace(/\n+/g, " ").slice(0, 110);

    return {
      id: `note:${entry.slug}`,
      type: "note",
      title,
      url: `/#note-${entry.slug}`,
      summary: summaryText,
      tags: entry.data.tags ?? [],
      plainText: combinedPlain,
    };
  });

  return [...articleDocs, ...projectDocs, ...noteDocs];
}
