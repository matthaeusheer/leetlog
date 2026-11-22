import { describe, expect, it } from "vitest";
import { PAGE_SIZE, readAllPages } from "./pages";

/** A fake PostgREST: returns rows `from`..`to` of `total`, like `.range()`. */
function table(total: number) {
  const calls: [number, number][] = [];
  const page = async (from: number, to: number) => {
    calls.push([from, to]);
    const end = Math.min(to + 1, total);
    return {
      data: Array.from({ length: Math.max(end - from, 0) }, (_, i) => from + i),
      error: null,
    };
  };
  return { calls, page };
}

describe("readAllPages", () => {
  it("reads past the 1000-row cap until a page comes back short", async () => {
    const { calls, page } = table(2345);
    const rows = await readAllPages(page);
    expect(rows).toHaveLength(2345);
    expect(rows.at(-1)).toBe(2344);
    expect(calls).toEqual([
      [0, PAGE_SIZE - 1],
      [PAGE_SIZE, 2 * PAGE_SIZE - 1],
      [2 * PAGE_SIZE, 3 * PAGE_SIZE - 1],
    ]);
  });

  it("asks once more after an exactly full page", async () => {
    const { calls, page } = table(PAGE_SIZE);
    expect(await readAllPages(page)).toHaveLength(PAGE_SIZE);
    expect(calls).toHaveLength(2);
  });

  it("reads once when everything fits, and handles no rows", async () => {
    expect(await readAllPages(table(3).page)).toEqual([0, 1, 2]);
    expect(await readAllPages(table(0).page)).toEqual([]);
  });

  it("throws the first error", async () => {
    const error = new Error("boom");
    await expect(readAllPages(async () => ({ data: null, error }))).rejects.toBe(error);
  });
});
