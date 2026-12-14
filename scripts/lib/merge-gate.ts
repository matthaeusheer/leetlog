/**
 * Pure merge decision for the Renovate fix agent (ADR 0014) and the Improvement loop's record PRs
 * (ADR 0025): PR data in, verdict out, no I/O.
 * The CLI that reads the PR with `gh` and merges is scripts/renovate-merge-gate.ts.
 */

/** A check run, as in `gh pr view --json statusCheckRollup`. */
export type CheckRun = {
  __typename: "CheckRun";
  name: string;
  status: string;
  conclusion: string | null;
};
/** A commit status, as in `gh pr view --json statusCheckRollup`. */
export type StatusContext = { __typename: "StatusContext"; context: string; state: string };

/** The fields of `gh pr view <n> --json number,state,isDraft,...` the decision reads. */
export type PullRequest = {
  number: number;
  state: string;
  isDraft: boolean;
  baseRefName: string;
  headRefName: string;
  author: { login: string };
  labels: { name: string }[];
  mergeable: string;
  statusCheckRollup: (CheckRun | StatusContext)[];
  /** The changed files (`--json files`); only a kind with `onlyUnder` reads them. */
  files?: { path: string }[];
};

export type Decision = { merge: true } | { merge: false; reason: string };

const refuse = (reason: string): Decision => ({ merge: false, reason });

/**
 * Why a check is not green, or null when it is. Only SUCCESS counts: NEUTRAL and SKIPPED are
 * refused too, because without branch protection nothing says which checks are required, and a
 * skipped job is a check that did not run ("nothing ran" is not green).
 */
function notGreen(check: CheckRun | StatusContext): string | null {
  if (check.__typename === "StatusContext") {
    return check.state === "SUCCESS" ? null : `status "${check.context}" is ${check.state}`;
  }
  if (check.status !== "COMPLETED") {
    return `check "${check.name}" has not completed (${check.status})`;
  }
  return check.conclusion === "SUCCESS"
    ? null
    : `check "${check.name}" concluded ${check.conclusion ?? "without a conclusion"}`;
}

const MAJOR = "the PR is labelled major without low-risk-major: such majors are never merged here";

/**
 * Renovate adds this next to `major` for the majors renovate.json lists as low-risk (CI and dev
 * tooling, type packages, GitHub Actions). Only a Renovate PR may use it to pass.
 */
const LOW_RISK_MAJOR = "low-risk-major";

/**
 * Who opens each kind of PR: Renovate its own, the bot user the fix agent's fixes and reverts and
 * the Improvement loop's records.
 */
const RENOVATE = "app/renovate";
const BOT = "matthaeusheer-bot";

/**
 * The PRs the gate may merge, by branch prefix: a non-major or low-risk major Renovate PR, the fix
 * agent's non-major fix-forward of a broken Test environment, or its revert of a Renovate merge
 * (ADR 0014); a record of Owner feedback that changes only docs/improvements/ (ADR 0025).
 * `majorAllowed`: true, false, or "low-risk" (only with the low-risk-major label). `onlyUnder`:
 * every changed file must sit under this folder.
 */
type Kind = {
  prefix: string;
  what: string;
  author: string;
  label: string | null;
  majorAllowed: boolean | "low-risk";
  onlyUnder?: string;
};

const KINDS: readonly Kind[] = [
  // A revert restores the previous version, so it needs no `major` check.
  {
    prefix: "renovate-revert/",
    what: "a revert",
    author: BOT,
    label: "agent-revert",
    majorAllowed: true,
  },
  {
    prefix: "renovate-fix/",
    what: "a fix",
    author: BOT,
    label: "agent-fix",
    majorAllowed: false,
  },
  {
    prefix: "renovate/",
    what: "a Renovate update",
    author: RENOVATE,
    label: null,
    majorAllowed: "low-risk",
  },
  {
    prefix: "improvement-feedback/",
    what: "an Owner feedback record",
    author: BOT,
    label: "improvement-feedback",
    majorAllowed: false,
    onlyUnder: "docs/improvements/",
  },
];

/** Why the PR is not one the gate may merge, or null when it is. */
function notAllowedKind(pr: PullRequest): string | null {
  const labels = new Set(pr.labels.map((l) => l.name));
  const branch = pr.headRefName;
  const kind = KINDS.find((k) => branch.startsWith(k.prefix));
  if (!kind) {
    return `branch ${branch} is not ${KINDS.map((k) => `${k.prefix}*`).join(", ")}`;
  }
  if (branch === "renovate/configure") return "the PR is Renovate's onboarding PR";
  if (pr.author.login !== kind.author) {
    return `branch ${branch} looks like ${kind.what} but the PR was opened by ${pr.author.login}, not ${kind.author}`;
  }
  if (kind.label && !labels.has(kind.label)) {
    return `branch ${branch} looks like ${kind.what} but the PR is not labelled ${kind.label}`;
  }
  if (kind.onlyUnder) {
    const under = kind.onlyUnder;
    if (!pr.files?.length) return "the PR's changed files are unknown or empty";
    const outside = pr.files.find((f) => !f.path.startsWith(under));
    if (outside) {
      return `${outside.path} is outside ${under}, the only place a record PR may change`;
    }
  }
  if (!labels.has("major") || kind.majorAllowed === true) return null;
  return kind.majorAllowed === "low-risk" && labels.has(LOW_RISK_MAJOR) ? null : MAJOR;
}

export function decideMerge(pr: PullRequest): Decision {
  if (pr.state !== "OPEN") return refuse(`the PR is ${pr.state}, not OPEN`);
  if (pr.isDraft) return refuse("the PR is a draft");
  if (pr.baseRefName !== "main") return refuse(`the PR targets ${pr.baseRefName}, not main`);
  const kind = notAllowedKind(pr);
  if (kind) return refuse(kind);
  if (pr.mergeable === "CONFLICTING") return refuse("the PR has merge conflicts with main");
  if (pr.mergeable !== "MERGEABLE") {
    return refuse(`GitHub reports mergeable=${pr.mergeable}; retry once it has been computed`);
  }
  if (pr.statusCheckRollup.length === 0) {
    return refuse("no checks ran on the head commit");
  }
  for (const check of pr.statusCheckRollup) {
    const why = notGreen(check);
    if (why) return refuse(why);
  }
  return { merge: true };
}
