import { describe, expect, it } from "vitest";
import AppleIcon from "../apple-icon";
import Icon, { generateImageMetadata } from "../icon";
import OpengraphImage from "../opengraph-image";
import TwitterImage from "../twitter-image";

/** Width and height from the PNG IHDR chunk. */
async function pngSize(res: Response) {
  expect(res.headers.get("content-type")).toBe("image/png");
  const bytes = new DataView(await res.arrayBuffer());
  expect(bytes.getUint32(0)).toBe(0x89504e47);
  return { width: bytes.getUint32(16), height: bytes.getUint32(20) };
}

describe("app icons", () => {
  it("apple icon is 180x180", async () => {
    expect(await pngSize(await AppleIcon())).toEqual({ width: 180, height: 180 });
  });

  it.each([
    ["192", 192],
    ["512", 512],
    ["maskable", 512],
  ])("icon %s renders at %ipx", async (id, px) => {
    const res = await Icon({ id: Promise.resolve(id) });
    expect(await pngSize(res)).toEqual({ width: px, height: px });
  });

  it("declares the same ids it can render", () => {
    expect(generateImageMetadata().map((m) => m.id)).toEqual(["192", "512", "maskable"]);
  });
});

describe("social card", () => {
  it("Open Graph image is a 1200x630 PNG", async () => {
    expect(await pngSize(await OpengraphImage())).toEqual({ width: 1200, height: 630 });
  });

  it("Twitter image is a 1200x630 PNG", async () => {
    expect(await pngSize(await TwitterImage())).toEqual({ width: 1200, height: 630 });
  });
});
