import { describe, expect, it } from "vitest";
import { DEV_PERSONAS } from "@/lib/dev-personas";
import { PERSONAS } from "../../scripts/lib/seed/profiles";
import { signInAs } from "./helpers";

// Seam: the seeded local personas as the real client sees them.
const expected = {
  "fiona@leetlog.test": { plan: "free", problems: 9 },
  "frank@leetlog.test": { plan: "free", problems: 20 },
  "peter@leetlog.test": { plan: "pro", problems: 38 },
  "lulu@leetlog.test": { plan: "lifetime", problems: 47 },
  "larry@leetlog.test": { plan: "free", problems: 31 },
  "emil@leetlog.test": { plan: "free", problems: 0 },
  "newton@leetlog.test": { plan: "free", problems: 1 },
} as const;

/** Extra Templates and Patterns on top of the two defaults, from the generator's selection. */
const extra = (email: string) => {
  const knowledge = PERSONAS.find((p) => p.email === email)?.knowledge;
  return { templates: knowledge?.templates.length ?? 0, patterns: knowledge?.patterns.length ?? 0 };
};

const linkCount = async (email: string) => {
  const client = await signInAs(email);
  const { count } = await client.from("links").select("*", { count: "exact", head: true });
  return count ?? 0;
};

describe("seeded test personas", () => {
  it("offers exactly the seven personas on the sign-in form", () => {
    expect(DEV_PERSONAS.map((p) => p.email).sort()).toEqual(Object.keys(expected).sort());
  });

  for (const [email, { plan, problems }] of Object.entries(expected)) {
    it(`${email} is on ${plan} with ${problems} Problems, no Stripe ids`, async () => {
      const client = await signInAs(email);
      const { data: profile } = await client.from("profiles").select("*").single();
      expect(profile).toMatchObject({
        plan,
        stripe_customer_id: null,
        stripe_subscription_id: null,
      });
      const { count } = await client.from("problems").select("*", { count: "exact", head: true });
      expect(count).toBe(problems);
      const { count: attempts } = await client
        .from("attempts")
        .select("*", { count: "exact", head: true });
      if (problems > 1) expect(attempts).toBeGreaterThan(problems);
      else expect(attempts).toBe(problems);
    });

    it(`${email} has the default Hash Map Template and Pattern, plus its seeded extras`, async () => {
      const client = await signInAs(email);
      const { data: templates } = await client.from("templates").select("name");
      expect(templates).toContainEqual({ name: "Hash Map" });
      expect(templates).toHaveLength(1 + extra(email).templates);
      const { count } = await client.from("patterns").select("*", { count: "exact", head: true });
      expect(count).toBe(1 + extra(email).patterns);
    });

    it(`${email} has the Display Name the seed gives it`, async () => {
      const client = await signInAs(email);
      const { data } = await client.from("profiles").select("username").single();
      const seeded = DEV_PERSONAS.find((p) => p.email === email)?.displayName;
      expect(data?.username).toBe(seeded ?? email.split("@")[0]);
    });

    it(`${email} has no placeholder data`, async () => {
      const client = await signInAs(email);
      const { data } = await client.from("problems").select("name");
      const sample = (data ?? []).filter((p) =>
        /^(First Sample|Sample|My First) [Pp]roblem/.test(p.name),
      );
      // Newton New is a brand-new account: its sample Problem is the point.
      expect(sample.map((p) => p.name)).toEqual(
        email === "newton@leetlog.test" ? ["My First Problem"] : [],
      );
      const { data: attempts } = await client.from("attempts").select("reflection");
      expect((attempts ?? []).filter((a) => a.reflection?.startsWith("Seeded attempt"))).toEqual(
        [],
      );
    });
  }

  it("gives seasoned personas a Graph worth looking at: Lulu's links outnumber Fiona's", async () => {
    const lulu = await linkCount("lulu@leetlog.test");
    expect(lulu).toBeGreaterThan(40);
    expect(lulu).toBeGreaterThan(await linkCount("fiona@leetlog.test"));
    // Newton New: the Hash Map Template and Pattern, linked to each other and to the Topic.
    expect(await linkCount("newton@leetlog.test")).toBe(2);
  });

  it("gives Newton New exactly what a new sign-up gets: the solved sample with its note", async () => {
    const client = await signInAs("newton@leetlog.test");
    const { data: attempts } = await client.from("attempts").select("reflection, solved");
    expect(attempts).toEqual([
      { reflection: "This is an example. You can safely delete this.", solved: "Yes" },
    ]);
  });

  it("keeps Larry over the Free limit and Frank exactly at it", async () => {
    const larry = await signInAs("larry@leetlog.test");
    const frank = await signInAs("frank@leetlog.test");
    const add = (client: typeof larry) => client.from("problems").insert({ name: "One too many" });
    expect((await add(larry)).error).not.toBeNull();
    expect((await add(frank)).error).not.toBeNull();
  });
});
