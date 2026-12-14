import { describe, expect, it } from "vitest";
import { createGoogleNonce } from "./google-nonce";

describe("createGoogleNonce", () => {
  it("gives Google the SHA-256 hex of the raw nonce Supabase checks it against", async () => {
    const nonce = await createGoogleNonce(() => "abc");
    expect(nonce).toEqual({
      raw: "abc",
      hashed: "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
    });
  });

  it("makes a fresh random nonce each time", async () => {
    const [first, second] = await Promise.all([createGoogleNonce(), createGoogleNonce()]);
    expect(first.raw).not.toBe(second.raw);
    expect(first.raw.length).toBeGreaterThanOrEqual(32);
  });
});
