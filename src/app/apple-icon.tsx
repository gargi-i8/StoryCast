import { ImageResponse } from "next/og";

export const size = {
  width: 180,
  height: 180,
};

export const contentType = "image/png";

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
          background: "linear-gradient(135deg, #111827 0%, #090b10 100%)",
          color: "#fbbf24",
          fontFamily: "sans-serif",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: 10,
            marginBottom: 14,
          }}
        >
          <div
            style={{
              width: 12,
              height: 44,
              borderRadius: 6,
              background: "#fbbf24",
            }}
          />
          <div
            style={{
              width: 14,
              height: 76,
              borderRadius: 7,
              background: "#f59e0b",
            }}
          />
          <div
            style={{
              width: 14,
              height: 54,
              borderRadius: 7,
              background: "#fbbf24",
            }}
          />
          <div
            style={{
              width: 14,
              height: 76,
              borderRadius: 7,
              background: "#f97316",
            }}
          />
          <div
            style={{
              width: 12,
              height: 44,
              borderRadius: 6,
              background: "#fbbf24",
            }}
          />
        </div>
        <div
          style={{
            fontSize: 22,
            fontWeight: 700,
            color: "#f8fafc",
            letterSpacing: "-0.02em",
          }}
        >
          StoryCast
        </div>
      </div>
    ),
    {
      ...size,
    }
  );
}
