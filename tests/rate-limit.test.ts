import assert from "node:assert/strict";
import test from "node:test";
import {
  checkRateLimit,
  getClientIp,
  getRateLimitBackend,
  RATE_LIMIT_MAX_REQUESTS,
} from "@/lib/rate-limit";

test("getClientIp 优先读取 x-forwarded-for 首个有效值并清洗异常字符", () => {
  const req1 = new Request("http://localhost:3000/api/chat", {
    headers: { "x-forwarded-for": "203.0.113.9, 10.0.0.1" },
  });
  assert.equal(getClientIp(req1), "203.0.113.9");

  const req2 = new Request("http://localhost:3000/api/chat", {
    headers: { "x-real-ip": "198.51.100.7" },
  });
  assert.equal(getClientIp(req2), "198.51.100.7");

  const reqDirty = new Request("http://localhost:3000/api/chat", {
    headers: { "x-forwarded-for": "!!!***###" },
  });
  assert.equal(getClientIp(reqDirty), "anonymous");
});

test("未配置 Upstash 环境变量时自动降级为 memory 滑动窗口并在第 13 次拦截", async () => {
  assert.equal(getRateLimitBackend(), "memory");

  const testIp = `test-ip-${Date.now()}`;
  for (let i = 1; i <= RATE_LIMIT_MAX_REQUESTS; i += 1) {
    const res = await checkRateLimit(testIp);
    assert.equal(res.allowed, true);
    assert.equal(res.backend, "memory");
    assert.equal(res.remaining, RATE_LIMIT_MAX_REQUESTS - i);
  }

  const blocked = await checkRateLimit(testIp);
  assert.equal(blocked.allowed, false);
  assert.equal(blocked.remaining, 0);
  assert.ok(blocked.retryAfter >= 1);
  assert.equal(blocked.backend, "memory");
});
