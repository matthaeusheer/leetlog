import { describe, expect, it } from "vitest";
import { decideMerge, type PullRequest } from "./merge-gate";

// Shapes as `gh pr view --json ...` returns them (seen on #243).
const passedRun = {
  __typename: "CheckRun",
  name: "Lint, typecheck, test, build",
  status: "COMPLETED",
  conclusion: "SUCCESS",
} as const;
const vercel = { __typename: "StatusContext", context: "Vercel", state: "SUCCESS" } as const;

const renovatePr: PullRequest = {
  number: 300,
  state: "OPEN",
  isDraft: false,
  baseRefName: "main",
  headRefName: "renovate/all-minor-patch",
  author: { login: "app/renovate" },
  labels: [{ name: "dependencies" }],
  mergeable: "MERGEABLE",
  statusCheckRollup: [passedRun, vercel],
};

describe("decideMerge", () => {
  it("merges a green non-major Renovate PR", () => {
    expect(decideMerge(renovatePr)).toEqual({ merge: true });
  });

  it("refuses the real onboarding PR #243", () => {
    const pr243: PullRequest = {
      number: 243,
      state: "OPEN",
      isDraft: false,
      baseRefName: "main",
      headRefName: "renovate/configure",
      author: { login: "app/renovate" },
      labels: [],
      mergeable: "MERGEABLE",
      statusCheckRollup: [
        { ...passedRun, conclusion: "FAILURE" },
        vercel,
        {
          __typename: "CheckRun",
          name: "Vercel Preview Comments",
          status: "COMPLETED",
          conclusion: "SUCCESS",
        },
      ],
    };
    expect(decideMerge(pr243)).toEqual({
      merge: false,
      reason: "the PR is Renovate's onboarding PR",
    });
  });

  describe("which PRs may merge at all", () => {
    const reason = (pr: Partial<PullRequest>) => {
      const d = decideMerge({ ...renovatePr, ...pr });
      return d.merge ? null : d.reason;
    };
    const revert: Partial<PullRequest> = {
      headRefName: "renovate-revert/all-minor-patch-2026-11-30",
      author: { login: "matthaeusheer-bot" },
      labels: [{ name: "agent-revert" }],
    };
    const fix: Partial<PullRequest> = {
      headRefName: "renovate-fix/test-after-all-minor-patch",
      author: { login: "matthaeusheer-bot" },
      labels: [{ name: "agent-fix" }],
    };

    it("refuses a renovate/* branch that Renovate did not open", () => {
      expect(reason({ author: { login: "someone" } })).toMatch(/opened by someone/);
      expect(reason({ author: { login: "matthaeusheer-bot" } })).toMatch(/opened by/);
    });

    it("refuses Renovate's onboarding PR even when it is green", () => {
      expect(reason({ headRefName: "renovate/configure" })).toMatch(/onboarding/);
    });

    it("refuses the agent's revert or fix-forward PR when someone else opened it", () => {
      expect(reason({ ...revert, author: { login: "app/renovate" } })).toMatch(/opened by/);
      expect(
        reason({
          headRefName: "renovate-fix/x",
          labels: [{ name: "agent-fix" }],
          author: { login: "someone" },
        }),
      ).toMatch(/opened by someone/);
    });

    it("refuses a Renovate PR labelled major", () => {
      expect(reason({ labels: [{ name: "dependencies" }, { name: "major" }] })).toMatch(/major/);
    });

    it("merges a Renovate major that Renovate labelled low-risk-major", () => {
      expect(
        decideMerge({
          ...renovatePr,
          headRefName: "renovate/renovate-45.x",
          labels: [{ name: "dependencies" }, { name: "major" }, { name: "low-risk-major" }],
        }),
      ).toEqual({ merge: true });
    });

    it("refuses low-risk-major on a fix branch: fix-forwards stay non-major only", () => {
      expect(
        reason({
          ...fix,
          labels: [{ name: "agent-fix" }, { name: "major" }, { name: "low-risk-major" }],
        }),
      ).toMatch(/major/);
    });

    it("refuses a branch that is not Renovate's", () => {
      expect(reason({ headRefName: "feat/something" })).toMatch(/feat\/something/);
      expect(reason({ headRefName: "my-renovate/x" })).toMatch(/my-renovate\/x/);
    });

    it("merges the fix agent's revert of a Renovate merge", () => {
      expect(decideMerge({ ...renovatePr, ...revert })).toEqual({ merge: true });
    });

    it("refuses a revert branch without the agent-revert label", () => {
      expect(reason({ ...revert, labels: [{ name: "dependencies" }] })).toMatch(/agent-revert/);
    });

    it("refuses the agent-revert label on any other branch", () => {
      expect(reason({ ...revert, headRefName: "revert-301-renovate/x" })).toMatch(
        /revert-301-renovate\/x/,
      );
    });

    it("merges the fix agent's fix-forward branch", () => {
      expect(decideMerge({ ...renovatePr, ...fix })).toEqual({ merge: true });
    });

    it("refuses a fix branch without the agent-fix label", () => {
      expect(reason({ ...fix, labels: [{ name: "dependencies" }] })).toMatch(/agent-fix/);
    });

    it("refuses a fix branch labelled major", () => {
      expect(reason({ ...fix, labels: [{ name: "agent-fix" }, { name: "major" }] })).toMatch(
        /major/,
      );
    });

    it("refuses a PR that is not open", () => {
      expect(reason({ state: "CLOSED" })).toMatch(/CLOSED/);
      expect(reason({ state: "MERGED" })).toMatch(/MERGED/);
    });

    it("refuses a draft", () => {
      expect(reason({ isDraft: true })).toMatch(/draft/);
    });

    it("refuses a PR that does not target main, revert or not", () => {
      expect(reason({ baseRefName: "release" })).toMatch(/release/);
      expect(reason({ ...revert, baseRefName: "release" })).toMatch(/release/);
    });

    it("refuses a conflicting PR, and one whose mergeability GitHub has not computed yet", () => {
      expect(reason({ mergeable: "CONFLICTING" })).toMatch(/conflict/);
      expect(reason({ mergeable: "UNKNOWN" })).toMatch(/UNKNOWN/);
    });
  });

  describe("checks on the head commit", () => {
    const withChecks = (...checks: PullRequest["statusCheckRollup"]) =>
      decideMerge({ ...renovatePr, statusCheckRollup: checks });
    const refused = (d: ReturnType<typeof decideMerge>) => (d.merge ? null : d.reason);

    it("refuses while a check run is still running", () => {
      for (const status of ["QUEUED", "IN_PROGRESS", "PENDING", "WAITING"]) {
        expect(refused(withChecks({ ...passedRun, status, conclusion: null }, vercel))).toMatch(
          /Lint, typecheck, test, build.*not completed/,
        );
      }
    });

    it("refuses a failed check run", () => {
      expect(refused(withChecks({ ...passedRun, conclusion: "FAILURE" }, vercel))).toMatch(
        /Lint, typecheck, test, build.*FAILURE/,
      );
    });

    it("refuses every unsuccessful conclusion, neutral and skipped included", () => {
      for (const conclusion of [
        "CANCELLED",
        "TIMED_OUT",
        "ACTION_REQUIRED",
        "STARTUP_FAILURE",
        "STALE",
        "NEUTRAL",
        "SKIPPED",
      ]) {
        expect(refused(withChecks({ ...passedRun, conclusion }, vercel))).toContain(conclusion);
      }
    });

    it("refuses a pending or failed commit status", () => {
      for (const state of ["PENDING", "EXPECTED", "FAILURE", "ERROR"]) {
        expect(refused(withChecks(passedRun, { ...vercel, state }))).toMatch(/Vercel.*/);
      }
    });

    it("refuses when no check ran at all", () => {
      expect(refused(withChecks())).toMatch(/no checks/);
    });
  });
});

