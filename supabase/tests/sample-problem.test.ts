import { describe, expect, it } from "vitest";
import { createUser } from "./helpers";

// Seam: the first-run sample Problem as a fresh sign-up sees it.
describe("the first-run sample Problem", () => {
  it("gives a new user one easy sample Problem with one Attempt and nothing else", async () => {
    const { client } = await createUser();
    const { data: problems } = await client.from("problems").select("id, name, difficulty");
    expect(problems).toHaveLength(1);
    expect(problems?.[0]).toMatchObject({ name: "First Sample Problem", difficulty: "Easy" });
    const { data: attempts } = await client.from("attempts").select("reflection, solved");
    expect(attempts).toEqual([
      { reflection: "This is an example. You can safely delete this.", solved: "Yes" },
    ]);
    // Templates and patterns hold only the defaults (see default-knowledge.test.ts).
    for (const table of ["templates", "patterns"] as const) {
      const { count } = await client.from(table).select("*", { count: "exact", head: true });
      expect(count, table).toBe(1);
    }
  });

  it("does not bring it back once deleted", async () => {
    const { client, id } = await createUser();
    await client.from("problems").delete().eq("user_id", id);
    await client.auth.refreshSession();
    const { count } = await client.from("problems").select("*", { count: "exact", head: true });
    expect(count).toBe(0);
  });
});
