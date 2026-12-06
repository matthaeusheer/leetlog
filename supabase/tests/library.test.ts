import { createClient } from "@supabase/supabase-js";
import { Client } from "pg";
import { describe, expect, it } from "vitest";
import { EXPORT_TABLES } from "@/features/account/export";
import { CLEAN_CASES, THIN_RECALLS } from "@/lib/library/clean-cases";
import { ADOPT_LIMIT, RECALL_MIN_CHARS, WHY_MAX_CHARS } from "@/lib/library/unlock";
import { admin, createUser, type TestUser } from "./helpers";

// Seam: the Library's gates in the database (ADR 0005, ADR 0011): reading, Unlock, recall,
// adoption (copy, Why note, pace limit, atomicity), the demo, and "untouched" marks.

const RECALL = "I would use it when the input is sorted and I look for a pair.";
const WHY = "I keep forgetting the pointer rule.";

/** The current version of a Library item: a copy made now carries it. */
async function currentVersion(slug: string) {
  const { data } = await admin.from("library_items").select("version").eq("slug", slug).single();
  return data?.version as number;
}

/** A Problem with an Attempt, so the item related to its LeetCode number is unlocked. */
async function attempted(user: TestUser, leetcodeNumber: number, name = `P${leetcodeNumber}`) {
  const { data } = await admin
    .from("problems")
    .insert({ user_id: user.id, name, leetcode_number: leetcodeNumber })
    .select("id")
    .single();
  await admin.from("attempts").insert({ user_id: user.id, problem_id: data?.id as string });
  return data?.id as string;
}

const adopt = (user: TestUser, slug: string, why = WHY, problems: string[] = []) =>
  user.client.rpc("adopt_library_item", { p_slug: slug, p_why: why, p_problem_ids: problems });

describe("reading the Library", () => {
  it("shows the teaser columns of published items to a signed-in user", async () => {
    const user = await createUser();
    const { data, error } = await user.client
      .from("library_items")
      .select("slug, kind, title, summary, topic, related_leetcode, version");
    expect(error).toBeNull();
    expect(data?.map((item) => item.slug)).toEqual(
      expect.arrayContaining(["two-pointers", "hash-map", "sliding-window-rule"]),
    );
  });

  it("does not let a user select the body or the code", async () => {
    const user = await createUser();
    const body = await user.client.from("library_items").select("body");
    expect(body.error).not.toBeNull();
    const all = await user.client.from("library_items").select("*");
    expect(all.error).not.toBeNull();
  });

  it("is closed to anon and read-only for users", async () => {
    const anon = createClient(
      process.env.SUPABASE_TEST_URL as string,
      process.env.SUPABASE_TEST_PUBLISHABLE_KEY as string,
      { auth: { persistSession: false } },
    );
    expect((await anon.from("library_items").select("slug")).error).not.toBeNull();
    const user = await createUser();
    const insert = await user.client.from("library_items").insert({
      slug: "mine",
      kind: "pattern",
      title: "t",
      summary: "s",
      topic: "x",
      body: {},
      version: 1,
    });
    expect(insert.error).not.toBeNull();
    const update = await user.client
      .from("library_items")
      .update({ title: "x" })
      .eq("slug", "hash-map")
      .select();
    expect(update.data ?? []).toEqual([]);
    const adoption = await user.client.from("library_adoptions").insert({
      library_item_id: (
        await admin.from("library_items").select("id").eq("slug", "hash-map").single()
      ).data?.id as string,
      library_version: 1,
      entity_kind: "template",
      entity_id: user.id,
      unlock_via: "default",
    });
    expect(adoption.error).not.toBeNull();
  });
});

