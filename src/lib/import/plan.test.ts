import { describe, expect, it } from "vitest";
import type { ProblemFacts } from "@/lib/extension/problem-facts";
import { type ImportHistory, type ImportSubmission, parseImportHistory } from "./history";
import { type ExistingData, importWrites, localDay, planImport } from "./plan";

const NONE: ExistingData = { problems: [], attempts: [], submissions: [], topics: [] };

function facts(over: Partial<ProblemFacts> = {}): ProblemFacts {
  return {
    site: "leetcode",
    slug: "fibonacci-number",
    name: "Fibonacci Number",
    number: 509,
    difficulty: "Easy",
    topic: "1-D DP",
    url: "https://leetcode.com/problems/fibonacci-number/",
    ...over,
  };
}

let next = 0;
function sub(over: Partial<ImportSubmission> = {}): ImportSubmission {
  next++;
  return {
    id: `00000000-0000-4000-8000-${String(next).padStart(12, "0")}`,
    submitted_at: "2026-11-11T20:25:06.000Z",
    site: "leetcode",
    external_id: `lc-${next}`,
    status: "accepted",
    language: "python3",
    code: "print(1)",
    runtime_ms: 49,
    memory_kb: 18900,
    runtime_percentile: null,
    memory_percentile: null,
    passed_tests: null,
    total_tests: null,
    failed_input: null,
    actual_output: null,
    expected_output: null,
    error_message: null,
    problem: "fibonacci-number",
    ...over,
  };
}

const history = (
  submissions: ImportSubmission[],
  problems = [{ key: "fibonacci-number", facts: facts() }],
): ImportHistory => ({
  problems,
  submissions,
});

let ids = 0;
const newId = () => `id-${++ids}`;

describe("localDay", () => {
  it("is the day in the user's time zone", () => {
    expect(localDay("2026-11-11T23:30:00Z", "UTC")).toBe("2026-11-11");
    expect(localDay("2026-11-11T23:30:00Z", "Europe/Zurich")).toBe("2026-11-12");
    expect(localDay("2026-11-11T02:00:00Z", "America/Los_Angeles")).toBe("2026-11-10");
  });

  it("falls back to UTC for an unknown zone", () => {
    expect(localDay("2026-11-11T23:30:00Z", "Mars/Olympus")).toBe("2026-11-11");
  });
});

