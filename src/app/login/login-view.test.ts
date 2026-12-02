import { describe, expect, it } from "vitest";
import { emailCodeNotice, loginView, param } from "./login-view";

describe("loginView", () => {
  it("defaults to log in, linking to sign up", () => {
    const view = loginView({});
    expect(view.heading).toBe("Log in to LeetLog");
    expect(view.switchPrompt).toBe("New to LeetLog?");
    expect(view.switchLabel).toBe("Sign up");
    expect(view.switchHref).toBe("/login?mode=signup");
    expect(view.notice).toBeNull();
  });

  it("mode=signup asks to create an account, linking to log in", () => {
    const view = loginView({ mode: "signup" });
    expect(view.heading).toBe("Create your account");
    expect(view.switchPrompt).toBe("Already have an account?");
    expect(view.switchLabel).toBe("Log in");
    expect(view.switchHref).toBe("/login");
  });

  it("treats an unknown mode as log in", () => {
    expect(loginView({ mode: "bogus" }).heading).toBe("Log in to LeetLog");
  });

  it("keeps next on the switch link", () => {
    expect(loginView({ next: "/problems?x=1" }).switchHref).toBe(
      "/login?mode=signup&next=%2Fproblems%3Fx%3D1",
    );
    expect(loginView({ mode: "signup", next: "/plans" }).switchHref).toBe("/login?next=%2Fplans");
  });

  it("not_allowed is the invite-only notice, not an error", () => {
    expect(loginView({ error: "not_allowed" }).notice).toEqual({ kind: "not_allowed" });
  });

  it("maps known errors and falls back for unknown ones", () => {
    expect(loginView({ error: "exchange_failed" }).notice).toEqual({
      kind: "error",
      message: "Login failed. Try again.",
    });
    expect(loginView({ error: "missing_code" }).notice).toEqual({
      kind: "error",
      message: "Login was interrupted. Try again.",
    });
    expect(loginView({ error: "weird" }).notice).toEqual({
      kind: "error",
      message: "Something went wrong.",
    });
  });

  it("drops an unsafe next from the switch link", () => {
    expect(loginView({ next: "//evil.com" }).switchHref).toBe("/login?mode=signup");
    expect(loginView({ next: "https://evil.com" }).switchHref).toBe("/login?mode=signup");
  });
});

describe("emailCodeNotice", () => {
  it("shows nothing once a code is sent or accepted", () => {
    expect(emailCodeNotice({ kind: "sent" })).toBeNull();
    expect(emailCodeNotice({ kind: "ok", next: "/" })).toBeNull();
  });

  it("not_allowed is the same invite-only notice as the Google route", () => {
    expect(emailCodeNotice({ kind: "not_allowed" })).toEqual({ kind: "not_allowed" });
  });

  it("explains each Email code failure", () => {
    expect(emailCodeNotice({ kind: "invalid_email" })).toEqual({
      kind: "error",
      message: "Enter a valid email address.",
    });
    expect(emailCodeNotice({ kind: "rate_limited" })).toEqual({
      kind: "error",
      message: "Too many codes requested, try again in a few minutes.",
    });
    expect(emailCodeNotice({ kind: "wrong_code" })).toEqual({
      kind: "error",
      message: "That code isn't right. Check it and try again.",
    });
    expect(emailCodeNotice({ kind: "expired" })).toEqual({
      kind: "error",
      message: "That code has expired. Send a new one.",
    });
    expect(emailCodeNotice({ kind: "error" })).toEqual({
      kind: "error",
      message: "Something went wrong.",
    });
  });

  it("gives /login?error= the same messages", () => {
    for (const kind of ["expired", "wrong_code", "rate_limited"] as const) {
      expect(loginView({ error: kind }).notice).toEqual(emailCodeNotice({ kind }));
    }
  });
});

describe("param", () => {
  it("keeps only single string values", () => {
    expect(param("x")).toBe("x");
    expect(param(["a", "b"])).toBeUndefined();
    expect(param(undefined)).toBeUndefined();
  });
});
