import assert from "node:assert/strict";
import test from "node:test";
import {
  getAllArticles,
  getAllNoteSummaries,
  getAllProjects,
  getKnowledgeBaseDocs,
} from "@/lib/content";
import { extractHeadings } from "@/lib/markdown";
import { retrieveRelevantChunks } from "@/lib/rag";

test("知识库汇总包含全部已发布 articles、projects 与 notes", () => {
  const articles = getAllArticles();
  const projects = getAllProjects();
  const notes = getAllNoteSummaries();
  const docs = getKnowledgeBaseDocs();

  assert.equal(docs.length, articles.length + projects.length + notes.length);
  assert.ok(docs.some((doc) => doc.type === "article"));
  assert.ok(docs.some((doc) => doc.type === "project"));
  assert.ok(docs.some((doc) => doc.type === "note"));

  // 验证短动态 URL 指向首页锚点，便于点击后直达动态 Tab
  for (const noteDoc of docs.filter((d) => d.type === "note")) {
    assert.ok(noteDoc.url.startsWith("/#note-"));
  }
});

test("RAG 检索严格按 docId 去重且稳定分配 1..N 引用编号", () => {
  const chunks = retrieveRelevantChunks("Upstash 限流 Nonce 二次确认 SSE", 4);

  assert.ok(chunks.length >= 2);
  const uniqueDocIds = new Set(chunks.map((c) => c.docId));
  assert.equal(uniqueDocIds.size, chunks.length, "存在重复 docId 引用");

  chunks.forEach((chunk, index) => {
    assert.equal(chunk.citationIndex, index + 1);
    assert.ok(chunk.score > 0);
  });
});

test("extractHeadings 跳过围栏代码块内部井号注释且只提取 h2/h3", () => {
  const md = [
    "# 一级标题不应提取",
    "## 1. 核心架构",
    "```python",
    "## 代码块内的假标题",
    "### 代码块内的假子标题",
    "```",
    "### 1.1 限流策略",
  ].join("\n");

  const headings = extractHeadings(md);
  assert.equal(headings.length, 2);
  assert.equal(headings[0]?.depth, 2);
  assert.equal(headings[0]?.text, "1. 核心架构");
  assert.equal(headings[1]?.depth, 3);
  assert.equal(headings[1]?.text, "1.1 限流策略");
});
