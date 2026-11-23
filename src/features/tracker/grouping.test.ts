import { describe, expect, it } from "vitest";
import type { Attempt, Problem } from "@/lib/types";
import {
  activeFilterCount,
  EMPTY_FILTERS,
  filterGroups,
  groupAttempts,
  groupSummary,
  sortGroups,
  trackerGroups,
} from "./grouping";

const problem = (id: string, name: string, extra: Partial<Problem> = {}): Problem => ({
  id,
  name,
  leetcode_number: null,
  url: null,
  topic_id: null,
  difficulty: null,
  solved_before: null,
  catalog_position: null,
  created_at: "2026-01-01T00:00:00Z",
  updated_at: "2026-01-01T00:00:00Z",
  ...extra,
});

const attempt = (
  id: string,
  problemId: string,
  date: string,
  extra: Partial<Attempt> = {},
): Attempt => ({
  id,
  problem_id: problemId,
  attempted_on: date,
  time_taken_min: null,
  redo_on: null,
  review_on: null,
  solved: null,
  reflection: null,
  created_at: `${date}T10:00:00Z`,
  updated_at: `${date}T10:00:00Z`,
  ...extra,
});

describe("tracker grouping", () => {
  const problems = [
    problem("p1", "Contains Duplicate", { difficulty: "Easy" }),
    problem("p2", "Two Sum", { difficulty: "Medium" }),
    problem("p3", "Unattempted"),
  ];
  const attempts = [
    attempt("a2", "p1", "2026-03-02", { solved: "Yes" }),
    attempt("a1", "p1", "2026-03-01", { solved: "No" }),
    attempt("a3", "p2", "2026-02-01", { solved: "With hints" }),
  ];

  it("groups attempts under their problem, oldest first, skipping unattempted problems", () => {
    const groups = groupAttempts(problems, attempts);
    expect(groups.map((group) => group.problem.id)).toEqual(["p1", "p2"]);
    expect(groups[0].attempts.map((item) => item.id)).toEqual(["a1", "a2"]);
  });

  it("keeps only matching attempts for attempt-level filters", () => {
    const groups = filterGroups(
      groupAttempts(problems, attempts),
      {
        ...EMPTY_FILTERS,
        solved: ["No"],
      },
      new Map(),
    );
    expect(groups).toHaveLength(1);
    expect(groups[0].attempts.map((item) => item.id)).toEqual(["a1"]);
  });

  it("filters by problem fields and name query", () => {
    const groups = groupAttempts(problems, attempts);
    expect(
      filterGroups(groups, { ...EMPTY_FILTERS, difficulties: ["Medium"] }, new Map()),
    ).toHaveLength(1);
    expect(
      filterGroups(groups, { ...EMPTY_FILTERS, difficulties: ["Easy", "Medium"] }, new Map()),
    ).toHaveLength(2);
    expect(filterGroups(groups, { ...EMPTY_FILTERS, query: "dupl" }, new Map())[0].problem.id).toBe(
      "p1",
    );
  });

  it("matches the LeetCode number in the query, with or without #", () => {
    const numbered = groupAttempts(
      [problem("p1", "Contains Duplicate", { leetcode_number: 217 }), problems[1]],
      attempts,
    );
    expect(
      filterGroups(numbered, { ...EMPTY_FILTERS, query: "#217" }, new Map())[0].problem.id,
    ).toBe("p1");
    expect(filterGroups(numbered, { ...EMPTY_FILTERS, query: "21" }, new Map())).toHaveLength(1);
  });

  it("combines fields with AND and values with OR, incl. unset values", () => {
    const groups = groupAttempts(problems, attempts);
    expect(
      filterGroups(groups, { ...EMPTY_FILTERS, solvedBefore: ["unset"] }, new Map()),
    ).toHaveLength(2);
    expect(
      filterGroups(groups, { ...EMPTY_FILTERS, solvedBefore: ["yes"] }, new Map()),
    ).toHaveLength(0);
    const both = filterGroups(
      groups,
      {
        ...EMPTY_FILTERS,
        difficulties: ["Easy"],
        solved: ["Yes", "No"],
      },
      new Map(),
    );
    expect(both[0].attempts).toHaveLength(2);
    expect(
      activeFilterCount({ ...EMPTY_FILTERS, difficulties: ["Easy"], from: "2026-01-01" }),
    ).toBe(2);
  });

  it("sorts by the latest attempt date", () => {
    const groups = groupAttempts(problems, attempts);
    const sorted = sortGroups(groups, { key: "date", desc: true }, new Map());
    expect(sorted.map((group) => group.problem.id)).toEqual(["p1", "p2"]);
    const asc = sortGroups(groups, { key: "date", desc: false }, new Map());
    expect(asc.map((group) => group.problem.id)).toEqual(["p2", "p1"]);
  });

  it("puts the attempt logged last on top among attempts of one day", () => {
    const sameDay = [
      attempt("x1", "p1", "2026-03-05", { created_at: "2026-03-05T08:00:00Z" }),
      attempt("x2", "p2", "2026-03-05", { created_at: "2026-03-05T09:00:00Z" }),
    ];
    const sorted = sortGroups(
      groupAttempts(problems, sameDay),
      { key: "date", desc: true },
      new Map(),
    );
    expect(sorted.map((group) => group.problem.id)).toEqual(["p2", "p1"]);
  });

  it("keeps empty values last in both directions and breaks ties newest first", () => {
    const list = [
      problem("a", "A", { difficulty: "Hard" }),
      problem("b", "B"),
      problem("c", "C", { difficulty: "Easy" }),
      problem("d", "D", { difficulty: "Easy" }),
    ];
    const groups = groupAttempts(list, [
      attempt("1", "a", "2026-01-01"),
      attempt("2", "b", "2026-01-04"),
      attempt("3", "c", "2026-01-02"),
      attempt("4", "d", "2026-01-03"),
    ]);
    const order = (desc: boolean) =>
      sortGroups(groups, { key: "difficulty", desc }, new Map()).map((group) => group.problem.id);
    expect(order(false)).toEqual(["d", "c", "a", "b"]);
    expect(order(true)).toEqual(["a", "d", "c", "b"]);
  });
});

