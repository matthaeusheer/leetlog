import { describe, expect, it, vi } from "vitest";
import { type DeleteAccountDeps, deleteAccount } from "./delete-account";

const user = { id: "user-1", email: "Ada@Example.com" };

function setup(profile: {
  stripe_customer_id: string | null;
  stripe_subscription_id: string | null;
}) {
  const calls: string[] = [];
  const deps: DeleteAccountDeps = {
    loadProfile: vi.fn(async () => profile),
    stripe: vi.fn(() => ({
      cancelSubscription: vi.fn(async (id: string) => {
        calls.push(`cancel:${id}`);
      }),
      deleteCustomer: vi.fn(async (id: string) => {
        calls.push(`customer:${id}`);
      }),
    })),
    deleteUser: vi.fn(async (id: string) => {
      calls.push(`user:${id}`);
    }),
  };
  return { deps, calls };
}

const free = { stripe_customer_id: null, stripe_subscription_id: null };

describe("deleteAccount", () => {
  it("refuses when the typed email does not match, touching nothing", async () => {
    const { deps, calls } = setup(free);
    const result = await deleteAccount(deps, { user, confirmation: "someone@else.com" });
    expect(result).toEqual({ ok: false, error: "Type your account email to confirm." });
    expect(calls).toEqual([]);
    expect(deps.loadProfile).not.toHaveBeenCalled();
  });

  it("accepts the email ignoring case and surrounding spaces", async () => {
    const { deps, calls } = setup(free);
    const result = await deleteAccount(deps, { user, confirmation: "  ada@example.COM " });
    expect(result).toEqual({ ok: true });
    expect(calls).toEqual(["user:user-1"]);
  });

  it("refuses an account without an email", async () => {
    const { deps } = setup(free);
    const result = await deleteAccount(deps, {
      user: { id: "u", email: undefined },
      confirmation: "",
    });
    expect(result.ok).toBe(false);
    expect(deps.deleteUser).not.toHaveBeenCalled();
  });

  it("Free user: never creates a Stripe client", async () => {
    const { deps } = setup(free);
    await deleteAccount(deps, { user, confirmation: user.email });
    expect(deps.stripe).not.toHaveBeenCalled();
  });

  it("Pro user: cancels the subscription, deletes the customer, then the user", async () => {
    const { deps, calls } = setup({
      stripe_customer_id: "cus_1",
      stripe_subscription_id: "sub_1",
    });
    const result = await deleteAccount(deps, { user, confirmation: user.email });
    expect(result).toEqual({ ok: true });
    expect(calls).toEqual(["cancel:sub_1", "customer:cus_1", "user:user-1"]);
  });

  it("Lifetime user: deletes the customer only", async () => {
    const { deps, calls } = setup({ stripe_customer_id: "cus_1", stripe_subscription_id: null });
    await deleteAccount(deps, { user, confirmation: user.email });
    expect(calls).toEqual(["customer:cus_1", "user:user-1"]);
  });

  it("aborts before deleting the user when Stripe fails", async () => {
    const { deps, calls } = setup({ stripe_customer_id: "cus_1", stripe_subscription_id: "sub_1" });
    deps.stripe = () => ({
      cancelSubscription: async () => {
        throw new Error("network down");
      },
      deleteCustomer: async () => {},
    });
    const result = await deleteAccount(deps, { user, confirmation: user.email });
    expect(result.ok).toBe(false);
    expect(calls).toEqual([]);
  });

  it("treats Stripe resource_missing as already done", async () => {
    const { deps, calls } = setup({ stripe_customer_id: "cus_1", stripe_subscription_id: "sub_1" });
    const missing = Object.assign(new Error("No such"), { code: "resource_missing" });
    deps.stripe = () => ({
      cancelSubscription: async () => {
        throw missing;
      },
      deleteCustomer: async () => {
        throw missing;
      },
    });
    const result = await deleteAccount(deps, { user, confirmation: user.email });
    expect(result).toEqual({ ok: true });
    expect(calls).toEqual(["user:user-1"]);
  });

  it("reports a failed user deletion so the user can retry", async () => {
    const { deps } = setup(free);
    deps.deleteUser = async () => {
      throw new Error("db down");
    };
    const result = await deleteAccount(deps, { user, confirmation: user.email });
    expect(result).toEqual({
      ok: false,
      error: "We could not delete your account. Nothing was lost, please try again.",
    });
  });
});
