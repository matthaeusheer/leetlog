import { beforeEach, describe, expect, it, vi } from "vitest";

const signInWithOtp = vi.fn();
const verifyOtp = vi.fn();
const signOut = vi.fn(async () => ({}));
vi.mock("@/lib/supabase/server", () => ({
  // Sending goes through the sessionless client only; the cookie client would leave a PKCE cookie.
  createSessionlessClient: () => ({ auth: { signInWithOtp } }),
  createClient: async () => ({ auth: { verifyOtp, signOut } }),
}));
const { track, captureError } = vi.hoisted(() => ({ track: vi.fn(), captureError: vi.fn() }));
vi.mock("@/lib/telemetry/server", () => ({ captureError, track }));

// The browser's cookies: what the action sets or deletes, dropped once their maxAge has passed.
const jar = new Map<string, { value: string; expiresAt: number }>();
vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) => {
      const cookie = jar.get(name);
      return cookie && Date.now() < cookie.expiresAt ? { name, value: cookie.value } : undefined;
    },
    set: (name: string, value: string, options?: { maxAge?: number }) =>
      jar.set(name, { value, expiresAt: Date.now() + (options?.maxAge ?? Infinity) * 1000 }),
    delete: (name: string) => jar.delete(name),
  }),
}));

import { sendEmailCode, verifyEmailCode } from "./email-code-actions";

const authError = (code: string, status = 400) =>
  Object.assign(new Error(code), { name: "AuthApiError", code, status });
const existingUser = { email: "a@b.c", created_at: "2020-01-01T00:00:00Z" };
const MINUTE = 60_000;

beforeEach(() => {
  vi.useRealTimers();
  for (const mock of [signInWithOtp, verifyOtp, signOut, track, captureError]) mock.mockClear();
  signInWithOtp.mockReset().mockResolvedValue({ data: {}, error: null });
  verifyOtp.mockReset().mockResolvedValue({ data: { user: existingUser }, error: null });
  jar.clear();
  vi.stubEnv("ALLOWED_EMAILS", "");
});

describe("sendEmailCode", () => {
  it("sends a code to a valid address", async () => {
    expect(await sendEmailCode("a@b.c")).toEqual({ kind: "sent" });
    expect(signInWithOtp).toHaveBeenCalledTimes(1);
  });

  it("refuses an address off the allowlist before anything is sent", async () => {
    vi.stubEnv("ALLOWED_EMAILS", "someone@else.test");
    expect(await sendEmailCode("a@b.c")).toEqual({ kind: "not_allowed" });
    expect(signInWithOtp).not.toHaveBeenCalled();
  });

  it("matches the allowlist whatever the case and spacing", async () => {
    vi.stubEnv("ALLOWED_EMAILS", "a@b.c");
    expect(await sendEmailCode("  A@B.C ")).toEqual({ kind: "sent" });
  });

  it("rejects a malformed address without sending", async () => {
    for (const email of ["", "a", "a@", "@b.c", "a b@c.d", "a@b", undefined, 42]) {
      expect(await sendEmailCode(email), String(email)).toEqual({ kind: "invalid_email" });
    }
    expect(signInWithOtp).not.toHaveBeenCalled();
  });

  it("reports Supabase's rate limits as rate_limited, and as App errors of their own source", async () => {
    for (const error of [
      authError("over_email_send_rate_limit", 429),
      authError("over_request_rate_limit", 429),
    ]) {
      signInWithOtp.mockResolvedValueOnce({ data: {}, error });
      expect(await sendEmailCode("a@b.c")).toEqual({ kind: "rate_limited" });
    }
    expect(captureError.mock.calls.map(([, context]) => context)).toEqual([
      { source: "email-code-rate-limit" },
      { source: "email-code-rate-limit" },
    ]);
  });

  it("treats Supabase's own address check as an invalid email", async () => {
    signInWithOtp.mockResolvedValueOnce({ data: {}, error: authError("validation_failed") });
    expect(await sendEmailCode("a@b.c")).toEqual({ kind: "invalid_email" });
  });

  it("reports any other failure as an App error", async () => {
    signInWithOtp.mockResolvedValueOnce({ data: {}, error: authError("unexpected_failure", 500) });
    expect(await sendEmailCode("a@b.c")).toEqual({ kind: "error" });
    expect(captureError).toHaveBeenCalledTimes(1);
  });
});