describe("tracker search", () => {
  const topics = new Map(
    [
      { id: "t1", name: "Graphs", position: 1 },
      { id: "t2", name: "Arrays & Hashing", position: 2 },
    ].map((topic) => [topic.id, { ...topic, hue: null, created_at: "" }]),
  );
  const problems = [
    problem("p1", "Word Ladder", { topic_id: "t1", difficulty: "Hard", leetcode_number: 127 }),
    problem("p2", "Clone Graph", { topic_id: "t1", difficulty: "Medium", leetcode_number: 133 }),
    problem("p3", "Hand of Straights", {
      topic_id: "t2",
      difficulty: "Medium",
      leetcode_number: 846,
    }),
  ];
  const groups = groupAttempts(
    problems,
    problems.map((item, index) => attempt(`a${index}`, item.id, "2026-03-01")),
  );
  const find = (query: string) =>
    filterGroups(groups, { ...EMPTY_FILTERS, query }, topics).map((group) => group.problem.id);

  it("finds the topic and the difficulty, also together with the name", () => {
    expect(find("graphs")).toEqual(["p1", "p2"]);
    expect(find("hashing")).toEqual(["p3"]);
    expect(find("medium")).toEqual(["p2", "p3"]);
    expect(find("hard graph")).toEqual(["p1"]);
    expect(find("127")).toEqual(["p1"]);
  });

  it("forgives typos in name, topic and difficulty, but only when nothing matches exactly", () => {
    expect(find("laddre")).toEqual(["p1"]);
    expect(find("hahsing")).toEqual(["p3"]);
    expect(find("meduim")).toEqual(["p2", "p3"]);
    // "hand" is one letter from "hard".
    expect(find("hard")).toEqual(["p1"]);
  });
});

