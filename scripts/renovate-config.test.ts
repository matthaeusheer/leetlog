import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

type Rule = Record<string, unknown>;
type Config = Rule & { packageRules: Rule[] };

const config = JSON.parse(readFileSync("renovate.json", "utf8")) as Config;

type Update = {
  depName: string;
  updateType: "major" | "minor" | "patch" | "digest" | "pin" | "pinDigest";
  currentVersion?: string;
  fileName?: string;
  manager?: string;
};

/** Renovate's string matchers: "*", exact names, "/regex/" and "!" negation. */
const matchesName = (patterns: string[], value: string) => {
  const test = (p: string) => {
    if (p === "*") return true;
    const re = p.match(/^\/(.*)\/$/);
    return re ? new RegExp(re[1]).test(value) : p === value;
  };
  const positive = patterns.filter((p) => !p.startsWith("!"));
  const negative = patterns.filter((p) => p.startsWith("!")).map((p) => p.slice(1));
  return (positive.length === 0 || positive.some(test)) && !negative.some(test);
};

const matchers: Record<string, (value: unknown, u: Update) => boolean> = {
  matchUpdateTypes: (v, u) => (v as string[]).includes(u.updateType),
  matchDepNames: (v, u) => matchesName(v as string[], u.depName),
  matchPackageNames: (v, u) => matchesName(v as string[], u.depName),
  matchManagers: (v, u) => u.manager !== undefined && (v as string[]).includes(u.manager),
  matchFileNames: (v, u) => u.fileName !== undefined && (v as string[]).includes(u.fileName),
  matchCurrentVersion: (v, u) => {
    const re = (v as string).match(/^\/(.*)\/$/);
    if (!re) throw new Error(`only regex matchCurrentVersion is modelled: ${v}`);
    return u.currentVersion !== undefined && new RegExp(re[1]).test(u.currentVersion);
  },
};

/**
 * The settings Renovate ends up with for one update: top-level config, then every matching
 * packageRule in order (later rules win, addLabels accumulate). Fails on matchers it does not
 * model, so a new kind of rule cannot slip past these tests unnoticed.
 */
const resolve = (u: Update) => {
  const result: Rule = { ...config, labels: [...((config.labels as string[]) ?? [])] };
  for (const rule of config.packageRules) {
    const keys = Object.keys(rule).filter((k) => k.startsWith("match"));
    const applies = keys.every((k) => {
      const m = matchers[k];
      if (!m) throw new Error(`unmodelled matcher ${k}`);
      return m(rule[k], u);
    });
    if (!applies) continue;
    for (const [k, v] of Object.entries(rule)) {
      if (k.startsWith("match") || k === "description") continue;
      if (k === "addLabels") (result.labels as string[]).push(...(v as string[]));
      else result[k] = v;
    }
  }
  return result;
};

const MONDAY_NIGHT = ["* 0-3 * * 1"];