describe("planImport", () => {
  it("makes one Attempt per Problem per local day, newest first, Imported when Accepted", () => {
    const rows = planImport(
      history([
        sub({ submitted_at: "2026-11-03T10:00:00Z", status: "wrong_answer" }),
        sub({ submitted_at: "2026-11-03T10:05:00Z", status: "runtime_error" }),
        sub({ submitted_at: "2026-11-11T20:00:00Z", status: "wrong_answer" }),
        sub({ submitted_at: "2026-11-11T20:10:00Z" }),
      ]),
      NONE,
      "UTC",
    );
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ key: "fibonacci-number", state: "new", problemId: null });
    expect(rows[0]?.attempts).toEqual([
      {
        day: "2026-11-11",
        solved: "Imported",
        sites: ["leetcode"],
        newSubmissions: 2,
        state: "new",
      },
      { day: "2026-11-03", solved: "No", sites: ["leetcode"], newSubmissions: 2, state: "new" },
    ]);
  });

  it("groups by the user's day, not UTC", () => {
    const rows = planImport(
      history([
        sub({ submitted_at: "2026-11-11T23:30:00Z" }),
        sub({ submitted_at: "2026-11-12T00:30:00Z" }),
      ]),
      NONE,
      "America/New_York",
    );
    expect(rows[0]?.attempts.map((a) => a.day)).toEqual(["2026-11-11"]);
  });

  it("merges the same problem from both sites into one Attempt that day, LeetCode's facts first", () => {
    const rows = planImport(
      history(
        [
          sub({
            site: "neetcode",
            external_id: "duplicate-integer@1",
            problem: "nc:duplicate-integer",
            submitted_at: "2026-08-04T10:00:00Z",
          }),
          sub({ problem: "contains-duplicate", submitted_at: "2026-08-04T12:00:00Z" }),
        ],
        [
          {
            key: "nc:duplicate-integer",
            facts: facts({
              site: "neetcode",
              slug: "duplicate-integer",
              name: "Contains Duplicate",
              number: 217,
              url: "https://neetcode.io/problems/duplicate-integer",
            }),
          },
          {
            key: "contains-duplicate",
            facts: facts({
              slug: "contains-duplicate",
              name: "Contains Duplicate",
              number: 217,
              url: "https://leetcode.com/problems/contains-duplicate/",
            }),
          },
        ],
      ),
      NONE,
      "UTC",
    );
    expect(rows).toHaveLength(1);
    expect(rows[0]?.facts.url).toBe("https://leetcode.com/problems/contains-duplicate/");
    expect(rows[0]?.attempts).toMatchObject([
      { day: "2026-08-04", sites: ["leetcode", "neetcode"], newSubmissions: 2 },
    ]);
  });

  it("matches the user's Problem by number, else by name", () => {
    const existing: ExistingData = {
      ...NONE,
      problems: [
        { id: "p509", name: "Fib", leetcode_number: 509 },
        { id: "pname", name: "my custom problem", leetcode_number: null },
      ],
    };
    const rows = planImport(
      history(
        [sub(), sub({ problem: "custom" })],
        [
          { key: "fibonacci-number", facts: facts() },
          {
            key: "custom",
            facts: facts({ slug: "custom", name: "My Custom Problem", number: null }),
          },
        ],
      ),
      existing,
      "UTC",
    );
    expect(rows.map((r) => r.problemId)).toEqual(["p509", "pname"]);
    expect(rows.every((r) => r.state === "partly")).toBe(true);
  });

  it("shows what is already in LeetLog as existing, and a re-run as nothing new", () => {
    const h = history([sub({ external_id: "a" }), sub({ external_id: "b" })]);
    const existing: ExistingData = {
      ...NONE,
      problems: [{ id: "p", name: "Fibonacci Number", leetcode_number: 509 }],
      attempts: [{ id: "a1", problem_id: "p", attempted_on: "2026-11-11", solved: "With hints" }],
      submissions: [
        { attempt_id: "a1", site: "leetcode", external_id: "a" },
        { attempt_id: "a1", site: "leetcode", external_id: "b" },
      ],
    };
    const [row] = planImport(h, existing, "UTC");
    expect(row).toMatchObject({
      state: "existing",
      attempts: [{ state: "existing", newSubmissions: 0 }],
    });
    expect(
      importWrites(h, existing, "UTC", [{ key: "fibonacci-number", days: ["2026-11-11"] }], newId),
    ).toMatchObject({
      problems: [],
      attempts: [],
      submissions: [],
    });
  });

  it("adds only the missing Submissions to an Attempt logged live that day", () => {
    const h = history([sub({ external_id: "a" }), sub({ external_id: "b" })]);
    const existing: ExistingData = {
      ...NONE,
      problems: [{ id: "p", name: "Fibonacci Number", leetcode_number: 509 }],
      attempts: [{ id: "a1", problem_id: "p", attempted_on: "2026-11-11", solved: "With hints" }],
      submissions: [{ attempt_id: "a1", site: "leetcode", external_id: "a" }],
    };
    // The day shows the user's own Solved?, which the Import keeps.
    expect(planImport(h, existing, "UTC")[0]?.attempts[0]).toMatchObject({
      state: "partly",
      newSubmissions: 1,
      solved: "With hints",
    });
    const writes = importWrites(
      h,
      existing,
      "UTC",
      [{ key: "fibonacci-number", days: ["2026-11-11"] }],
      newId,
    );
    expect(writes.problems).toEqual([]);
    expect(writes.attempts).toEqual([]);
    expect(writes.submissions.map((s) => [s.external_id, s.attempt_id])).toEqual([["b", "a1"]]);
  });

  it("keeps the latest 50 per Attempt, counting those stored", () => {
    const many = Array.from({ length: 60 }, (_, i) =>
      sub({
        external_id: `x${i}`,
        submitted_at: `2026-11-11T10:${String(i).padStart(2, "0")}:00Z`,
      }),
    );
    const fresh = importWrites(
      history(many),
      NONE,
      "UTC",
      [{ key: "fibonacci-number", days: ["2026-11-11"] }],
      newId,
    );
    expect(fresh.submissions).toHaveLength(50);
    expect(fresh.submissions[0]?.external_id).toBe("x10");
    const existing: ExistingData = {
      ...NONE,
      problems: [{ id: "p", name: "Fibonacci Number", leetcode_number: 509 }],
      attempts: [{ id: "a1", problem_id: "p", attempted_on: "2026-11-11", solved: "With hints" }],
      submissions: Array.from({ length: 45 }, (_, i) => ({
        attempt_id: "a1",
        site: "leetcode",
        external_id: `old${i}`,
      })),
    };
    const topped = importWrites(
      history(many),
      existing,
      "UTC",
      [{ key: "fibonacci-number", days: ["2026-11-11"] }],
      newId,
    );
    expect(topped.submissions.map((s) => s.external_id)).toEqual([
      "x55",
      "x56",
      "x57",
      "x58",
      "x59",
    ]);
  });

  it("drops a submit the history repeats", () => {
    const rows = planImport(
      history([sub({ external_id: "same" }), sub({ external_id: "same" })]),
      NONE,
      "UTC",
    );
    expect(rows[0]?.attempts[0]?.newSubmissions).toBe(1);
  });
});