describe("improvement-feedback record PRs (ADR 0025)", () => {
  const record: PullRequest = {
    ...renovatePr,
    number: 460,
    headRefName: "improvement-feedback/451",
    author: { login: "matthaeusheer-bot" },
    labels: [{ name: "improvement-feedback" }],
    files: [{ path: "docs/improvements/log.md" }, { path: "docs/improvements/lessons.md" }],
  };
  const reason = (pr: Partial<PullRequest>) => {
    const d = decideMerge({ ...record, ...pr });
    return d.merge ? null : d.reason;
  };

  it("merges a green record PR that changes only docs/improvements", () => {
    expect(decideMerge(record)).toEqual({ merge: true });
  });

  it("refuses one opened by someone else", () => {
    expect(reason({ author: { login: "matthaeusheer" } })).toMatch(
      /opened by matthaeusheer, not matthaeusheer-bot/,
    );
  });

  it("refuses one without the improvement-feedback label", () => {
    expect(reason({ labels: [] })).toMatch(/not labelled improvement-feedback/);
  });

  it("refuses one that changes a file outside docs/improvements", () => {
    expect(
      reason({ files: [{ path: "docs/improvements/log.md" }, { path: "src/app/page.tsx" }] }),
    ).toBe("src/app/page.tsx is outside docs/improvements/, the only place a record PR may change");
  });

  it("refuses a path that only starts like the folder", () => {
    expect(reason({ files: [{ path: "docs/improvements-evil.md" }] })).toMatch(/outside/);
  });

  it("refuses one whose files are unknown or empty", () => {
    expect(reason({ files: undefined })).toBe("the PR's changed files are unknown or empty");
    expect(reason({ files: [] })).toBe("the PR's changed files are unknown or empty");
  });

  it("still requires green checks", () => {
    expect(reason({ statusCheckRollup: [] })).toBe("no checks ran on the head commit");
  });

  it("does not restrict files on Renovate PRs", () => {
    expect(decideMerge({ ...renovatePr, files: [{ path: "package.json" }] })).toEqual({
      merge: true,
    });
  });
});