describe("unlocking", () => {
  it("keeps the body back until the item is unlocked", async () => {
    const user = await createUser();
    const locked = await user.client.rpc("library_item_body", { p_slug: "two-pointers" });
    expect(locked.error).toBeNull();
    expect(locked.data).toBeNull();
  });

  it("unlocks by an Attempt on a related Problem, matched by LeetCode number", async () => {
    const user = await createUser();
    await attempted(user, 167);
    const { data } = await user.client.rpc("library_item_body", { p_slug: "two-pointers" });
    const opened = data as { body: { signals: string }; code: unknown[]; version: number };
    expect(opened.body.signals).toContain("sorted");
    expect(opened.code).toHaveLength(2);
    // Another item stays locked.
    const other = await user.client.rpc("library_item_body", { p_slug: "grid-bfs" });
    expect(other.data).toBeNull();
  });

  it("does not unlock by a Problem without an Attempt, or by someone else's Attempt", async () => {
    const user = await createUser();
    const stranger = await createUser();
    await attempted(stranger, 167);
    await admin
      .from("problems")
      .insert({ user_id: user.id, name: "No attempt", leetcode_number: 167 });
    const { data } = await user.client.rpc("library_item_body", { p_slug: "two-pointers" });
    expect(data).toBeNull();
  });

  it("unlocks by a recall answer, and refuses a thin one", async () => {
    const user = await createUser();
    for (const text of ["", "too short", "a".repeat(RECALL_MIN_CHARS + 5), "x ".repeat(2)]) {
      const { error } = await user.client.rpc("library_record_recall", {
        p_slug: "two-pointers",
        p_text: text,
      });
      expect(error?.message, JSON.stringify(text)).toBe("library_recall");
    }
    const ok = await user.client.rpc("library_record_recall", {
      p_slug: "two-pointers",
      p_text: RECALL,
    });
    expect(ok.error).toBeNull();
    const { data } = await user.client.rpc("library_item_body", { p_slug: "two-pointers" });
    expect(data).not.toBeNull();
    const { data: saved } = await user.client.from("library_recalls").select("recall_text");
    expect(saved).toEqual([{ recall_text: RECALL }]);
  });

  it("does not know an unknown or retired item", async () => {
    const user = await createUser();
    const { error } = await user.client.rpc("library_record_recall", {
      p_slug: "nope",
      p_text: RECALL,
    });
    expect(error?.message).toBe("library_missing");
  });
});

