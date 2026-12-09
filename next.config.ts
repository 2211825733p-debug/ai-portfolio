import type { NextConfig } from "next";

/**
 * 全站基础 HTTP 安全响应头：
 * - Content-Security-Policy：限制脚本、样式、图片与请求目标仅限同源，禁止外站 iframe 嵌套
 * - 防点击劫持（X-Frame-Options）、防 MIME 嗅探（X-Content-Type-Options）
 * - 控制跨站 Referrer 泄露与禁用无关浏览器硬件权限
 */
const contentSecurityPolicy = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  "connect-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  "upgrade-insecure-requests",
].join("; ");

const securityHeaders = [
  {
    key: "Content-Security-Policy",
    value: contentSecurityPolicy,
  },
  {
    key: "X-Frame-Options",
    value: "DENY",
  },
  {
    key: "X-Content-Type-Options",
    value: "nosniff",
  },
  {
    key: "Referrer-Policy",
    value: "strict-origin-when-cross-origin",
  },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), browsing-topics=()",
  },
  {
    key: "X-DNS-Prefetch-Control",
    value: "on",
  },
];

const nextConfig: NextConfig = {
  // 隐藏 X-Powered-By: Next.js 响应头，减少框架指纹暴露
  poweredByHeader: false,
  outputFileTracingIncludes: {
    "/api/chat": ["./content/**/*"],
    "/api/health": ["./content/**/*"],
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: securityHeaders,
      },
    ];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
