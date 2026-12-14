import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { COLUMN_LIMITS, friendlyDbError, HTTP_URL_ERROR, TOO_LONG_ERROR } from "./limits";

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

  it("explains a Problem url that is not a web address", () => {
    const message = 'new row for relation "problems" violates check constraint "problems_url_http"';
    expect(friendlyDbError({ code: "23514", message })).toBe(HTTP_URL_ERROR);
  });

  it("passes other messages through", () => {
    expect(friendlyDbError({ code: "42501", message: "denied" })).toBe("denied");
    expect(friendlyDbError({ message: "boom" })).toBe("boom");
  });
});
