import { describe, expect, it } from "vitest";
import { admin, createUser } from "./helpers";

describe("profiles", () => {
  it("gives a fresh sign-up a Free profile with no Stripe ids", async () => {
    const user = await createUser();
    const { data, error } = await user.client.from("profiles").select("*").single();
    expect(error).toBeNull();
    expect(data).toMatchObject({
      user_id: user.id,
      plan: "free",
      stripe_customer_id: null,
      stripe_subscription_id: null,
      current_period_end: null,
    });
  });

  it("lets a user read their own profile and no one else's", async () => {
    const alice = await createUser();
    const bob = await createUser();
    const { data: own } = await alice.client.from("profiles").select("user_id");
    expect(own).toEqual([{ user_id: alice.id }]);
    const { data: other } = await alice.client.from("profiles").select("*").eq("user_id", bob.id);
    expect(other).toEqual([]);
  });

  it("never lets a user write their own Plan or Stripe ids", async () => {
    const user = await createUser();
    await user.client.from("profiles").update({ plan: "lifetime" }).eq("user_id", user.id);
    await user.client
      .from("profiles")
      .update({ stripe_customer_id: "cus_x", stripe_subscription_id: "sub_x" })
      .eq("user_id", user.id);
    await user.client.from("profiles").delete().eq("user_id", user.id);
    const insert = await user.client.from("profiles").insert({ user_id: user.id });
    expect(insert.error).not.toBeNull();

    const { data } = await admin.from("profiles").select("*").eq("user_id", user.id).single();
    expect(data).toMatchObject({
      plan: "free",
      stripe_customer_id: null,
      stripe_subscription_id: null,
    });
  });

  it("lets only the service role change a Plan", async () => {
    const user = await createUser();
    const { error } = await admin.from("profiles").update({ plan: "pro" }).eq("user_id", user.id);
    expect(error).toBeNull();
    const { data } = await user.client.from("profiles").select("plan").single();
    expect(data?.plan).toBe("pro");
  });

  it("removes the profile when the account is deleted", async () => {
    const user = await createUser();
    const { error } = await admin.auth.admin.deleteUser(user.id);
    expect(error).toBeNull();
    const { data } = await admin.from("profiles").select("user_id").eq("user_id", user.id);
    expect(data).toEqual([]);
  });
});
