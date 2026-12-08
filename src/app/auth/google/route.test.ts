import { beforeEach, describe, expect, it, vi } from "vitest";

const signInWithIdToken = vi.fn();
const signOut = vi.fn(async () => ({}));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({ auth: { signInWithIdToken, signOut } }),
}));
const track = vi.hoisted(() => vi.fn());
const captureError = vi.hoisted(() => vi.fn());
vi.mock("@/lib/telemetry/server", () => ({ captureError, track }));

import { POST } from "./route";

const body = { credential: "id-token", nonce: "raw-nonce", next: "/tracker" };
const post = (payload: unknown, origin: string | null = "http://localhost") =>
  POST(
    new Request("http://localhost/auth/google", {
      method: "POST",
      headers: { "content-type": "application/json", ...(origin ? { origin } : {}) },
      body: JSON.stringify(payload),
    }),
  );
const signedIn = (createdAt = "2020-01-01T00:00:00Z") =>
  signInWithIdToken.mockResolvedValue({
    data: { user: { email: "a@b.c", created_at: createdAt } },
    error: null,
  });
const cleared = /ll_demo=;.*(Max-Age=0|Expires=)/i;

describe("POST /auth/google", () => {
  beforeEach(() => {
    signInWithIdToken.mockReset();
    signOut.mockClear();
    track.mockReset();
    vi.stubEnv("ALLOWED_EMAILS", "");
  });

  it("signs in with the Google ID token and its nonce, then sends the user on", async () => {
    signedIn();
    const response = await post(body);
    expect(signInWithIdToken).toHaveBeenCalledWith({
      provider: "google",
      token: "id-token",
      nonce: "raw-nonce",
    });
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ redirect: "/tracker" });
    expect(response.headers.get("set-cookie")).toMatch(cleared);
  });

  it("keeps the destination on this site", async () => {
    signedIn();
    const response = await post({ ...body, next: "https://evil.test" });
    expect(await response.json()).toEqual({ redirect: "/" });
  });

  it("records a Google Login, and a Sign-up only for a new account", async () => {
    signedIn(new Date().toISOString());
    await post(body);
    expect(track.mock.calls).toEqual([["sign_up"], ["login", { method: "google" }]]);
  });

  it("refuses a request from another site (login CSRF)", async () => {
    for (const origin of ["https://evil.test", null]) {
      const response = await post(body, origin);
      expect(response.status).toBe(403);
    }
    expect(signInWithIdToken).not.toHaveBeenCalled();
  });

  it("refuses a body without a credential or nonce", async () => {
    for (const payload of [{ nonce: "n" }, { credential: "c" }, "nope"]) {
      expect((await post(payload)).status).toBe(400);
    }
    expect(signInWithIdToken).not.toHaveBeenCalled();
  });

  it("answers 401 when Supabase rejects the token", async () => {
    signInWithIdToken.mockResolvedValue({ data: {}, error: new Error("bad token") });
    const response = await post(body);
    expect(response.status).toBe(401);
    expect(captureError).toHaveBeenCalled();
    expect(track).not.toHaveBeenCalled();
  });

  it("signs out an email outside the allowlist and sends it to the invite-only notice", async () => {
    vi.stubEnv("ALLOWED_EMAILS", "someone@else.test");
    signedIn();
    const response = await post(body);
    expect(signOut).toHaveBeenCalled();
    expect(await response.json()).toEqual({ redirect: "/login?error=not_allowed" });
    expect(track).not.toHaveBeenCalled();
  });
});
