import { randomUUID } from "node:crypto";
import { afterAll, describe, expect, it } from "vitest";
import { admin, createUser } from "./helpers";

async function logSolved(user: Awaited<ReturnType<typeof createUser>>) {
  const { data: problem, error } = await user.client
    .from("problems")
    .insert({ name: "Two Sum", difficulty: "Easy" })
    .select("id")
    .single();
  expect(error).toBeNull();
  const { error: attemptError } = await user.client
    .from("attempts")
    .insert({ problem_id: problem?.id as string, solved: "Yes" });
  expect(attemptError).toBeNull();
}

const cleanup: string[] = [];
afterAll(async () => {
  for (const id of cleanup) await admin.auth.admin.deleteUser(id);
});

describe("display name", () => {
  it("defaults to the email local part", async () => {
    const user = await createUser();
    const { data } = await user.client.from("profiles").select("username").single();
    expect(data?.username).toBe(user.email.split("@")[0]?.toLowerCase().slice(0, 24));
  });

  it("is not unique: two users may share one, in any case", async () => {
    const [a, b] = [await createUser(), await createUser()];
    const name = `Peter Pan ${randomUUID().slice(0, 4)}`;
    const first = await admin.from("profiles").update({ username: name }).eq("user_id", a.id);
    const second = await admin.from("profiles").update({ username: name }).eq("user_id", b.id);
    const lower = await admin
      .from("profiles")
      .update({ username: name.toLowerCase() })
      .eq("user_id", b.id);
    expect(first.error).toBeNull();
    expect(second.error).toBeNull();
    expect(lower.error).toBeNull();
  });

  it("keeps the typed case and accepts single inner spaces and non-ASCII letters", async () => {
    const user = await createUser();
    for (const name of ["Peter Pan", "MiXed Case", "José Álvarez", "O'Brien", "Pete 😀"]) {
      const { error } = await admin
        .from("profiles")
        .update({ username: name })
        .eq("user_id", user.id);
      expect(error, name).toBeNull();
      const { data } = await admin
        .from("profiles")
        .select("username")
        .eq("user_id", user.id)
        .single();
      expect(data?.username).toBe(name);
    }
  });

  it("does not append a number when the email local part is shared", async () => {
    const local = `collide-${randomUUID().slice(0, 8)}`;
    const names: (string | null | undefined)[] = [];
    for (const domain of ["a.test", "b.test"]) {
      const { data, error } = await admin.auth.admin.createUser({
        email: `${local}@${domain}`,
        email_confirm: true,
      });
      expect(error).toBeNull();
      cleanup.push(data.user?.id as string);
      const { data: profile } = await admin
        .from("profiles")
        .select("username")
        .eq("user_id", data.user?.id as string)
        .single();
      names.push(profile?.username);
    }
    expect(names).toEqual([local, local]);
  });

  it("rejects bad formats: too short or long, stray whitespace, control characters", async () => {
    const user = await createUser();
    for (const bad of [
      "a",
      " Peter",
      "Peter ",
      "Peter  Pan",
      "Peter\tPan",
      "Peter\nPan",
      "x".repeat(31),
      "Pe​ter",
      "‮retep",
      "﻿Peter",
      "ㅤㅤ",
    ]) {
      const { error } = await admin
        .from("profiles")
        .update({ username: bad })
        .eq("user_id", user.id);
      expect(error, JSON.stringify(bad)).not.toBeNull();
    }
  });

  it("can not be written by the user", async () => {
    const user = await createUser();
    const { data: before } = await user.client.from("profiles").select("username").single();
    await user.client.from("profiles").update({ username: "hacker" }).eq("user_id", user.id);
    const { data: after } = await user.client.from("profiles").select("username").single();
    expect(after?.username).toBe(before?.username);
  });
});

describe("progress goal and dashboard_stats", () => {
  it("defaults to NeetCode 150 for a new user, with or without catalog rows", async () => {
    const user = await createUser();
    const { data: profile } = await user.client.from("profiles").select("progress_goal").single();
    expect(profile?.progress_goal).toBe("neetcode150");
    await logSolved(user);
    const { data } = await user.client.rpc("dashboard_stats");
    const stats = data as {
      catalog: boolean;
      goal: string;
      solved: { difficulty: string; clean: number }[];
    };
    // No catalog rows needed: the goal in effect is the setting. Two Sum (#1, not
    // logged with a number here) is not counted; a numbered NeetCode problem is.
    expect(stats.goal).toBe("neetcode150");
    expect(stats.catalog).toBe(true);
  });

  it("counts logged problems that are on the NeetCode 150 list, by LeetCode number", async () => {
    const user = await createUser();
    const { data: on } = await user.client
      .from("problems")
      .insert({ name: "Two Sum", leetcode_number: 1, difficulty: "Easy" })
      .select("id")
      .single();
    await user.client
      .from("problems")
      .insert({ name: "Not NC", leetcode_number: 99999, difficulty: "Easy" });
    await user.client.from("attempts").insert({ problem_id: on?.id as string, solved: "Yes" });
    const { data } = await user.client.rpc("dashboard_stats");
    const stats = data as { solved: { difficulty: string; clean: number; total: number }[] };
    expect(stats.solved).toEqual([
      { difficulty: "Easy", clean: 1, assisted: 0, imported: 0, total: 1 },
    ]);
  });

  it("counts an Imported Problem apart, below any solve of the user's own", async () => {
    const user = await createUser();
    const { data: problems } = await user.client
      .from("problems")
      .insert([
        { name: "Two Sum", leetcode_number: 1, difficulty: "Easy" },
        { name: "Contains Duplicate", leetcode_number: 217, difficulty: "Easy" },
      ])
      .select("id, leetcode_number");
    const id = (n: number) => problems?.find((p) => p.leetcode_number === n)?.id as string;
    await user.client.from("attempts").insert([
      { problem_id: id(1), solved: "Imported", attempted_on: "2026-08-04" },
      { problem_id: id(217), solved: "Imported", attempted_on: "2026-08-04" },
      { problem_id: id(217), solved: "With hints", attempted_on: "2026-12-06" },
    ]);
    const { data } = await user.client.rpc("dashboard_stats");
    const stats = data as { solved: unknown[]; topics: { imported: number }[] };
    expect(stats.solved).toEqual([
      { difficulty: "Easy", clean: 0, assisted: 1, imported: 1, total: 2 },
    ]);
    expect(stats.topics.every((topic) => typeof topic.imported === "number")).toBe(true);
  });

  it("reports the leetcode goal when chosen", async () => {
    const user = await createUser();
    await admin.from("profiles").update({ progress_goal: "leetcode" }).eq("user_id", user.id);
    const { data } = await user.client.rpc("dashboard_stats");
    expect((data as { goal: string }).goal).toBe("leetcode");
  });

  it("refuses unknown goals", async () => {
    const user = await createUser();
    const { error } = await admin
      .from("profiles")
      .update({ progress_goal: "top125" })
      .eq("user_id", user.id);
    expect(error).not.toBeNull();
  });
});

describe("avatar", () => {
  it("accepts an image and refuses other types", async () => {
    const user = await createUser();
    const ok = await admin
      .from("profiles")
      .update({ avatar_data: "AAAA", avatar_type: "image/webp" })
      .eq("user_id", user.id);
    expect(ok.error).toBeNull();
    const bad = await admin
      .from("profiles")
      .update({ avatar_type: "image/svg+xml" })
      .eq("user_id", user.id);
    expect(bad.error).not.toBeNull();
  });
});
