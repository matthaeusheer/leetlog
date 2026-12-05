import { MAX_SCREENSHOT_BYTES } from "@/lib/feedback/screenshot";

/** The largest image a user may attach; the browser checks it before decoding. */
export const MAX_SCREENSHOT_SOURCE_BYTES = 20_000_000;

/** Longest edge and quality, tried in order until the image fits `MAX_SCREENSHOT_BYTES`. */
const STEPS: [number, number][] = [
  [1920, 0.85],
  [1600, 0.8],
  [1280, 0.75],
  [1024, 0.7],
];

/**
 * Shrinks a screenshot in the browser (ADR 0024): WebP, or JPEG where the browser cannot write
 * WebP. Re-encoding also drops whatever metadata the file carried. Throws if nothing fits.
 */
export async function shrinkScreenshot(file: Blob): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  try {
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("2d");
    if (!context) throw new Error("no canvas");
    for (const [edge, quality] of STEPS) {
      const scale = Math.min(1, edge / Math.max(bitmap.width, bitmap.height));
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      const toBlob = (type: string) =>
        new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality));
      // Safari writes PNG when asked for WebP: fall back to JPEG there.
      let blob = await toBlob("image/webp");
      if (blob?.type !== "image/webp") blob = await toBlob("image/jpeg");
      if (blob && blob.size <= MAX_SCREENSHOT_BYTES) return blob;
    }
    throw new Error("too large");
  } finally {
    bitmap.close();
  }
}
