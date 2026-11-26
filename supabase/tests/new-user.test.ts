import { describe, expect, it } from "vitest";
import { createUser } from "./helpers";

// Seam: what a fresh sign-up owns. No Sample Problem since the First-run hint.
describe("a new user", () => {
  it("has no Problem and no Attempt", async () => {
    const { client } = await createUser();
    for (const table of ["problems", "attempts"] as const) {
      const { count } = await client.from(table).select("*", { count: "exact", head: true });
      expect(count, table).toBe(0);
    }
  });

  it("still has the Default knowledge: one Template and one Pattern", async () => {
    const { client } = await createUser();
    for (const table of ["templates", "patterns"] as const) {
      const { count } = await client.from(table).select("*", { count: "exact", head: true });
      expect(count, table).toBe(1);
    }
  });
});
