import { describe, expect, it } from "vitest";
import { admin, createUser } from "./helpers";

// Every public table that holds a user's data. When a migration adds one,
// add it here: the test then proves deleting the account removes its rows.
// Not here: `payments`, which keeps the rows as Revenue and only unlinks them
// (user_id set null; see payments.test.ts).
const USER_TABLES = [
  "topics",
  "problems",
  "attempts",
  "submissions",
  "templates",
  "code_examples",
  "patterns",
  "links",
  "profiles",
  "feedback",
] as const;

async function must<T>(result: PromiseLike<{ data: T; error: unknown }>): Promise<NonNullable<T>> {
  const { data, error } = await result;
  if (error || data == null) throw error ?? new Error("no row returned");
  return data;
}

describe("account deletion", () => {
  it("removes the user's rows from every user-owned table", async () => {
    const user = await createUser();
    const db = user.client;

    const topic = await must(
      db.from("topics").insert({ name: "Deletion topic" }).select("id").single(),
    );
    const problem = await must(
      db
        .from("problems")
        .insert({ name: "Deletion problem", topic_id: topic.id })
        .select("id")
        .single(),
    );
    const attempt = await must(
      db.from("attempts").insert({ problem_id: problem.id }).select("id").single(),
    );
    await must(
      db
        .from("submissions")
        .insert({
          attempt_id: attempt.id,
          submitted_at: new Date().toISOString(),
          site: "leetcode",
          status: "accepted",
        })
        .select("id")
        .single(),
    );
    const template = await must(
      db.from("templates").insert({ name: "Deletion template" }).select("id").single(),
    );
    await must(
      db
        .from("code_examples")
        .insert({ template_id: template.id, title: "ex", code: "pass" })
        .select("id")
        .single(),
    );
    await must(
      db.from("patterns").insert({ title: "Deletion pattern", rule: "rule" }).select("id").single(),
    );
    await must(
      db
        .from("links")
        .insert({
          a_kind: "problem",
          a_id: problem.id,
          b_kind: "template",
          b_id: template.id,
        })
        .select("id")
        .single(),
    );

    // Feedback rows are written by the server with the secret key only.
    await must(
      admin.from("feedback").insert({ user_id: user.id, issue_number: 1 }).select("id").single(),
    );

    for (const table of USER_TABLES) {
      const { count } = await admin
        .from(table)
        .select("*", { count: "exact", head: true })
        .eq("user_id", user.id);
      expect(count, `${table} should have rows before deletion`).toBeGreaterThan(0);
    }

    const { error } = await admin.auth.admin.deleteUser(user.id);
    expect(error).toBeNull();

    for (const table of USER_TABLES) {
      const { count } = await admin
        .from(table)
        .select("*", { count: "exact", head: true })
        .eq("user_id", user.id);
      expect(count, `${table} should be empty after deletion`).toBe(0);
    }
  });
});
