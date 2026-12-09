import { ImageResponse } from "next/og";

export const size = {
  width: 180,
  height: 180,
};
export const contentType = "image/png";

/**
 * 移动端主屏 Apple Touch Icon（180x180）：严格沿用方案 B 冷暗色板与细线强调
 */
export default function AppleIcon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: "#0F1115",
          border: "4px solid #262930",
          borderRadius: "36px",
          fontFamily: "sans-serif",
          color: "#E7E9EA",
        }}
      >
        <div
          style={{
            width: "56px",
            height: "6px",
            borderRadius: "3px",
            backgroundColor: "#5B7BFF",
            marginBottom: "18px",
          }}
        />
        <span
          style={{
            fontSize: "72px",
            fontWeight: 600,
            letterSpacing: "-0.04em",
            lineHeight: 1,
          }}
        >
          LS
        </span>
      </div>
    ),
    { ...size }
  );
}
