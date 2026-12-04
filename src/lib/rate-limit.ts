/**
 * 轻量内存滑动窗口限流器（按 IP 统计请求频率）
 *
 * 生产环境替换说明：
 * 当前实现适用于本地开发与单实例部署。多实例或 Serverless 生产环境可直接将
 * `checkRateLimit` 内部存储无缝替换为 Upstash Redis（`@upstash/ratelimit` +
 * `@upstash/redis`）的 `Ratelimit.slidingWindow(limit, "60 s")`，对外保持相同的
 * `RateLimitResult` 返回签名，调用方 API 路由无需改动。
 */

export interface RateLimitOptions {
  /** 时间窗口内允许的最大请求次数，默认 20 次 */
  limit?: number;
  /** 滑动窗口时长（毫秒），默认 60_000ms（1 分钟） */
  windowMs?: number;
}

export interface RateLimitResult {
  allowed: boolean;
  limit: number;
  remaining: number;
  /** 窗口重置时间戳（Unix 秒） */
  resetAt: number;
  /** 若被限流，建议重试等待秒数 */
  retryAfterSec: number;
}

const DEFAULT_LIMIT = 20;
const DEFAULT_WINDOW_MS = 60_000;
const MAX_TRACKED_KEYS = 2_000;

/** key -> 请求时间戳数组（毫秒） */
const requestStore = new Map<string, number[]>();

function pruneStaleKeys(now: number, windowMs: number) {
  if (requestStore.size <= MAX_TRACKED_KEYS) {
    return;
  }

  const cutoff = now - windowMs;
  for (const [key, timestamps] of requestStore.entries()) {
    const active = timestamps.filter((ts) => ts > cutoff);
    if (active.length === 0) {
      requestStore.delete(key);
    } else {
      requestStore.set(key, active);
    }
  }
}

export function getClientIp(request: Request): string {
  const forwardedFor = request.headers.get("x-forwarded-for");
  if (forwardedFor) {
    const first = forwardedFor.split(",")[0]?.trim();
    if (first) return first;
  }

  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;

  return "127.0.0.1";
}

export function checkRateLimit(
  identifier: string,
  options: RateLimitOptions = {}
): RateLimitResult {
  const limit = options.limit ?? DEFAULT_LIMIT;
  const windowMs = options.windowMs ?? DEFAULT_WINDOW_MS;
  const now = Date.now();
  const windowStart = now - windowMs;

  pruneStaleKeys(now, windowMs);

  const history = requestStore.get(identifier) ?? [];
  const activeTimestamps = history.filter((ts) => ts > windowStart);

  if (activeTimestamps.length >= limit) {
    const oldest = activeTimestamps[0] ?? now;
    const resetMs = oldest + windowMs;
    const retryAfterSec = Math.max(1, Math.ceil((resetMs - now) / 1000));

    requestStore.set(identifier, activeTimestamps);

    return {
      allowed: false,
      limit,
      remaining: 0,
      resetAt: Math.ceil(resetMs / 1000),
      retryAfterSec,
    };
  }

  activeTimestamps.push(now);
  requestStore.set(identifier, activeTimestamps);

  const oldest = activeTimestamps[0] ?? now;
  const resetMs = oldest + windowMs;

  return {
    allowed: true,
    limit,
    remaining: Math.max(0, limit - activeTimestamps.length),
    resetAt: Math.ceil(resetMs / 1000),
    retryAfterSec: 0,
  };
}
