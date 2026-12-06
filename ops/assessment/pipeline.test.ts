import { describe, expect, it } from "vitest";
import {
  type AssessmentDb,
  FAILURES,
  type ModelInput,
  ModelRunError,
  type ModelRunner,
  parseEmails,
  type Snapshot,
  tick,
} from "./pipeline";

const SNAPSHOT: Snapshot = {
  goal: null,
  today: "2026-12-06",
  topics: [
    { name: "Arrays", position: 0 },
    { name: "Graphs", position: 1 },
  ],
  problems: [
    { name: "Two Sum", leetcode_number: 1, topic: "Arrays", difficulty: "Easy" },
    { name: "Number of Islands", leetcode_number: 200, topic: "Graphs", difficulty: "Medium" },
  ],
  attempts: [
    { problem: "Two Sum", date: "2026-12-01", minutes: 12, solved: "Yes", reflection: "hash map" },
  ],
  previous: null,
};

const next = (number: number, name = "Whatever", difficulty = "Easy") => ({
  number,
  name,
  difficulty,
  topic: "Arrays",
  why: "Practise it.",
});

const REPORT = {
  v: 1,
  summary: "You are solid on Arrays. Graphs need work.",
  topics: [
    { topic: "Arrays", standing: "solid", note: "Fast and steady." },
    { topic: "Graphs", standing: "weak", note: "One attempt." },
  ],
  focus: [{ topic: "Graphs", why: "Barely touched." }],
  next: [next(217), next(242), next(133)],
  changes: [],
};

/** A fake database that records what the worker called. */
function fakeDb(claimed: { id: string; user_id: string } | null = { id: "a1", user_id: "u1" }) {
  const calls: unknown[][] = [];
  const db: AssessmentDb = {
    async syncUsers(emails) {
      calls.push(["syncUsers", emails]);
      return emails.length;
    },
    async claim() {
      calls.push(["claim"]);
      return claimed;
    },
    async snapshot(id) {
      calls.push(["snapshot", id]);
      return SNAPSHOT;
    },
    async complete(id, report, model) {
      calls.push(["complete", id, report, model]);
    },
    async fail(id, error) {
      calls.push(["fail", id, error]);
    },
  };
  return { db, calls };
}

const answering =
  (output: unknown, model = "claude-test-1"): ModelRunner =>
  async () => ({ output, model });

