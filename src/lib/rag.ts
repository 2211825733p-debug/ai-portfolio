import { getKnowledgeBaseDocs, type KnowledgeBaseDoc } from "./content";

export interface RagChunk {
  docId: string;
  title: string;
  url: string;
  type: "article" | "project" | "note";
  tags: string[];
  snippet: string;
}

export interface RetrievedChunk extends RagChunk {
  /** 1..N 稳定引用编号 */
  citationIndex: number;
  score: number;
}

const MIN_CHUNK_CHARS = 350;
const MAX_CHUNK_CHARS = 500;
/** 每个文档在 Top-K 引用中仅保留得分最高的 1 条切片，避免 sources 出现重复文档标题 */
const MAX_CHUNKS_PER_DOC = 1;

const CJK_STOP_BIGRAMS = new Set([
  "一下",
  "什么",
  "如何",
  "怎么",
  "可以",
  "介绍",
  "总结",
  "查看",
  "你的",
  "这个",
  "那个",
  "关于",
  "有哪些",
  "请问",
]);

const EN_STOP_WORDS = new Set([
  "the",
  "and",
  "for",
  "with",
  "from",
  "that",
  "this",
  "what",
  "how",
  "your",
  "are",
  "you",
]);

let cachedChunks: RagChunk[] | null = null;
let cachedDocCount: number | null = null;

/**
 * 将单段超长文本按中英文句末标点切分为不超过 MAX_CHUNK_CHARS 的子段
 */
function splitOversizedParagraph(paragraph: string): string[] {
  if (paragraph.length <= MAX_CHUNK_CHARS) {
    return [paragraph];
  }

  const sentences = paragraph
    .split(/(?<=[。！？；.!?;])\s*/)
    .map((s) => s.trim())
    .filter(Boolean);

  if (sentences.length <= 1) {
    const pieces: string[] = [];
    for (let i = 0; i < paragraph.length; i += MAX_CHUNK_CHARS) {
      pieces.push(paragraph.slice(i, i + MAX_CHUNK_CHARS).trim());
    }
    return pieces.filter(Boolean);
  }

  const parts: string[] = [];
  let buffer = "";

  for (const sentence of sentences) {
    if (!buffer) {
      buffer = sentence;
      continue;
    }
    if (buffer.length + sentence.length + 1 <= MAX_CHUNK_CHARS) {
      buffer = `${buffer} ${sentence}`;
    } else {
      parts.push(buffer);
      buffer = sentence;
    }
  }

  if (buffer) {
    parts.push(buffer);
  }

  return parts;
}

/**
 * 将文档按段落合并/切分为约 350–500 字的语义切片
 */
function chunkDocument(doc: KnowledgeBaseDoc): RagChunk[] {
  const fullText = `${doc.summary}\n\n${doc.plainText}`.trim();
  const rawParagraphs = fullText
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean)
    .flatMap(splitOversizedParagraph);

  if (rawParagraphs.length === 0) {
    return [];
  }

  const snippets: string[] = [];
  let current = "";

  for (const para of rawParagraphs) {
    if (!current) {
      current = para;
      continue;
    }

    const combinedLen = current.length + para.length + 1;
    if (combinedLen <= MAX_CHUNK_CHARS) {
      current = `${current}\n${para}`;
    } else if (current.length < MIN_CHUNK_CHARS && combinedLen <= MAX_CHUNK_CHARS + 90) {
      current = `${current}\n${para}`;
      snippets.push(current);
      current = "";
    } else {
      snippets.push(current);
      current = para;
    }
  }

  if (current) {
    if (snippets.length > 0 && current.length < 140) {
      const lastIndex = snippets.length - 1;
      if (snippets[lastIndex].length + current.length + 1 <= MAX_CHUNK_CHARS + 120) {
        snippets[lastIndex] = `${snippets[lastIndex]}\n${current}`;
      } else {
        snippets.push(current);
      }
    } else {
      snippets.push(current);
    }
  }

  return snippets.map((snippet) => ({
    docId: doc.id,
    title: doc.title,
    url: doc.url,
    type: doc.type,
    tags: doc.tags,
    snippet,
  }));
}

/**
 * 获取进程内缓存的全站语义切片
 */
export function getAllRagChunks(): RagChunk[] {
  if (!cachedChunks) {
    const docs = getKnowledgeBaseDocs();
    cachedDocCount = docs.length;
    cachedChunks = docs.flatMap(chunkDocument);
  }
  return cachedChunks;
}

/**
 * 获取已索引站内文档总数（articles + projects）
 */
export function getIndexedDocCount(): number {
  if (cachedDocCount === null) {
    getAllRagChunks();
  }
  return cachedDocCount ?? 0;
}

/**
 * 中英混合分词：英文/数字词元 + 中文字符二元组（bigram）
 */
