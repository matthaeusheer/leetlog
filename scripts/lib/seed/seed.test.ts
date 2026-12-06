import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { addDays } from "../../../src/lib/dates";
import { DEV_PERSONAS } from "../../../src/lib/dev-personas";
import { NEETCODE_150 } from "../../../src/lib/knowledge/neetcode150";
import { checkDisplayName } from "../../../src/lib/settings/display-name";
import { solveTimeTrend } from "../../../src/lib/solve-time";
import { buildDemoSeed, buildPersonaSeed, DEMO_SEED_PATH, PERSONA_SEED_PATH } from "./files";
import { type GeneratedLog, generateLog, type Profile } from "./generate";
import { HASH_MAP_PROBLEMS, knowledgeLinks, PATTERNS, TEMPLATES } from "./knowledge";
import { DEMO_PROFILE, PERSONAS } from "./profiles";
import { REFLECTIONS } from "./reflections";
import { renderLogSql } from "./render";
import { createRng, hashSeed } from "./rng";
import { SUBMIT_CATALOG } from "./submit-catalog";

const read = (path: string) => readFileSync(new URL(`../../../${path}`, import.meta.url), "utf8");
const latestStatus = (log: GeneratedLog) => {
  const latest = new Map<string, string>();
  for (const attempt of log.attempts) latest.set(attempt.problem, attempt.solved);
  return latest;
};
const unsolved = (log: GeneratedLog) => {
  const latest = latestStatus(log);
  return log.problems.filter((p) => !latest.has(p.name) || latest.get(p.name) === "No");
};
const lc = (number: number) => ({ number });
const personaLog = (email: string) => {
  const profile = PERSONAS.find((p) => p.email === email)?.profile;
  if (!profile) throw new Error(`no profile for ${email}`);
  return generateLog(profile);
};

describe("rng", () => {
  it("repeats for the same seed and differs for another", () => {
    const run = (seed: string) => {
      const rng = createRng(hashSeed(seed));
      return Array.from({ length: 5 }, () => rng.int(0, 1000));
    };
    expect(run("a")).toEqual(run("a"));
    expect(run("a")).not.toEqual(run("b"));
  });

  it("samples distinct, ascending integers within range", () => {
    const sample = createRng(7).sample(10, 30, 8);
    expect(new Set(sample).size).toBe(8);
    expect(sample).toEqual([...sample].sort((a, b) => a - b));
    expect(Math.min(...sample)).toBeGreaterThanOrEqual(10);
    expect(Math.max(...sample)).toBeLessThanOrEqual(30);
  });
});

