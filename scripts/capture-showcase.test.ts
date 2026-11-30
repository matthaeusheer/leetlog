import { mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { captureAll, parseArgs, writeAllOrNothing } from "./lib/showcase-capture.mjs";

describe("capture-showcase arguments", () => {
  it("needs a URL and has no default", () => {
    expect(() => parseArgs([])).toThrow(/no default/);
    expect(() => parseArgs(["--persona", "a@leetlog.test"])).toThrow(/no default/);
  });

  it("accepts this machine only", () => {
    expect(parseArgs(["http://127.0.0.1:3411"]).base).toBe("http://127.0.0.1:3411");
    expect(parseArgs(["http://localhost:3411/"]).base).toBe("http://localhost:3411");
    expect(() => parseArgs(["https://leetlog.dev"])).toThrow(/only 127.0.0.1/);
    expect(() => parseArgs(["http://192.168.1.5:3411"])).toThrow(/only 127.0.0.1/);
    expect(() => parseArgs(["ftp://127.0.0.1"])).toThrow(/http/);
  });

  it("refuses the demo port unless asked", () => {
    expect(() => parseArgs(["http://localhost:3000"])).toThrow(/port 3000/);
    expect(parseArgs(["http://localhost:3000", "--allow-demo-port"]).base).toBe(
      "http://localhost:3000",
    );
  });

  it("reads the options and defaults to Lulu", () => {
    expect(parseArgs(["http://127.0.0.1:1"]).persona).toBe("lulu@leetlog.test");
    const options = parseArgs([
      "--persona",
      "peter@leetlog.test",
      "http://127.0.0.1:1",
      "--shots",
      "x",
    ]);
    expect([options.persona, options.shotDir]).toEqual(["peter@leetlog.test", "x"]);
    expect(() => parseArgs(["http://127.0.0.1:1", "--nope"])).toThrow(/unknown/);
  });
});

describe("writing the images", () => {
  const dir = () => mkdtempSync(join(tmpdir(), "showcase-"));

  it("leaves every committed image untouched when a view fails", async () => {
    const out = dir();
    writeFileSync(join(out, "a.webp"), "old-a");
    writeFileSync(join(out, "b.webp"), "old-b");
    const views = [{ name: "a" }, { name: "b" }];
    await expect(
      captureAll({
        views,
        destination: (view: { name: string }) => join(out, `${view.name}.webp`),
        render: async (view: { name: string }) => {
          if (view.name === "b") throw new Error("demo banner");
          return Buffer.from("new-a");
        },
      }),
    ).rejects.toThrow("demo banner");
    expect(readFileSync(join(out, "a.webp"), "utf8")).toBe("old-a");
    expect(readFileSync(join(out, "b.webp"), "utf8")).toBe("old-b");
    expect(readdirSync(out).sort()).toEqual(["a.webp", "b.webp"]);
  });

  it("restores the first file when the second cannot be replaced", () => {
    const out = dir();
    writeFileSync(join(out, "a.webp"), "old-a");
    mkdirSync(join(out, "b.webp")); // a directory: the rename onto it fails
    expect(() =>
      writeAllOrNothing([
        { path: join(out, "a.webp"), data: Buffer.from("new-a") },
        { path: join(out, "b.webp"), data: Buffer.from("new-b") },
      ]),
    ).toThrow();
    expect(readFileSync(join(out, "a.webp"), "utf8")).toBe("old-a");
    expect(readdirSync(out).sort()).toEqual(["a.webp", "b.webp"]);
  });

  it("writes both when everything works", async () => {
    const out = dir();
    await captureAll({
      views: [{ name: "a" }, { name: "b" }],
      destination: (view: { name: string }) => join(out, `${view.name}.webp`),
      render: async (view: { name: string }) => Buffer.from(`new-${view.name}`),
    });
    expect(readFileSync(join(out, "a.webp"), "utf8")).toBe("new-a");
    expect(readFileSync(join(out, "b.webp"), "utf8")).toBe("new-b");
    expect(readdirSync(out).sort()).toEqual(["a.webp", "b.webp"]);
  });
});
