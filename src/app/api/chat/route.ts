import { NextResponse } from "next/server";
import { z } from "zod";
import { siteConfig } from "@/config/site";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import {
  buildRagContext,
  retrieveRelevantChunks,
  type RetrievedChunk,
} from "@/lib/rag";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const historyMessageSchema = z.object({
  role: z.enum(["user", "assistant"]),
  content: z.string().trim().min(1).max(1200),
});

const chatRequestSchema = z.object({
  prompt: z
    .string({ error: "prompt 必须为字符串" })
    .trim()
    .min(1, "请输入有效问题（1–500 字符）")
    .max(500, "问题长度不能超过 500 字符"),
  history: z.array(historyMessageSchema).max(8).optional().default([]),
});

const llmEnvSchema = z.object({
  LLM_API_KEY: z.string().trim().optional(),
  LLM_BASE_URL: z.string().trim().url().optional().or(z.literal("")),
  LLM_MODEL: z.string().trim().optional(),
});

const UPSTREAM_TIMEOUT_MS = 25_000;
const DEFAULT_BASE_URL = "https://api.openai.com/v1";
const DEFAULT_MODEL = "gpt-4o-mini";
/** 单次请求体最大字节上限（16 KB），防止超大 JSON 载荷消耗函数内存与解析耗时 */
const MAX_BODY_BYTES = 16_384;

/**
 * 同源防盗刷校验：
 * 浏览器发起 POST 时会自动携带 Origin；若 Origin 主机名与当前站点不匹配，
 * 则直接拦截第三方网站盗刷 /api/chat 接口，避免白嫖大模型额度。
 */
function isAllowedOrigin(request: Request): boolean {
  const originHeader = request.headers.get("origin");
  if (!originHeader) {
    // 非浏览器客户端（如服务端健康探测或本地 curl）不带 Origin 时放行，交由限流层兜底
    return true;
  }

  let originHost: string;
  try {
    originHost = new URL(originHeader).host.toLowerCase();
  } catch {
    return false;
  }

  const allowedHosts = new Set<string>();
  const forwardedHost = request.headers.get("x-forwarded-host")?.split(",")[0]?.trim();
  const directHost = request.headers.get("host")?.trim();

  if (forwardedHost) allowedHosts.add(forwardedHost.toLowerCase());
  if (directHost) allowedHosts.add(directHost.toLowerCase());

  if (siteConfig.url) {
    try {
      allowedHosts.add(new URL(siteConfig.url).host.toLowerCase());
    } catch {
      // 忽略异常配置的 SITE_URL
    }
  }

  return allowedHosts.has(originHost);
}

export interface ChatSourceFrame {
  index: number;
  docId: string;
  title: string;
  url: string;
  type: "article" | "project" | "note";
}

function encodeSseEvent(event: string, data: unknown): Uint8Array {
  return new TextEncoder().encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
}

function sleepWithAbort(ms: number, signal: AbortSignal): Promise<boolean> {
  if (signal.aborted) return Promise.resolve(false);

  return new Promise((resolve) => {
    const timer = setTimeout(() => {
      signal.removeEventListener("abort", onAbort);
      resolve(true);
    }, ms);

    const onAbort = () => {
      clearTimeout(timer);
      signal.removeEventListener("abort", onAbort);
      resolve(false);
    };

    signal.addEventListener("abort", onAbort, { once: true });
  });
}

function isHireIntentQuery(prompt: string): boolean {
  return /求职|简历|意向|城市|到岗|联系|邮箱|招聘|岗位|技术栈|hire|resume|contact/i.test(
    prompt
  );
}

