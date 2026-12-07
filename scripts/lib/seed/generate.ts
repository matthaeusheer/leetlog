/**
 * Deterministic generator for believable practice logs (demo and test personas).
 *
 * Pure: no clock, no I/O. A profile plus its seed always give the same output,
 * and dates are "days ago" offsets, so rendering them as `current_date - n`
 * keeps a log fresh every day. See docs/adr/0003-generated-seed-sql.md.
 */

import type { Difficulty, LoggedSolveStatus } from "../../../src/lib/enums";
import {
  type CatalogProblem,
  catalogProblem,
  neetcodeUrl,
} from "../../../src/lib/knowledge/neetcode150";
import { REFLECTIONS, TOPIC_NOTES } from "./reflections";
import { createRng, hashSeed, type Rng } from "./rng";
import { type GeneratedSubmission, generateSubmissions } from "./submissions";

export type ProblemSpec = {
  /** LeetCode number, looked up in the NeetCode 150 catalog. */
  number?: number;
  /** One of the user's own problems (no LeetCode number or URL). */
  custom?: { name: string; topic: string; difficulty: Difficulty };
  /** `stuck`: never solved, last Attempt is "No". `untried`: logged, no Attempts yet. */
  outcome?: "stuck" | "untried";
  /** Reflection for the first Attempt, replacing a generated one. */
  note?: string;
};

export type Phase = {
  /** Days-ago window, `from` the older end (inclusive). */
  from: number;
  to: number;
  /** How many distinct days in the window get a first Attempt (at most the number of problems). */
  activeDays: number;
  /** Days ago that must be active (e.g. today and yesterday, for a running streak). */
  mustInclude?: number[];
  /** 0..1, higher means more clean solves. */
  skill: number;
  problems: ProblemSpec[];
};

export type Profile = {
  /** Seeds the RNG; changing it reshuffles the whole log. */
  seed: string;
  phases: Phase[];
  /** Redo dates on a problem's latest Attempt: `in` days from today (negative = overdue). */
  redos?: { problem: string; in: number }[];
  /**
   * Getting faster with practice: solve times are multiplied by `start` on the
   * oldest phase's first day, by `end` today, and by a straight line between.
   * Absent: no change. Draws nothing from the RNG, so the rest of the log stays.
   */
  pace?: { start: number; end: number };
  /**
   * How many of the most recent Attempts on problems with a hand-written
   * solution get Submissions (./submissions.ts). Absent: none. Draws from its
   * own RNG, so the rest of the log stays.
   */
  submissions?: number;
};

export type GeneratedProblem = {
  name: string;
  leetcodeNumber: number | null;
  url: string | null;
  difficulty: Difficulty;
  topic: string;
  /** Days ago the problem was first logged. */
  createdAgo: number;
};

export type GeneratedAttempt = {
  problem: string;
  ago: number;
  minutes: number;
  solved: LoggedSolveStatus;
  redoIn: number | null;
  reflection: string | null;
};

export type GeneratedLog = {
  problems: GeneratedProblem[];
  attempts: GeneratedAttempt[];
  submissions: GeneratedSubmission[];
};

const FIRST_TRY: Record<Difficulty, Record<LoggedSolveStatus, number>> = {
  Easy: { Yes: 78, "With hints": 15, "With solutions": 5, No: 2 },
  Medium: { Yes: 40, "With hints": 30, "With solutions": 15, No: 15 },
  Hard: { Yes: 8, "With hints": 17, "With solutions": 35, No: 40 },
};
const MINUTES: Record<Difficulty, [number, number]> = {
  Easy: [7, 18],
  Medium: [16, 38],
  Hard: [32, 62],
};
const ORDER: LoggedSolveStatus[] = ["No", "With solutions", "With hints", "Yes"];
const REFLECT_CHANCE: Record<LoggedSolveStatus, number> = {
  Yes: 0.3,
  "With hints": 0.7,
  "With solutions": 0.85,
  No: 0.9,
};

function resolve(spec: ProblemSpec) {
  if (spec.custom) {
    return {
      name: spec.custom.name,
      number: null,
      url: null,
      difficulty: spec.custom.difficulty,
      topic: spec.custom.topic,
    };
  }
  const entry: CatalogProblem | undefined = spec.number ? catalogProblem(spec.number) : undefined;
  if (!entry) throw new Error(`Unknown LeetCode number ${spec.number}`);
  return {
    name: entry.name,
    number: entry.number,
    url: neetcodeUrl(entry),
    difficulty: entry.difficulty,
    topic: entry.topic,
  };
}

/** The Problem's name as the profile refers to it (for `redos`). */
export function specName(spec: ProblemSpec): string {
  return resolve(spec).name;
}

function shift(status: LoggedSolveStatus, steps: number): LoggedSolveStatus {
  const index = ORDER.indexOf(status);
  return ORDER[Math.max(0, Math.min(ORDER.length - 1, index + steps))] as LoggedSolveStatus;
}

