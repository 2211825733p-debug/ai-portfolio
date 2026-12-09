import { ImageResponse } from "next/og";

export const size = {
  width: 32,
  height: 32,
};
export const contentType = "image/png";

/**
 * 方案 B 冷中性极简站点图标（32x32）：#0F1115 底色 + #5B7BFF 细顶线 + 无衬线缩写
 */
export default function Icon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: "#0F1115",
          border: "1px solid #262930",
          borderRadius: "6px",
          position: "relative",
          fontFamily: "sans-serif",
          color: "#E7E9EA",
          fontSize: "14px",
          fontWeight: 600,
          letterSpacing: "-0.04em",
        }}
      >
        <div
          style={{
            position: "absolute",
            top: 0,
            left: "5px",
            right: "5px",
            height: "2px",
            backgroundColor: "#5B7BFF",
          }}
        />
        PH
      </div>
    ),
    { ...size }
  );
}
