import { describe, expect, it } from "vitest";
import type { ProblemFacts } from "@/lib/extension/problem-facts";
import { parseImportHistory } from "@/lib/import/history";
import { type LeetcodePage, type LeetcodeRead, readLeetcode } from "./leetcode-reader";

/** A row of `GET /api/submissions/`, as seen signed in (docs/research/leetcode-neetcode-apis.md). */
function row(id: number, slug: string, over: Record<string, unknown> = {}) {
  return {
    id,
    question_id: 1,
    title: slug
      .split("-")
      .map((word) => word[0]?.toUpperCase() + word.slice(1))
      .join(" "),
    title_slug: slug,
    lang: "python3",
    timestamp: 1_796_572_804,
    status: 10,
    status_display: "Accepted",
    runtime: "49 ms",
    memory: "18.9 MB",
    code: "class Solution: pass",
    compare_result: "111",
    frontend_id: 3,
    ...over,
  };
}

const page = (rows: unknown[], hasNext: boolean): LeetcodePage => ({
  status: 200,
  body: { submissions_dump: rows, has_next: hasNext, last_key: "" },
});

const TWO_SUM: ProblemFacts = {
  site: "leetcode",
  slug: "two-sum",
  name: "Two Sum",
  number: 1,
  difficulty: "Easy",
  topic: "Arrays & Hashing",
  url: "https://leetcode.com/problems/two-sum/",
};

/** LeetCode answering `pages` in order (by offset), recording what was asked and slept. */
function fakeLeetcode(pages: Record<number, LeetcodePage | LeetcodePage[]>) {
  const asked: number[] = [];
  const slept: number[] = [];
  let ids = 0;
  const answers = new Map(
    Object.entries(pages).map(([offset, answer]) => [
      Number(offset),
      Array.isArray(answer) ? [...answer] : [answer],
    ]),
  );
  return {
    asked,
    slept,
    deps: {
      fetchPage: async (offset: number) => {
        asked.push(offset);
        const queue = answers.get(offset);
        if (!queue?.length) throw new Error(`no page at ${offset}`);
        return queue.length > 1 ? (queue.shift() as LeetcodePage) : (queue[0] as LeetcodePage);
      },
      sleep: async (ms: number) => {
        slept.push(ms);
      },
      newId: () => `00000000-0000-4000-8000-${String(++ids).padStart(12, "0")}`,
      facts: (slug: string) => (slug === "two-sum" ? TWO_SUM : null),
    },
  };
}