describe("generateLog", () => {
  it("is deterministic", () => {
    expect(generateLog(DEMO_PROFILE)).toEqual(generateLog(DEMO_PROFILE));
  });

  it("never gives two Problems of a profile the same name", () => {
    for (const profile of [DEMO_PROFILE, ...PERSONAS.flatMap((p) => p.profile ?? [])]) {
      const names = generateLog(profile).problems.map((p) => p.name);
      expect(new Set(names).size).toBe(names.length);
    }
  });

  it("only attaches Attempts to known Problems, on or before today, with sane values", () => {
    for (const profile of [DEMO_PROFILE, ...PERSONAS.flatMap((p) => p.profile ?? [])]) {
      const log = generateLog(profile);
      const names = new Set(log.problems.map((p) => p.name));
      for (const attempt of log.attempts) {
        expect(names.has(attempt.problem)).toBe(true);
        expect(attempt.ago).toBeGreaterThanOrEqual(0);
        expect(attempt.minutes).toBeGreaterThanOrEqual(4);
        expect(attempt.minutes).toBeLessThanOrEqual(120);
      }
    }
  });

  it("scales solve times by the pace: `start` on the oldest day, `end` today, nothing else", () => {
    const base: Profile = {
      seed: "pace",
      phases: [
        {
          from: 40,
          to: 0,
          activeDays: 6,
          mustInclude: [40, 0],
          skill: 0.5,
          problems: [lc(217), lc(242), lc(1), lc(49), lc(347), lc(125)],
        },
      ],
    };
    const plain = generateLog(base);
    const paced = generateLog({ ...base, pace: { start: 2, end: 0.5 } });
    const strip = (log: GeneratedLog) => log.attempts.map(({ minutes, ...rest }) => rest);
    expect(strip(paced)).toEqual(strip(plain));
    expect(paced.problems).toEqual(plain.problems);
    paced.attempts.forEach((attempt, index) => {
      const factor = 0.5 + (1.5 * attempt.ago) / 40;
      // Both round to whole minutes, at different steps: at most a minute and a half apart.
      const expected = Math.max(4, plain.attempts[index].minutes * factor);
      expect(Math.abs(attempt.minutes - expected)).toBeLessThanOrEqual(1.5);
    });
    expect(paced.attempts.some((a) => a.ago === 40)).toBe(true);
    expect(paced.attempts.some((a) => a.ago === 0)).toBe(true);
  });

  it("uses each reflection at most once per profile", () => {
    const log = generateLog(DEMO_PROFILE);
    const texts = log.attempts.flatMap((a) => (a.reflection ? [a.reflection] : []));
    expect(new Set(texts).size).toBe(texts.length);
    expect(Object.values(REFLECTIONS).every((pool) => pool.length >= 8)).toBe(true);
  });
});

describe("the demo log", () => {
  const log = generateLog(DEMO_PROFILE);
  const days = new Set(log.attempts.map((a) => a.ago));
  const activeIn = (from: number, to: number) => [...days].filter((d) => d >= to && d <= from);

  it("is a realistic size, not 100% solved, with a few Problems still open", () => {
    expect(log.problems.length).toBeGreaterThanOrEqual(50);
    expect(log.problems.length).toBeLessThanOrEqual(70);
    const open = unsolved(log).length;
    expect(open).toBeGreaterThanOrEqual(4);
    expect(open / log.problems.length).toBeLessThan(0.2);
  });

  it("has an active phase about four months ago, a quiet stretch and a recent block", () => {
    expect(activeIn(142, 108).length).toBeGreaterThanOrEqual(12);
    expect(activeIn(100, 50).length).toBeLessThanOrEqual(6);
    expect(activeIn(44, 0).length).toBeGreaterThanOrEqual(18);
    for (const ago of [0, 1, 2, 3]) expect(days.has(ago)).toBe(true);
    expect(Math.min(...days)).toBe(0);
  });

  it("mixes Easy, Medium and Hard in the recent block", () => {
    const recent = log.problems.filter((p) => p.createdAgo <= 44);
    const count = (d: string) => recent.filter((p) => p.difficulty === d).length;
    expect(count("Easy")).toBeGreaterThanOrEqual(5);
    expect(count("Medium")).toBeGreaterThanOrEqual(8);
    expect(count("Hard")).toBeGreaterThanOrEqual(2);
  });

  it("has exactly two Attempts with a redo date", () => {
    expect(log.attempts.filter((a) => a.redoIn !== null)).toHaveLength(2);
  });

  it("includes the user's own Problems, which have no LeetCode number or URL", () => {
    const custom = log.problems.filter((p) => p.leetcodeNumber === null);
    expect(custom.length).toBeGreaterThanOrEqual(6);
    expect(custom.every((p) => p.url === null)).toBe(true);
    const real = log.problems.filter((p) => p.leetcodeNumber !== null);
    expect(real.every((p) => p.url?.startsWith("https://leetcode.com/problems/"))).toBe(true);
  });

  it("carries reflections on a good share of Attempts", () => {
    const withText = log.attempts.filter((a) => a.reflection).length;
    expect(withText / log.attempts.length).toBeGreaterThan(0.4);
  });
});

