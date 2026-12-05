import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { COLUMN_LIMITS, friendlyDbError, TOO_LONG_ERROR } from "./limits";

describe("COLUMN_LIMITS", () => {
  it("matches the limits in the migrations exactly", () => {
    const sql = ["20261126000001_text_limits.sql", "20261231000000_submissions.sql"]
      .map((name) =>
        readFileSync(new URL(`../../supabase/migrations/${name}`, import.meta.url), "utf8"),
      )
      .join("\n");
    const fromSql: Record<string, number> = {};
    for (const m of sql.matchAll(/\('(\w+)',\s*'(\w+)',\s*(\d+)\)/g)) {
      fromSql[`${m[1]}.${m[2]}`] = Number(m[3]);
    }
    expect(fromSql).toEqual(COLUMN_LIMITS);
  });
});

describe("friendlyDbError", () => {
  it("explains a check-constraint violation", () => {
    expect(friendlyDbError({ code: "23514", message: "new row violates check constraint" })).toBe(
      TOO_LONG_ERROR,
    );
  });

  it("passes other messages through", () => {
    expect(friendlyDbError({ code: "42501", message: "denied" })).toBe("denied");
    expect(friendlyDbError({ message: "boom" })).toBe("boom");
  });
});
