import { ImageResponse } from "next/og";
import { BRAND, Mark } from "../_brand/mark";

export const dynamic = "force-static";

/**
 * Maskable 512px icon for the web manifest. Android crops it to its own shape,
 * so the L sits well inside the safe zone. A route handler rather than part of
 * `icon.tsx`, which would also put it in every page's `<link rel="icon">`.
 */
export function GET() {
  return new ImageResponse(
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
      <Mark size={310} bleed />
    </div>,
    { width: 512, height: 512 },
  );
}
