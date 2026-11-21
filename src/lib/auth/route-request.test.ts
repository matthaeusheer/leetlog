import { describe, expect, it } from "vitest";
import { routeRequest } from "./route-request";

const signedOut = { signedIn: false, emailAllowed: false };
const allowed = { signedIn: true, emailAllowed: true };
const notAllowed = { signedIn: true, emailAllowed: false };

describe("routeRequest", () => {
  it("sends signed-out visitors to /login with the page they wanted", () => {
    expect(routeRequest({ path: "/tracker", ...signedOut })).toEqual({
      kind: "redirect",
      to: "/login?next=%2Ftracker",
    });
  });

  it("sends signed-out visitors on the root to a plain /login", () => {
    expect(routeRequest({ path: "/", ...signedOut })).toEqual({ kind: "redirect", to: "/login" });
  });

  it.each([
    "/login",
    "/auth/callback",
    "/auth/callback/google",
  ])("lets signed-out visitors through to the public path %s", (path) => {
    expect(routeRequest({ path, ...signedOut })).toEqual({ kind: "continue" });
  });

  it("does not treat lookalike paths as public", () => {
    expect(routeRequest({ path: "/login-help", ...signedOut })).toEqual({
      kind: "redirect",
      to: "/login?next=%2Flogin-help",
    });
  });

  it.each(["/", "/tracker", "/auth/callback"])("lets allowed users through to %s", (path) => {
    expect(routeRequest({ path, ...allowed })).toEqual({ kind: "continue" });
  });

  it("sends allowed users on /login to the dashboard", () => {
    expect(routeRequest({ path: "/login", ...allowed })).toEqual({ kind: "redirect", to: "/" });
  });

  it.each([
    "/",
    "/tracker",
    "/login",
    "/auth/callback",
  ])("signs out users not on the allowlist on %s", (path) => {
    expect(routeRequest({ path, ...notAllowed })).toEqual({
      kind: "signOutAndRedirect",
      to: "/login?error=not_allowed",
    });
  });
});