describe("adopting", () => {
  it("is refused while locked", async () => {
    const user = await createUser();
    const { error } = await adopt(user, "two-pointers");
    expect(error?.message).toBe("library_locked");
    const { count } = await user.client
      .from("templates")
      .select("*", { count: "exact", head: true });
    expect(count).toBe(1); // only the default Hash Map
  });

  it("copies a Template with its examples, Topic, Why note and provenance", async () => {
    const user = await createUser();
    const problem = await attempted(user, 167);
    const { data, error } = await adopt(user, "two-pointers", `  ${WHY}  `, [problem]);
    expect(error).toBeNull();
    const result = data as { kind: string; id: string };
    expect(result.kind).toBe("template");

    const { data: copy } = await user.client
      .from("templates")
      .select(
        "name, topic_id, signals, time_complexity, library_item_id, library_version, why_note, touched_at",
      )
      .eq("id", result.id)
      .single();
    expect(copy).toMatchObject({
      name: "Two Pointers",
      library_version: 1,
      why_note: WHY,
      touched_at: null,
    });
    expect(copy?.signals).toContain("sorted");
    const { data: topic } = await user.client
      .from("topics")
      .select("name")
      .eq("id", copy?.topic_id as string)
      .single();
    expect(topic?.name).toBe("Two Pointers");
    const { data: examples } = await user.client
      .from("code_examples")
      .select("title, language, position")
      .eq("template_id", result.id)
      .order("position");
    expect(examples).toEqual([
      { title: "Pair with a given sum in a sorted array", language: "python", position: 0 },
      { title: "Container with the most water", language: "python", position: 1 },
    ]);
    const { data: links } = await user.client.from("links").select("a_kind, a_id, b_kind, b_id");
    expect(JSON.stringify(links)).toContain(problem);
    const { data: log } = await user.client
      .from("library_adoptions")
      .select("unlock_via, why_note, entity_id, library_version")
      .eq("entity_id", result.id);
    expect(log).toEqual([
      { unlock_via: "attempt", why_note: WHY, entity_id: result.id, library_version: 1 },
    ]);
  });

  it("copies a Pattern and files it under its Topic, keeping the recall text", async () => {
    const user = await createUser();
    await user.client.rpc("library_record_recall", {
      p_slug: "sliding-window-rule",
      p_text: RECALL,
    });
    const { data, error } = await adopt(user, "sliding-window-rule");
    expect(error).toBeNull();
    const { id } = data as { id: string };
    const { data: pattern } = await user.client
      .from("patterns")
      .select("title, rule, library_item_id")
      .eq("id", id)
      .single();
    expect(pattern?.title).toBe("A contiguous range with a rule means a sliding window");
    const { data: links } = await user.client.from("links").select("a_kind, b_kind").eq("a_id", id);
    expect(links).toEqual([{ a_kind: "pattern", b_kind: "topic" }]);
    const { data: log } = await user.client
      .from("library_adoptions")
      .select("unlock_via, recall_text")
      .eq("entity_id", id);
    expect(log).toEqual([{ unlock_via: "recall", recall_text: RECALL }]);
  });

  it("needs a Why note of 1 to 280 characters", async () => {
    const user = await createUser();
    await attempted(user, 167);
    for (const why of ["", "   ", "w".repeat(WHY_MAX_CHARS + 1)]) {
      expect((await adopt(user, "two-pointers", why)).error?.message, why.length.toString()).toBe(
        "library_why",
      );
    }
    expect((await adopt(user, "two-pointers", "w".repeat(WHY_MAX_CHARS))).error).toBeNull();
  });

  it("links only the user's own Problems", async () => {
    const user = await createUser();
    const stranger = await createUser();
    const mine = await attempted(user, 167);
    const theirs = await attempted(stranger, 167);
    const { error } = await adopt(user, "two-pointers", WHY, [mine, theirs]);
    expect(error).toBeNull();
    const { data: links } = await admin.from("links").select("a_id, b_id").eq("user_id", user.id);
    const ids = (links ?? []).flatMap((link) => [link.a_id, link.b_id]);
    expect(ids).toContain(mine);
    expect(ids).not.toContain(theirs);
  });

  it("refuses an item twice, but allows it again after the copy is deleted", async () => {
    const user = await createUser();
    await attempted(user, 167);
    const first = await adopt(user, "two-pointers");
    expect(first.error).toBeNull();
    expect((await adopt(user, "two-pointers")).error?.message).toBe("library_added");
    await user.client
      .from("templates")
      .delete()
      .eq("id", (first.data as { id: string }).id);
    expect((await adopt(user, "two-pointers")).error).toBeNull();
  });

  it("explains a name the user already has", async () => {
    const user = await createUser();
    await attempted(user, 167);
    await user.client.from("templates").insert({ name: "Two Pointers" });
    expect((await adopt(user, "two-pointers")).error?.message).toBe("library_name_taken");
    const { data } = await user.client.from("library_adoptions").select("id");
    expect(data).toHaveLength(2); // only the two default log rows: nothing was half-written
  });

  it(`allows ${ADOPT_LIMIT} adoptions in 7 days, then frees a slot as the oldest ages out`, async () => {
    const user = await createUser();
    for (const number of [167, 3, 704, 739]) await attempted(user, number);
    const slugs = ["two-pointers", "sliding-window", "binary-search"];
    for (const slug of slugs) expect((await adopt(user, slug)).error, slug).toBeNull();
    expect((await adopt(user, "monotonic-stack")).error?.message).toBe("library_limit");
    // The default Hash Map copies of sign-up are not counted: only the 3 above are.
    const { data: log } = await admin
      .from("library_adoptions")
      .select("id, unlock_via")
      .eq("user_id", user.id)
      .neq("unlock_via", "default")
      .order("created_at");
    expect(log).toHaveLength(3);
    await admin
      .from("library_adoptions")
      .update({ created_at: new Date(Date.now() - 8 * 24 * 3600 * 1000).toISOString() })
      .eq("id", log?.[0]?.id as string);
    expect((await adopt(user, "monotonic-stack")).error).toBeNull();
  });

  it("cannot be raced past the limit", async () => {
    const user = await createUser();
    for (const number of [167, 3, 704, 739, 994]) await attempted(user, number);
    expect((await adopt(user, "two-pointers")).error).toBeNull();
    expect((await adopt(user, "sliding-window")).error).toBeNull();
    // One slot left, three requests at once.
    const results = await Promise.all(
      ["binary-search", "monotonic-stack", "grid-bfs"].map((slug) => adopt(user, slug)),
    );
    expect(results.filter((result) => !result.error)).toHaveLength(1);
    expect(results.filter((result) => result.error?.message === "library_limit")).toHaveLength(2);
    const { data } = await admin
      .from("library_adoptions")
      .select("id")
      .eq("user_id", user.id)
      .neq("unlock_via", "default");
    expect(data).toHaveLength(3);
  });

  it("is refused for the demo user, and writes nothing", async () => {
    const demo = await createUser();
    await attempted(demo, 167);
    await admin.from("profiles").update({ is_demo: true, plan: "lifetime" }).eq("user_id", demo.id);
    expect((await adopt(demo, "two-pointers")).error?.message).toBe("library_demo");
    expect(
      (await demo.client.rpc("library_record_recall", { p_slug: "grid-bfs", p_text: RECALL })).error
        ?.message,
    ).toBe("library_demo");
    const { data } = await admin.from("templates").select("name").eq("user_id", demo.id);
    expect(data?.map((row) => row.name)).toEqual(["Hash Map"]);
    const { data: recalls } = await admin
      .from("library_recalls")
      .select("*")
      .eq("user_id", demo.id);
    expect(recalls).toEqual([]);
    // Browsing still works: the teaser and, being unlocked by the Attempt, the body.
    expect((await demo.client.from("library_items").select("slug")).data?.length).toBeGreaterThan(
      5,
    );
    expect(
      (await demo.client.rpc("library_item_body", { p_slug: "two-pointers" })).data,
    ).not.toBeNull();
  });
});

