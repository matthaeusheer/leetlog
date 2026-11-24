/**
 * Pure merge decision for the Renovate fix agent (ADR 0014): PR data in, verdict out, no I/O.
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
  labels: { name: string }[];
  mergeable: string;
  statusCheckRollup: (CheckRun | StatusContext)[];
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

const MAJOR = "the PR is labelled major: majors are never merged here";

/**
 * Why the PR is not one the gate may merge: a non-major Renovate PR (`renovate/*`), the fix
 * agent's non-major fix-forward of a broken Test environment (`renovate-fix/*` + `agent-fix`), or
 * its revert of a Renovate merge (`renovate-revert/*` + `agent-revert`).
 */
function notAllowedKind(pr: PullRequest): string | null {
  const labels = new Set(pr.labels.map((l) => l.name));
  const branch = pr.headRefName;
  if (branch.startsWith("renovate-revert/")) {
    // A revert restores the previous version, so it needs no `major` check.
    return labels.has("agent-revert")
      ? null
      : `branch ${branch} looks like a revert but the PR is not labelled agent-revert`;
  }
  if (branch.startsWith("renovate-fix/")) {
    if (!labels.has("agent-fix")) {
      return `branch ${branch} looks like a fix but the PR is not labelled agent-fix`;
    }
    return labels.has("major") ? MAJOR : null;
  }
  if (branch.startsWith("renovate/")) {
    return labels.has("major") ? MAJOR : null;
  }
  return `branch ${branch} is not renovate/*, renovate-fix/* or renovate-revert/*`;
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