describe("the personas", () => {
  const counts = Object.fromEntries(
    PERSONAS.map((p) => [p.email, p.profile ? generateLog(p.profile).problems.length : 0]),
  );

  it("match the seven on the sign-in form, with the same Problem counts", () => {
    expect(DEV_PERSONAS.map((p) => p.email).sort()).toEqual(PERSONAS.map((p) => p.email).sort());
    for (const persona of DEV_PERSONAS) expect(counts[persona.email]).toBe(persona.problems);
  });

  it("sit at the Plan's limit: Frank exactly 20, Fiona under, Larry over", () => {
    expect(counts["frank@leetlog.test"]).toBe(20);
    expect(counts["fiona@leetlog.test"]).toBeLessThan(20);
    expect(counts["larry@leetlog.test"]).toBeGreaterThan(20);
    expect(counts["peter@leetlog.test"]).toBeGreaterThan(20);
    expect(counts["lulu@leetlog.test"]).toBeGreaterThan(20);
  });

  it("leave Emil Empty with no Problems at all, and Newton New with none generated", () => {
    expect(PERSONAS.find((p) => p.email === "emil@leetlog.test")?.profile).toBeUndefined();
    expect(PERSONAS.find((p) => p.email === "newton@leetlog.test")?.profile).toBeUndefined();
  });

  it("leave Newton New and Emil Empty without extra knowledge", () => {
    expect(PERSONAS.find((p) => p.email === "newton@leetlog.test")?.knowledge).toBeUndefined();
    expect(PERSONAS.find((p) => p.email === "emil@leetlog.test")?.knowledge).toBeUndefined();
  });

  it("seed a full valid Display Name for some and none for others", () => {
    const seeded = PERSONAS.filter((p) => p.displayName);
    const bare = PERSONAS.filter((p) => !p.displayName);
    expect(seeded.length).toBeGreaterThanOrEqual(3);
    expect(bare.length).toBeGreaterThanOrEqual(3);
    for (const p of seeded)
      expect(checkDisplayName(p.displayName as string)).toMatchObject({ ok: true });
    expect(seeded.some((p) => p.displayName?.includes(" "))).toBe(true);
    for (const dev of DEV_PERSONAS)
      expect(dev.displayName).toBe(
        PERSONAS.find((p) => p.email === dev.email)?.displayName ?? null,
      );
  });

  describe("Peter, the landing showcase's user", () => {
    // Any day works: the log is in days ago.
    const today = "2026-12-01";
    const log = personaLog("peter@leetlog.test");
    const difficulty = new Map(log.problems.map((p) => [p.name, p.difficulty]));
    const trend = solveTimeTrend(
      log.attempts.map((a) => ({
        date: addDays(today, -a.ago),
        minutes: a.minutes,
        solved: a.solved,
        difficulty: difficulty.get(a.problem) ?? null,
      })),
      today,
    );
    const medians = (level: string) =>
      trend?.series.find((s) => s.difficulty === level)?.points.map((p) => p?.median ?? null) ?? [];

    it("is called Peter", () => {
      expect(PERSONAS.find((p) => p.email === "peter@leetlog.test")?.displayName).toBe("Peter");
    });

    it("logs at most three Attempts a day, so Recent reads like real practice", () => {
      const perDay = new Map<number, number>();
      for (const a of log.attempts) perDay.set(a.ago, (perDay.get(a.ago) ?? 0) + 1);
      expect(Math.max(...perDay.values())).toBeLessThanOrEqual(3);
    });

    it("solves every difficulty across the Solve time trend: Easy and Medium in every bucket", () => {
      expect(medians("Easy").every((m) => m !== null)).toBe(true);
      expect(medians("Medium").every((m) => m !== null)).toBe(true);
      expect(medians("Hard").filter((m) => m !== null).length).toBeGreaterThanOrEqual(5);
      for (const level of ["Easy", "Medium", "Hard"]) {
        expect(medians(level)[0], level).not.toBeNull();
        expect(medians(level).at(-1), level).not.toBeNull();
      }
    });

    it("gets faster: every median ends well below where it started, Hard closing in on Easy", () => {
      for (const level of ["Easy", "Medium", "Hard"]) {
        const [first, last] = [medians(level)[0] ?? 0, medians(level).at(-1) ?? 0];
        expect(last, level).toBeLessThan(first * 0.75);
      }
      const spread = (index: number) =>
        (medians("Hard").at(index) ?? 0) - (medians("Easy").at(index) ?? 0);
      expect(spread(-1)).toBeLessThan(spread(0) / 2);
    });
  });

  it("show Larry as lapsed: nothing logged in the last two months", () => {
    expect(
      Math.min(...personaLog("larry@leetlog.test").attempts.map((a) => a.ago)),
    ).toBeGreaterThan(60);
  });

  it("keep everyone else active recently", () => {
    for (const email of ["fiona", "frank", "peter", "lulu"]) {
      const log = personaLog(`${email}@leetlog.test`);
      expect(Math.min(...log.attempts.map((a) => a.ago))).toBeLessThanOrEqual(1);
    }
  });
});

