/**
 * The code points a WOFF2 font maps (its `cmap`), read without a font library: WOFF2 is a
 * table directory plus one Brotli stream, and `cmap` is never transformed. Tests only.
 */
import { brotliDecompressSync } from "node:zlib";

const GLYF = 10;
const LOCA = 11;

export function woff2CodePoints(file: Buffer): Set<number> {
  if (file.toString("latin1", 0, 4) !== "wOF2") throw new Error("not a WOFF2 file");
  const numTables = file.readUInt16BE(12);
  const compressedSize = file.readUInt32BE(20);
  let at = 48;
  const base128 = () => {
    let value = 0;
    for (let i = 0; i < 5; i++) {
      const byte = file[at++];
      value = value * 128 + (byte & 0x7f);
      if (!(byte & 0x80)) return value;
    }
    throw new Error("bad UIntBase128");
  };

  let offset = 0;
  let cmap: { offset: number; length: number } | null = null;
  for (let i = 0; i < numTables; i++) {
    const flags = file[at++];
    const tag = flags & 0x3f;
    if (tag === 63) at += 4;
    const version = flags >> 6;
    const origLength = base128();
    // glyf and loca are transformed unless version 3; any other table only when version > 0.
    const transformed = tag === GLYF || tag === LOCA ? version !== 3 : version !== 0;
    const length = transformed ? base128() : origLength;
    if (tag === 0) cmap = { offset, length };
    offset += length;
  }
  if (!cmap) throw new Error("no cmap table");

  const data = brotliDecompressSync(file.subarray(at, at + compressedSize));
  return cmapCodePoints(data.subarray(cmap.offset, cmap.offset + cmap.length));
}

/** Code points of the best Unicode subtable: format 12 (full Unicode) or 4 (BMP). */
function cmapCodePoints(cmap: Buffer): Set<number> {
  const subtables = Array.from({ length: cmap.readUInt16BE(2) }, (_, i) => {
    const offset = cmap.readUInt32BE(4 + i * 8 + 4);
    return { offset, format: cmap.readUInt16BE(offset) };
  });
  const codePoints = new Set<number>();
  const full = subtables.find(({ format }) => format === 12);
  if (full) {
    const groups = cmap.readUInt32BE(full.offset + 12);
    for (let i = 0; i < groups; i++) {
      const group = full.offset + 16 + i * 12;
      const start = cmap.readUInt32BE(group);
      const end = cmap.readUInt32BE(group + 4);
      for (let c = start; c <= end; c++) codePoints.add(c);
    }
    return codePoints;
  }
  const bmp = subtables.find(({ format }) => format === 4);
  if (!bmp) throw new Error("no format 4 or 12 cmap subtable");
  const segments = cmap.readUInt16BE(bmp.offset + 6) / 2;
  const ends = bmp.offset + 14;
  const starts = ends + segments * 2 + 2;
  const deltas = starts + segments * 2;
  const rangeOffsets = deltas + segments * 2;
  for (let s = 0; s < segments; s++) {
    const end = cmap.readUInt16BE(ends + s * 2);
    const start = cmap.readUInt16BE(starts + s * 2);
    const delta = cmap.readInt16BE(deltas + s * 2);
    const rangeOffsetAt = rangeOffsets + s * 2;
    const rangeOffset = cmap.readUInt16BE(rangeOffsetAt);
    for (let c = start; c <= end && c !== 0xffff; c++) {
      const looked =
        rangeOffset === 0 ? c : cmap.readUInt16BE(rangeOffsetAt + rangeOffset + (c - start) * 2);
      const glyph = rangeOffset !== 0 && looked === 0 ? 0 : (looked + delta) & 0xffff;
      if (glyph !== 0) codePoints.add(c);
    }
  }
  return codePoints;
}
