import { describe, expect, it } from "vitest";
import { createUser } from "./helpers";

type Daily = { day: string; count: number; names: string[] };

describe("dashboard_stats daily", () => {
  it("counts Attempts but lists at most 6 distinct Problem names, first attempted first", async () => {
    const user = await createUser();
    const { data: problems, error } = await user.client
      .from("problems")
      .insert(
        ["A", "B", "C", "D", "E", "F", "G", "H"].map((name) => ({ name, difficulty: "Easy" })),
      )
      .select("id, name");
    expect(error).toBeNull();
    const byName = new Map((problems ?? []).map((problem) => [problem.name, problem.id]));
    const day = "2026-03-10";
    // "A" twice, then B..H once: 9 Attempts on 8 distinct Problems.
    const order = ["A", "A", "B", "C", "D", "E", "F", "G", "H"];
    for (const name of order) {
      const { error: attemptError } = await user.client
        .from("attempts")
        .insert({ problem_id: byName.get(name) as string, attempted_on: day, solved: "Yes" });
      expect(attemptError).toBeNull();
    }
    const { data } = await user.client.rpc("dashboard_stats");
    const entry = (data as { daily: Daily[] }).daily.find((row) => row.day === day);
    expect(entry?.count).toBe(9);
    expect(entry?.names).toEqual(["A", "B", "C", "D", "E", "F"]);
  });
});