describe("tick", () => {
  it("completes a claimed request with the model's report", async () => {
    const { db, calls } = fakeDb();
    const outcome = await tick({ db, runModel: answering(REPORT), emails: ["you@example.com"] });

    expect(outcome).toEqual({ synced: 1, assessment: { id: "a1", status: "done" } });
    expect(calls.at(-1)).toEqual([
      "complete",
      "a1",
      {
        ...REPORT,
        // Names and difficulties come from the LeetCode catalog, not the model.
        next: [
          { ...next(217), name: "Contains Duplicate", difficulty: "Easy" },
          { ...next(242), name: "Valid Anagram", difficulty: "Easy" },
          { ...next(133), name: "Clone Graph", difficulty: "Medium" },
        ],
      },
      "claude-test-1",
    ]);
  });

  it("gives the model the snapshot and the NeetCode 150 problems not yet logged", async () => {
    const { db } = fakeDb();
    let seen: ModelInput | undefined;
    await tick({
      db,
      runModel: async (input) => {
        seen = input;
        return { output: REPORT, model: "m" };
      },
      emails: [],
    });

    expect(seen?.attempts).toEqual(SNAPSHOT.attempts);
    const numbers = seen?.candidates.map((c) => c.number) ?? [];
    expect(numbers).toHaveLength(148); // 150 minus Two Sum (1) and Number of Islands (200)
    expect(numbers).not.toContain(1);
    expect(numbers).not.toContain(200);
    expect(seen?.candidates).toContainEqual({
      number: 217,
      name: "Contains Duplicate",
      topic: "Arrays & Hashing",
      difficulty: "Easy",
    });
  });

  it("fails the request when the model's output is not a valid report", async () => {
    const { db, calls } = fakeDb();
    const outcome = await tick({
      db,
      runModel: answering({ ...REPORT, summary: "" }),
      emails: null,
    });

    expect(outcome.assessment).toEqual({ id: "a1", status: "failed", error: FAILURES.invalid });
    expect(calls.at(-1)).toEqual(["fail", "a1", FAILURES.invalid]);
  });

  it("drops Next problems that are not on LeetCode (or repeat) and keeps the rest", async () => {
    const { db, calls } = fakeDb();
    await tick({
      db,
      runModel: answering({
        ...REPORT,
        next: [next(217), next(99_999), next(242), next(217), next(133)],
      }),
      emails: null,
    });

    const [name, , report] = calls.at(-1) as [string, string, { next: { number: number }[] }];
    expect(name).toBe("complete");
    expect(report.next.map((p) => p.number)).toEqual([217, 242, 133]);
  });

  it("fails the request when fewer than 3 Next problems are real", async () => {
    const { db, calls } = fakeDb();
    await tick({
      db,
      runModel: answering({ ...REPORT, next: [next(217), next(99_998), next(99_999)] }),
      emails: null,
    });

    expect(calls.at(-1)).toEqual(["fail", "a1", FAILURES.unknownProblems]);
  });

  it("fails the request with the runner's message when the model times out", async () => {
    const { db, calls } = fakeDb();
    const outcome = await tick({
      db,
      runModel: async () => {
        throw new ModelRunError(FAILURES.timeout);
      },
      emails: null,
    });

    expect(outcome.assessment).toMatchObject({ status: "failed" });
    expect(calls.at(-1)).toEqual(["fail", "a1", FAILURES.timeout]);
  });

  it("fails the request with a generic message on any other error", async () => {
    const { db, calls } = fakeDb();
    await tick({
      db,
      runModel: async () => {
        throw new Error("secret detail: /home/someone/.claude");
      },
      emails: null,
    });

    expect(calls.at(-1)).toEqual(["fail", "a1", FAILURES.failed]);
  });

  it("syncs the allowlist every tick, even when there is no request", async () => {
    const { db, calls } = fakeDb(null);
    const outcome = await tick({ db, runModel: answering(REPORT), emails: ["you@example.com"] });

    expect(outcome).toEqual({ synced: 1, assessment: null });
    expect(calls).toEqual([["syncUsers", ["you@example.com"]], ["claim"]]);
  });

  it("syncs an empty allowlist (clearing it)", async () => {
    const { db, calls } = fakeDb(null);
    await tick({ db, runModel: answering(REPORT), emails: [] });

    expect(calls[0]).toEqual(["syncUsers", []]);
  });

  it("does not sync when the allowlist is not configured", async () => {
    const { db, calls } = fakeDb(null);
    const outcome = await tick({ db, runModel: answering(REPORT), emails: null });

    expect(outcome.synced).toBeNull();
    expect(calls).toEqual([["claim"]]);
  });

  it("fails the request and rethrows when storing the report fails", async () => {
    const { db, calls } = fakeDb();
    db.complete = async () => {
      throw new Error("connection lost");
    };

    await expect(tick({ db, runModel: answering(REPORT), emails: null })).rejects.toThrow(
      "connection lost",
    );
    expect(calls.at(-1)).toEqual(["fail", "a1", FAILURES.failed]);
  });
});

describe("parseEmails", () => {
  it("splits on commas, trims and lowercases, skipping empty entries", () => {
    expect(parseEmails(" You@Example.com, ,other@example.com ")).toEqual([
      "you@example.com",
      "other@example.com",
    ]);
  });

  it("is an empty list for an empty setting and null for a missing one", () => {
    expect(parseEmails("")).toEqual([]);
    expect(parseEmails(undefined)).toBeNull();
  });
});
