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

// Restoring over the limit goes through the service role, which is exempt.
// Deleting a Problem cascades to its Attempts, so the restore brings them back too.
type Full = Database["public"]["Tables"]["problems"]["Row"];
type FullAttempt = Database["public"]["Tables"]["attempts"]["Row"];

async function snapshotProblems(client: Client, ids: string[]) {
  const { data: problems } = await client.from("problems").select("*").in("id", ids);
  const { data: attempts } = await client.from("attempts").select("*").in("problem_id", ids);
  return { problems: problems ?? [], attempts: attempts ?? [] };
}

async function restore(snapshot: { problems: Full[]; attempts: FullAttempt[] }) {
  const withoutFts = <T extends { fts?: unknown }>(rows: T[]) =>
    rows.map(({ fts: _fts, ...rest }) => rest);
  const problems = await admin.from("problems").insert(withoutFts(snapshot.problems));
  expect(problems.error).toBeNull();
  const attempts = await admin.from("attempts").insert(withoutFts(snapshot.attempts));
  expect(attempts.error).toBeNull();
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
    const room = 20 - (await problemCount(fiona));
    for (let n = 1; n <= room; n++) {
      const { error } = await addProblem(fiona, n);
      expect(error).toBeNull();
    }
    expect(await problemCount(fiona)).toBe(20);
    const { error } = await addProblem(fiona, room + 1);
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
    expect((await addProblem(larry, 1)).error?.message).toBe("problem_limit_reached");

    const { data: existing } = await larry.from("problems").select("id").order("name");
    const total = existing?.length ?? 0;
    expect(total).toBeGreaterThan(20);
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
    const ids = (existing ?? []).slice(20).map((p) => p.id);
    const saved = await snapshotProblems(larry, ids);
    const del = await larry.from("problems").delete().in("id", ids);
    expect(del.error).toBeNull();
    try {
      expect(await problemCount(larry)).toBe(20);
      expect((await addProblem(larry, 1)).error?.message).toBe("problem_limit_reached");
    } finally {
      await restore(saved);
    }
  });

  it("lets Larry create again once he deletes below 20", async () => {
    const larry = await login("larry@leetlog.test");
    const { data: all } = await larry.from("problems").select("id").order("name");
    const before = all?.length ?? 0;
    const ids = (all ?? []).slice(19).map((p) => p.id);
    const saved = await snapshotProblems(larry, ids);
    await larry.from("problems").delete().in("id", ids);
    try {
      expect(await problemCount(larry)).toBe(19);
      expect((await addProblem(larry, 1)).error).toBeNull();
      expect((await addProblem(larry, 2)).error?.message).toBe("problem_limit_reached");
    } finally {
      await larry.from("problems").delete().like("name", `${PREFIX}%`);
      await restore(saved);
    }
    expect(await problemCount(larry)).toBe(before);
  });

  for (const email of ["peter@leetlog.test", "lulu@leetlog.test"]) {
    it(`has no limit for ${email}`, async () => {
      const client = await login(email);
      const before = await problemCount(client);
      const { error } = await addProblem(client, 1);
      expect(error).toBeNull();
      expect(await problemCount(client)).toBe(before + 1);
    });
  }
});
