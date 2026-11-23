import { randomBytes } from "node:crypto";
import { Client } from "pg";
import { afterAll, describe, expect, it } from "vitest";
import { admin, createUser } from "./helpers";

// public.payments (migration 20261229000000_payments.sql): written by the Stripe
// webhook with the secret key, once per Stripe object. Nobody else may touch it.

const dbUrl = process.env.SUPABASE_TEST_DB_URL;
if (!dbUrl) throw new Error("Missing SUPABASE_TEST_DB_URL. Run these tests with `pnpm test:db`.");

async function asPostgres<T = Record<string, unknown>>(text: string, values: unknown[] = []) {
  const client = new Client({ connectionString: dbUrl });
  await client.connect();
  try {
    return (await client.query(text, values)).rows as T[];
  } finally {
    await client.end();
  }
}

// Every test tags its rows' Stripe object ids with this, for the cleanup.
const tag = `dbtest_${randomBytes(4).toString("hex")}`;
const objectId = (name: string) => `cs_${tag}_${name}`;
const payment = (name: string, over: Record<string, unknown> = {}) => ({
  stripe_object_id: objectId(name),
  plan: "pro",
  kind: "first",
  amount: 500,
  currency: "usd",
  paid_at: new Date().toISOString(),
  ...over,
});
const rowsOf = (name: string) =>
  asPostgres<{ user_id: string | null; amount: number; seeded: boolean }>(
    "select user_id, amount, seeded from public.payments where stripe_object_id = $1",
    [objectId(name)],
  );

afterAll(async () => {
  await asPostgres("delete from public.payments where stripe_object_id like $1", [`%${tag}%`]);
});

describe("payments", () => {
  it("records a Payment once: a replayed Stripe object inserts nothing", async () => {
    const user = await createUser();
    const write = () =>
      admin.from("payments").upsert(payment("replay", { user_id: user.id }), {
        onConflict: "stripe_object_id",
        ignoreDuplicates: true,
      });
    expect((await write()).error).toBeNull();
    expect((await write()).error).toBeNull();
    expect(await rowsOf("replay")).toEqual([{ user_id: user.id, amount: 500, seeded: false }]);
  });

  it("rejects unknown Plans and kinds, negative amounts and malformed currencies", async () => {
    for (const [name, over] of [
      ["plan", { plan: "free" }],
      ["kind", { kind: "refund" }],
      ["amount", { amount: -1 }],
      ["currency", { currency: "USD" }],
    ] as const) {
      const { error } = await admin.from("payments").insert(payment(`bad_${name}`, over));
      expect(error, name).not.toBeNull();
    }
  });

  it("flags a Persona's Payment as a Seeded account's", async () => {
    const persona = "d0000000-0000-4000-8000-000000000001";
    const exists = await asPostgres("select 1 from auth.users where id = $1", [persona]);
    const { error } = await admin
      .from("payments")
      .insert(payment("persona", exists.length ? { user_id: persona } : {}));
    expect(error).toBeNull();
    if (exists.length) expect(await rowsOf("persona")).toMatchObject([{ seeded: true }]);
  });

  it("flags Payments of @leetlog.test emails, and not others", async () => {
    const email = `payments-${randomBytes(4).toString("hex")}@leetlog.test`;
    const { data } = await admin.auth.admin.createUser({
      email,
      password: randomBytes(16).toString("hex"),
      email_confirm: true,
    });
    const id = data.user?.id as string;
    try {
      expect((await admin.from("payments").insert(payment("email", { user_id: id }))).error).toBe(
        null,
      );
      expect(await rowsOf("email")).toMatchObject([{ seeded: true }]);
    } finally {
      await admin.auth.admin.deleteUser(id);
    }
    expect((await admin.from("payments").insert(payment("nouser"))).error).toBeNull();
    expect(await rowsOf("nouser")).toMatchObject([{ seeded: false }]);
  });

  it("keeps a deleted account's Payments as Revenue, unlinked", async () => {
    const user = await createUser();
    expect(
      (await admin.from("payments").insert(payment("deleted", { user_id: user.id }))).error,
    ).toBeNull();
    expect((await admin.auth.admin.deleteUser(user.id)).error).toBeNull();
    expect(await rowsOf("deleted")).toEqual([{ user_id: null, amount: 500, seeded: false }]);
  });

  it("the service role may not change or remove a Payment", async () => {
    expect((await admin.from("payments").insert(payment("locked"))).error).toBeNull();
    const update = await admin
      .from("payments")
      .update({ amount: 1 })
      .eq("stripe_object_id", objectId("locked"));
    expect(update.error).not.toBeNull();
    const remove = await admin.from("payments").delete().eq("stripe_object_id", objectId("locked"));
    expect(remove.error).not.toBeNull();
    expect(await rowsOf("locked")).toMatchObject([{ amount: 500 }]);
  });

  it("is closed to signed-in users", async () => {
    const user = await createUser();
    const read = await user.client.from("payments").select("*");
    expect(read.error).not.toBeNull();
    const write = await user.client.from("payments").insert(payment("forged"));
    expect(write.error).not.toBeNull();
  });
});