function tokenizeQuery(query: string): {
  enTokens: string[];
  cjkBigrams: string[];
  normalized: string;
} {
  const normalized = query.trim().toLowerCase();
  const enSet = new Set<string>();
  const cjkSet = new Set<string>();

  const enMatches = normalized.match(/[a-z0-9][a-z0-9._+-]*/g) ?? [];
  for (const raw of enMatches) {
    if (raw.length >= 2 && !EN_STOP_WORDS.has(raw)) {
      enSet.add(raw);
    }
    const subParts = raw.split(/[._+-]+/).filter((part) => part.length >= 2);
    for (const part of subParts) {
      if (!EN_STOP_WORDS.has(part)) {
        enSet.add(part);
      }
    }
  }

  const cjkRuns = normalized.match(/[\u4e00-\u9fff]+/g) ?? [];
  for (const run of cjkRuns) {
    if (run.length === 1) {
      cjkSet.add(run);
      continue;
    }
    for (let i = 0; i < run.length - 1; i += 1) {
      const bigram = run.slice(i, i + 2);
      if (!CJK_STOP_BIGRAMS.has(bigram)) {
        cjkSet.add(bigram);
      }
    }
  }

  return {
    enTokens: Array.from(enSet),
    cjkBigrams: Array.from(cjkSet),
    normalized,
  };
}

function countOccurrences(haystack: string, needle: string): number {
  if (!needle) return 0;
  let count = 0;
  let index = haystack.indexOf(needle);
  while (index !== -1) {
    count += 1;
    index = haystack.indexOf(needle, index + needle.length);
    if (count >= 6) break;
  }
  return count;
}

/**
 * 对站内切片执行中英混合打分检索（综合正文匹配、标题加权、标签加权与单文档上限去重）
 */
export function retrieveRelevantChunks(
  query: string,
  topK = 4
): RetrievedChunk[] {
  const chunks = getAllRagChunks();
  if (chunks.length === 0 || !query.trim()) {
    return [];
  }

  const { enTokens, cjkBigrams, normalized } = tokenizeQuery(query);
  const allTerms = [...enTokens, ...cjkBigrams];

  const scored = chunks.map((chunk) => {
    const titleLower = chunk.title.toLowerCase();
    const tagsLower = chunk.tags.join(" ").toLowerCase();
    const bodyLower = chunk.snippet.toLowerCase();

    let score = 0;

    // 完整短语直命加分
    if (normalized.length >= 2) {
      if (titleLower.includes(normalized)) score += 10;
      if (tagsLower.includes(normalized)) score += 7;
      if (bodyLower.includes(normalized)) score += 5;
    }

    // 英文技术词元通常区分度更高，给予更高权重
    for (const token of enTokens) {
      const titleHits = countOccurrences(titleLower, token);
      const tagHits = countOccurrences(tagsLower, token);
      const bodyHits = countOccurrences(bodyLower, token);

      if (titleHits > 0) score += 4.5 + Math.min(titleHits - 1, 2) * 1.2;
      if (tagHits > 0) score += 3.8;
      if (bodyHits > 0) score += 2.0 + Math.log1p(bodyHits);
    }

    // 中文二元组匹配与标题/标签加权
    for (const bigram of cjkBigrams) {
      const titleHits = countOccurrences(titleLower, bigram);
      const tagHits = countOccurrences(tagsLower, bigram);
      const bodyHits = countOccurrences(bodyLower, bigram);

      if (titleHits > 0) score += 3.2;
      if (tagHits > 0) score += 2.6;
      if (bodyHits > 0) score += 1.2 + Math.log1p(bodyHits) * 0.7;
    }

    // 多词元覆盖奖励，避免单热词刷榜
    if (allTerms.length > 1) {
      const matchedTerms = allTerms.filter(
        (term) =>
          titleLower.includes(term) ||
          tagsLower.includes(term) ||
          bodyLower.includes(term)
      ).length;
      score += (matchedTerms / allTerms.length) * 3.0;
    }

    return { chunk, score };
  });

  scored.sort((a, b) => b.score - a.score);

  const selected: Array<{ chunk: RagChunk; score: number }> = [];
  const docCounts = new Map<string, number>();

  for (const item of scored) {
    if (item.score <= 0) break;
    const count = docCounts.get(item.chunk.docId) ?? 0;
    if (count >= MAX_CHUNKS_PER_DOC) continue;

    selected.push(item);
    docCounts.set(item.chunk.docId, count + 1);

    if (selected.length >= topK) break;
  }

  return selected.map((item, idx) => ({
    ...item.chunk,
    citationIndex: idx + 1,
    score: Number(item.score.toFixed(2)),
  }));
}

/**
 * 将命中片段格式化为带 [1]、[2] 稳定编号的结构化上下文，供 LLM 或降级模式使用
 */
export function buildRagContext(chunks: RetrievedChunk[]): string {
  if (chunks.length === 0) {
    return "（未检索到与问题直接相关的站内文档片段）";
  }

  return chunks
    .map((chunk) => {
      const typeLabel =
        chunk.type === "article"
          ? "技术长文"
          : chunk.type === "project"
            ? "工程作品"
            : "工程短动态";
      return [
        `[${chunk.citationIndex}] 标题：${chunk.title}`,
        `类型：${typeLabel} | 路径：${chunk.url} | 标签：${chunk.tags.join(", ")}`,
        `内容：${chunk.snippet}`,
      ].join("\n");
    })
    .join("\n\n---\n\n");
}
