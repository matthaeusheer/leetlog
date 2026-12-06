import { describe, expect, it } from "vitest";
import { readConfig } from "./config";

describe("readConfig", () => {
  it("reads each configured environment's database URL, the allowlist and the model", () => {
    expect(
      readConfig({
        ASSESSMENT_ENVIRONMENTS: "test, prod",
        ASSESSMENT_TEST_DB_URL: "postgres://t",
        ASSESSMENT_PROD_DB_URL: "postgres://p",
        ASSESSMENT_EMAILS: "You@example.com",
        ASSESSMENT_MODEL: "opus",
      }),
    ).toEqual({
      environments: [
        { name: "TEST", url: "postgres://t" },
        { name: "PROD", url: "postgres://p" },
      ],
      emails: ["you@example.com"],
      model: "opus",
      claude: "claude",
    });
  });

  it("leaves the allowlist unset (no sync) and the model to Claude's default when missing", () => {
    const config = readConfig({ ASSESSMENT_ENVIRONMENTS: "LOCAL", ASSESSMENT_LOCAL_DB_URL: "x" });

    expect(config.emails).toBeNull();
    expect(config.model).toBeUndefined();
  });

  it("uses ASSESSMENT_CLAUDE as the claude binary", () => {
    const config = readConfig({
      ASSESSMENT_ENVIRONMENTS: "LOCAL",
      ASSESSMENT_LOCAL_DB_URL: "x",
      ASSESSMENT_CLAUDE: "/home/u/.local/bin/claude",
    });

    expect(config.claude).toBe("/home/u/.local/bin/claude");
  });

  it.each([
    ["no environments", {}],
    ["an environment without its URL", { ASSESSMENT_ENVIRONMENTS: "TEST" }],
    [
      "an unknown environment",
      { ASSESSMENT_ENVIRONMENTS: "STAGING", ASSESSMENT_STAGING_DB_URL: "x" },
    ],
  ])("refuses %s", (_, env) => {
    expect(() => readConfig(env)).toThrow();
  });
});