describe("readLeetcode: the user's LeetCode history, page by page", () => {
  it("maps each row to a Submission LeetLog accepts, with the problem table's facts", async () => {
    const leetcode = fakeLeetcode({ 0: page([row(1401, "two-sum")], false) });
    const read = await readLeetcode(leetcode.deps);

    expect(read.state).toBe("done");
    const parsed = parseImportHistory(read.history);
    expect(parsed.ok).toBe(true);
    expect(read.history.problems).toEqual([{ key: "leetcode:two-sum", facts: TWO_SUM }]);
    expect(read.history.submissions).toEqual([
      {
        id: "00000000-0000-4000-8000-000000000001",
        submitted_at: "2026-12-06T16:00:04.000Z",
        site: "leetcode",
        external_id: "1401",
        status: "accepted",
        language: "python3",
        code: "class Solution: pass",
        runtime_ms: 49,
        memory_kb: 19354,
        runtime_percentile: null,
        memory_percentile: null,
        passed_tests: null,
        total_tests: null,
        failed_input: null,
        actual_output: null,
        expected_output: null,
        error_message: null,
        problem: "leetcode:two-sum",
      },
    ]);
  });

  it("names a problem outside the table by its title and slug, without a number", async () => {
    const leetcode = fakeLeetcode({
      0: page([row(7, "k-step-array-simulation", { title: "K-Step Array Simulation" })], false),
    });
    const read = await readLeetcode(leetcode.deps);
    expect(read.history.problems).toEqual([
      {
        key: "leetcode:k-step-array-simulation",
        facts: {
          site: "leetcode",
          slug: "k-step-array-simulation",
          name: "K-Step Array Simulation",
          number: null,
          difficulty: null,
          topic: null,
          url: "https://leetcode.com/problems/k-step-array-simulation/",
        },
      },
    ]);
  });

  it("reads verdicts by code, and 'N/A' runtime and memory as none", async () => {
    const codes = [10, 11, 12, 13, 14, 15, 20, 16];
    const leetcode = fakeLeetcode({
      0: page(
        codes.map((status, i) =>
          row(100 + i, "two-sum", { status, runtime: "N/A", memory: "N/A" }),
        ),
        false,
      ),
    });
    const read = await readLeetcode(leetcode.deps);
    expect(read.history.submissions.map((s) => s.status)).toEqual([
      "accepted",
      "wrong_answer",
      "memory_limit_exceeded",
      "output_limit_exceeded",
      "time_limit_exceeded",
      "runtime_error",
      "compile_error",
      "other",
    ]);
    expect(read.history.submissions.every((s) => s.runtime_ms === null)).toBe(true);
    expect(read.history.submissions.every((s) => s.memory_kb === null)).toBe(true);
  });

  it("pages 20 at a time until has_next is false, 2 s apart, one problem per slug", async () => {
    const first = Array.from({ length: 20 }, (_, i) => row(1000 - i, "two-sum"));
    const leetcode = fakeLeetcode({
      0: page(first, true),
      20: page([row(900, "two-sum"), row(899, "valid-anagram")], false),
    });
    const read = await readLeetcode(leetcode.deps);
    expect(leetcode.asked).toEqual([0, 20]);
    expect(leetcode.slept).toEqual([2000]);
    expect(read.history.submissions).toHaveLength(22);
    expect(read.history.problems.map((p) => p.key)).toEqual([
      "leetcode:two-sum",
      "leetcode:valid-anagram",
    ]);
    expect(parseImportHistory(read.history).ok).toBe(true);
  });

  it("tells each page read, with what was read so far", async () => {
    const seen: LeetcodeRead[] = [];
    const leetcode = fakeLeetcode({
      0: page(
        Array.from({ length: 20 }, (_, i) => row(1000 - i, "two-sum")),
        true,
      ),
      20: page([row(900, "two-sum")], false),
    });
    await readLeetcode({ ...leetcode.deps, onPage: (read) => seen.push(read) });
    expect(seen.map((read) => [read.state, read.history.submissions.length])).toEqual([
      ["reading", 20],
      ["done", 21],
    ]);
  });

  it("keeps a row once when pages overlap, and skips rows it can't read", async () => {
    const leetcode = fakeLeetcode({
      0: page(
        [
          row(5, "two-sum"),
          row(5, "two-sum"),
          { id: 6 },
          row(7, "two-sum", { timestamp: "soon" }),
          row(9, "two-sum", { timestamp: "" }),
          row(10, "two-sum", { timestamp: null }),
          row(8, "two-sum"),
        ],
        false,
      ),
    });
    const read = await readLeetcode(leetcode.deps);
    expect(read.history.submissions.map((s) => s.external_id)).toEqual(["5", "8"]);
    expect(parseImportHistory(read.history).ok).toBe(true);
  });

  it("keeps the ids an earlier read gave the same LeetCode submissions", async () => {
    const leetcode = fakeLeetcode({ 0: page([row(5, "two-sum"), row(6, "two-sum")], false) });
    const known = new Map([["6", "a0000000-0000-4000-8000-000000000006"]]);
    const read = await readLeetcode({ ...leetcode.deps, knownIds: known });
    expect(read.history.submissions.map((s) => s.id)).toEqual([
      "00000000-0000-4000-8000-000000000001",
      "a0000000-0000-4000-8000-000000000006",
    ]);
  });

  it("is signed out on 401", async () => {
    const leetcode = fakeLeetcode({ 0: { status: 401, body: null } });
    const read = await readLeetcode(leetcode.deps);
    expect(read.state).toBe("signed_out");
    expect(read.history.submissions).toEqual([]);
  });

  it("waits 60 s on 403 and asks the same page again", async () => {
    const leetcode = fakeLeetcode({
      0: page(
        Array.from({ length: 20 }, (_, i) => row(1000 - i, "two-sum")),
        true,
      ),
      20: [{ status: 403, body: null }, page([row(900, "two-sum")], false)],
    });
    const seen: string[] = [];
    const read = await readLeetcode({ ...leetcode.deps, onPage: (r) => seen.push(r.state) });
    expect(leetcode.asked).toEqual([0, 20, 20]);
    expect(leetcode.slept).toEqual([2000, 60_000]);
    // The page shows the wait, not a silent hang.
    expect(seen).toEqual(["reading", "waiting", "done"]);
    expect(read.state).toBe("done");
    expect(read.history.submissions).toHaveLength(21);
  });

  it("is slowed after three waits, and resumes there when started again", async () => {
    const forbidden = { status: 403, body: null };
    const leetcode = fakeLeetcode({
      0: page(
        Array.from({ length: 20 }, (_, i) => row(1000 - i, "two-sum")),
        true,
      ),
      20: [forbidden, forbidden, forbidden, forbidden, page([row(900, "two-sum")], false)],
    });
    const slowed = await readLeetcode(leetcode.deps);
    expect(slowed).toMatchObject({ state: "slowed", offset: 20 });
    expect(leetcode.slept).toEqual([2000, 60_000, 60_000, 60_000]);
    expect(slowed.history.submissions).toHaveLength(20);

    const resumed = await readLeetcode(leetcode.deps, slowed);
    expect(leetcode.asked).toEqual([0, 20, 20, 20, 20, 20]);
    expect(resumed.state).toBe("done");
    expect(resumed.history.submissions).toHaveLength(21);
  });

  it("fails on another answer or no answer, keeping what was read", async () => {
    const leetcode = fakeLeetcode({
      0: page(
        Array.from({ length: 20 }, (_, i) => row(1000 - i, "two-sum")),
        true,
      ),
      20: { status: 500, body: null },
    });
    expect(await readLeetcode(leetcode.deps)).toMatchObject({ state: "failed", offset: 20 });

    const offline = fakeLeetcode({});
    expect((await readLeetcode(offline.deps)).state).toBe("failed");

    const garbled = fakeLeetcode({ 0: { status: 200, body: "<html>" } });
    expect((await readLeetcode(garbled.deps)).state).toBe("failed");
  });

  it("stops at an empty page even if LeetCode says there is more", async () => {
    const leetcode = fakeLeetcode({ 0: page([], true) });
    expect((await readLeetcode(leetcode.deps)).state).toBe("done");
    expect(leetcode.asked).toEqual([0]);
  });
});
