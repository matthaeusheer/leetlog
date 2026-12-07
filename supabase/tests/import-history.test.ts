import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import type { Json } from "@/lib/database.types";
import { admin, createUser } from "./helpers";

// Seam: import_history (#510), as the Import's server action calls it (service role, for the
// user it verified). Throwaway users, so the suite is re-runnable.

const FREE_LIMIT = 20;

function rows(userProblems: number) {
  const problemId = randomUUID();
  const attemptId = randomUUID();
  const submission = (externalId: string, minute: number) => ({
    id: randomUUID(),
    attempt_id: attemptId,
    submitted_at: `2026-11-11T20:${String(minute).padStart(2, "0")}:00Z`,
    site: "leetcode",
    external_id: externalId,
    status: "accepted",
    language: "python3",
    code: "print(1)",
    runtime_ms: 49,
    memory_kb: 18900,
  });
  return {
    problemId,
    attemptId,
    p_problems: [
      {
        id: problemId,
        name: `Imported ${userProblems}`,
        leetcode_number: 509,
        url: "https://leetcode.com/problems/fibonacci-number/",
        difficulty: "Easy",
        topic_id: null,
      },
    ],
    p_attempts: [
      { id: attemptId, problem_id: problemId, attempted_on: "2026-11-11", solved: "Yes" },
    ],
    p_submissions: [submission("111", 1), submission("112", 2)],
  };
}

async function fillToLimit(userId: string) {
  const { error } = await admin
    .from("problems")
    .insert(Array.from({ length: FREE_LIMIT }, (_, i) => ({ user_id: userId, name: `p${i}` })));
  expect(error).toBeNull();
}

describe("import_history", () => {
  it("imports past the Problem limit, while the user's own inserts stay limited", async () => {
    const user = await createUser();
    await fillToLimit(user.id);
    const r = rows(FREE_LIMIT);
    const { error } = await admin.rpc("import_history", {
      p_user: user.id,
      p_problems: r.p_problems,
      p_attempts: r.p_attempts,
      p_submissions: r.p_submissions,
      p_sites: ["leetcode"],
    });
    expect(error).toBeNull();
    const { count } = await user.client
      .from("problems")
      .select("*", { count: "exact", head: true });
    expect(count).toBe(FREE_LIMIT + 1);
    const { data: subs } = await user.client.from("submissions").select("external_id, user_id");
    expect(subs?.map((s) => s.external_id).sort()).toEqual(["111", "112"]);
    expect(subs?.every((s) => s.user_id === user.id)).toBe(true);

    const own = await user.client.from("problems").insert({ name: "one more" });
    expect(own.error?.message).toBe("problem_limit_reached");

    const { data: profile } = await user.client.from("profiles").select("last_imports").single();
    expect(Object.keys(profile?.last_imports as object)).toEqual(["leetcode"]);
  });

  it("writes nothing twice when the same Submissions come again", async () => {
    const user = await createUser();
    const r = rows(0);
    const call = (problems: Json[], attempts: Json[]) =>
      admin.rpc("import_history", {
        p_user: user.id,
        p_problems: problems,
        p_attempts: attempts,
        p_submissions: r.p_submissions.map((s) => ({ ...s, id: randomUUID() })),
        p_sites: ["leetcode"],
      });
    expect((await call(r.p_problems, r.p_attempts)).error).toBeNull();
    expect((await call([], [])).error).toBeNull();
    const { count } = await user.client
      .from("submissions")
      .select("*", { count: "exact", head: true });
    expect(count).toBe(2);
  });

  it("refuses an Attempt in another user's Problem, and writes nothing then", async () => {
    const owner = await createUser();
    const other = await createUser();
    const r = rows(0);
    expect(
      (
        await admin.rpc("import_history", {
          p_user: owner.id,
          p_problems: r.p_problems,
          p_attempts: [],
          p_submissions: [],
          p_sites: [],
        })
      ).error,
    ).toBeNull();
    const intruder = await admin.rpc("import_history", {
      p_user: other.id,
      p_problems: [{ ...r.p_problems[0], id: randomUUID(), name: "mine" }],
      p_attempts: r.p_attempts,
      p_submissions: [],
      p_sites: ["leetcode"],
    });
    expect(intruder.error).not.toBeNull();
    const { count } = await other.client
      .from("problems")
      .select("*", { count: "exact", head: true });
    expect(count).toBe(0);
  });

  it("cannot be called by a signed-in user", async () => {
    const user = await createUser();
    const { error } = await user.client.rpc("import_history", {
      p_user: user.id,
      p_problems: [],
      p_attempts: [],
      p_submissions: [],
      p_sites: [],
    });
    expect(error?.code).toBe("42501");
  });
});
