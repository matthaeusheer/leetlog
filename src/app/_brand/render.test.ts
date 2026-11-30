import { inflateSync } from "node:zlib";
import { afterEach, describe, expect, it, vi } from "vitest";
import AppleIcon from "../apple-icon";
import Icon, { generateImageMetadata } from "../icon";
import { GET as maskableIcon } from "../maskable-icon/route";
import OpengraphImage from "../opengraph-image";
import TwitterImage from "../twitter-image";

afterEach(() => vi.unstubAllEnvs());

/** Width and height from the PNG IHDR chunk. */
async function pngSize(res: Response) {
  expect(res.headers.get("content-type")).toBe("image/png");
  const bytes = new DataView(await res.arrayBuffer());
  expect(bytes.getUint32(0)).toBe(0x89504e47);
  return { width: bytes.getUint32(16), height: bytes.getUint32(20) };
}

/** Hex color of one pixel of an 8-bit RGB(A) PNG: concatenated IDAT, inflated, unfiltered. */
async function pixel(res: Response, x: number, y: number) {
  const buf = Buffer.from(await res.arrayBuffer());
  const width = buf.readUInt32BE(16);
  const bpp = buf[25] === 6 ? 4 : 3;
  expect(buf[24]).toBe(8);
  const idat: Buffer[] = [];
  for (let at = 8; at < buf.length; ) {
    const len = buf.readUInt32BE(at);
    if (buf.toString("ascii", at + 4, at + 8) === "IDAT")
      idat.push(buf.subarray(at + 8, at + 8 + len));
    at += len + 12;
  }
  const raw = inflateSync(Buffer.concat(idat));
  const stride = width * bpp;
  let prev = new Uint8Array(stride);
  let row = prev;
  for (let r = 0; r <= y; r++) {
    const filter = raw[r * (stride + 1)];
    row = new Uint8Array(raw.subarray(r * (stride + 1) + 1, (r + 1) * (stride + 1)));
    for (let i = 0; i < stride; i++) {
      const a = i >= bpp ? row[i - bpp] : 0;
      const b = prev[i];
      const c = i >= bpp ? prev[i - bpp] : 0;
      const p = a + b - c;
      const paeth =
        Math.abs(p - a) <= Math.abs(p - b) && Math.abs(p - a) <= Math.abs(p - c)
          ? a
          : Math.abs(p - b) <= Math.abs(p - c)
            ? b
            : c;
      const add = [0, a, b, (a + b) >> 1, paeth][filter];
      row[i] = (row[i] + add) & 0xff;
    }
    prev = row;
  }
  const [r, g, b] = row.subarray(x * bpp, x * bpp + 3);
  return `#${[r, g, b].map((v) => v.toString(16).padStart(2, "0")).join("")}`;
}

/** A point on the tile, left of the L and inside the border, for every icon layout. */
const onTile = (res: Response, px: number) => pixel(res, Math.round((px * 5) / 32), px / 2);

describe("app icons", () => {
  it("apple icon is 180x180", async () => {
    expect(await pngSize(await AppleIcon())).toEqual({ width: 180, height: 180 });
  });

  it.each([
    ["192", 192],
    ["512", 512],
  ])("icon %s renders at %ipx", async (id, px) => {
    const res = await Icon({ id: Promise.resolve(id) });
    expect(await pngSize(res)).toEqual({ width: px, height: px });
  });

  it("declares the same ids it can render", () => {
    expect(generateImageMetadata().map((m) => m.id)).toEqual(["192", "512"]);
  });
});

describe.each([
  ["Production", "production", "#202020"],
  ["local", "", "#202020"],
  ["the Test environment", "preview", "#c92f33"],
])("install icons on %s", (_, vercelEnv, tile) => {
  it.each([
    ["icon 192", () => Icon({ id: Promise.resolve("192") }), 192],
    ["icon 512", () => Icon({ id: Promise.resolve("512") }), 512],
    ["apple icon", () => AppleIcon(), 180],
    ["maskable icon", () => maskableIcon(), 512],
  ])(`%s is drawn on the ${tile} tile`, async (_, render, px) => {
    vi.stubEnv("VERCEL_ENV", vercelEnv);
    expect(await onTile(await render(), px)).toBe(tile);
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
