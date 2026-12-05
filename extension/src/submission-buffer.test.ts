import { describe, expect, it } from "vitest";
import type { AttemptRequest } from "@/lib/extension/attempt-request";
import type {
  AppendedSubmissions,
  SubmissionInput,
  SubmissionsRequest,
} from "@/lib/extension/submission-request";
import type { StorageArea } from "./panel/drafts";
import type { Result, Saved } from "./protocol";
import { submissionBuffers } from "./submission-buffer";

function fakeArea(): StorageArea & { items: Record<string, unknown> } {
  const items: Record<string, unknown> = {};
  return {
    items,
    async get(key) {
      return key in items ? { [key]: structuredClone(items[key]) } : {};
    },
    async set(values) {
      Object.assign(items, structuredClone(values));
    },
    async remove(key) {
      delete items[key];
    },
  };
}

const ATTEMPT_ID = "a0000000-0000-4000-8000-000000000001";
const PROBLEM_ID = "b0000000-0000-4000-8000-000000000001";

function attempt(number: number | null, name = "Two Sum"): AttemptRequest {
  return {
    problem: {
      id: PROBLEM_ID,
      facts: {
        site: "leetcode",
        slug: "two-sum",
        url: "https://leetcode.com/problems/two-sum/",
        name,
        number,
        difficulty: "Easy",
        topic: "Arrays & Hashing",
      },
      topic_id: null,
      difficulty: "Easy",
    },
    attempt: {
      id: ATTEMPT_ID,
      attempted_on: "2026-12-05",
      time_taken_min: 20,
      solved: "Yes",
      redo_on: null,
      reflection: null,
    },
  } as AttemptRequest;
}

function submission(
  n: number,
  status: SubmissionInput["status"] = "wrong_answer",
): SubmissionInput {
  return {
    id: `c0000000-0000-4000-8000-${String(n).padStart(12, "0")}`,
    submitted_at: "2026-12-05T10:00:00.000Z",
    site: "leetcode",
    external_id: String(1000 + n),
    status,
    language: "python3",
    code: "class Solution: ...",
    runtime_ms: null,
    memory_kb: null,
    runtime_percentile: null,
    memory_percentile: null,
    passed_tests: 12,
    total_tests: 63,
    failed_input: "[3,2,4]\n6",
    actual_output: "[]",
    expected_output: "[1,2]",
    error_message: null,
  };
}

const saved: Result<Saved> = {
  kind: "ok",
  value: { problemId: PROBLEM_ID, attemptId: ATTEMPT_ID, created: true },
};
const appended: Result<AppendedSubmissions> = { kind: "ok", value: { attemptId: ATTEMPT_ID } };

/** A LeetLog that answers each call with the next queued answer (else OK) and records it. */
function fakeLeetlog() {
  const saves: AttemptRequest[] = [];
  const appends: SubmissionsRequest[] = [];
  const saveAnswers: (Result<Saved> | Promise<Result<Saved>>)[] = [];
  const appendAnswers: Result<AppendedSubmissions>[] = [];
  return {
    saves,
    appends,
    saveAnswers,
    appendAnswers,
    async save(body: AttemptRequest) {
      saves.push(structuredClone(body));
      return saveAnswers.shift() ?? saved;
    },
    async append(body: SubmissionsRequest) {
      appends.push(structuredClone(body));
      return appendAnswers.shift() ?? appended;
    },
  };
}

function setup() {
  const area = fakeArea();
  const leetlog = fakeLeetlog();
  const clock = { today: "2026-12-05" };
  const buffers = submissionBuffers(area, leetlog, () => clock.today);
  return { area, leetlog, clock, buffers };
}

const ids = (list: SubmissionInput[] | undefined) => list?.map((s) => s.id);

