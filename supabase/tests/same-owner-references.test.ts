import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import { admin, createUser, type TestUser } from "./helpers";

// A row may point only at rows of its own user (#528). Foreign-key checks run without RLS, so a
// single-column key would accept another user's id: each reference is (user_id, <ref>).

async function insertOne(
  user: TestUser,
  table: "topics" | "problems" | "templates" | "attempts" | "code_examples",
  row: Record<string, unknown>,
): Promise<string> {
  // biome-ignore lint/suspicious/noExplicitAny: one helper over several tables.
  const { data, error } = await (user.client.from(table) as any).insert(row).select("id").single();
  if (error || !data) throw error ?? new Error(`no ${table} row`);
  return data.id;
}

/** A Topic, Problem and Template of a fresh user. */
async function userWithRows() {
  const user = await createUser();
  const topic = await insertOne(user, "topics", {
    name: `T ${randomUUID()}`,
    hue: 1,
    position: 99,
  });
  const problem = await insertOne(user, "problems", { name: `P ${randomUUID()}`, topic_id: topic });
  const template = await insertOne(user, "templates", { name: `Tpl ${randomUUID()}` });
  return { user, topic, problem, template };
}

const FK_VIOLATION = "23503";

describe("references between user rows", () => {
  it("refuse another user's Problem, Topic or Template on insert", async () => {
    const victim = await userWithRows();
    const { user: attacker } = await userWithRows();
    const tries = {
      attempt: attacker.client.from("attempts").insert({ problem_id: victim.problem }),
      problem: attacker.client.from("problems").insert({ name: "x", topic_id: victim.topic }),
      template: attacker.client.from("templates").insert({ name: "x", topic_id: victim.topic }),
      example: attacker.client
        .from("code_examples")
        .insert({ template_id: victim.template, title: "x", code: "x" }),
    };
    for (const [name, attempt] of Object.entries(tries)) {
      expect((await attempt).error?.code, name).toBe(FK_VIOLATION);
    }
  });

  it("refuse another user's row on update", async () => {
    const victim = await userWithRows();
    const own = await userWithRows();
    const attempt = await insertOne(own.user, "attempts", { problem_id: own.problem });
    const example = await insertOne(own.user, "code_examples", {
      template_id: own.template,
      title: "x",
      code: "x",
    });
    const c = own.user.client;
    const tries = {
      attempt: c.from("attempts").update({ problem_id: victim.problem }).eq("id", attempt),
      problem: c.from("problems").update({ topic_id: victim.topic }).eq("id", own.problem),
      template: c.from("templates").update({ topic_id: victim.topic }).eq("id", own.template),
      example: c.from("code_examples").update({ template_id: victim.template }).eq("id", example),
    };
    for (const [name, attempt] of Object.entries(tries)) {
      expect((await attempt).error?.code, name).toBe(FK_VIOLATION);
    }
  });

  it("keep the delete behaviour: a Topic's rows lose it, a Problem's Attempts go with it", async () => {
    const own = await userWithRows();
    const attempt = await insertOne(own.user, "attempts", { problem_id: own.problem });
    await admin.from("templates").update({ topic_id: own.topic }).eq("id", own.template);

    expect((await own.user.client.from("topics").delete().eq("id", own.topic)).error).toBeNull();
    const { data: problem } = await admin
      .from("problems")
      .select("topic_id, user_id")
      .eq("id", own.problem)
      .single();
    expect(problem).toEqual({ topic_id: null, user_id: own.user.id });
    const { data: template } = await admin
      .from("templates")
      .select("topic_id")
      .eq("id", own.template)
      .single();
    expect(template?.topic_id).toBeNull();

    expect(
      (await own.user.client.from("problems").delete().eq("id", own.problem)).error,
    ).toBeNull();
    const { count } = await admin
      .from("attempts")
      .select("*", { count: "exact", head: true })
      .eq("id", attempt);
    expect(count).toBe(0);
  });
});

describe("a Problem's url", () => {
  it("is http(s) only", async () => {
    const user = await createUser();
    for (const url of ["javascript:alert(1)", "data:text/html,x", "//evil.example", "ftp://x.y"]) {
      const { error } = await user.client.from("problems").insert({ name: `P ${url}`, url });
      expect(error?.code, url).toBe("23514");
    }
    for (const url of ["https://leetcode.com/problems/two-sum/", "http://localhost:3000/x"]) {
      const { error } = await user.client.from("problems").insert({ name: `P ${url}`, url });
      expect(error, url).toBeNull();
    }
  });
});
