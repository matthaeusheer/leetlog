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
const ci = code("ci.yml");
const order = (text: string, ...needles: string[]) => {
  const at = needles.map((n) => text.indexOf(n));
  expect(
    at.every((i) => i >= 0),
    `missing step in ${needles.join(" < ")}`,
  ).toBe(true);
  expect([...at].sort((a, b) => a - b)).toEqual(at);
};

/** The text of one job, from its id line to the next job (or the end). */
const jobOf = (text: string, id: string) => {
  const start = text.indexOf(`\n  ${id}:\n`);
  expect(start, `job ${id}`).toBeGreaterThanOrEqual(0);
  const rest = text.slice(start + 1);
  const next = rest.slice(1).search(/\n {2}[a-z][\w-]*:\n/);
  return next < 0 ? rest : rest.slice(0, next + 1);
};

describe("deploy test workflow", () => {
  it("runs on pushes to main, in the test environment, and queues newer pushes", () => {
    expect(test).toMatch(/push:\s+branches: \[main\]/);
    expect(test).toContain("environment: test");
    expect(test).toContain("cancel-in-progress: false");
    expect(test).toContain("group: deploy-test");
  });

  it("runs CI on the pushed commit first, even while deploys are off", () => {
    const ciJob = jobOf(test, "ci");
    expect(ciJob).toContain("uses: ./.github/workflows/ci.yml");
    expect(ciJob).not.toMatch(/^ {4}if:/m);
  });

  it("deploys only once CI has passed, queued per deploy and never cancelled", () => {
    const deploy = jobOf(test, "deploy");
    expect(deploy).toMatch(/^ {4}needs: ci$/m);
    expect(deploy).toMatch(/concurrency:\s+group: deploy-test\s+cancel-in-progress: false/);
    // Only the deploy queues: every push still gets its own CI run.
    expect(test.slice(0, test.indexOf("\njobs:\n"))).not.toContain("concurrency:");
  });

  it("leaves the checks to CI instead of running them again", () => {
    expect(jobOf(test, "deploy")).toContain("check: false");
  });

  it("does not chain workflows with workflow_run (it always runs the default branch's file)", () => {
    for (const text of [test, ci]) expect(text).not.toContain("workflow_run");
  });

  it("aliases to TEST_URL, defaulting to test.leetlog.dev, and checks it with the Test target", () => {
    expect(test).toContain("url: ${{ vars.TEST_URL || 'https://test.leetlog.dev' }}");
    expect(test).toContain(
      "format('--target test --url {0}', vars.TEST_URL || 'https://test.leetlog.dev')",
    );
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

  it("runs the checks itself, since no CI run precedes a Release", () => {
    expect(production).toContain("check: true");
  });

  it("deploys with --prod and checks PROD_URL, defaulting to https://leetlog.dev, with the demo on", () => {
    expect(production).toContain("production: true");
    expect(production).toContain("url: ${{ vars.PROD_URL || 'https://leetlog.dev' }}");
    expect(production).toContain(
      "format('--target production --url {0} --demo on', vars.PROD_URL || 'https://leetlog.dev')",
    );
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

  it("runs the checks only when the caller asks for them", () => {
    expect(shared).toMatch(/check:\s+description: [^\n]+\s+type: boolean\s+required: true/);
    expect(shared).toMatch(/- name: Check\s+if: \$\{\{ inputs\.check \}\}\s+run: pnpm check/);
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
    expect(shared).not.toMatch(/Bearer \$\{?VERCEL_TOKEN/);
  });

  it("aliases the Test host through the REST API, not the CLI (project-scoped tokens)", () => {
    expect(shared).toContain("api.vercel.com/v2/deployments/");
    expect(shared).not.toContain("alias set");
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

describe("CI database tests", () => {
  const job = ci.slice(ci.indexOf("\n  db-tests:\n"));

  it("has a db-tests job, run on pull requests and called by the Test deploy", () => {
    expect(ci).toMatch(/^ {2}pull_request:/m);
    expect(ci).toMatch(/^ {2}workflow_call:/m);
    expect(ci).toContain("\n  db-tests:\n");
  });

  it("is not triggered by pushes itself: on main it runs inside Deploy to Test", () => {
    expect(ci).not.toMatch(/^ {2}push:/m);
  });

  it("gives each called run its own concurrency group, so CI on main is never replaced", () => {
    expect(ci).toContain(
      "group: ci-${{ github.event_name == 'pull_request' && github.ref || github.run_id }}",
    );
  });

  it("starts the local Supabase stack, then runs the database test suite", () => {
    order(job, "uses: supabase/setup-cli@", "supabase start", "run: pnpm test:db");
  });

  it("pins the same Supabase CLI as the deploy", () => {
    const pin = (text: string) => ({
      action: text.match(/uses: (supabase\/setup-cli@[0-9a-f]{40})/)?.[1],
      version: text.match(/SUPABASE_CLI: "([^"]+)"/)?.[1],
    });
    // The version is pinned once for the whole workflow, the action in the job.
    const ciPin = { action: pin(job).action, version: pin(ci).version };
    expect(ciPin.action).toBeDefined();
    expect(ciPin.version).toBeDefined();
    expect(ciPin).toEqual(pin(shared));
  });
});

describe("CI E2E tests", () => {
  const job = jobOf(ci, "e2e");

  it("starts the local stack with Mailpit, installs Chromium, then runs the suite", () => {
    order(
      job,
      "uses: supabase/setup-cli@",
      "playwright install --with-deps chromium",
      "supabase start",
      "run: pnpm e2e",
    );
    const start = job.match(/supabase start[^\n]*/)?.[0] ?? "";
    expect(start).not.toContain("mailpit");
  });

  it("uploads the screenshots, traces and report on every run, passed or failed", () => {
    expect(job).toMatch(/if: \$\{\{ always\(\) \}\}\s+uses: actions\/upload-artifact@/);
    expect(job).toContain("path: e2e-results/");
  });

  it("uses the same Supabase CLI setup as the Database tests", () => {
    const action = (text: string) => text.match(/uses: (supabase\/setup-cli@[0-9a-f]{40})/)?.[1];
    expect(action(job)).toBeDefined();
    expect(action(job)).toBe(action(jobOf(ci, "db-tests")));
    expect(job).toMatch(/version: \$\{\{ env\.SUPABASE_CLI \}\}/);
  });
});

describe("run names in the Actions tab", () => {
  it("say which environment is deployed and what the job does", () => {
    expect(test).toContain("name: Deploy to Test");
    expect(test).toMatch(/deploy:\n\s+name: Test\n/);
    expect(production).toContain("name: Deploy to Production");
    expect(production).toMatch(/deploy:\n\s+name: Production\n/);
    expect(shared).toMatch(/deploy:\n\s+name: Check, build, migrate, deploy, verify\n/);
    for (const text of [test, production]) {
      expect(text).toContain("name: Deploy Guard");
    }
  });
});

describe("every workflow", () => {
  it("has a Title Case name and a readable name on every job", () => {
    for (const file of readdirSync(dir)) {
      const text = code(file);
      expect(text, file).toMatch(/^name: [A-Z]/m);
      const jobs = text.slice(text.indexOf("\njobs:\n"));
      for (const [, id, next] of jobs.matchAll(/^ {2}([a-z][\w-]*):\n(.*)$/gm)) {
        expect(next, `${file}: job ${id} has no name`).toMatch(/^ {4}name: \S/);
      }
    }
  });

  it("pins each action to a full commit SHA", () => {
    for (const file of readdirSync(dir)) {
      for (const [, ref] of code(file).matchAll(/^\s*(?:- )?uses: (\S+)/gm)) {
        if (ref.startsWith("./")) continue;
        expect(ref, `${file}: ${ref}`).toMatch(/@[0-9a-f]{40}$/);
      }
    }
  });
});