describe("persona knowledge", () => {
  const withKnowledge = PERSONAS.filter((p) => p.knowledge && p.profile);
  const known = new Set(NEETCODE_150.map((p) => p.name));

  it("only names Templates and Patterns the catalog has", () => {
    for (const p of withKnowledge) {
      for (const name of p.knowledge?.templates ?? [])
        expect(
          TEMPLATES.map((t) => t.name),
          name,
        ).toContain(name);
      for (const title of p.knowledge?.patterns ?? [])
        expect(
          PATTERNS.map((x) => x.title),
          title,
        ).toContain(title);
    }
  });

  it("refers to real NeetCode problems and real Templates", () => {
    const templateNames = new Set(TEMPLATES.map((t) => t.name));
    for (const t of TEMPLATES) for (const n of t.problems) expect(known.has(n), n).toBe(true);
    for (const pattern of PATTERNS) {
      for (const n of pattern.problems) expect(known.has(n), n).toBe(true);
      for (const n of pattern.templates) expect(templateNames.has(n), n).toBe(true);
    }
    for (const n of HASH_MAP_PROBLEMS) expect(known.has(n), n).toBe(true);
  });

  it("gives every extra Template and Pattern at least one Problem link, so the Graph is connected", () => {
    for (const p of withKnowledge) {
      const names = personaLog(p.email).problems.map((x) => x.name);
      const links = knowledgeLinks(p.knowledge as NonNullable<typeof p.knowledge>, names);
      for (const name of p.knowledge?.templates ?? [])
        expect(
          links.some(
            (l) =>
              (l.a[1] === name && l.a[0] === "problem") ||
              (l.b[1] === name && l.b[0] === "template" && l.a[0] === "problem"),
          ),
          `${p.email}: ${name}`,
        ).toBe(true);
      for (const title of p.knowledge?.patterns ?? [])
        expect(
          links.some((l) => l.a[1] === title && l.b[0] === "problem"),
          `${p.email}: ${title}`,
        ).toBe(true);
    }
  });

  it("grows with the persona: Lulu has the most, Fiona the least", () => {
    const count = (email: string) =>
      PERSONAS.find((p) => p.email === email)?.knowledge?.templates.length ?? 0;
    expect(count("lulu@leetlog.test")).toBe(TEMPLATES.length);
    expect(count("lulu@leetlog.test")).toBeGreaterThan(count("peter@leetlog.test"));
    expect(count("peter@leetlog.test")).toBeGreaterThan(count("larry@leetlog.test"));
    expect(count("larry@leetlog.test")).toBeGreaterThan(count("fiona@leetlog.test"));
  });
});

