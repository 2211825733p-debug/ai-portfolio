import rehypeShiki from "@shikijs/rehype";
import GithubSlugger from "github-slugger";
import rehypeSlug from "rehype-slug";
import rehypeStringify from "rehype-stringify";
import remarkGfm from "remark-gfm";
import remarkParse from "remark-parse";
import remarkRehype from "remark-rehype";
import { unified } from "unified";

export interface MarkdownHeading {
  depth: 2 | 3;
  id: string;
  text: string;
}

/**
 * 复用单一 unified + Shiki 处理器实例，避免在 SSG/开发期间重复初始化高亮引擎
 */
function createMarkdownProcessor() {
  return unified()
    .use(remarkParse)
    .use(remarkGfm)
    .use(remarkRehype)
    .use(rehypeSlug)
    .use(rehypeShiki, {
      themes: {
        light: "github-light",
        dark: "github-dark-default",
      },
      defaultColor: "light",
      defaultLanguage: "text",
      fallbackLanguage: "text",
      addLanguageClass: true,
      transformers: [
        {
          name: "inject-data-language",
          pre(node) {
            const lang = this.options.lang;
            if (lang) {
              node.properties["data-language"] = lang;
            }
          },
        },
      ],
    })
    .use(rehypeStringify);
}

let cachedProcessor: ReturnType<typeof createMarkdownProcessor> | null = null;

function getMarkdownProcessor() {
  if (!cachedProcessor) {
    cachedProcessor = createMarkdownProcessor();
  }
  return cachedProcessor;
}

/**
 * 将 Markdown 源码编译为带双主题 Shiki 代码高亮与标题锚点的 HTML 字符串
 */
export async function renderMarkdownToHtml(markdown: string): Promise<string> {
  const file = await getMarkdownProcessor().process(markdown);
  return String(file);
}

/**
 * 清理标题中的行内 Markdown 语法，使其与 rehype-slug 提取的纯文本完全一致
 */
function cleanHeadingText(raw: string): string {
  return raw
    .replace(/\s+#+\s*$/, "")
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/(\*\*|__)(.*?)\1/g, "$2")
    .replace(/(\*|_)(.*?)\1/g, "$2")
    .replace(/~~(.*?)~~/g, "$1")
    .replace(/<[^>]+>/g, "")
    .replace(/\\([\\`*_{}[\]()#+\-.!])/g, "$1")
    .trim();
}

/**
 * 提取正文中的 h2 与 h3 标题目录（自动跳过围栏代码块内部）
 * 使用 github-slugger 生成与 rehype-slug 完全一致的锚点 ID
 */
export function extractHeadings(markdown: string): MarkdownHeading[] {
  const headings: MarkdownHeading[] = [];
  const slugger = new GithubSlugger();
  const lines = markdown.split(/\r?\n/);

  let activeFenceChar: "`" | "~" | null = null;
  let activeFenceLen = 0;

  for (const line of lines) {
    const fenceMatch = line.match(/^\s{0,3}(`{3,}|~{3,})/);
    if (fenceMatch) {
      const marker = fenceMatch[1];
      const char = marker[0] as "`" | "~";
      if (!activeFenceChar) {
        activeFenceChar = char;
        activeFenceLen = marker.length;
      } else if (
        char === activeFenceChar &&
        marker.length >= activeFenceLen &&
        /^\s*$/.test(line.slice(line.indexOf(marker) + marker.length))
      ) {
        activeFenceChar = null;
        activeFenceLen = 0;
      }
      continue;
    }

    if (activeFenceChar) {
      continue;
    }

    const headingMatch = line.match(/^\s{0,3}(#{2,3})\s+(.+?)\s*$/);
    if (!headingMatch) {
      continue;
    }

    const depth = headingMatch[1].length as 2 | 3;
    const text = cleanHeadingText(headingMatch[2]);
    if (!text) {
      continue;
    }

    headings.push({
      depth,
      id: slugger.slug(text),
      text,
    });
  }

  return headings;
}

/**
 * 去除 Markdown 语法符号、代码块围栏与链接格式，输出适合站内检索与 RAG 切片的干净纯文本
 */
export function stripMarkdown(markdown: string): string {
  return (
    markdown
      // 去除可能残留的 frontmatter 区块
      .replace(/^---[\s\S]*?---\s*/, "")
      // 仅剥离围栏标记行，保留代码内关键标识符以便检索
      .replace(/^\s{0,3}(?:`{3,}|~{3,})[^\n]*$/gm, "")
      // 去除表格分隔线行
      .replace(/^\s*\|?(?:\s*:?-{3,}:?\s*\|)+\s*:?-{3,}:?\s*\|?\s*$/gm, "")
      // 表格竖线替换为空格
      .replace(/\|/g, " ")
      // 图片保留 alt，链接保留文案
      .replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1")
      .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
      // 去除行内代码反引号
      .replace(/`([^`]+)`/g, "$1")
      // 去除标题、引用与列表前缀
      .replace(/^\s{0,3}#{1,6}\s+/gm, "")
      .replace(/^\s{0,3}>\s?/gm, "")
      .replace(/^\s*(?:[-*+]|\d+\.)\s+/gm, "")
      // 去除强调、删除线与水平分隔线
      .replace(/(\*\*|__)(.*?)\1/g, "$2")
      .replace(/(\*|_)(.*?)\1/g, "$2")
      .replace(/~~(.*?)~~/g, "$1")
      .replace(/^\s{0,3}(?:[-*_]\s*){3,}$/gm, "")
      // 去除 HTML 标签与转义符
      .replace(/<[^>]+>/g, " ")
      .replace(/\\([\\`*_{}[\]()#+\-.!])/g, "$1")
      // 保留段落边界（双换行），合并段内多余空白，便于 RAG 按段落切片
      .replace(/\r\n/g, "\n")
      .split(/\n{2,}/)
      .map((para) => para.replace(/\n+/g, " ").replace(/\s{2,}/g, " ").trim())
      .filter(Boolean)
      .join("\n\n")
  );
}

/**
 * 结合中文字符数（约 300 字/分钟）与英文词数（约 220 词/分钟）估算阅读时长
 */
export function estimateReadingTime(markdown: string): string {
  const plainText = stripMarkdown(markdown);
  const cjkMatches = plainText.match(/[\u4e00-\u9fff\u3400-\u4dbf]/g);
  const cjkCount = cjkMatches ? cjkMatches.length : 0;

  const nonCjkText = plainText.replace(/[\u4e00-\u9fff\u3400-\u4dbf]/g, " ");
  const englishWords = nonCjkText
    .split(/\s+/)
    .filter((token) => /[A-Za-z0-9]/.test(token)).length;

  const minutes = Math.max(
    1,
    Math.ceil(cjkCount / 300 + englishWords / 220)
  );

  return `${minutes} 分钟`;
}
