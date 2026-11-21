import Stripe from "stripe";
import { describe, expect, it } from "vitest";
import { verifyWebhook } from "./verify";

const secret = "whsec_test_secret";
const payload = JSON.stringify({
  id: "evt_1",
  object: "event",
  type: "charge.refunded",
  data: { object: {} },
});
const stripe = new Stripe("sk_test_dummy");
const header = (body = payload, s = secret) =>
  stripe.webhooks.generateTestHeaderString({ payload: body, secret: s });

describe("verifyWebhook", () => {
  it("returns the event for a valid signature", () => {
    const result = verifyWebhook(stripe, payload, header(), secret);
    expect(result).toMatchObject({ ok: true, event: { id: "evt_1" } });
  });

  it("rejects a signature made with another secret", () => {
    expect(verifyWebhook(stripe, payload, header(payload, "whsec_other"), secret)).toEqual({
      ok: false,
    });
  });

  it("rejects a tampered body", () => {
    expect(verifyWebhook(stripe, `${payload} `, header(), secret)).toEqual({ ok: false });
  });

  it("rejects a missing or garbage signature", () => {
    expect(verifyWebhook(stripe, payload, null, secret)).toEqual({ ok: false });
    expect(verifyWebhook(stripe, payload, "nonsense", secret)).toEqual({ ok: false });
  });
});