describe("importWrites", () => {
  it("writes a new Problem with its topic, then its Attempts and Submissions; nothing unchosen", () => {
    const h = history([
      sub({ submitted_at: "2026-11-03T10:00:00Z", status: "wrong_answer" }),
      sub({ submitted_at: "2026-11-11T10:00:00Z" }),
    ]);
    const existing: ExistingData = { ...NONE, topics: [{ id: "t-dp", name: "1-d dp" }] };
    const writes = importWrites(
      h,
      existing,
      "UTC",
      [{ key: "fibonacci-number", days: ["2026-11-03"] }],
      () => `n${++ids}`,
    );
    expect(writes.problems).toEqual([
      expect.objectContaining({
        name: "Fibonacci Number",
        leetcode_number: 509,
        difficulty: "Easy",
        topic_id: "t-dp",
      }),
    ]);
    expect(writes.attempts).toEqual([
      {
        id: expect.any(String),
        problem_id: writes.problems[0]?.id,
        attempted_on: "2026-11-03",
        solved: "No",
      },
    ]);
    expect(writes.submissions).toHaveLength(1);
    expect(writes.submissions[0]).not.toHaveProperty("problem");
    expect(writes.sites).toEqual(["leetcode"]);
  });

  it("ignores keys and days the history does not hold", () => {
    const writes = importWrites(
      history([sub()]),
      NONE,
      "UTC",
      [
        { key: "other", days: ["2026-11-11"] },
        { key: "fibonacci-number", days: ["2020-01-01"] },
      ],
      newId,
    );
    expect(writes).toMatchObject({ problems: [], attempts: [], submissions: [] });
  });
});

describe("parseImportHistory", () => {
  const valid = { problems: [{ key: "fibonacci-number", facts: facts() }], submissions: [sub()] };

  it("reads a history", () => {
    const parsed = parseImportHistory(valid);
    expect(parsed.ok).toBe(true);
  });

  it.each([
    ["a submission of an unknown problem", { ...valid, submissions: [sub({ problem: "nope" })] }],
    [
      "a submission without a site id",
      { ...valid, submissions: [sub({ external_id: null as unknown as string })] },
    ],
    ["a repeated key", { ...valid, problems: [valid.problems[0], valid.problems[0]] }],
    ["no list", { problems: {}, submissions: [] }],
  ])("refuses %s", (_, input) => {
    expect(parseImportHistory(input).ok).toBe(false);
  });
});