describe("Submissions before a Save", () => {
  it("go with that problem's save and are cleared once it is saved", async () => {
    const { leetlog, buffers } = setup();
    await buffers.record("number:1", submission(1));
    await buffers.record("number:1", submission(2, "accepted"));
    await buffers.record("number:70", submission(3));

    expect(await buffers.save(attempt(1))).toEqual(saved);
    expect(ids(leetlog.saves[0]?.submissions)).toEqual([submission(1).id, submission(2).id]);

    await buffers.save(attempt(1));
    expect(leetlog.saves[1]).not.toHaveProperty("submissions");
    expect(leetlog.appends).toEqual([]);
  });

  it("are kept when the save fails, and go with the next one", async () => {
    const { leetlog, buffers } = setup();
    await buffers.record("number:1", submission(1));
    leetlog.saveAnswers.push({ kind: "network" });
    expect(await buffers.save(attempt(1))).toEqual({ kind: "network" });
    await buffers.save(attempt(1));
    expect(ids(leetlog.saves[1]?.submissions)).toEqual([submission(1).id]);
  });

  it("never stop the Attempt from saving: refused with them, it is sent again without", async () => {
    const { leetlog, buffers } = setup();
    await buffers.record("number:1", submission(1));
    leetlog.saveAnswers.push({ kind: "invalid", error: "submissions[0].code must be text" });
    expect(await buffers.save(attempt(1))).toEqual(saved);
    expect(leetlog.saves[1]).not.toHaveProperty("submissions");
    await buffers.save(attempt(1));
    expect(leetlog.saves[2]).not.toHaveProperty("submissions");
  });

  it("are kept when the form itself is refused", async () => {
    const { leetlog, buffers } = setup();
    await buffers.record("number:1", submission(1));
    const refused = { kind: "invalid", error: "attempt.attempted_on must be a date" } as const;
    leetlog.saveAnswers.push(refused, refused);
    expect(await buffers.save(attempt(1))).toEqual(refused);
    await buffers.save(attempt(1));
    expect(ids(leetlog.saves[2]?.submissions)).toEqual([submission(1).id]);
  });

  it("are keyed by name for a problem without a number", async () => {
    const { leetlog, buffers } = setup();
    await buffers.record("name:my problem", submission(1));
    await buffers.save(attempt(null, "  My Problem "));
    expect(ids(leetlog.saves[0]?.submissions)).toEqual([submission(1).id]);
  });

  it("are at most 50, the latest", async () => {
    const { leetlog, buffers } = setup();
    for (let n = 1; n <= 52; n++) await buffers.record("number:1", submission(n));
    await buffers.save(attempt(1));
    const sent = leetlog.saves[0]?.submissions ?? [];
    expect(sent).toHaveLength(50);
    expect(sent[0]?.id).toBe(submission(3).id);
    expect(sent[49]?.id).toBe(submission(52).id);
  });

  it("are recorded once per id", async () => {
    const { leetlog, buffers } = setup();
    await buffers.record("number:1", submission(1));
    await buffers.record("number:1", submission(1));
    await buffers.save(attempt(1));
    expect(ids(leetlog.saves[0]?.submissions)).toEqual([submission(1).id]);
  });

  it("read a broken entry as none", async () => {
    const { area, leetlog, buffers } = setup();
    area.items["submissions:number:1"] = { buffer: "lots" };
    await buffers.record("number:1", submission(1));
    await buffers.save(attempt(1));
    expect(ids(leetlog.saves[0]?.submissions)).toEqual([submission(1).id]);
  });
});

describe("a submit after the day's Save", () => {
  it("is appended to the saved Attempt at once", async () => {
    const { leetlog, buffers } = setup();
    await buffers.save(attempt(1));
    await buffers.record("number:1", submission(1, "accepted"));
    expect(leetlog.appends).toEqual([
      { attempt_id: ATTEMPT_ID, submissions: [submission(1, "accepted")] },
    ]);
    await buffers.record("number:1", submission(2));
    expect(ids(leetlog.appends[1]?.submissions)).toEqual([submission(2).id]);
  });

  it("is kept when appending fails, and retried with the next one", async () => {
    const { leetlog, buffers } = setup();
    await buffers.save(attempt(1));
    leetlog.appendAnswers.push({ kind: "network" });
    await buffers.record("number:1", submission(1));
    await buffers.record("number:1", submission(2));
    expect(ids(leetlog.appends[1]?.submissions)).toEqual([submission(1).id, submission(2).id]);
    await buffers.record("number:1", submission(3));
    expect(ids(leetlog.appends[2]?.submissions)).toEqual([submission(3).id]);
  });

  it("is dropped when the Attempt holds 50 already", async () => {
    const { leetlog, buffers } = setup();
    await buffers.save(attempt(1));
    leetlog.appendAnswers.push({
      kind: "invalid",
      error: "An attempt holds at most 50 submissions.",
    });
    await buffers.record("number:1", submission(1));
    await buffers.record("number:1", submission(2));
    expect(ids(leetlog.appends[1]?.submissions)).toEqual([submission(2).id]);
  });

  it("is kept on any other refusal, and retried with the next one", async () => {
    const { leetlog, buffers } = setup();
    await buffers.save(attempt(1));
    leetlog.appendAnswers.push({ kind: "invalid", error: "Something else" });
    await buffers.record("number:1", submission(1));
    await buffers.record("number:1", submission(2));
    expect(ids(leetlog.appends[1]?.submissions)).toEqual([submission(1).id, submission(2).id]);
  });

  it("goes with the next Save when the Attempt is gone", async () => {
    const { leetlog, buffers } = setup();
    await buffers.save(attempt(1));
    leetlog.appendAnswers.push({
      kind: "invalid",
      error: "attempt_id is not one of your Attempts",
    });
    await buffers.record("number:1", submission(1));
    await buffers.record("number:1", submission(2));
    expect(leetlog.appends).toHaveLength(1);
    await buffers.save(attempt(1));
    expect(ids(leetlog.saves[1]?.submissions)).toEqual([submission(1).id, submission(2).id]);
  });

  it("waits for a save still on its way, then is appended", async () => {
    const { leetlog, buffers } = setup();
    let answer: (result: Result<Saved>) => void = () => {};
    leetlog.saveAnswers.push(new Promise((resolve) => (answer = resolve)));
    const saving = buffers.save(attempt(1));
    const recording = buffers.record("number:1", submission(1));
    answer(saved);
    await Promise.all([saving, recording]);
    expect(leetlog.saves[0]).not.toHaveProperty("submissions");
    expect(ids(leetlog.appends[0]?.submissions)).toEqual([submission(1).id]);
  });
});

describe("a submit on a later day", () => {
  it("is buffered for the next Save, not appended", async () => {
    const { leetlog, clock, buffers } = setup();
    await buffers.save(attempt(1));
    clock.today = "2026-12-06";
    await buffers.record("number:1", submission(1));
    expect(leetlog.appends).toEqual([]);
    await buffers.save(attempt(1));
    expect(ids(leetlog.saves[1]?.submissions)).toEqual([submission(1).id]);
  });
});
