import type { SupabaseClient } from "@supabase/supabase-js";
import { afterEach, describe, expect, it } from "vitest";
import type { Database } from "@/lib/database.types";
import { admin, signInAs } from "./helpers";

// Seam: the Problem limit as each seeded persona experiences it. Every test
// restores the persona's seeded state, so the suite is re-runnable.
type Client = SupabaseClient<Database>;
const PREFIX = "limit-test-";
const created: Client[] = [];

async function addProblem(client: Client, n: number) {
  return client
    .from("problems")
    .insert({ name: `${PREFIX}${n}` })
    .select("id")
    .single();
}

async function problemCount(client: Client) {
  const { count } = await client.from("problems").select("*", { count: "exact", head: true });
  return count ?? 0;
}

type Row = {
  name: string;
  topic_id: string | null;
  difficulty: Database["public"]["Enums"]["difficulty"] | null;
  solved_before: boolean | null;
};

// Restoring over the limit goes through the service role, which is exempt.
function restoreRows(rows: Row[], userId: string) {
  return rows.map(({ name, topic_id, difficulty, solved_before }) => ({
    name,
    topic_id,
    difficulty,
    solved_before,
    user_id: userId,
  }));
}

async function login(email: string) {
  const client = await signInAs(email);
  created.push(client);
  return client;
}

afterEach(async () => {
  for (const client of created.splice(0)) {
    await client.from("problems").delete().like("name", `${PREFIX}%`);
  }
});

describe("the Problem limit", () => {
  it("lets Fiona create Problems up to 20 and then blocks the 21st", async () => {
    const fiona = await login("fiona@leetlog.test");
    for (let n = 1; n <= 12; n++) {
      const { error } = await addProblem(fiona, n);
      expect(error).toBeNull();
    }
    expect(await problemCount(fiona)).toBe(20);
    const { error } = await addProblem(fiona, 13);
    expect(error?.message).toBe("problem_limit_reached");
  });

  it("blocks Frank at 21 with a recognisable error", async () => {
    const frank = await login("frank@leetlog.test");
    const { error, data } = await addProblem(frank, 1);
    expect(data).toBeNull();
    expect(error).toMatchObject({
      message: "problem_limit_reached",
      code: "P0001",
      hint: "problem_limit_reached",
    });
    expect(await problemCount(frank)).toBe(20);
  });

  it("keeps Larry's data usable while blocking new Problems, and unblocks at 20", async () => {
    const larry = await login("larry@leetlog.test");
    const larryId = (await larry.auth.getUser()).data.user?.id as string;
    expect((await addProblem(larry, 1)).error?.message).toBe("problem_limit_reached");

    const { data: existing } = await larry
      .from("problems")
      .select("id, name, topic_id, difficulty, solved_before")
      .order("name");
    expect(existing).toHaveLength(35);
    const target = existing?.[0];
    if (!target) throw new Error("no problem");

    const attempt = await larry
      .from("attempts")
      .insert({ problem_id: target.id, solved: "Yes", reflection: `${PREFIX}attempt` })
      .select("id")
      .single();
    expect(attempt.error).toBeNull();
    await larry
      .from("attempts")
      .delete()
      .eq("id", attempt.data?.id as string);

    const edit = await larry
      .from("problems")
      .update({ url: "https://example.test" })
      .eq("id", target.id);
    expect(edit.error).toBeNull();
    await larry.from("problems").update({ url: null }).eq("id", target.id);

    // Delete down to 20, create once, then restore the exact seeded rows.
    const toDelete = (existing ?? []).slice(-15);
    const del = await larry
      .from("problems")
      .delete()
      .in(
        "id",
        toDelete.map((p) => p.id),
      );
    expect(del.error).toBeNull();
    try {
      expect(await problemCount(larry)).toBe(20);
      expect((await addProblem(larry, 1)).error?.message).toBe("problem_limit_reached");
    } finally {
      const restore = await admin.from("problems").insert(restoreRows(toDelete, larryId));
      expect(restore.error).toBeNull();
    }
  });

  it("lets Larry create again once he deletes below 20", async () => {
    const larry = await login("larry@leetlog.test");
    const larryId = (await larry.auth.getUser()).data.user?.id as string;
    const { data: all } = await larry
      .from("problems")
      .select("id, name, topic_id, difficulty, solved_before")
      .order("name");
    const toDelete = (all ?? []).slice(-16);
    await larry
      .from("problems")
      .delete()
      .in(
        "id",
        toDelete.map((p) => p.id),
      );
    try {
      expect(await problemCount(larry)).toBe(19);
      expect((await addProblem(larry, 1)).error).toBeNull();
      expect((await addProblem(larry, 2)).error?.message).toBe("problem_limit_reached");
    } finally {
      await larry.from("problems").delete().like("name", `${PREFIX}%`);
      await admin.from("problems").insert(restoreRows(toDelete, larryId));
    }
    expect(await problemCount(larry)).toBe(35);
  });

  for (const email of ["peter@leetlog.test", "lulu@leetlog.test"]) {
    it(`has no limit for ${email}`, async () => {
      const client = await login(email);
      const { error } = await addProblem(client, 1);
      expect(error).toBeNull();
      expect(await problemCount(client)).toBe(36);
    });
  }
});
