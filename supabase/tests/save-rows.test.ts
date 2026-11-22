import { randomUUID } from "node:crypto";
import { beforeAll, describe, expect, it } from "vitest";
import { saveAttempt, saveProblemWithAttempt } from "@/features/tracker/save-rows";
import { blankAttempt, blankProblem } from "@/features/tracker/tracker-state";
import { admin, createUser, type TestUser } from "./helpers";

// Seam: saving a Draft attempt through the user's own client (RLS and the Problem limit apply).
// A retry happens when the first try's answer was lost, so saving must be repeatable.

let user: TestUser;
let other: TestUser;
const now = new Date().toISOString();
const newProblem = (name = `save-${randomUUID()}`) => blankProblem({ id: randomUUID(), name, now });
const newAttempt = (problemId: string) =>
  blankAttempt({ id: randomUUID(), problemId, date: "2026-11-22", now });

async function rows(table: "problems" | "attempts", id: string) {
  const { data } = await admin.from(table).select("*").eq("id", id);
  return data ?? [];
}

beforeAll(async () => {
  user = await createUser();
  other = await createUser();
});

describe("saving an attempt", () => {
  it("can be repeated; the later values win", async () => {
    const problem = newProblem();
    await user.client.from("problems").insert({ id: problem.id, name: problem.name });
    const attempt = newAttempt(problem.id);
    expect(await saveAttempt(user.client, { ...attempt, time_taken_min: 25 })).toBeNull();
    expect(await saveAttempt(user.client, { ...attempt, time_taken_min: 30 })).toBeNull();
    const saved = await rows("attempts", attempt.id);
    expect(saved).toMatchObject([{ time_taken_min: 30, user_id: user.id }]);
  });

  it("never touches another user's attempt of the same id", async () => {
    const problem = newProblem();
    await other.client.from("problems").insert({ id: problem.id, name: problem.name });
    const attempt = newAttempt(problem.id);
    await saveAttempt(other.client, { ...attempt, time_taken_min: 25 });

    const mine = newProblem();
    await user.client.from("problems").insert({ id: mine.id, name: mine.name });
    const error = await saveAttempt(user.client, {
      ...attempt,
      problem_id: mine.id,
      time_taken_min: 1,
    });
    expect(error).not.toBeNull();
    expect(await rows("attempts", attempt.id)).toMatchObject([
      { time_taken_min: 25, user_id: other.id, problem_id: problem.id },
    ]);
  });

  it("reports a real refusal", async () => {
    expect(await saveAttempt(user.client, newAttempt(randomUUID()))).not.toBeNull();
  });
});

describe("saving a new Problem with its attempt", () => {
  it("can be repeated after both were saved", async () => {
    const problem = newProblem();
    const attempt = newAttempt(problem.id);
    expect(await saveProblemWithAttempt(user.client, problem, attempt)).toBeNull();
    const later = { ...attempt, solved: "Yes" as const };
    expect(
      await saveProblemWithAttempt(user.client, { ...problem, difficulty: "Hard" }, later),
    ).toBeNull();
    expect(await rows("problems", problem.id)).toMatchObject([{ difficulty: "Hard" }]);
    expect(await rows("attempts", attempt.id)).toMatchObject([{ solved: "Yes" }]);
  });

  it("can be repeated after only the Problem was saved", async () => {
    const problem = newProblem();
    const attempt = newAttempt(problem.id);
    await user.client.from("problems").insert({ id: problem.id, name: problem.name });
    expect(await saveProblemWithAttempt(user.client, problem, attempt)).toBeNull();
    expect(await rows("attempts", attempt.id)).toHaveLength(1);
  });

  it("can be repeated when the Problem took the last free place", async () => {
    const full = await createUser();
    const { count } = await admin
      .from("problems")
      .select("id", { count: "exact", head: true })
      .eq("user_id", full.id);
    await admin
      .from("problems")
      .insert(
        Array.from({ length: 19 - (count ?? 0) }, (_, i) => ({ user_id: full.id, name: `f${i}` })),
      );
    const problem = newProblem();
    const attempt = newAttempt(problem.id);
    expect(await saveProblemWithAttempt(full.client, problem, attempt)).toBeNull();
    // The 20th is in: a plain second insert would now be refused by the limit.
    expect(await saveProblemWithAttempt(full.client, problem, attempt)).toBeNull();
    const over = newProblem();
    const error = await saveProblemWithAttempt(full.client, over, newAttempt(over.id));
    expect(error?.message).toContain("problem_limit_reached");
    expect(await rows("problems", over.id)).toHaveLength(0);
  });

  it("keeps the name rule: another Problem of that name is refused", async () => {
    const first = newProblem();
    await saveProblemWithAttempt(user.client, first, newAttempt(first.id));
    const second = newProblem(first.name);
    const error = await saveProblemWithAttempt(user.client, second, newAttempt(second.id));
    expect(error?.code).toBe("23505");
    expect(await rows("problems", second.id)).toHaveLength(0);
  });

  it("does not touch another user's Problem, and leaves no Problem without its attempt", async () => {
    const problem = newProblem();
    const attempt = newAttempt(problem.id);
    await saveProblemWithAttempt(other.client, problem, attempt);
    const stolen = { ...problem, name: "stolen" };
    expect(
      await saveProblemWithAttempt(user.client, stolen, newAttempt(problem.id)),
    ).not.toBeNull();
    expect(await rows("problems", problem.id)).toMatchObject([
      { name: problem.name, user_id: other.id },
    ]);

    const alone = newProblem();
    const bad = { ...newAttempt(alone.id), time_taken_min: -1 };
    const badDate = { ...bad, attempted_on: "not a date" };
    expect(await saveProblemWithAttempt(user.client, alone, badDate)).not.toBeNull();
    expect(await rows("problems", alone.id)).toHaveLength(0);
  });
});
