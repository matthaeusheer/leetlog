import { sniffImageType } from "@/lib/settings/avatar-image";

/**
 * A Feedback screenshot (ADR 0024): the browser shrinks it below this size; the server checks
 * the size and the type by its first bytes again. SVG is never accepted.
 */
export const MAX_SCREENSHOT_BYTES = 900_000;

const EXTENSION = { "image/webp": "webp", "image/jpeg": "jpg", "image/png": "png" } as const;
export type ScreenshotExtension = (typeof EXTENSION)[keyof typeof EXTENSION];

export type ScreenshotCheck =
  | { ok: true; extension: ScreenshotExtension }
  | { ok: false; error: string };

export function checkScreenshot(bytes: Uint8Array): ScreenshotCheck {
  if (bytes.byteLength === 0) return { ok: false, error: "That image is empty." };
  if (bytes.byteLength > MAX_SCREENSHOT_BYTES)
    return { ok: false, error: "That image is too large. Try a smaller one." };
  const type = sniffImageType(bytes);
  if (!type) return { ok: false, error: "Use a PNG, JPEG or WebP image." };
  return { ok: true, extension: EXTENSION[type] };
}

/** `<yyyy-mm>/<uuid>.<ext>` on the assets branch, by the UTC month it was sent. */
export function screenshotPath(id: string, extension: ScreenshotExtension, now: Date): string {
  return `${now.toISOString().slice(0, 7)}/${id}.${extension}`;
}
