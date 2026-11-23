import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const dir = ".github/workflows";
/** Executable text only: comments may mention anything. */
const code = (file: string) =>
  readFileSync(`${dir}/${file}`, "utf8")
    .split("\n")
    .filter((l) => !l.trim().startsWith("#"))
    .join("\n");

const test = code("deploy-test.yml");
const production = code("deploy-production.yml");
const shared = code("deploy-shared.yml");
const order = (text: string, ...needles: string[]) => {
  const at = needles.map((n) => text.indexOf(n));
  expect(
    at.every((i) => i >= 0),
    `missing step in ${needles.join(" < ")}`,
  ).toBe(true);
  expect([...at].sort((a, b) => a - b)).toEqual(at);
};

describe("deploy test workflow", () => {
  it("runs on pushes to main, in the test environment, and queues newer pushes", () => {
    expect(test).toMatch(/push:\s+branches: \[main\]/);
    expect(test).toContain("environment: test");
    expect(test).toContain("cancel-in-progress: false");
    expect(test).toContain("group: deploy-test");
  });

  it("aliases to test.leetlog.dev and checks it with the Test target", () => {
    expect(test).toContain("test.leetlog.dev");
    expect(test).toContain("--target test --url https://test.leetlog.dev");
  });
});

describe("deploy production workflow", () => {
  it("runs on published releases, checks out the tag and is never cancelled", () => {
    expect(production).toMatch(/release:\s+types: \[published\]/);
    expect(production).toContain("github.event.release.tag_name");
    expect(production).toContain("environment: production");
    expect(production).toContain("cancel-in-progress: false");
    expect(production).not.toContain("cancel-in-progress: true");
  });

  it("deploys with --prod and checks https://leetlog.dev with the demo on", () => {
    expect(production).toContain("production: true");
    expect(production).toContain("--target production --url https://leetlog.dev --demo on");
  });
});

describe("both deploy workflows", () => {
  it("skip cleanly, with a notice, unless DEPLOY_ENABLED is true", () => {
    for (const text of [test, production]) {
      expect(text).toContain("vars.DEPLOY_ENABLED == 'true'");
      expect(text).toContain("vars.DEPLOY_ENABLED != 'true'");
      expect(text).toContain("::notice::");
    }
  });
});

describe("shared deploy steps", () => {
  it("checks, builds, migrates, seeds, deploys and runs the preflight, in that order", () => {
    order(
      shared,
      "pnpm check",
      " build $PROD_FLAG",
      "supabase db push",
      "pnpm seed:demo",
      "pnpm seed:personas",
      " deploy --prebuilt",
      "run: pnpm preflight",
    );
  });

  it("uses the environment's database and Demo credentials", () => {
    expect(shared).toContain("secrets.SUPABASE_DB_URL");
    expect(shared).toContain("secrets.DEMO_USER_EMAIL");
    expect(shared).toContain("secrets.DEMO_USER_PASSWORD");
    expect(shared).toContain("secrets.PERSONA_PASSWORD");
    expect(shared).toContain("secrets.VERCEL_AUTOMATION_BYPASS_SECRET");
  });

  it("never gives the seed a Supabase secret key (it works from the database URL alone)", () => {
    expect(shared).not.toContain("SUPABASE_SECRET_KEY");
  });

  it("hands the Vercel token over by environment, never on a command line", () => {
    expect(shared).toMatch(/VERCEL_TOKEN: .{3} secrets\.VERCEL_TOKEN \}\}/);
    expect(shared).not.toMatch(/--token/);
  });

  it("attaches git metadata and shows the deployment URL in the run summary", () => {
    expect(shared).toContain("githubCommitSha=");
    expect(shared).toContain("githubCommitRef=");
    expect(shared).toContain("GITHUB_STEP_SUMMARY");
  });

  it("takes the site URL from the Vercel environment, not VERCEL_URL", () => {
    expect(shared).not.toContain("VERCEL_URL");
  });
});

describe("every workflow", () => {
  it("pins each action to a full commit SHA", () => {
    for (const file of readdirSync(dir)) {
      for (const [, ref] of code(file).matchAll(/^\s*(?:- )?uses: (\S+)/gm)) {
        if (ref.startsWith("./")) continue;
        expect(ref, `${file}: ${ref}`).toMatch(/@[0-9a-f]{40}$/);
      }
    }
  });
});
