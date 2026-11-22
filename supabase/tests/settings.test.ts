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

describe("username", () => {
  it("defaults to the email local part", async () => {
    const user = await createUser();
    const { data } = await user.client.from("profiles").select("username").single();
    expect(data?.username).toBe(user.email.split("@")[0]?.toLowerCase().slice(0, 24));
  });

  it("is unique ignoring case", async () => {
    const [a, b] = [await createUser(), await createUser()];
    const { data } = await a.client.from("profiles").select("username").single();
    const { error } = await admin
      .from("profiles")
      .update({ username: data?.username as string })
      .eq("user_id", b.id);
    expect(error?.code).toBe("23505");
  });

  it("keeps typed case and is still unique ignoring case", async () => {
    const [a, b] = [await createUser(), await createUser()];
    const name = `MiXed${randomUUID().slice(0, 8)}`;
    const first = await admin.from("profiles").update({ username: name }).eq("user_id", a.id);
    expect(first.error).toBeNull();
    const { data } = await admin.from("profiles").select("username").eq("user_id", a.id).single();
    expect(data?.username).toBe(name);
    const clash = await admin
      .from("profiles")
      .update({ username: name.toLowerCase() })
      .eq("user_id", b.id);
    expect(clash.error?.code).toBe("23505");
  });

  it("appends a number when the email local part is taken", async () => {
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
    expect(names).toEqual([local, `${local}2`]);
  });

  it("rejects bad formats", async () => {
    const user = await createUser();
    for (const bad of ["a", "Has Space", "-lead", "x".repeat(31)]) {
      const { error } = await admin
        .from("profiles")
        .update({ username: bad })
        .eq("user_id", user.id);
      expect(error, bad).not.toBeNull();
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
  it("defaults to NeetCode 150 and falls back to logged Problems when not seeded", async () => {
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
    // The test stack has no seeded catalog, so the goal in effect is "logged".
    expect(stats.goal).toBe(stats.catalog ? "neetcode150" : "logged");
    expect(stats.solved.find((row) => row.difficulty === "Easy")?.clean).toBeGreaterThanOrEqual(1);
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