describe("the default knowledge", () => {
  it("is the Library's Hash Map items, logged as defaults and not counted by the limit", async () => {
    const user = await createUser();
    const { data: template } = await user.client
      .from("templates")
      .select("name, library_version, why_note, touched_at, library_item_id")
      .single();
    expect(template).toMatchObject({
      name: "Hash Map",
      library_version: await currentVersion("hash-map"),
      why_note: null,
      touched_at: null,
    });
    expect(template?.library_item_id).not.toBeNull();
    const { data: pattern } = await user.client
      .from("patterns")
      .select("title, library_item_id")
      .single();
    expect(pattern?.library_item_id).not.toBeNull();
    const { data: log } = await user.client
      .from("library_adoptions")
      .select("unlock_via, entity_kind");
    expect(log).toHaveLength(2);
    expect(log?.map((row) => row.unlock_via)).toEqual(["default", "default"]);
    expect(log?.map((row) => row.entity_kind).sort()).toEqual(["pattern", "template"]);
  });

  it("matches the Library item text exactly", async () => {
    const user = await createUser();
    const item = await admin
      .from("library_items")
      .select("body, code")
      .eq("slug", "hash-map")
      .single();
    const body = item.data?.body as Record<string, string>;
    const { data: template } = await user.client
      .from("templates")
      .select("signals, data_structures, time_complexity, space_complexity, variations, pitfalls")
      .single();
    expect(template).toEqual(body);
    const { data: example } = await user.client.from("code_examples").select("code").single();
    expect(example?.code).toBe((item.data?.code as { code: string }[] | undefined)?.[0]?.code);
  });
});

describe("untouched copies", () => {
  async function adoptedTemplate() {
    const user = await createUser();
    await attempted(user, 167);
    const { data } = await adopt(user, "two-pointers");
    return { user, id: (data as { id: string }).id };
  }
  const touched = async (user: TestUser, id: string) =>
    (await user.client.from("templates").select("touched_at, updated_at").eq("id", id).single())
      .data;

  it("stays untouched when saved without a change", async () => {
    const { user, id } = await adoptedTemplate();
    const before = await touched(user, id);
    await user.client.from("templates").update({ name: "Two Pointers" }).eq("id", id);
    expect((await touched(user, id))?.touched_at).toBeNull();
    expect(before?.touched_at).toBeNull();
  });

  it("is touched by a changed field", async () => {
    const { user, id } = await adoptedTemplate();
    await user.client.from("templates").update({ pitfalls: "My own words" }).eq("id", id);
    expect((await touched(user, id))?.touched_at).not.toBeNull();
  });

  it("is touched by an edited example, without changing the row's version", async () => {
    const { user, id } = await adoptedTemplate();
    const before = await touched(user, id);
    const { data: example } = await user.client
      .from("code_examples")
      .select("id, code")
      .eq("template_id", id)
      .limit(1)
      .single();
    await user.client
      .from("code_examples")
      .update({ code: `${example?.code}\n# mine` })
      .eq("id", example?.id as string);
    const after = await touched(user, id);
    expect(after?.touched_at).not.toBeNull();
    expect(after?.updated_at).toBe(before?.updated_at);
  });

  it("does not mark a user's own template, and a Pattern is touched by its text", async () => {
    const user = await createUser();
    const { data: own } = await user.client
      .from("templates")
      .insert({ name: "Mine" })
      .select("id")
      .single();
    await user.client
      .from("templates")
      .update({ signals: "x" })
      .eq("id", own?.id as string);
    expect((await touched(user, own?.id as string))?.touched_at).toBeNull();
    const { data: pattern } = await user.client.from("patterns").select("id").single();
    await user.client
      .from("patterns")
      .update({ trap: "mine" })
      .eq("id", pattern?.id as string);
    const { data } = await user.client
      .from("patterns")
      .select("touched_at")
      .eq("id", pattern?.id as string)
      .single();
    expect(data?.touched_at).not.toBeNull();
  });
});

