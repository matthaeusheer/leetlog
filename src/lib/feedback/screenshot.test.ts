import { describe, expect, it } from "vitest";
import { checkScreenshot, MAX_SCREENSHOT_BYTES, screenshotPath } from "./screenshot";

const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0]);
const webp = new Uint8Array([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50]);

describe("checkScreenshot", () => {
  it("accepts PNG, JPEG and WebP by their bytes", () => {
    expect(checkScreenshot(png)).toEqual({ ok: true, extension: "png" });
    expect(checkScreenshot(webp)).toEqual({ ok: true, extension: "webp" });
    expect(checkScreenshot(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]))).toEqual({
      ok: true,
      extension: "jpg",
    });
  });

  it("refuses SVG, empty and oversized files", () => {
    expect(checkScreenshot(new TextEncoder().encode("<svg onload=alert(1)>")).ok).toBe(false);
    expect(checkScreenshot(new Uint8Array()).ok).toBe(false);
    const big = new Uint8Array(MAX_SCREENSHOT_BYTES + 1);
    big.set(png);
    expect(checkScreenshot(big)).toMatchObject({
      ok: false,
      error: expect.stringMatching(/large/),
    });
  });
});

describe("screenshotPath", () => {
  it("files it under the UTC month", () => {
    expect(
      screenshotPath(
        "0b5e1a52-58c4-4f39-9bb2-3d4a0f8f2c11",
        "webp",
        new Date("2026-12-31T23:30:00Z"),
      ),
    ).toBe("2026-12/0b5e1a52-58c4-4f39-9bb2-3d4a0f8f2c11.webp");
  });
});