describe("tracker groups while an attempt is being logged", () => {
  const problems = [problem("p1", "A"), problem("p2", "B"), problem("p3", "C")];
  const base = [
    attempt("a1", "p1", "2026-03-01", { solved: "Yes" }),
    attempt("a2", "p2", "2026-03-02", { solved: "Yes" }),
    attempt("a3", "p3", "2026-03-03", { solved: "Yes" }),
  ];
  const fresh = attempt("new", "p1", "2026-03-10");
  const view = (
    attempts: Attempt[],
    draft: { problem: Problem; attempt: Attempt } | null,
    unsaved: string[] = [],
    filters = EMPTY_FILTERS,
  ) =>
    trackerGroups({
      problems,
      attempts,
      filters,
      sort: { key: "date", desc: true },
      topics: new Map(),
      draft,
      alwaysList: new Set(unsaved),
    });
  const ids = (groups: ReturnType<typeof view>) => groups.map((group) => group.problem.id);

  it("holds the order and shows the live values until the draft ends", () => {
    const draft = { problem: problems[0], attempt: fresh };
    expect(ids(view([...base, fresh], draft))).toEqual(["p1", "p3", "p2"]);

    const edited = { ...fresh, attempted_on: "2026-01-01", solved: "No" as const };
    const during = view([...base, edited], draft);
    expect(ids(during)).toEqual(["p1", "p3", "p2"]);
    expect(during[0].attempts.map((item) => item.id)).toEqual(["a1", "new"]);
    expect(during[0].attempts[1]).toEqual(edited);

    const after = view([...base, edited], null);
    expect(ids(after)).toEqual(["p3", "p2", "p1"]);
    expect(after[2].attempts.map((item) => item.id)).toEqual(["new", "a1"]);
  });

  it("lists a row that could not be saved whatever the filters say", () => {
    const failed = { ...fresh, solved: "No" as const };
    const filters = { ...EMPTY_FILTERS, solved: ["Yes" as const] };
    const rows = (groups: ReturnType<typeof view>) =>
      groups.flatMap((group) => group.attempts.map((item) => item.id));
    expect(rows(view([...base, failed], null, [], filters))).toEqual(["a3", "a2", "a1"]);
    // Beside the Problem's matching attempts...
    expect(rows(view([...base, failed], null, ["new"], filters))).toEqual([
      "a1",
      "new",
      "a3",
      "a2",
    ]);
    // ...and alone when the Problem itself is filtered out.
    const searched = { ...EMPTY_FILTERS, query: "c" };
    expect(rows(view([...base, failed], null, ["new"], searched))).toEqual(["new", "a3"]);
  });
});

describe("groupSummary", () => {
  it("gives the latest attempt (by date, then by when it was logged) and the attempt count", () => {
    const groups = groupAttempts(
      [problem("p1", "Two Sum")],
      [
        attempt("late", "p1", "2026-03-02", { created_at: "2026-03-02T08:00:00Z", solved: "No" }),
        attempt("first", "p1", "2026-03-01", { solved: "Yes" }),
        attempt("later", "p1", "2026-03-02", { created_at: "2026-03-02T09:00:00Z" }),
      ],
    );
    const summary = groupSummary(groups[0]);
    expect(summary.last.id).toBe("later");
    expect(summary.count).toBe(3);
  });

  it("counts only the attempts a filter kept", () => {
    const groups = filterGroups(
      groupAttempts(
        [problem("p1", "Two Sum")],
        [
          attempt("a1", "p1", "2026-03-01", { solved: "Yes" }),
          attempt("a2", "p1", "2026-03-02", { solved: "No" }),
        ],
      ),
      { ...EMPTY_FILTERS, solved: ["Yes"] },
      new Map(),
    );
    expect(groupSummary(groups[0])).toMatchObject({ last: { id: "a1" }, count: 1 });
  });
});
