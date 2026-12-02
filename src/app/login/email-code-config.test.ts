import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { CODE_EXPIRY_SECONDS, CODE_LENGTH } from "./email-code-config";

const read = (path: string) => readFileSync(new URL(`../../../${path}`, import.meta.url), "utf8");

/** A number setting of one table in supabase/config.toml (no TOML parser in the project). */
function setting(table: string, key: string): number {
  const toml = read("supabase/config.toml");
  const start = toml.indexOf(`\n[${table}]\n`);
  expect(start, `[${table}]`).toBeGreaterThan(-1);
  const body = toml.slice(start).split(/\n\[/)[1] ?? "";
  const match = body.match(new RegExp(`^${key} = (\\d+)$`, "m"));
  expect(match, `${table}.${key}`).not.toBeNull();
  return Number(match?.[1]);
}

describe("Email code config", () => {
  it("matches the Supabase Auth settings", () => {
    expect(setting("auth.email", "otp_length")).toBe(CODE_LENGTH);
    expect(setting("auth.email", "otp_expiry")).toBe(CODE_EXPIRY_SECONDS);
  });

  it("tells the expiry in the code email", () => {
    expect(read("supabase/templates/email-code.html")).toContain(
      `expires in ${CODE_EXPIRY_SECONDS / 60} minutes`,
    );
  });
});
