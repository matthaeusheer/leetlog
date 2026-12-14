import { ImageResponse } from "next/og";
import { appBrand } from "@/lib/app-brand";
import { Mark } from "./_brand/mark";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

/** Full-bleed tile: iOS rounds the corners itself. */
export default function AppleIcon() {
  return new ImageResponse(
    <div style={{ display: "flex", width: "100%", height: "100%" }}>
      <Mark size={180} bleed tile={appBrand().tile} />
    </div>,
    size,
  );
}
