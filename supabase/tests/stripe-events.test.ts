import { describe, expect, it } from "vitest";
import { admin, createUser } from "./helpers";

describe("stripe_events", () => {
  it("lets the service role record an event once and rejects a replayed id", async () => {
    const id = `evt_test_${crypto.randomUUID()}`;
    const first = await admin.from("stripe_events").insert({ id, type: "charge.refunded" });
    expect(first.error).toBeNull();
    const replay = await admin.from("stripe_events").insert({ id, type: "charge.refunded" });
    expect(replay.error).not.toBeNull();
    await admin.from("stripe_events").delete().eq("id", id);
  });

  it("gives signed-in users no access at all", async () => {
    const user = await createUser();
    const read = await user.client.from("stripe_events").select("*");
    expect(read.error).not.toBeNull();
    const write = await user.client
      .from("stripe_events")
      .insert({ id: "evt_forged", type: "checkout.session.completed" });
    expect(write.error).not.toBeNull();
  });
});
