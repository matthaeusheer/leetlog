import { describe, expect, it } from "vitest";
import { createUser } from "./helpers";

// Seam: the default Hash Map Template and Pattern as a fresh sign-up sees them.
describe("the default Hash Map Template and Pattern", () => {
  it("gives a new user exactly one of each, linked, with a code example", async () => {
    const { client } = await createUser();
    const { data: templates } = await client.from("templates").select("id, name, topic_id");
    expect(templates).toHaveLength(1);
    expect(templates?.[0]).toMatchObject({ name: "Hash Map" });
    expect(templates?.[0]?.topic_id).not.toBeNull();
    const { data: patterns } = await client.from("patterns").select("id, title");
    expect(patterns).toHaveLength(1);
    const { count: examples } = await client
      .from("code_examples")
      .select("*", { count: "exact", head: true });
    expect(examples).toBe(1);
    const { data: links } = await client.from("links").select("a_kind, a_id, b_kind, b_id");
    // Template link and Topic link.
    expect(links).toHaveLength(2);
    const kinds = (links ?? []).flatMap((l) => [l.a_kind, l.b_kind]).sort();
    expect(kinds).toEqual(["pattern", "pattern", "template", "topic"]);
    const templateLink = links?.find((l) => l.a_kind === "template" || l.b_kind === "template");
    expect([templateLink?.a_id, templateLink?.b_id].sort()).toEqual(
      [templates?.[0]?.id, patterns?.[0]?.id].sort(),
    );
  });

  it("does not bring them back once deleted", async () => {
    const { client, id } = await createUser();
    await client.from("templates").delete().eq("user_id", id);
    await client.from("patterns").delete().eq("user_id", id);
    await client.auth.refreshSession();
    for (const table of ["templates", "patterns", "links"] as const) {
      const { count } = await client.from(table).select("*", { count: "exact", head: true });
      expect(count, table).toBe(0);
    }
  });
});
