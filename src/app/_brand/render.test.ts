import { describe, expect, it } from "vitest";
import OpengraphImage from "../opengraph-image";
import TwitterImage from "../twitter-image";

/** Width and height from the PNG IHDR chunk. */
export async function pngSize(res: Response) {
  expect(res.headers.get("content-type")).toBe("image/png");
  const bytes = new DataView(await res.arrayBuffer());
  expect(bytes.getUint32(0)).toBe(0x89504e47);
  return { width: bytes.getUint32(16), height: bytes.getUint32(20) };
}

describe("social card", () => {
  it("Open Graph image is a 1200x630 PNG", async () => {
    expect(await pngSize(await OpengraphImage())).toEqual({ width: 1200, height: 630 });
  });

  it("Twitter image is a 1200x630 PNG", async () => {
    expect(await pngSize(await TwitterImage())).toEqual({ width: 1200, height: 630 });
  });
});
