import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import { insertSubmissions, storedSubmissions } from "@/features/tracker/save-rows";
import type { SubmissionRow } from "@/lib/extension/api";
import { COLUMN_LIMITS } from "@/lib/limits";
import { admin, createUser, type TestUser } from "./helpers";

async function attemptOf(user: TestUser) {
  const { data: problem, error } = await user.client
    .from("problems")
    .insert({ name: `P ${randomUUID()}` })
    .select("id")
    .single();
  if (error || !problem) throw error;
  const { data: attempt, error: attemptError } = await user.client
    .from("attempts")
    .insert({ problem_id: problem.id })
    .select("id")
    .single();
  if (attemptError || !attempt) throw attemptError;
  return { problemId: problem.id, attemptId: attempt.id };
}

const submission = (attemptId: string, extra: Record<string, unknown> = {}) => ({
  id: randomUUID(),
  attempt_id: attemptId,
  submitted_at: "2026-12-05T10:00:00Z",
  site: "leetcode",
  status: "wrong_answer",
  language: "python3",
  code: "class Solution: pass",
  ...extra,
});

describe("submissions", () => {
  it("are read and written by their owner only", async () => {
    const owner = await createUser();
    const stranger = await createUser();
    const { attemptId } = await attemptOf(owner);
    const row = submission(attemptId);
    expect((await owner.client.from("submissions").insert(row)).error).toBeNull();

    const mine = await owner.client.from("submissions").select("id");
    expect(mine.data).toEqual([{ id: row.id }]);
    const theirs = await stranger.client.from("submissions").select("id");
    expect(theirs.data).toEqual([]);
    const del = await stranger.client.from("submissions").delete().eq("id", row.id).select();
    expect(del.data ?? []).toEqual([]);
  });

  it("refuses a row in someone else's Attempt, even under one's own user id", async () => {
    const owner = await createUser();
    const stranger = await createUser();
    const { attemptId } = await attemptOf(owner);
    const insert = await stranger.client.from("submissions").insert(submission(attemptId));
    expect(insert.error?.code).toBe("42501");
    const { count } = await admin
      .from("submissions")
      .select("*", { count: "exact", head: true })
      .eq("attempt_id", attemptId);
    expect(count).toBe(0);
  });

  it("cannot be edited", async () => {
    const owner = await createUser();
    const { attemptId } = await attemptOf(owner);
    const row = submission(attemptId);
    await owner.client.from("submissions").insert(row);
    const update = await owner.client
      .from("submissions")
      .update({ code: "changed" })
      .eq("id", row.id)
      .select();
    expect(update.error).not.toBeNull();
    const { data } = await admin.from("submissions").select("code").eq("id", row.id).single();
    expect(data?.code).toBe(row.code);
  });

  it("keeps the Demo read-only", async () => {
    const demo = await createUser();
    const { attemptId } = await attemptOf(demo);
    const row = submission(attemptId);
    await demo.client.from("submissions").insert(row);
    await admin.from("profiles").update({ is_demo: true }).eq("user_id", demo.id);
    const insert = await demo.client.from("submissions").insert(submission(attemptId));
    expect(insert.error).not.toBeNull();
    const del = await demo.client.from("submissions").delete().eq("id", row.id).select();
    expect(del.data ?? []).toEqual([]);
  });

  it("holds at most 50 per Attempt", async () => {
    const owner = await createUser();
    const { attemptId } = await attemptOf(owner);
    const fifty = Array.from({ length: 50 }, () => submission(attemptId));
    expect((await owner.client.from("submissions").insert(fifty)).error).toBeNull();

    const over = await owner.client.from("submissions").insert(submission(attemptId));
    expect(over.error).toMatchObject({ code: "P0001", hint: "submission_limit_reached" });
    // A retry of a stored row is skipped, not refused for the limit.
    const again = await owner.client
      .from("submissions")
      .upsert(fifty[0], { onConflict: "id", ignoreDuplicates: true });
    expect(again.error).toBeNull();
    const { count } = await admin
      .from("submissions")
      .select("*", { count: "exact", head: true })
      .eq("attempt_id", attemptId);
    expect(count).toBe(50);
  });

  it("stores a LeetCode submission id once per user and site", async () => {
    const owner = await createUser();
    const other = await createUser();
    const { attemptId } = await attemptOf(owner);
    const first = submission(attemptId, { external_id: "1234567" });
    expect((await owner.client.from("submissions").insert(first)).error).toBeNull();
    const twice = await owner.client
      .from("submissions")
      .insert(submission(attemptId, { external_id: "1234567" }));
    expect(twice.error?.code).toBe("23505");
    const neetcode = await owner.client
      .from("submissions")
      .insert(submission(attemptId, { external_id: "1234567", site: "neetcode" }));
    expect(neetcode.error).toBeNull();
    const withoutId = await owner.client
      .from("submissions")
      .insert([submission(attemptId), submission(attemptId)]);
    expect(withoutId.error).toBeNull();
    const elsewhere = await attemptOf(other);
    const otherUser = await other.client
      .from("submissions")
      .insert(submission(elsewhere.attemptId, { external_id: "1234567" }));
    expect(otherUser.error).toBeNull();
  });

  it("go with their Attempt and with its Problem", async () => {
    const owner = await createUser();
    const a = await attemptOf(owner);
    const b = await attemptOf(owner);
    await owner.client
      .from("submissions")
      .insert([submission(a.attemptId), submission(b.attemptId)]);

    await owner.client.from("attempts").delete().eq("id", a.attemptId);
    await owner.client.from("problems").delete().eq("id", b.problemId);
    const { count } = await admin
      .from("submissions")
      .select("*", { count: "exact", head: true })
      .eq("user_id", owner.id);
    expect(count).toBe(0);
  });

  it("are saved once however often the Extension sends them (save-rows)", async () => {
    const owner = await createUser();
    const stranger = await createUser();
    const { attemptId } = await attemptOf(owner);
    const row = {
      ...submission(attemptId, { external_id: "77" }),
      runtime_ms: 4,
      memory_kb: 17800,
      runtime_percentile: 87.25,
      memory_percentile: 12.5,
      passed_tests: 3,
      total_tests: 3,
      failed_input: null,
      actual_output: null,
      expected_output: null,
      error_message: null,
    } as SubmissionRow;
    expect(await insertSubmissions(owner.client, [row])).toBeNull();
    expect(await insertSubmissions(owner.client, [{ ...row, code: "changed" }])).toBeNull();
    const { data } = await admin.from("submissions").select("*").eq("attempt_id", attemptId);
    expect(data).toMatchObject([{ id: row.id, code: row.code, user_id: owner.id }]);

    const known = await storedSubmissions(owner.client, [row.id], ["77", "78"]);
    expect(known).toEqual([
      { id: row.id, site: "leetcode", external_id: "77" },
      { id: row.id, site: "leetcode", external_id: "77" },
    ]);
    expect(await storedSubmissions(stranger.client, [row.id], ["77"])).toEqual([]);
    expect(await storedSubmissions(owner.client, [], [])).toEqual([]);
  });

  it("bound their text and numbers", async () => {
    const owner = await createUser();
    const { attemptId } = await attemptOf(owner);
    const insert = (extra: Record<string, unknown>) =>
      owner.client.from("submissions").insert(submission(attemptId, extra));
    const code = COLUMN_LIMITS["submissions.code"];
    const output = COLUMN_LIMITS["submissions.failed_input"];
    expect((await insert({ code: "x".repeat(code) })).error).toBeNull();
    expect((await insert({ code: "x".repeat(code + 1) })).error?.code).toBe("23514");
    expect((await insert({ failed_input: "x".repeat(output) })).error).toBeNull();
    expect((await insert({ expected_output: "x".repeat(output + 1) })).error?.code).toBe("23514");
    expect((await insert({ status: "accepted!" })).error?.code).toBe("23514");
    expect((await insert({ site: "hackerrank" })).error?.code).toBe("23514");
    expect((await insert({ runtime_percentile: 100.5 })).error).not.toBeNull();
    expect((await insert({ passed_tests: 5, total_tests: 4 })).error?.code).toBe("23514");
    expect((await insert({ runtime_ms: -1 })).error?.code).toBe("23514");
  });
});