function buildSystemPrompt(chunks: RetrievedChunk[]): string {
  const contextText = buildRagContext(chunks);

  return [
    `你是「${siteConfig.author.name}」个人技术站的站内 AI 工程问答助手，面向技术面试官与开发者回答关于本站文章、工程作品与求职信息的问题。`,
    "你必须严格遵守以下规则：",
    "1. 仅依据下方提供的站内上下文（[1]、[2]...）与作者公开求职信息回答，严禁编造未出现的项目、数字或经历。",
    "2. 每个关键结论或指标末尾必须用方括号标注对应引用编号（例如 [1] 或 [1][2]），编号必须与上下文完全一致。",
    "3. 若站内上下文未涉及用户提问的内容，必须明确说明「本站暂未收录相关记录」，不要猜测或泛泛而谈。",
    "4. 回答保持工程化、精炼、结构清晰，使用中文回答，严禁使用 Emoji。",
    "",
    "【作者公开求职信息（路径：/hire）】",
    `- 姓名：${siteConfig.author.name}（${siteConfig.author.handle}）`,
    `- 目标岗位：${siteConfig.hire.targetRole}`,
    `- 求职状态：${siteConfig.hire.status}（${siteConfig.hire.availability}）`,
    `- 意向城市：${siteConfig.hire.cities.join(" / ")}`,
    `- 教育背景：${siteConfig.hire.education}`,
    `- 联系邮箱：${siteConfig.author.email}`,
    `- 简介：${siteConfig.author.bio}`,
    "",
    "【站内检索上下文】",
    contextText,
  ].join("\n");
}

function buildFallbackAnswer(prompt: string, chunks: RetrievedChunk[]): string {
  const lines: string[] = [];

  if (isHireIntentQuery(prompt)) {
    lines.push(
      `求职意向概览：${siteConfig.author.name}，目标岗位「${siteConfig.hire.targetRole}」，当前状态 ${siteConfig.hire.status}（${siteConfig.hire.availability}），意向城市 ${siteConfig.hire.cities.join(" / ")}，联系邮箱 ${siteConfig.author.email}（完整简历见 /hire）。`
    );
  }

  if (chunks.length > 0) {
    lines.push("基于站内已索引文档，匹配到以下原文片段（本地检索，非大模型生成）：");
    for (const chunk of chunks) {
      const compact = chunk.snippet
        .replace(/\n+/g, " ")
        .trim()
        .slice(0, 150);
      const ellipsis = chunk.snippet.length > 150 ? "..." : "";
      const kind =
        chunk.type === "article"
          ? "长文"
          : chunk.type === "project"
            ? "作品"
            : "动态";
      lines.push(
        `- ${chunk.title}（${kind}）：${compact}${ellipsis} [${chunk.citationIndex}]`
      );
    }
  } else if (!isHireIntentQuery(prompt)) {
    lines.push(
      "本站暂未收录相关记录。建议尝试检索「Smart Lab Booking Agent」「Nonce 二次确认」「悲观行锁」「ChromaDB」「SSE 流式」「Upstash 限流」或「求职意向」。"
    );
  }

  lines.push(
    "\n说明：当前为本地检索降级模式（服务端未配置 LLM_API_KEY），以上为原文片段摘录而非大模型总结。"
  );

  return lines.join("\n");
}

