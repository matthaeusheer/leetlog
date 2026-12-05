import { ImageResponse } from "next/og";
import { appBrand } from "@/lib/app-brand";
import { Mark } from "./_brand/mark";

export const contentType = "image/png";

/**
 * PNG icons for the web manifest, as a rounded tile. The browser-tab icon stays
 * the static `icon.svg`; the maskable variant lives in `maskable-icon/route.tsx`
 * because everything here also becomes a `<link rel="icon">` on every page.
 */
export function generateImageMetadata() {
  return [
    { id: "192", size: { width: 192, height: 192 }, contentType },
    { id: "512", size: { width: 512, height: 512 }, contentType },
  ];
}

export default async function Icon({ id }: { id: Promise<string> }) {
  const which = await id;
  const px = which === "192" ? 192 : 512;
  return new ImageResponse(
    <div style={{ display: "flex", width: "100%", height: "100%" }}>
      <Mark size={px} tile={appBrand().tile} />
    </div>,
    { width: px, height: px },
  );
}
