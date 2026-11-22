import { describe, expect, it } from "vitest";
import { undefinedUtilities } from "./undefined-utilities";

describe("Tailwind classes that tokens.css removed", () => {
  it("none is used anywhere in src", async () => {
    const offenders = await undefinedUtilities();
    expect(offenders.map(([name, file]) => `${name}  (${file})`)).toEqual([]);
  }, 60_000);
});
