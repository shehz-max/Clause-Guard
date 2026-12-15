import { ImageResponse } from "next/og";

export const alt =
  "ClauseGuard — search the contract, not your memory. A sample contract clause with a CITED stamp.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background: "#0b0e13",
          color: "#f4f1ea",
          padding: "64px 72px",
          fontFamily: "Georgia, serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 14, fontSize: 34 }}>
          <span style={{ color: "#c8102e" }}>§</span>
          <span>ClauseGuard.</span>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
          <div style={{ fontSize: 76, lineHeight: 1.05, maxWidth: 900 }}>
            Search the contract, not your memory.
          </div>
          <div
            style={{
              display: "flex",
              fontFamily: "Arial, sans-serif",
              fontSize: 26,
              color: "#c9c4b8",
            }}
          >
            AI contract search with citations — or an honest refusal.
          </div>
        </div>
        <div
          style={{
            display: "flex",
            alignSelf: "flex-start",
            border: "3px solid #c8102e",
            color: "#c8102e",
            padding: "10px 22px",
            fontFamily: "Arial, sans-serif",
            fontSize: 24,
            letterSpacing: 4,
            transform: "rotate(-3deg)",
          }}
        >
          CITED §7.2
        </div>
      </div>
    ),
    size,
  );
}