export async function POST(request: Request) {
  const startedAt = Date.now();

  // 0. 同源防盗刷校验：拦截其他陌生网站跨域调用本站问答接口
  if (!isAllowedOrigin(request)) {
    return NextResponse.json(
      { error: "拒绝跨站调用此接口。" },
      { status: 403, headers: { "Cache-Control": "no-store" } }
    );
  }

  // 0.5 请求体大小前置拦截，防止大载荷攻击
  const contentLengthHeader = request.headers.get("content-length");
  if (contentLengthHeader) {
    const declaredBytes = Number(contentLengthHeader);
    if (Number.isFinite(declaredBytes) && declaredBytes > MAX_BODY_BYTES) {
      return NextResponse.json(
        { error: "请求体过大，单次请求不得超过 16 KB。" },
        { status: 413, headers: { "Cache-Control": "no-store" } }
      );
    }
  }

  // 1. 按 IP 滑动窗口限流（Upstash Redis 优先，异常/未配置自动降级内存限流）
  const rateLimit = await checkRateLimit(getClientIp(request));

  const rateLimitHeaders: Record<string, string> = {
    "X-RateLimit-Limit": String(rateLimit.limit),
    "X-RateLimit-Remaining": String(rateLimit.remaining),
    "X-RateLimit-Reset": String(Math.ceil(rateLimit.reset / 1000)),
    "X-RateLimit-Backend": rateLimit.backend,
  };

  if (!rateLimit.allowed) {
    return NextResponse.json(
      {
        error: `请求过于频繁，请在 ${rateLimit.retryAfter} 秒后重试。`,
        retryAfterSec: rateLimit.retryAfter,
      },
      {
        status: 429,
        headers: {
          ...rateLimitHeaders,
          "Retry-After": String(rateLimit.retryAfter),
          "Cache-Control": "no-store",
        },
      }
    );
  }

  // 2. 请求体实际字节校验 + JSON 解析 + Zod 严格校验
  let rawText: string;
  try {
    rawText = await request.text();
  } catch {
    return NextResponse.json(
      { error: "无法读取请求体。" },
      { status: 400, headers: rateLimitHeaders }
    );
  }

  if (Buffer.byteLength(rawText, "utf8") > MAX_BODY_BYTES) {
    return NextResponse.json(
      { error: "请求体过大，单次请求不得超过 16 KB。" },
      { status: 413, headers: rateLimitHeaders }
    );
  }

  let rawBody: unknown;
  try {
    rawBody = JSON.parse(rawText);
  } catch {
    return NextResponse.json(
      { error: "请求体必须是合法的 JSON 对象。" },
      { status: 400, headers: rateLimitHeaders }
    );
  }

  const parsed = chatRequestSchema.safeParse(rawBody);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    return NextResponse.json(
      {
        error: firstIssue?.message ?? "请求参数校验失败。",
        issues: parsed.error.issues.map((issue) => ({
          path: issue.path.join("."),
          message: issue.message,
        })),
      },
      { status: 400, headers: rateLimitHeaders }
    );
  }

  const { prompt, history } = parsed.data;
  const trimmedHistory = history.slice(-8);

  // 3. 站内切片检索与引用来源组装
  const retrievedChunks = retrieveRelevantChunks(prompt, 4);
  const sources: ChatSourceFrame[] = retrievedChunks.map((chunk) => ({
    index: chunk.citationIndex,
    docId: chunk.docId,
    title: chunk.title,
    url: chunk.url,
    type: chunk.type,
  }));

  // 4. 读取服务端环境变量（绝不泄露至客户端）
  const envParsed = llmEnvSchema.safeParse({
    LLM_API_KEY: process.env.LLM_API_KEY,
    LLM_BASE_URL: process.env.LLM_BASE_URL,
    LLM_MODEL: process.env.LLM_MODEL,
  });

  const apiKey = envParsed.success ? envParsed.data.LLM_API_KEY : undefined;
  const baseUrl =
    (envParsed.success && envParsed.data.LLM_BASE_URL) || DEFAULT_BASE_URL;
  const model =
    (envParsed.success && envParsed.data.LLM_MODEL) || DEFAULT_MODEL;
  const isLiveMode = Boolean(apiKey && apiKey.length > 0);

  const sseHeaders: Record<string, string> = {
    ...rateLimitHeaders,
    "Content-Type": "text/event-stream; charset=utf-8",
    "Cache-Control": "no-cache, no-transform",
    Connection: "keep-alive",
    "X-Accel-Buffering": "no",
  };

  // 5. 构建统一 SSE 响应流
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      let closed = false;
      const safeEnqueue = (chunk: Uint8Array) => {
        if (closed) return;
        try {
          controller.enqueue(chunk);
        } catch {
          closed = true;
        }
      };

      const safeClose = () => {
        if (closed) return;
        closed = true;
        try {
          controller.close();
        } catch {
          // 忽略下游已断开时的重复关闭
        }
      };

      // 建立流后第一时间下发来源帧，前端可在首字到达前渲染引用列表
      safeEnqueue(encodeSseEvent("sources", sources));

      // 分支 A：Live 模式（OpenAI 兼容 SSE 上游转发）
      if (isLiveMode && apiKey) {
        const timeoutSignal = AbortSignal.timeout(UPSTREAM_TIMEOUT_MS);
        const combinedSignal = AbortSignal.any([request.signal, timeoutSignal]);
        const endpoint = `${baseUrl.replace(/\/+$/, "")}/chat/completions`;

        let reader: ReadableStreamDefaultReader<Uint8Array> | null = null;
        const onAbort = () => {
          if (reader) {
            void reader.cancel();
          }
          safeClose();
        };
        request.signal.addEventListener("abort", onAbort, { once: true });

        try {
          const upstream = await fetch(endpoint, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${apiKey}`,
            },
            body: JSON.stringify({
              model,
              stream: true,
              temperature: 0.2,
              messages: [
                { role: "system", content: buildSystemPrompt(retrievedChunks) },
                ...trimmedHistory,
                { role: "user", content: prompt },
              ],
            }),
            signal: combinedSignal,
          });

          if (!upstream.ok || !upstream.body) {
            safeEnqueue(
              encodeSseEvent("error", {
                message: `上游大模型接口返回 HTTP ${upstream.status}，请检查模型配置或稍后重试。`,
              })
            );
            safeClose();
            return;
          }

          reader = upstream.body.getReader();
          const decoder = new TextDecoder();
          let buffer = "";

          while (!combinedSignal.aborted && !closed) {
            const { done, value } = await reader.read();
            if (done) break;

            buffer += decoder.decode(value, { stream: true });
            const lines = buffer.split("\n");
            buffer = lines.pop() ?? "";

            for (const rawLine of lines) {
              const line = rawLine.trim();
              if (!line.startsWith("data:")) continue;
              const payload = line.slice(5).trim();
              if (payload === "[DONE]") {
                safeEnqueue(
                  encodeSseEvent("done", {
                    mode: "live" as const,
                    latencyMs: Date.now() - startedAt,
                    model,
                  })
                );
                safeClose();
                return;
              }

              try {
                const json = JSON.parse(payload) as {
                  choices?: Array<{ delta?: { content?: string | null } }>;
                };
                const delta = json.choices?.[0]?.delta?.content;
                if (delta) {
                  safeEnqueue(encodeSseEvent("delta", { text: delta }));
                }
              } catch {
                // 忽略心跳或非 JSON 注释帧
              }
            }
          }

          if (!request.signal.aborted && !closed) {
            if (timeoutSignal.aborted) {
              safeEnqueue(
                encodeSseEvent("error", {
                  message: "上游模型响应超时（25s），请稍后重试。",
                })
              );
            } else {
              safeEnqueue(
                encodeSseEvent("done", {
                  mode: "live" as const,
                  latencyMs: Date.now() - startedAt,
                  model,
                })
              );
            }
          }
        } catch (error) {
          if (!request.signal.aborted && !closed) {
            const msg = timeoutSignal.aborted
              ? "上游模型响应超时（25s），请稍后重试。"
              : error instanceof Error
                ? `模型服务连接异常：${error.message}`
                : "上游模型服务发生未知异常。";
            safeEnqueue(encodeSseEvent("error", { message: msg }));
          }
        } finally {
          request.signal.removeEventListener("abort", onAbort);
          if (reader) {
            try {
              reader.releaseLock();
            } catch {
              // 忽略已释放的 reader
            }
          }
          safeClose();
        }
        return;
      }

      // 分支 B：Fallback 本地检索降级模式（未配置 LLM_API_KEY）
      const fallbackText = buildFallbackAnswer(prompt, retrievedChunks);
      const onFallbackAbort = () => safeClose();
      request.signal.addEventListener("abort", onFallbackAbort, { once: true });

      try {
        const chunks = fallbackText.match(/.{1,16}|\n/g) ?? [fallbackText];
        for (const piece of chunks) {
          if (request.signal.aborted || closed) {
            safeClose();
            return;
          }
          safeEnqueue(encodeSseEvent("delta", { text: piece }));
          const ok = await sleepWithAbort(24, request.signal);
          if (!ok) {
            safeClose();
            return;
          }
        }

        if (!request.signal.aborted && !closed) {
          safeEnqueue(
            encodeSseEvent("done", {
              mode: "fallback" as const,
              latencyMs: Date.now() - startedAt,
              model: "local-rag-fallback",
            })
          );
        }
      } finally {
        request.signal.removeEventListener("abort", onFallbackAbort);
        safeClose();
      }
    },
  });

  return new Response(stream, {
    status: 200,
    headers: sseHeaders,
  });
}
