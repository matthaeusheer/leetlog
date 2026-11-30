import { afterEach, describe, expect, it, vi } from "vitest";
import { generateImageMetadata } from "./icon";
import manifest from "./manifest";

afterEach(() => vi.unstubAllEnvs());

describe("web manifest", () => {
  const m = manifest();

  it("names the app and starts at the root", () => {
    expect(m.name).toBe("LeetLog");
    expect(m.short_name).toBe("LeetLog");
    expect(m.id).toBe("/");
    expect(m.start_url).toBe("/");
    expect(m.display).toBe("standalone");
  });

  it("points every icon at a route that icon.tsx generates, with its size", () => {
    const generated = new Map(generateImageMetadata().map((g) => [`/icon/${g.id}`, g.size]));
    for (const icon of (m.icons ?? []).filter((i) => i.purpose !== "maskable")) {
      const size = generated.get(icon.src);
      expect(size, icon.src).toBeDefined();
      expect(icon.sizes).toBe(`${size?.width}x${size?.height}`);
      expect(icon.type).toBe("image/png");
    }
  });

  it("offers 192 and 512 icons and one maskable icon", () => {
    const sizes = (m.icons ?? []).filter((i) => i.purpose === "any").map((i) => i.sizes);
    expect(sizes).toEqual(expect.arrayContaining(["192x192", "512x512"]));
    expect((m.icons ?? []).filter((i) => i.purpose === "maskable")).toHaveLength(1);
  });
});

describe("web manifest on the Test environment", () => {
  it("names the app LeetLog Test and keeps id and start_url at the root", () => {
    vi.stubEnv("VERCEL_ENV", "preview");
    const m = manifest();
    expect(m.name).toBe("LeetLog Test");
    expect(m.short_name).toBe("LeetLog Test");
    expect(m.id).toBe("/");
    expect(m.start_url).toBe("/");
  });
});
