import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";

/**
 * 分布式限流 + 本地/故障自动降级模块
 * - 生产优先：配置 UPSTASH_REDIS_REST_URL 与 UPSTASH_REDIS_REST_TOKEN 时，
 *   使用 Upstash Redis REST 滑动窗口 + ephemeralCache 本地拦截热流量。
 * - 双层降级：未配置环境变量，或运行时 Upstash 网络异常/超时，均自动无感回退至
 *   进程内滑动窗口限流（含过期条目清理），确保 /api/chat 不会因限流层故障返回 500。
 */

export const RATE_LIMIT_MAX_REQUESTS = 12;
export const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_WINDOW_DURATION = "1 m" as const;
const RATE_LIMIT_PREFIX = "site:ratelimit:chat";

const MAX_TRACKED_KEYS = 2_000;
const MAX_IDENTIFIER_LENGTH = 64;

export type RateLimitBackend = "upstash" | "memory";

export interface RateLimitResult {
  allowed: boolean;
  limit: number;
  remaining: number;
  /** 窗口重置时间戳（Unix 毫秒，与 @upstash/ratelimit 的 reset 单位保持一致） */
  reset: number;
  /** 距窗口重置的向上取整秒数（至少为 1） */
  retryAfter: number;
  backend: RateLimitBackend;
}

/** 进程内滑动窗口存储：key -> 请求时间戳数组（Unix 毫秒） */
const memoryStore = new Map<string, number[]>();

/** 模块级 Upstash Ratelimit 单例与本地热请求缓存 */
let upstashRatelimitSingleton: Ratelimit | null = null;
const ephemeralCache = new Map<string, number>();

/**
 * 读取 Upstash Redis REST 配置：
 * 优先读取 UPSTASH_REDIS_REST_URL / UPSTASH_REDIS_REST_TOKEN；
 * 同时兼容 Vercel Storage Marketplace 创建 Upstash 时默认注入的 KV_REST_API_URL / KV_REST_API_TOKEN。
 */
function getUpstashConfig(): { url: string; token: string } | null {
  const url =
    process.env.UPSTASH_REDIS_REST_URL?.trim() ||
    process.env.KV_REST_API_URL?.trim();
  const token =
    process.env.UPSTASH_REDIS_REST_TOKEN?.trim() ||
    process.env.KV_REST_API_TOKEN?.trim();
  if (!url || !token) {
    return null;
  }
  return { url, token };
}

function getOrCreateUpstashRatelimit(): Ratelimit | null {
  const config = getUpstashConfig();
  if (!config) {
    return null;
  }

  if (!upstashRatelimitSingleton) {
    const redis = new Redis({
      url: config.url,
      token: config.token,
    });

    upstashRatelimitSingleton = new Ratelimit({
      redis,
      limiter: Ratelimit.slidingWindow(
        RATE_LIMIT_MAX_REQUESTS,
        RATE_LIMIT_WINDOW_DURATION
      ),
      prefix: RATE_LIMIT_PREFIX,
      ephemeralCache,
    });
  }

  return upstashRatelimitSingleton;
}

/**
 * 清洗客户端标识，限制长度与字符集，防止异常 header 污染 Redis key
 */
function sanitizeIdentifier(raw: string): string {
  const cleaned = raw
    .trim()
    .replace(/[^0-9a-fA-F.:_-]/g, "")
    .slice(0, MAX_IDENTIFIER_LENGTH);
  return cleaned || "anonymous";
}

function pruneStaleMemoryKeys(now: number) {
  if (memoryStore.size <= MAX_TRACKED_KEYS) {
    return;
  }

  const cutoff = now - RATE_LIMIT_WINDOW_MS;
  for (const [key, timestamps] of memoryStore.entries()) {
    const active = timestamps.filter((ts) => ts > cutoff);
    if (active.length === 0) {
      memoryStore.delete(key);
    } else {
      memoryStore.set(key, active);
    }
  }
}

function checkMemoryRateLimit(safeKey: string): RateLimitResult {
  const now = Date.now();
  const windowStart = now - RATE_LIMIT_WINDOW_MS;

  pruneStaleMemoryKeys(now);

  const history = memoryStore.get(safeKey) ?? [];
  const activeTimestamps = history.filter((ts) => ts > windowStart);

  if (activeTimestamps.length >= RATE_LIMIT_MAX_REQUESTS) {
    const oldest = activeTimestamps[0] ?? now;
    const reset = oldest + RATE_LIMIT_WINDOW_MS;
    const retryAfter = Math.max(1, Math.ceil((reset - now) / 1000));

    memoryStore.set(safeKey, activeTimestamps);

    return {
      allowed: false,
      limit: RATE_LIMIT_MAX_REQUESTS,
      remaining: 0,
      reset,
      retryAfter,
      backend: "memory",
    };
  }

  activeTimestamps.push(now);
  memoryStore.set(safeKey, activeTimestamps);

  const oldest = activeTimestamps[0] ?? now;
  const reset = oldest + RATE_LIMIT_WINDOW_MS;
  const retryAfter = Math.max(1, Math.ceil((reset - now) / 1000));

  return {
    allowed: true,
    limit: RATE_LIMIT_MAX_REQUESTS,
    remaining: Math.max(0, RATE_LIMIT_MAX_REQUESTS - activeTimestamps.length),
    reset,
    retryAfter,
    backend: "memory",
  };
}

/**
 * 提取并清洗客户端 IP：优先 x-forwarded-for 首个有效值，其次 x-real-ip，缺失回退为 "anonymous"
 */
export function getClientIp(request: Request): string {
  const forwardedFor = request.headers.get("x-forwarded-for");
  if (forwardedFor) {
    for (const part of forwardedFor.split(",")) {
      const candidate = sanitizeIdentifier(part);
      if (candidate !== "anonymous") {
        return candidate;
      }
    }
  }

  const realIp = request.headers.get("x-real-ip");
  if (realIp) {
    const candidate = sanitizeIdentifier(realIp);
    if (candidate !== "anonymous") {
      return candidate;
    }
  }

  return "anonymous";
}

/**
 * 返回当前配置启用的限流后端类型（绝不泄露任何 URL 或密钥）
 */
export function getRateLimitBackend(): RateLimitBackend {
  return getUpstashConfig() ? "upstash" : "memory";
}

/**
 * 执行异步滑动窗口限流检查（Upstash Redis 优先，配置缺失或运行异常自动降级至内存限流）
 */
export async function checkRateLimit(
  identifier: string
): Promise<RateLimitResult> {
  const safeKey = sanitizeIdentifier(identifier);
  const ratelimit = getOrCreateUpstashRatelimit();

  if (!ratelimit) {
    return checkMemoryRateLimit(safeKey);
  }

  try {
    const result = await ratelimit.limit(safeKey);
    const now = Date.now();
    const reset =
      typeof result.reset === "number" && Number.isFinite(result.reset)
        ? result.reset
        : now + RATE_LIMIT_WINDOW_MS;
    const retryAfter = Math.max(1, Math.ceil((reset - now) / 1000));

    return {
      allowed: result.success,
      limit: result.limit,
      remaining: Math.max(0, result.remaining),
      reset,
      retryAfter,
      backend: "upstash",
    };
  } catch {
    // 仅输出简短告警，严禁打印 URL、Token 或原始异常中的请求头信息
    console.warn(
      "[rate-limit] Upstash Redis unavailable; falling back to in-memory sliding window."
    );
    return checkMemoryRateLimit(safeKey);
  }
}
