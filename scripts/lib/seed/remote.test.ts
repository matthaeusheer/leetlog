import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { DEV_PASSWORD } from "../../../src/lib/dev-personas";
import { PERSONA_SEED_PATH } from "./files";
import { buildDemoUserSql, buildRemotePersonaSql, resolvePersonaPassword } from "./remote";

const seed = readFileSync(PERSONA_SEED_PATH, "utf8");

describe("buildRemotePersonaSql", () => {
  const sql = buildRemotePersonaSql(seed);

  it("drops the local-only guard (the caller decides which database it targets)", () => {
    expect(seed).toContain("$guard$");
    expect(sql).not.toContain("$guard$");
    expect(sql).not.toContain("super-secret-jwt-token");
  });

  it("takes the password from a session setting, never from the file", () => {
    expect(sql).not.toContain(`'${DEV_PASSWORD}'`);
    expect(sql).toContain("current_setting('leetlog.persona_password')");
  });

  it("keeps resetting each persona by its fixed id and keeps their data", () => {
    expect(sql).toContain("delete from auth.users where id = uid");
    expect(sql).toContain("-- BEGIN GENERATED fiona@leetlog.test");
    expect(sql).toContain("update public.profiles set plan = persona.plan");
  });

  it("refuses a seed it does not recognise, rather than creating users with a wrong password", () => {
    expect(() => buildRemotePersonaSql("select 1;")).toThrow();
  });
});

describe("resolvePersonaPassword", () => {
  it("lets Test personas keep the repo's dev password", () => {
    expect(resolvePersonaPassword("test", undefined)).toBe(DEV_PASSWORD);
    expect(resolvePersonaPassword("test", "")).toBe(DEV_PASSWORD);
  });

  it("requires a real password on production", () => {
    expect(() => resolvePersonaPassword("production", undefined)).toThrow(/PERSONA_PASSWORD/);
    expect(() => resolvePersonaPassword("production", DEV_PASSWORD)).toThrow();
    expect(resolvePersonaPassword("production", "a-long-random-value")).toBe("a-long-random-value");
  });
});

describe("buildDemoUserSql", () => {
  const sql = buildDemoUserSql();

  it("reads email and password from session settings, so values never enter the SQL text", () => {
    expect(sql).toContain("current_setting('leetlog.demo_email')");
    expect(sql).toContain("current_setting('leetlog.demo_password')");
  });

  it("creates or updates the user, flags the profile and is safe to re-run", () => {
    expect(sql).toContain("insert into auth.users");
    expect(sql).toContain("update auth.users");
    expect(sql).toMatch(/is_demo = true/);
    expect(sql).toMatch(/plan = 'lifetime'/);
  });
});