describe("verifyEmailCode", () => {
  const rejected = () => ({ data: {}, error: authError("otp_expired", 403) });
  /** Sends a code to `email` at 10:00, then sets the clock to `minutes` later. */
  async function sentMinutesAgo(minutes: number, email = "a@b.c") {
    vi.useFakeTimers({ now: new Date("2026-12-01T10:00:00Z") });
    await sendEmailCode(email);
    vi.setSystemTime(new Date(Date.parse("2026-12-01T10:00:00Z") + minutes * MINUTE));
  }

  it("signs in and returns where to go", async () => {
    expect(await verifyEmailCode("a@b.c", "123456", "/tracker")).toEqual({
      kind: "ok",
      next: "/tracker",
    });
  });

  it("replaces an unsafe or missing next with /", async () => {
    for (const next of ["//evil.com", "https://evil.com", "/\\evil.com", undefined, 7]) {
      expect(await verifyEmailCode("a@b.c", "123456", next), String(next)).toEqual({
        kind: "ok",
        next: "/",
      });
    }
  });

  it("ends the Demo", async () => {
    jar.set("ll_demo", { value: "1", expiresAt: Infinity });
    await verifyEmailCode("a@b.c", "123456", "/");
    expect(jar.has("ll_demo")).toBe(false);
  });

  it("records an Email code Login, and a Sign-up only for a new account", async () => {
    await verifyEmailCode("a@b.c", "123456");
    expect(track.mock.calls).toEqual([["login", { method: "email" }]]);

    track.mockClear();
    verifyOtp.mockResolvedValueOnce({
      data: { user: { email: "new@b.c", created_at: new Date().toISOString() } },
      error: null,
    });
    await verifyEmailCode("new@b.c", "123456");
    expect(track.mock.calls).toEqual([["sign_up"], ["login", { method: "email" }]]);
  });

  it("does not count a Seeded account's sign-in", async () => {
    verifyOtp.mockResolvedValueOnce({
      data: { user: { email: "fiona@leetlog.test", created_at: new Date().toISOString() } },
      error: null,
    });
    expect(await verifyEmailCode("fiona@leetlog.test", "123456")).toMatchObject({ kind: "ok" });
    expect(track).not.toHaveBeenCalled();
  });

  it("accepts the code with stray spaces", async () => {
    expect(await verifyEmailCode("a@b.c", " 123 456 ")).toMatchObject({ kind: "ok" });
  });

  it("calls a malformed code wrong without asking Supabase", async () => {
    for (const code of ["", "12345", "1234567", "abcdef", undefined]) {
      expect(await verifyEmailCode("a@b.c", code), String(code)).toEqual({ kind: "wrong_code" });
    }
    expect(verifyOtp).not.toHaveBeenCalled();
  });

  it("calls a rejected code wrong while the last one sent is still fresh", async () => {
    await sentMinutesAgo(2);
    verifyOtp.mockResolvedValueOnce(rejected());
    expect(await verifyEmailCode("a@b.c", "000000")).toEqual({ kind: "wrong_code" });
    expect(captureError).not.toHaveBeenCalled();
  });

  it("calls a rejected code expired once 10 minutes have passed since it was sent", async () => {
    await sentMinutesAgo(11);
    verifyOtp.mockResolvedValueOnce(rejected());
    expect(await verifyEmailCode("a@b.c", "123456")).toEqual({ kind: "expired" });
  });

  it("still calls it expired hours later, whatever the case of the address", async () => {
    await sentMinutesAgo(5 * 60);
    verifyOtp.mockResolvedValueOnce(rejected());
    expect(await verifyEmailCode(" A@B.C ", "123456")).toEqual({ kind: "expired" });
  });

  it("does not judge one address by a code sent to another", async () => {
    await sentMinutesAgo(11, "b@b.c");
    verifyOtp.mockResolvedValueOnce(rejected());
    expect(await verifyEmailCode("a@b.c", "123456")).toEqual({ kind: "wrong_code" });
  });

  it("forgets when the code went out after a day", async () => {
    await sentMinutesAgo(25 * 60);
    verifyOtp.mockResolvedValueOnce(rejected());
    expect(await verifyEmailCode("a@b.c", "123456")).toEqual({ kind: "wrong_code" });
  });

  it("remembers when the code went out: rejected 11 minutes after sending means expired", async () => {
    vi.useFakeTimers({ now: new Date("2026-12-01T10:00:00Z") });
    await sendEmailCode("a@b.c");
    verifyOtp.mockResolvedValue({ data: {}, error: authError("otp_expired", 403) });
    vi.setSystemTime(new Date("2026-12-01T10:05:00Z"));
    expect(await verifyEmailCode("a@b.c", "000000")).toEqual({ kind: "wrong_code" });
    vi.setSystemTime(new Date("2026-12-01T10:11:00Z"));
    expect(await verifyEmailCode("a@b.c", "123456")).toEqual({ kind: "expired" });
  });

  it("calls a rejected code wrong when it is unknown when it was sent", async () => {
    verifyOtp.mockResolvedValueOnce({ data: {}, error: authError("otp_expired", 403) });
    expect(await verifyEmailCode("a@b.c", "123456")).toEqual({ kind: "wrong_code" });
  });

  it("refuses an address off the allowlist", async () => {
    vi.stubEnv("ALLOWED_EMAILS", "someone@else.test");
    expect(await verifyEmailCode("a@b.c", "123456")).toEqual({ kind: "not_allowed" });
    expect(track).not.toHaveBeenCalled();
  });

  it("signs out again if the signed-in account is off the allowlist", async () => {
    vi.stubEnv("ALLOWED_EMAILS", "a@b.c");
    verifyOtp.mockResolvedValueOnce({
      data: { user: { email: "other@b.c", created_at: "2020-01-01T00:00:00Z" } },
      error: null,
    });
    expect(await verifyEmailCode("a@b.c", "123456")).toEqual({ kind: "not_allowed" });
    expect(signOut).toHaveBeenCalled();
    expect(track).not.toHaveBeenCalled();
  });

  it("reports a rate limit as rate_limited, and as an App error of its own source", async () => {
    verifyOtp.mockResolvedValueOnce({ data: {}, error: authError("over_request_rate_limit", 429) });
    expect(await verifyEmailCode("a@b.c", "123456")).toEqual({ kind: "rate_limited" });
    expect(captureError.mock.calls.map(([, context]) => context)).toEqual([
      { source: "email-code-rate-limit" },
    ]);
    expect(track).not.toHaveBeenCalled();
  });

  it("reports any other failure as an App error without signing in", async () => {
    verifyOtp.mockResolvedValueOnce({ data: {}, error: authError("unexpected_failure", 500) });
    expect(await verifyEmailCode("a@b.c", "123456")).toEqual({ kind: "error" });
    expect(captureError.mock.calls.map(([, context]) => context)).toEqual([
      { source: "email-code-verify" },
    ]);
    expect(track).not.toHaveBeenCalled();
  });

  it("rejects a malformed address", async () => {
    expect(await verifyEmailCode("nope", "123456")).toEqual({ kind: "error" });
    expect(verifyOtp).not.toHaveBeenCalled();
  });
});