describe("seeded Submissions", () => {
  const seasoned = ["fiona", "frank", "peter", "lulu", "larry"].map((n) => `${n}@leetlog.test`);
  const logs: [string, GeneratedLog][] = [
    ["demo", generateLog(DEMO_PROFILE)],
    ...seasoned.map((email) => [email, personaLog(email)] as [string, GeneratedLog]),
  ];

  it("go to several of the most recent Attempts of the Demo user and every seasoned persona", () => {
    for (const [who, log] of logs) {
      const attempts = new Set(log.submissions.map((s) => `${s.problem}@${s.ago}`));
      expect(attempts.size, who).toBeGreaterThanOrEqual(5);
      const newest = Math.min(...log.attempts.map((a) => a.ago));
      expect(Math.min(...log.submissions.map((s) => s.ago)), who).toBeLessThanOrEqual(newest + 3);
    }
  });

  const byAttempt = (log: GeneratedLog) => {
    const groups = new Map<string, GeneratedLog["submissions"]>();
    for (const s of log.submissions) {
      const key = `${s.problem}@${s.ago}`;
      groups.set(key, [...(groups.get(key) ?? []), s]);
    }
    return groups;
  };

  it("belong to an Attempt of the log: one to four, in time order within its day", () => {
    for (const [who, log] of logs) {
      // The SQL finds the Attempt by Problem and day, so that pair must name one Attempt.
      const keys = log.attempts.map((a) => `${a.problem}@${a.ago}`);
      const attempts = new Set(keys);
      expect(attempts.size, who).toBe(keys.length);
      for (const [key, subs] of byAttempt(log)) {
        expect(attempts.has(key), `${who} ${key}`).toBe(true);
        expect(subs.length).toBeGreaterThanOrEqual(1);
        expect(subs.length).toBeLessThanOrEqual(4);
        const times = subs.map((s) => s.at);
        expect(times, `${who} ${key}`).toEqual([...times].sort((a, b) => a - b));
        expect(new Set(times).size).toBe(times.length);
        expect(Math.min(...times)).toBeGreaterThanOrEqual(6 * 3600);
        expect(Math.max(...times)).toBeLessThan(24 * 3600);
      }
    }
  });

  it("end on Accepted unless the Attempt is a No, which never has an Accepted one", () => {
    for (const [who, log] of logs) {
      const groups = byAttempt(log);
      for (const attempt of log.attempts) {
        const subs = groups.get(`${attempt.problem}@${attempt.ago}`);
        if (!subs) continue;
        const accepted = subs.map((s) => s.status === "accepted");
        if (attempt.solved === "No") expect(accepted.some(Boolean), who).toBe(false);
        else {
          expect(accepted.at(-1), `${who} ${attempt.problem}`).toBe(true);
          // Failed submits come first; a second Accepted only chases a better runtime.
          expect(accepted.indexOf(true)).toBe(accepted.lastIndexOf(false) + 1);
        }
      }
    }
  });

  it("start some sittings with a Wrong Answer or a Time Limit Exceeded before the Accepted one", () => {
    const all = logs.flatMap(([, log]) => [...byAttempt(log).values()]);
    const startsWith = (status: string) =>
      all.filter((subs) => subs[0]?.status === status && subs.at(-1)?.status === "accepted");
    expect(startsWith("wrong_answer").length).toBeGreaterThanOrEqual(5);
    expect(startsWith("time_limit_exceeded").length).toBeGreaterThanOrEqual(1);
    expect(all.filter((subs) => subs.length === 1).length).toBeGreaterThanOrEqual(5);
  });

  it("carry LeetCode's fields: stats on Accepted, the failing test on a failed submit", () => {
    for (const [, log] of logs) {
      for (const s of log.submissions) {
        expect(s.language).toBe("python3");
        expect(s.externalId).toMatch(/^\d{10}$/);
        expect(s.passedTests).toBeLessThanOrEqual(s.totalTests);
        if (s.status === "accepted") {
          expect(s.passedTests).toBe(s.totalTests);
          expect(s.runtimeMs).not.toBeNull();
          expect(s.memoryKb).toBeGreaterThan(10_000);
          expect(s.runtimePercentile).toBeGreaterThan(0);
          expect(s.runtimePercentile).toBeLessThanOrEqual(100);
          expect(s.memoryPercentile).toBeLessThanOrEqual(100);
          expect(s.failedInput).toBeNull();
        } else {
          expect(s.passedTests).toBeLessThan(s.totalTests);
          expect(s.runtimeMs).toBeNull();
          expect(s.failedInput).toBeTruthy();
        }
        if (s.status === "wrong_answer") {
          expect(s.actualOutput).toBeTruthy();
          expect(s.expectedOutput).toBeTruthy();
          expect(s.actualOutput).not.toBe(s.expectedOutput);
        }
        if (s.status === "runtime_error") expect(s.errorMessage).toMatch(/Error/);
      }
      const ids = log.submissions.map((s) => s.externalId);
      expect(new Set(ids).size).toBe(ids.length);
    }
  });

  it("come from a catalog of at least 12 real NeetCode problems in plain, real Python", () => {
    const known = new Set(NEETCODE_150.map((p) => p.name));
    expect(SUBMIT_CATALOG.length).toBeGreaterThanOrEqual(12);
    for (const s of SUBMIT_CATALOG) {
      expect(known.has(s.problem), s.problem).toBe(true);
      for (const code of [s.code, ...s.failures.map((f) => f.code)]) {
        expect(code, s.problem).toMatch(/^(# Definition|class )/);
        expect(code, s.problem).not.toMatch(/sample|test|TODO/i);
        expect(code, s.problem).not.toMatch(/\t/);
      }
    }
    const used = new Set(logs.flatMap(([, log]) => log.submissions.map((s) => s.problem)));
    expect(used.size).toBeGreaterThanOrEqual(12);
  });
});

describe("committed seed SQL", () => {
  it("matches the generator (run `pnpm seed:generate`)", () => {
    expect(read(DEMO_SEED_PATH)).toBe(buildDemoSeed(read(DEMO_SEED_PATH)));
    expect(read(PERSONA_SEED_PATH)).toBe(buildPersonaSeed(read(PERSONA_SEED_PATH)));
  });

  it("keeps today's Submissions in the past: the day's last one at most now, the others the same gaps before it", () => {
    const log = generateLog(DEMO_PROFILE);
    const today = log.submissions.filter((s) => s.ago === 0);
    expect(today.length).toBeGreaterThanOrEqual(2);
    const sql = renderLogSql({ ...log, problems: [], attempts: [] });
    // Each row carries the seconds until its day's last submit; the time is capped at now() minus that.
    expect(sql.replace(/\s+/g, " ")).toContain(
      "least((current_date - v.ago)::timestamptz + make_interval(secs => v.at), now() - make_interval(secs => v.lead + 120))",
    );
    const last = Math.max(...today.map((s) => s.at));
    for (const s of today) {
      expect(sql, s.externalId).toContain(`, ${s.ago}, ${s.at}, ${last - s.at}, '${s.externalId}'`);
    }
  });

  it("inserts the Submissions of the demo and the seasoned personas, none for Newton or Emil", () => {
    const blocks = read(PERSONA_SEED_PATH).split("-- BEGIN GENERATED ").slice(1);
    expect(read(DEMO_SEED_PATH)).toContain("insert into public.submissions");
    expect(blocks).toHaveLength(5);
    for (const block of blocks) expect(block).toContain("insert into public.submissions");
  });

  it("uses day offsets, never absolute dates, so it stays fresh", () => {
    const sql = read(DEMO_SEED_PATH);
    expect(sql).toContain("current_date - v.ago");
    expect(sql).not.toMatch(/'20\d\d-\d\d-\d\d'/);
  });
});
