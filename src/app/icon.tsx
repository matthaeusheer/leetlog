import { ImageResponse } from "next/og";
import { BRAND, Mark } from "./_brand/mark";

export const contentType = "image/png";

/**
 * PNG icons for the web manifest: 192 and 512 as a rounded tile, plus a
 * maskable 512 (Android crops it to its own shape, so the L sits well inside
 * the safe zone). The browser-tab icon stays the static `icon.svg`.
 */
export function generateImageMetadata() {
  return [
    { id: "192", size: { width: 192, height: 192 }, contentType },
    { id: "512", size: { width: 512, height: 512 }, contentType },
    { id: "maskable", size: { width: 512, height: 512 }, contentType },
  ];
}

export default async function Icon({ id }: { id: Promise<string> }) {
  const which = await id;
  const px = which === "192" ? 192 : 512;
  return new ImageResponse(
    which === "maskable" ? (
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          width: "100%",
          height: "100%",
          background: BRAND.tile,
        }}
      >
        <Mark size={Math.round(px * 0.6)} bleed />
      </div>
    ) : (
      <div style={{ display: "flex", width: "100%", height: "100%" }}>
        <Mark size={px} />
      </div>
    ),
    { width: px, height: px },
  );
}