export function generateLog(profile: Profile): GeneratedLog {
  const rng = createRng(hashSeed(profile.seed));
  const usedReflections = new Set<string>();

  // 1. Pick the active days of each phase.
  const phaseDays = profile.phases.map((phase) => {
    const must = (phase.mustInclude ?? []).filter((d) => d >= phase.to && d <= phase.from);
    const free = Array.from({ length: phase.from - phase.to + 1 }, (_, i) => phase.to + i).filter(
      (day) => !must.includes(day),
    );
    const extra = rng
      .sample(0, free.length - 1, Math.max(0, phase.activeDays - must.length))
      .map((index) => free[index] as number);
    return [...new Set([...must, ...extra])].sort((a, b) => b - a);
  });
  const allDays = [...new Set(phaseDays.flat())].sort((a, b) => b - a);

  const problems: GeneratedProblem[] = [];
  const attempts: GeneratedAttempt[] = [];

  const reflect = (
    status: LoggedSolveStatus,
    topic: string,
    repeat: boolean,
    note?: string,
  ): string | null => {
    if (note) return note;
    if (!rng.chance(REFLECT_CHANCE[status])) return null;
    const primary = repeat && status !== "No" ? REFLECTIONS.repeat : (TOPIC_NOTES[topic] ?? []);
    for (let tries = 0; tries < 6; tries++) {
      const pool = rng.chance(0.45) ? primary : REFLECTIONS[status];
      const choice = pool.length ? rng.pick(pool) : undefined;
      if (choice && !usedReflections.has(choice)) {
        usedReflections.add(choice);
        return choice;
      }
    }
    return null;
  };

  const oldest = Math.max(0, ...profile.phases.map((phase) => phase.from));
  const paceAt = (ago: number) => {
    const { pace } = profile;
    if (!pace) return 1;
    return oldest ? pace.end + ((pace.start - pace.end) * ago) / oldest : pace.end;
  };

  const minutesFor = (
    difficulty: Difficulty,
    status: LoggedSolveStatus,
    repeat: boolean,
    ago: number,
  ) => {
    const [low, high] = MINUTES[difficulty];
    let minutes = rng.int(low, high);
    if (status === "With hints") minutes *= 1.2;
    if (status === "With solutions") minutes *= 1.4;
    if (status === "No") minutes = Math.min(minutes * 1.3, 50);
    if (repeat) minutes *= 0.7;
    return Math.max(4, Math.round(minutes * paceAt(ago)));
  };

  // 2. Walk each phase's problems in order, spreading first Attempts over its days.
  const firsts: {
    name: string;
    ago: number;
    status: LoggedSolveStatus;
    stuck: boolean;
    topic: string;
    difficulty: Difficulty;
  }[] = [];
  profile.phases.forEach((phase, phaseIndex) => {
    const days = phaseDays[phaseIndex] ?? [];
    const count = phase.problems.length;
    phase.problems.forEach((spec, i) => {
      const info = resolve(spec);
      const ago = days.length
        ? (days[Math.min(days.length - 1, Math.floor((i * days.length) / count))] as number)
        : phase.to;
      const stuck = spec.outcome === "stuck";
      if (spec.outcome === "untried") {
        problems.push({
          name: info.name,
          leetcodeNumber: info.number,
          url: info.url,
          difficulty: info.difficulty,
          topic: info.topic,
          createdAgo: ago,
        });
        return;
      }
      let status: LoggedSolveStatus = stuck ? "No" : rng.weighted(FIRST_TRY[info.difficulty]);
      if (!stuck && rng.chance((1 - phase.skill) * 0.3)) status = shift(status, -1);
      if (!stuck && rng.chance(phase.skill * 0.15)) status = shift(status, 1);
      attempts.push({
        problem: info.name,
        ago,
        minutes: minutesFor(info.difficulty, status, false, ago),
        solved: status,
        redoIn: null,
        reflection: reflect(status, info.topic, false, spec.note),
      });
      problems.push({
        name: info.name,
        leetcodeNumber: info.number,
        url: info.url,
        difficulty: info.difficulty,
        topic: info.topic,
        createdAgo: ago,
      });
      firsts.push({
        name: info.name,
        ago,
        status,
        stuck,
        topic: info.topic,
        difficulty: info.difficulty,
      });
    });
  });

  // 3. Follow-up Attempts: on the active day nearest to a gap after the previous one.
  for (const first of firsts) {
    let ago = first.ago;
    let status = first.status;
    const wantsMore = (current: LoggedSolveStatus, round: number) =>
      first.stuck
        ? round === 0 && rng.chance(0.5)
        : current === "Yes"
          ? round === 0 && rng.chance(0.12)
          : rng.chance(round === 0 ? 0.85 : 0.5);
    for (let round = 0; round < 2 && wantsMore(status, round); round++) {
      const gap = rng.int(7, first.difficulty === "Hard" ? 40 : 32);
      const candidates = allDays.filter((day) => day <= ago - 6);
      if (!candidates.length) break;
      const target = ago - gap;
      const next = candidates.reduce((best, day) =>
        Math.abs(day - target) < Math.abs(best - target) ? day : best,
      );
      status = first.stuck
        ? "No"
        : status === "Yes"
          ? "Yes"
          : shift(status, rng.chance(0.8) ? 1 : 2);
      attempts.push({
        problem: first.name,
        ago: next,
        minutes: minutesFor(first.difficulty, status, true, next),
        solved: status,
        redoIn: null,
        reflection: reflect(status, first.topic, true),
      });
      ago = next;
    }
  }

  attempts.sort((a, b) => b.ago - a.ago || a.problem.localeCompare(b.problem));
  problems.sort((a, b) => b.createdAgo - a.createdAgo || a.name.localeCompare(b.name));

  // 4. Redo dates on the latest Attempt of the named problems.
  for (const redo of profile.redos ?? []) {
    const own = attempts.filter((a) => a.problem === redo.problem);
    const latest = own[own.length - 1];
    if (!latest) throw new Error(`redo: no Attempts for "${redo.problem}"`);
    latest.redoIn = redo.in;
  }

  const submissions = profile.submissions
    ? generateSubmissions(attempts, profile.seed, profile.submissions)
    : [];
  return { problems, attempts, submissions };
}

export type { Rng };
