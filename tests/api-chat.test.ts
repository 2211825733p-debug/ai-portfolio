import assert from "node:assert/strict";
import test from "node:test";
import { POST as chatPost } from "@/app/api/chat/route";
import { GET as healthGet } from "@/app/api/health/route";
import { getKnowledgeBaseDocs } from "@/lib/content";

interface ParsedSseFrame {
  event: string;
  data: unknown;
}

function parseSsePayload(raw: string): ParsedSseFrame[] {
  return raw
    .replace(/\r\n/g, "\n")
    .split("\n\n")
    .map((block) => block.trim())
    .filter(Boolean)
    .map((block) => {
      let event = "message";
      const dataLines: string[] = [];
      for (const line of block.split("\n")) {
        if (line.startsWith("event:")) event = line.slice(6).trim();
        else if (line.startsWith("data:")) dataLines.push(line.slice(5).trim());
      }
      return {
        event,
        data: JSON.parse(dataLines.join("\n")) as unknown,
      };
    });
}

test("GET /api/health 返回 200 及完整运行状态与全部已索引文档数", async () => {
  const response = await healthGet();
  assert.equal(response.status, 200);

  const body = (await response.json()) as {
    status: string;
    mode: string;
    rateLimit: string;
    indexedDocs: number;
  };
  assert.equal(body.status, "ok");
  assert.equal(body.mode, "fallback");
  assert.equal(body.rateLimit, "memory");
  assert.equal(body.indexedDocs, getKnowledgeBaseDocs().length);
  assert.ok(body.indexedDocs >= 8);
});

test("POST /api/chat 拦截跨站 Origin 返回 403", async () => {
  const req = new Request("http://localhost:3000/api/chat", {
    method: "POST",
    headers: {
      host: "localhost:3000",
      origin: "https://evil.example",
      "content-type": "application/json",
    },
    body: JSON.stringify({ prompt: "hello" }),
  });

  const res = await chatPost(req);
  assert.equal(res.status, 403);
});

test("POST /api/chat 拦截超大载荷（>16KB）返回 413", async () => {
  const hugeBody = JSON.stringify({ prompt: "a".repeat(20_000) });
  const req = new Request("http://localhost:3000/api/chat", {
    method: "POST",
    headers: {
      host: "localhost:3000",
      origin: "http://localhost:3000",
      "x-forwarded-for": "198.51.100.41",
      "content-type": "application/json",
    },
    body: hugeBody,
  });

  const res = await chatPost(req);
  assert.equal(res.status, 413);
});

test("POST /api/chat 校验空载荷返回 400 及 Zod 错误明细", async () => {
  const req = new Request("http://localhost:3000/api/chat", {
    method: "POST",
    headers: {
      host: "localhost:3000",
      origin: "http://localhost:3000",
      "x-forwarded-for": "198.51.100.40",
      "content-type": "application/json",
    },
    body: JSON.stringify({}),
  });

  const res = await chatPost(req);
  assert.equal(res.status, 400);
  const body = (await res.json()) as { error: string; issues?: unknown[] };
  assert.ok(body.error.length > 0);
  assert.ok(Array.isArray(body.issues) && body.issues.length > 0);
});

test("POST /api/chat 正常流式返回 sources -> delta -> done 帧序且 docId 去重", async () => {
  const req = new Request("http://localhost:3000/api/chat", {
    method: "POST",
    headers: {
      host: "localhost:3000",
      origin: "http://localhost:3000",
      "x-forwarded-for": "198.51.100.20",
      "content-type": "application/json",
    },
    body: JSON.stringify({ prompt: "介绍一下限流与 Nonce 二次确认门控" }),
  });

  const res = await chatPost(req);
  assert.equal(res.status, 200);
  assert.equal(
    res.headers.get("content-type"),
    "text/event-stream; charset=utf-8"
  );
  assert.equal(res.headers.get("x-ratelimit-backend"), "memory");
  assert.equal(res.headers.get("x-ratelimit-limit"), "12");

  const rawText = await res.text();
  const frames = parseSsePayload(rawText);

  assert.ok(frames.length >= 3);
  assert.equal(frames[0]?.event, "sources");
  assert.equal(frames.at(-1)?.event, "done");

  const sources = frames[0]?.data as Array<{ docId: string; index: number }>;
  assert.ok(Array.isArray(sources) && sources.length >= 1);
  assert.equal(
    new Set(sources.map((s) => s.docId)).size,
    sources.length,
    "SSE sources 帧中出现重复 docId"
  );

  const deltaFrames = frames.filter((f) => f.event === "delta");
  assert.ok(deltaFrames.length >= 1);

  const donePayload = frames.at(-1)?.data as { mode: string; latencyMs: number };
  assert.equal(donePayload.mode, "fallback");
  assert.equal(typeof donePayload.latencyMs, "number");
});