async function sql<T = Record<string, unknown>>(
  text: string,
  values: unknown[] = [],
): Promise<T[]> {
  const client = new Client({ connectionString: process.env.SUPABASE_TEST_DB_URL });
  await client.connect();
  try {
    return (await client.query(text, values)).rows as T[];
  } finally {
    await client.end();
  }
}

describe("the text floors", () => {
  it.each(CLEAN_CASES)("library_clean(%j) is %j, as in the app", async (input, cleaned) => {
    const [row] = await sql<{ t: string }>("select public.library_clean($1) as t", [input]);
    expect(row?.t).toBe(cleaned);
  });

  it("refuses a tab-only or invisible-only Why note", async () => {
    const user = await createUser();
    await attempted(user, 167);
    for (const why of ["\t\t", "\u200B\u200B\u200B", "\uFEFF \u2060", "\n"])
      expect((await adopt(user, "two-pointers", why)).error?.message, JSON.stringify(why)).toBe(
        "library_why",
      );
  });

  it("refuses thin recalls however they are padded", async () => {
    const user = await createUser();
    for (const text of THIN_RECALLS)
      expect(
        (await user.client.rpc("library_record_recall", { p_slug: "two-pointers", p_text: text }))
          .error?.message,
        JSON.stringify(text),
      ).toBe("library_recall");
  });
});

describe("older accounts' default copies", () => {
  const backfill = (ids: string[]) =>
    sql("select public.library_backfill_defaults($1::uuid[])", [ids]);

  it("are marked as the Library's, once, and only when they still equal the default text", async () => {
    const plain = await createUser();
    const edited = await createUser();
    // What an account made before the Library looks like: the rows exist without a link.
    await admin
      .from("templates")
      .update({ library_item_id: null, library_version: null })
      .in("user_id", [plain.id, edited.id]);
    await admin
      .from("patterns")
      .update({ library_item_id: null, library_version: null })
      .in("user_id", [plain.id, edited.id]);
    await admin.from("templates").update({ pitfalls: "My own" }).eq("user_id", edited.id);

    await backfill([plain.id, edited.id]);
    const linked = async (user: TestUser) => ({
      template: (
        await admin
          .from("templates")
          .select("library_item_id, library_version, touched_at")
          .eq("user_id", user.id)
          .single()
      ).data,
      pattern: (
        await admin.from("patterns").select("library_item_id").eq("user_id", user.id).single()
      ).data,
    });
    const a = await linked(plain);
    expect(a.template?.library_item_id).not.toBeNull();
    expect(a.template).toMatchObject({
      library_version: await currentVersion("hash-map"),
      touched_at: null,
    });
    expect(a.pattern?.library_item_id).not.toBeNull();
    const b = await linked(edited);
    expect(b.template?.library_item_id).toBeNull(); // the user changed it: theirs, left alone
    expect(b.pattern?.library_item_id).not.toBeNull(); // the untouched Pattern still matches

    const count = async () =>
      (
        await admin
          .from("library_adoptions")
          .select("id", { count: "exact", head: true })
          .eq("user_id", plain.id)
      ).count;
    const before = await count();
    await backfill([plain.id, edited.id]); // idempotent
    expect(await count()).toBe(before);
  });

  it("show the body and let the item count as added", async () => {
    const user = await createUser();
    await admin.from("library_adoptions").delete().eq("user_id", user.id);
    const { data } = await user.client.rpc("library_item_body", { p_slug: "hash-map" });
    expect(data).not.toBeNull(); // the copy is theirs, so is the text
    expect((await adopt(user, "hash-map")).error?.message).toBe("library_locked");
  });
});

describe("the account export", () => {
  it("reads the user's own Library rows with the listed columns", async () => {
    const user = await createUser();
    await user.client.rpc("library_record_recall", { p_slug: "two-pointers", p_text: RECALL });
    const adoptions = await user.client
      .from("library_adoptions")
      .select(EXPORT_TABLES.library_adoptions)
      .order("created_at")
      .order("id");
    expect(adoptions.error).toBeNull();
    expect(adoptions.data).toHaveLength(2);
    const recalls = await user.client
      .from("library_recalls")
      .select(EXPORT_TABLES.library_recalls)
      .order("created_at")
      .order("library_item_id");
    expect(recalls.error).toBeNull();
    expect(recalls.data).toMatchObject([{ recall_text: RECALL }]);
  });
});
