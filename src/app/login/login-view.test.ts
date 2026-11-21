import { describe, expect, it } from "vitest";
import { loginView, param, safeNext } from "./login-view";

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

  it("not_allowed is the private-beta notice, not an error", () => {
    expect(loginView({ error: "not_allowed" }).notice).toEqual({ kind: "beta" });
  });

  it("maps known errors and falls back for unknown ones", () => {
    expect(loginView({ error: "exchange_failed" }).notice).toEqual({
      kind: "error",
      message: "Sign-in failed. Try again.",
    });
    expect(loginView({ error: "missing_code" }).notice).toEqual({
      kind: "error",
      message: "Sign-in was interrupted. Try again.",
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

describe("safeNext", () => {
  it("keeps same-origin paths and rejects the rest", () => {
    expect(safeNext("/problems")).toBe("/problems");
    expect(safeNext("//evil.com")).toBe("/");
    expect(safeNext("https://evil.com")).toBe("/");
    expect(safeNext(undefined)).toBe("/");
  });
});

describe("param", () => {
  it("keeps only single string values", () => {
    expect(param("x")).toBe("x");
    expect(param(["a", "b"])).toBeUndefined();
    expect(param(undefined)).toBeUndefined();
  });
});
