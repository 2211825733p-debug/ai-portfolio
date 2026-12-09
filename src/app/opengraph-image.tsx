import { ImageResponse } from "next/og";
import { siteConfig } from "@/config/site";

export const alt = "AI Full-Stack & Agent Engineering Portfolio";
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = "image/png";

/**
 * 动态生成方案 B 冷中性社论风 OpenGraph 分享卡片（1200x630）
 * 采用冷暗底 #0F1115 + 1px 细线结构，严格无渐变、无发光球
 */
export default function OpenGraphImage() {
  const host = siteConfig.url.replace(/^https?:\/\//, "");

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          backgroundColor: "#0F1115",
          color: "#E7E9EA",
          padding: "56px 64px",
          fontFamily: "sans-serif",
          border: "1px solid #262930",
        }}
      >
        {/* 顶栏 */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            borderBottom: "1px solid #262930",
            paddingBottom: "24px",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
            <div
              style={{
                width: "10px",
                height: "10px",
                borderRadius: "9999px",
                backgroundColor: "#5B7BFF",
              }}
            />
            <span
              style={{
                fontSize: "20px",
                color: "#8B949E",
                letterSpacing: "0.06em",
              }}
            >
              AI FULL-STACK &amp; AGENT ENGINEERING
            </span>
          </div>
          <span
            style={{
              fontSize: "18px",
              color: "#5B7BFF",
              backgroundColor: "rgba(91, 123, 255, 0.13)",
              padding: "6px 14px",
              borderRadius: "6px",
            }}
          >
            OPEN TO WORK
          </span>
        </div>

        {/* 主体标题与技术栈 */}
        <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
          <div
            style={{
              fontSize: "60px",
              fontWeight: 600,
              lineHeight: 1.14,
              letterSpacing: "-0.02em",
              color: "#E7E9EA",
            }}
          >
            Smart Lab Booking Agent &amp; Editorial Portfolio
          </div>
          <div
            style={{
              fontSize: "26px",
              lineHeight: 1.5,
              color: "#8B949E",
              maxWidth: "980px",
            }}
          >
            FastAPI · LangGraph · ChromaDB RAG · MySQL Row Locks · Next.js 16 ·
            SSE Streaming · Dual-Layer Rate Limiting
          </div>
        </div>

        {/* 底栏 */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            borderTop: "1px solid #262930",
            paddingTop: "24px",
            fontSize: "20px",
            color: "#8B949E",
          }}
        >
          <span>{siteConfig.author.handle}</span>
          <span style={{ color: "#E7E9EA" }}>{host}</span>
        </div>
      </div>
    ),
    {
      ...size,
    }
  );
}
