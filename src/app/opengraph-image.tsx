import { ImageResponse } from "next/og";

export const alt = "Lore: Your year, as lore.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function Image() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", background: "#0B0B0C", color: "#F4F1EA", padding: 72 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 20, fontSize: 40, fontWeight: 700 }}>
          <div style={{ display: "flex", width: 64, height: 64, borderRadius: 16, background: "#C8FF3D", alignItems: "center", justifyContent: "center", color: "#0B0B0C" }}>◀◀</div>Lore
        </div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ fontSize: 120, fontWeight: 800, lineHeight: 1.02, letterSpacing: -3 }}>Your year, as lore.</div>
          <div style={{ marginTop: 24, fontSize: 40, color: "#C8FF3D" }}>Every moment adds to your story.</div>
        </div>
        <div style={{ fontSize: 28, color: "#9a968c" }}>Private by design. Parsed in your browser.</div>
      </div>
    ),
    size,
  );
}
