import { describe, expect, it } from "vitest";
import { COLUMN_LIMITS } from "@/lib/limits";
import { createUser } from "./helpers";

describe("text limits", () => {
  it("accepts text at the limit and rejects one character over (check violation 23514)", async () => {
    const { client } = await createUser();
    const { data: problem, error } = await client
      .from("problems")
      .insert({ name: "Limits" })
      .select("id")
      .single();
    expect(error).toBeNull();
    const id = problem?.id as string;
    const limit = COLUMN_LIMITS["attempts.reflection"];

    const ok = await client
      .from("attempts")
      .insert({ problem_id: id, reflection: "a".repeat(limit) });
    expect(ok.error).toBeNull();

    const tooLong = await client
      .from("attempts")
      .insert({ problem_id: id, reflection: "a".repeat(limit + 1) });
    expect(tooLong.error?.code).toBe("23514");
  });

  it("bounds names and urls too", async () => {
    const { client } = await createUser();
    const name = await client.from("problems").insert({ name: "n".repeat(201) });
    expect(name.error?.code).toBe("23514");
    const url = await client
      .from("problems")
      .insert({ name: "u", url: `https://x.test/${"a".repeat(2048)}` });
    expect(url.error?.code).toBe("23514");
  });

  it("bounds code examples", async () => {
    const { client } = await createUser();
    const { data: template, error } = await client
      .from("templates")
      .insert({ name: "T" })
      .select("id")
      .single();
    expect(error).toBeNull();
    const row = { template_id: template?.id as string, title: "x" };
    const ok = await client.from("code_examples").insert({ ...row, code: "x".repeat(100000) });
    expect(ok.error).toBeNull();
    const over = await client.from("code_examples").insert({ ...row, code: "x".repeat(100001) });
    expect(over.error?.code).toBe("23514");
  });
});
