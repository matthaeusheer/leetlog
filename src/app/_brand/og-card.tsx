import { ImageResponse } from "next/og";
import { BRAND, loadBrandFont, Mark, SLOGAN } from "./mark";

/** The 1200x630 social card, shared by the Open Graph and Twitter routes. */
export async function renderOgCard() {
  const fonts = await loadBrandFont();
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        padding: 80,
        background: BRAND.bg,
        color: BRAND.fg,
        fontFamily: fonts ? "Geist" : "sans-serif",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 24 }}>
        <Mark size={72} />
        <div style={{ fontSize: 44, fontWeight: 700, letterSpacing: -1 }}>LeetLog</div>
      </div>
      <div
        style={{
          display: "flex",
          fontSize: 104,
          fontWeight: 700,
          lineHeight: 1.05,
          letterSpacing: -3,
          maxWidth: 960,
        }}
      >
        {SLOGAN}
      </div>
      <div style={{ display: "flex", fontSize: 32, color: BRAND.muted }}>leetlog.dev</div>
    </div>,
    { width: 1200, height: 630, fonts },
  );
}
