import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { NEETCODE_150 } from "@/lib/knowledge/neetcode150";
import { resolveGoal } from "./goal";
import { applyTopicTotals } from "./goal-totals";

describe("resolveGoal", () => {
  it("falls back to NeetCode 150 when the setting is missing or unknown", () => {
    expect(resolveGoal(undefined)).toBe("neetcode150");
    expect(resolveGoal(null)).toBe("neetcode150");
    expect(resolveGoal("bogus")).toBe("neetcode150");
    expect(resolveGoal("logged")).toBe("logged");
    expect(resolveGoal("leetcode")).toBe("leetcode");
  });
});

describe("applyTopicTotals", () => {
  const topics = [
    { name: "Stack", clean: 1, assisted: 0, total: 0 },
    { name: "My own topic", clean: 0, assisted: 0, total: 0 },
  ];
  it("gives default topics their NeetCode 150 size, only under that goal", () => {
    const [stack, own] = applyTopicTotals(topics, "neetcode150");
    expect(stack?.total).toBe(NEETCODE_150.filter((problem) => problem.topic === "Stack").length);
    expect(own?.total).toBe(0);
    expect(applyTopicTotals(topics, "logged")).toBe(topics);
  });
});

describe("neetcode150_numbers() in the migration", () => {
  it("lists exactly the NeetCode 150 problem numbers", () => {
    const sql = readFileSync(
      "supabase/migrations/20261211000000_dashboard_topics_goal.sql",
      "utf8",
    );
    const listed = /select array\[([\d,\s]+)\]::int\[\]/.exec(sql)?.[1]?.split(",").map(Number);
    expect([...(listed ?? [])].sort((a, b) => a - b)).toEqual(
      NEETCODE_150.map((problem) => problem.number).sort((a, b) => a - b),
    );
  });
});