describe("Renovate config", () => {
  it("extends the recommended preset and keeps the Dependency Dashboard on", () => {
    expect(config.extends).toContain("config:recommended");
    expect((config.dependencyDashboard as Rule).enabled).toBe(true);
  });

  it("proposes and automerges only on Monday 00:00-04:00, Zurich time", () => {
    expect(config.timezone).toBe("Europe/Zurich");
    expect(config.schedule).toEqual(MONDAY_NIGHT);
    expect(config.automergeSchedule).toEqual(MONDAY_NIGHT);
  });

  it("waits three days before proposing a release", () => {
    expect(config.minimumReleaseAge).toBe("3 days");
  });

  it("proposes vulnerability fixes regardless of the schedule and release age", () => {
    const alerts = config.vulnerabilityAlerts as Rule;
    expect(alerts.enabled).toBe(true);
    expect(alerts.schedule).toEqual(["at any time"]);
    expect(alerts.minimumReleaseAge).toBeNull();
  });

  it("runs weekly lockfile maintenance in the same window and automerges it", () => {
    const lfm = config.lockFileMaintenance as Rule;
    expect(lfm.enabled).toBe(true);
    expect(lfm.schedule).toEqual(MONDAY_NIGHT);
    expect(lfm.automerge).toBe(true);
  });

  it("merges by itself as a PR, never with GitHub's native automerge, only when checks are green", () => {
    expect(config.automergeType).toBe("pr");
    expect(config.platformAutomerge).toBe(false);
    expect(config.ignoreTests).not.toBe(true);
  });

  it("groups all non-major updates into one automerged PR", () => {
    const minor = resolve({
      depName: "lucide-react",
      updateType: "minor",
      currentVersion: "1.77.0",
    });
    const patch = resolve({ depName: "next", updateType: "patch", currentVersion: "16.4.6" });
    const action = resolve({ depName: "actions/checkout", updateType: "digest" });
    for (const r of [minor, patch, action]) {
      expect(r.automerge).toBe(true);
      expect(r.groupName).toBe("all non-major dependencies");
      expect(r.labels).toEqual(["dependencies"]);
    }
  });

  it("opens one PR per major, labelled major and never automerged", () => {
    const major = resolve({ depName: "typescript", updateType: "major", currentVersion: "5.9.3" });
    expect(major.automerge).toBe(false);
    expect(major.groupName ?? null).toBeNull();
    expect(major.labels).toEqual(["dependencies", "major"]);
  });

  it("automerges low-risk majors: dev tooling, types and GitHub Actions, still labelled major", () => {
    const lowRisk: Update[] = [
      { depName: "renovate", updateType: "major", manager: "custom.regex" },
      { depName: "@biomejs/biome", updateType: "major", manager: "npm" },
      { depName: "@commitlint/cli", updateType: "major", manager: "npm" },
      { depName: "vitest", updateType: "major", manager: "npm" },
      { depName: "@types/pg", updateType: "major", manager: "npm" },
      { depName: "actions/checkout", updateType: "major", manager: "github-actions" },
      { depName: "pnpm/action-setup", updateType: "major", manager: "github-actions" },
    ];
    for (const u of lowRisk) {
      const r = resolve(u);
      expect(r.automerge, u.depName).toBe(true);
      expect(r.groupName ?? null, u.depName).toBeNull();
      expect(r.labels, u.depName).toEqual(["dependencies", "major", "low-risk-major"]);
    }
  });

  it("keeps majors that change the build, runtime or deploy for the owner", () => {
    const humanOnly: Update[] = [
      { depName: "typescript", updateType: "major", manager: "npm" },
      { depName: "pnpm", updateType: "major", manager: "npm" },
      { depName: "@tanstack/react-table", updateType: "major", manager: "npm" },
      { depName: "supabase-cli", updateType: "major", manager: "devbox" },
      { depName: "vercel", updateType: "major", manager: "custom.regex" },
      { depName: "@types/node", updateType: "major", manager: "npm" },
      { depName: "@types/react", updateType: "major", manager: "npm" },
      { depName: "node", updateType: "major", manager: "github-actions" },
    ];
    for (const u of humanOnly) {
      const r = resolve(u);
      expect(r.automerge, u.depName).toBe(false);
      expect(r.labels, u.depName).toEqual(["dependencies", "major"]);
    }
  });

  it("treats 0.x minors as majors, while 0.x patches stay in the non-major group", () => {
    const minor = resolve({
      depName: "@supabase/ssr",
      updateType: "minor",
      currentVersion: "0.12.7",
    });
    expect(minor.automerge).toBe(false);
    expect(minor.groupName).toBeNull();
    expect(minor.labels).toEqual(["dependencies", "major"]);

    const patch = resolve({
      depName: "@supabase/ssr",
      updateType: "patch",
      currentVersion: "0.12.7",
    });
    expect(patch.automerge).toBe(true);
    expect(patch.groupName).toBe("all non-major dependencies");
    expect(patch.labels).toEqual(["dependencies"]);
  });

  it("updates the Node major in CI, deploy, devbox and @types/node together", () => {
    // setup-node's node-version is depName "node"; devbox's nodejs@x.y.z is depName "nodejs".
    const names = ["node", "nodejs", "@types/node"];
    const groups = names.map((depName) => resolve({ depName, updateType: "major" }).groupName);
    expect(new Set(groups).size).toBe(1);
    expect(groups[0]).toBe("Node.js");
    for (const depName of names) {
      const r = resolve({ depName, updateType: "major" });
      expect(r.automerge).toBe(false);
      expect(r.labels).toEqual(["dependencies", "major"]);
    }
  });

  it("leaves the local Postgres major alone", () => {
    expect(
      resolve({ depName: "major_version", updateType: "major", fileName: "supabase/config.toml" })
        .enabled,
    ).toBe(false);
    for (const depName of ["postgres", "postgresql", "supabase/postgres"]) {
      expect(resolve({ depName, updateType: "major" }).enabled).toBe(false);
    }
  });

  it("writes conventional chore(deps) commits for every update", () => {
    expect(config.semanticCommits).toBe("enabled");
    expect(config.semanticCommitType).toBe("chore");
    expect(config.semanticCommitScope).toBe("deps");
    // config:recommended makes production dependencies fix(deps); the override must win.
    expect(resolve({ depName: "react", updateType: "minor" }).semanticCommitType).toBe("chore");
  });

  it("is not formatted by Biome, so Renovate's own config-migration PRs pass CI", () => {
    // Renovate rewrites the file in its own layout (expanded arrays), which Biome's formatter
    // would reject. Biome still parses and lints it.
    const biome = JSON.parse(readFileSync("biome.json", "utf8")) as { overrides?: Rule[] };
    const override = biome.overrides?.find((o) =>
      (o.includes as string[]).includes("renovate.json"),
    );
    expect((override?.formatter as Rule | undefined)?.enabled).toBe(false);
  });

  it("keeps GitHub Actions pinned to SHA digests", () => {
    expect(config.extends).toContain("helpers:pinGitHubActionDigests");
  });

  it("tracks devbox, with the Supabase CLI and Node pinned to concrete versions", () => {
    // Renovate's devbox manager skips Supabase CLI's "latest" and Node's bare major ("22") as
    // invalid versions, so both must be exact for Renovate to see them at all.
    const enabled = config.enabledManagers as string[] | undefined;
    if (enabled) expect(enabled).toContain("devbox");
    const devbox = JSON.parse(readFileSync("devbox.json", "utf8")) as { packages: string[] };
    for (const name of ["supabase-cli", "nodejs"]) {
      const pkg = devbox.packages.find((p) => p.startsWith(`${name}@`));
      expect(pkg).toMatch(new RegExp(`^${name}@\\d+\\.\\d+\\.\\d+$`));
    }
  });

  describe("custom manager for the CLI pins in the workflows", () => {
    const managers = config.customManagers as Rule[];
    const dir = ".github/workflows";
    const workflows = readdirSync(dir)
      .filter((f) => /\.ya?ml$/.test(f))
      .map((f) => ({ path: `${dir}/${f}`, text: readFileSync(`${dir}/${f}`, "utf8") }));

    const manager = (name: string) => {
      const m = managers.find((c) => c.depNameTemplate === name);
      expect(m, `no custom manager for ${name}`).toBeDefined();
      expect(m?.customType).toBe("regex");
      return m as Rule;
    };
    const covers = (m: Rule, path: string) =>
      (m.managerFilePatterns as string[]).some((f) => new RegExp(f.slice(1, -1)).test(path));
    const extract = (m: Rule, text: string) =>
      (m.matchStrings as string[]).flatMap((s) =>
        [...text.matchAll(new RegExp(s, "g"))].map((x) => x.groups?.currentValue),
      );

    const cases = [
      { variable: "VERCEL_CLI", depName: "vercel", datasource: "npm", packageName: undefined },
      {
        variable: "SUPABASE_CLI",
        depName: "supabase-cli",
        datasource: "github-releases",
        packageName: "supabase/cli",
      },
      // The validator in renovate-config.yml.
      {
        variable: "RENOVATE_VERSION",
        depName: "renovate",
        datasource: "npm",
        packageName: undefined,
      },
    ];

    for (const c of cases) {
      it(`tracks ${c.variable} in every workflow that pins it, as one dependency`, () => {
        const m = manager(c.depName);
        expect(m.datasourceTemplate).toBe(c.datasource);
        expect(m.packageNameTemplate).toBe(c.packageName);
        const pinned = workflows.filter((w) => w.text.includes(`${c.variable}:`));
        expect(pinned.length).toBeGreaterThan(0);
        for (const w of pinned) {
          expect(covers(m, w.path), `${w.path} is not scanned`).toBe(true);
          const expected = w.text.match(new RegExp(`${c.variable}: "([^"]+)"`))?.[1];
          expect(extract(m, w.text)).toEqual([expected]);
        }
        // A pin added to another workflow later (e.g. ci.yml) is picked up too.
        expect(covers(m, `${dir}/ci.yml`)).toBe(true);
        expect(extract(m, `env:\n  ${c.variable}: "1.2.3"\n`)).toEqual(["1.2.3"]);
      });
    }

    it("keeps the Supabase CLI pins in the workflows on the same version", () => {
      const m = manager("supabase-cli");
      const versions = new Set(workflows.flatMap((w) => extract(m, w.text)));
      expect(versions.size).toBe(1);
    });
  });

  describe("validation in CI", () => {
    const workflow = readFileSync(".github/workflows/renovate-config.yml", "utf8");

    it("runs whenever renovate.json changes, on pull requests and on main", () => {
      expect(workflow).toMatch(/pull_request:\s+paths: \[renovate\.json/);
      expect(workflow).toMatch(/push:\s+branches: \[main\]\s+paths: \[renovate\.json/);
    });

    it("runs Renovate's official validator, strict and pinned to a version", () => {
      expect(workflow).toMatch(/RENOVATE_VERSION: "\d+\.\d+\.\d+"/);
      expect(workflow).toContain(
        'npx --yes --package "renovate@$RENOVATE_VERSION" renovate-config-validator --strict',
      );
    });
  });
});
