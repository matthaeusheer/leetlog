import { describe, expect, it } from "vitest";
import { DEV_PERSONAS } from "@/lib/dev-personas";
import { signInAs } from "./helpers";

// Seam: the seeded local personas as the real client sees them.
const expected = {
  "fiona@leetlog.test": { plan: "free", problems: 8 },
  "frank@leetlog.test": { plan: "free", problems: 20 },
  "peter@leetlog.test": { plan: "pro", problems: 35 },
  "lulu@leetlog.test": { plan: "lifetime", problems: 35 },
  "larry@leetlog.test": { plan: "free", problems: 35 },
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
      if (problems > 0) expect(attempts).toBeGreaterThan(0);
      else expect(attempts).toBe(0);
    });
  }
});
