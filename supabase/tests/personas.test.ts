import { describe, expect, it } from "vitest";
import { DEV_PERSONAS } from "@/lib/dev-personas";
import { signInAs } from "./helpers";

// Seam: the seeded local personas as the real client sees them.
const expected = {
  "fiona@leetlog.test": { plan: "free", problems: 9 },
  "frank@leetlog.test": { plan: "free", problems: 20 },
  "peter@leetlog.test": { plan: "pro", problems: 38 },
  "lulu@leetlog.test": { plan: "lifetime", problems: 47 },
  "larry@leetlog.test": { plan: "free", problems: 31 },
  "emil@leetlog.test": { plan: "free", problems: 0 },
} as const;

describe("seeded test personas", () => {
  it("offers exactly the six personas on the sign-in form", () => {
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
      if (problems > 0) expect(attempts).toBeGreaterThan(problems);
      else expect(attempts).toBe(0);
    });

    it(`${email} has exactly one default Template and one default Pattern (Hash Map)`, async () => {
      const client = await signInAs(email);
      const { data: templates } = await client.from("templates").select("name");
      expect(templates).toEqual([{ name: "Hash Map" }]);
      const { count } = await client.from("patterns").select("*", { count: "exact", head: true });
      expect(count).toBe(1);
    });

    it(`${email} has no placeholder data`, async () => {
      const client = await signInAs(email);
      const { data } = await client.from("problems").select("name");
      expect((data ?? []).filter((p) => /^(First )?Sample [Pp]roblem/.test(p.name))).toEqual([]);
      const { data: attempts } = await client.from("attempts").select("reflection");
      expect((attempts ?? []).filter((a) => a.reflection?.startsWith("Seeded attempt"))).toEqual(
        [],
      );
    });
  }

  it("keeps Larry over the Free limit and Frank exactly at it", async () => {
    const larry = await signInAs("larry@leetlog.test");
    const frank = await signInAs("frank@leetlog.test");
    const add = (client: typeof larry) => client.from("problems").insert({ name: "One too many" });
    expect((await add(larry)).error).not.toBeNull();
    expect((await add(frank)).error).not.toBeNull();
  });
});
