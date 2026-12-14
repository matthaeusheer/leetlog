import { describe, expect, it } from "vitest";
import {
  endsDemo,
  isServerActionRequest,
  needsVerifiedSession,
  routeRequest,
} from "./route-request";

describe("endsDemo", () => {
  it.each([
    ["/login", ""],
    ["/login", "?mode=signup"],
    ["/auth/callback", "?code=abc&next=%2F"],
    ["/auth/signout", ""],
  ])("ends the demo on the auth page %s%s", (path, search) => {
    expect(endsDemo({ path, search, signedIn: false })).toBe(true);
  });

  it("ends the demo when an OAuth code lands on a stray page", () => {
    expect(endsDemo({ path: "/", search: "?code=c", signedIn: false })).toBe(true);
    expect(endsDemo({ path: "/home", search: "?code=c", signedIn: false })).toBe(true);
  });

  it("ends the demo whenever a real session exists, on any page", () => {
    for (const path of ["/", "/tracker", "/home", "/demo"]) {
      expect(endsDemo({ path, search: "", signedIn: true })).toBe(true);
    }
  });

  it("leaves the demo alone on ordinary pages", () => {
    for (const path of ["/", "/tracker", "/patterns", "/home", "/demo/exit"]) {
      expect(endsDemo({ path, search: "", signedIn: false })).toBe(false);
    }
  });

  it("does not end the demo for a prefetch of an auth page", () => {
    expect(endsDemo({ path: "/login", search: "", signedIn: false, prefetch: true })).toBe(false);
  });
});

const signedOut = { signedIn: false, emailAllowed: false };
const allowed = { signedIn: true, emailAllowed: true };
const notAllowed = { signedIn: true, emailAllowed: false };

describe("isServerActionRequest", () => {
  it.each([
    ["POST", true, true],
    ["GET", true, false],
    ["POST", false, false],
    ["PUT", true, false],
    ["DELETE", true, false],
    ["PATCH", true, false],
    ["HEAD", true, false],
  ])("%s with next-action %s: %s", (method, hasActionHeader, expected) => {
    expect(
      isServerActionRequest({
        method: method as string,
        hasActionHeader: hasActionHeader as boolean,
      }),
    ).toBe(expected);
  });
});

describe("routeRequest", () => {
  it.each([
    ["a GET", false],
    ["a POST without next-action", false],
  ])("still sends %s signed out to login", (_label, serverAction) => {
    expect(routeRequest({ path: "/templates", search: "", serverAction, ...signedOut })).toEqual({
      kind: "redirect",
      to: "/login?next=%2Ftemplates",
    });
  });

  it("never redirects a signed-in user off the site through next", () => {
    for (const next of [
      "%2F%09%2Fevil.com",
      "%2F%5Cevil.com",
      "%2F%2Fevil.com",
      "%2F%0a%2Fevil.com",
    ]) {
      expect(routeRequest({ path: "/login", search: `?next=${next}`, ...allowed })).toEqual({
        kind: "redirect",
        to: "/",
      });
    }
  });

  it("lets a signed-out Server Action through: it answers for itself and the form keeps its text", () => {
    expect(
      routeRequest({ path: "/templates", search: "?template=x", serverAction: true, ...signedOut }),
    ).toEqual({ kind: "continue" });
  });

  it("still sends a signed-out page request to login", () => {
    expect(routeRequest({ path: "/templates", search: "", ...signedOut })).toEqual({
      kind: "redirect",
      to: "/login?next=%2Ftemplates",
    });
  });

  it("signs out a token whose session has ended and sends it to log in, back to the same page", () => {
    expect(
      routeRequest({
        path: "/oauth/consent",
        search: "?authorization_id=abc",
        ...allowed,
        sessionEnded: true,
      }),
    ).toEqual({
      kind: "signOutAndRedirect",
      to: "/login?next=%2Foauth%2Fconsent%3Fauthorization_id%3Dabc",
    });
  });

  it("checks with the Auth server only on pages that do so themselves", () => {
    expect(needsVerifiedSession("/oauth/consent")).toBe(true);
    expect(needsVerifiedSession("/tracker")).toBe(false);
    expect(needsVerifiedSession("/oauth/authorize")).toBe(false);
  });

  it("still signs out a user who is not on the allowlist, Server Action or not", () => {
    expect(
      routeRequest({
        path: "/templates",
        search: "",
        serverAction: true,
        signedIn: true,
        emailAllowed: false,
      }),
    ).toEqual({ kind: "signOutAndRedirect", to: "/login?error=not_allowed" });
  });

  it.each([
    ["/tracker", "/login?next=%2Ftracker"],
    ["/patterns/two-pointers", "/login?next=%2Fpatterns%2Ftwo-pointers"],
  ])("sends signed-out visitors on %s to /login with the page they wanted", (path, to) => {
    expect(routeRequest({ path, search: "", ...signedOut })).toEqual({ kind: "redirect", to });
  });

  it("sends signed-out visitors on the root to the landing page", () => {
    expect(routeRequest({ path: "/", search: "", ...signedOut })).toEqual({
      kind: "redirect",
      to: "/home",
    });
  });

  it.each(["/", "/home", "/login"])(
    "forwards an OAuth code that lands signed-out on %s to the callback",
    (path) => {
      expect(routeRequest({ path, search: "?code=abc123", ...signedOut })).toEqual({
        kind: "redirect",
        to: "/auth/callback?code=abc123&next=%2F",
      });
    },
  );

  it("keeps a safe next when forwarding a stray code, and drops an unsafe one", () => {
    expect(routeRequest({ path: "/", search: "?code=c&next=%2Ftracker", ...signedOut })).toEqual({
      kind: "redirect",
      to: "/auth/callback?code=c&next=%2Ftracker",
    });
    expect(
      routeRequest({ path: "/", search: "?code=c&next=%2F%2Fevil.test", ...signedOut }),
    ).toEqual({
      kind: "redirect",
      to: "/auth/callback?code=c&next=%2F",
    });
  });

  it("does not forward a stray code for a signed-in user or on other pages", () => {
    expect(routeRequest({ path: "/", search: "?code=abc", ...allowed })).toEqual({
      kind: "continue",
    });
    expect(routeRequest({ path: "/privacy", search: "?code=abc", ...signedOut })).toEqual({
      kind: "continue",
    });
  });

  it.each([
    "/home",
    "/login",
    "/auth/callback",
    "/auth/google",
    "/auth/callback/google",
    "/privacy",
    "/terms",
    "/auth/signout",
    "/api/stripe/webhook",
    "/api/telemetry",
    "/api/extension/context",
    "/api/extension/attempts",
    "/api/mcp",
    "/api/oauth/token",
    "/api/oauth/register",
    "/oauth/authorize",
    "/.well-known/oauth-protected-resource/api/mcp",
    "/.well-known/oauth-authorization-server",
  ])("lets signed-out visitors through to the public path %s", (path) => {
    expect(routeRequest({ path, search: "", ...signedOut })).toEqual({ kind: "continue" });
  });

  it.each([
    ["/login-help", "%2Flogin-help"],
    ["/homework", "%2Fhomework"],
    ["/privacy-x", "%2Fprivacy-x"],
    ["/termsheet", "%2Ftermsheet"],
    ["/api/extensions", "%2Fapi%2Fextensions"],
    ["/oauth/consent", "%2Foauth%2Fconsent"],
  ])("does not treat the lookalike path %s as public", (path, next) => {
    expect(routeRequest({ path, search: "", ...signedOut })).toEqual({
      kind: "redirect",
      to: `/login?next=${next}`,
    });
  });

  it.each(["/", "/home", "/tracker", "/auth/callback"])(
    "lets allowed users through to %s",
    (path) => {
      expect(routeRequest({ path, search: "", ...allowed })).toEqual({ kind: "continue" });
    },
  );

  it("sends allowed users on /login to the dashboard", () => {
    expect(routeRequest({ path: "/login", search: "", ...allowed })).toEqual({
      kind: "redirect",
      to: "/",
    });
  });

  it.each(["/", "/home", "/tracker", "/login", "/auth/callback"])(
    "signs out users not on the allowlist on %s",
    (path) => {
      expect(routeRequest({ path, search: "", ...notAllowed })).toEqual({
        kind: "signOutAndRedirect",
        to: "/login?error=not_allowed",
      });
    },
  );

  it("keeps the query string of a signed-out deep link in next", () => {
    expect(routeRequest({ path: "/tracker", search: "?topic=graphs", ...signedOut })).toEqual({
      kind: "redirect",
      to: "/login?next=%2Ftracker%3Ftopic%3Dgraphs",
    });
  });

  it("sends allowed users on /login to a safe next page", () => {
    expect(
      routeRequest({ path: "/login", search: "?next=%2Ftemplates%2Fbfs", ...allowed }),
    ).toEqual({ kind: "redirect", to: "/templates/bfs" });
    expect(routeRequest({ path: "/login", search: "?next=%2F%5Cevil.com", ...allowed })).toEqual({
      kind: "redirect",
      to: "/",
    });
  });

  describe("with the demo cookie and no session", () => {
    const demo = { ...signedOut, demo: true };

    it.each(["/", "/tracker", "/patterns/two-pointers", "/graph", "/checkout"])(
      "lets the demo visitor into %s",
      (path) => {
        expect(routeRequest({ path, search: "", ...demo })).toEqual({ kind: "continue" });
      },
    );

    it.each(["/account", "/settings"])(
      "sends the demo visitor from %s to the dashboard",
      (path) => {
        expect(routeRequest({ path, search: "", ...demo })).toEqual({
          kind: "redirect",
          to: "/",
        });
      },
    );

    it("still serves public pages", () => {
      expect(routeRequest({ path: "/home", search: "", ...demo })).toEqual({ kind: "continue" });
      expect(routeRequest({ path: "/login", search: "", ...demo })).toEqual({ kind: "continue" });
    });

    it("ignores the cookie when there is a session", () => {
      expect(routeRequest({ path: "/account", search: "", ...allowed, demo: true })).toEqual({
        kind: "continue",
      });
      expect(routeRequest({ path: "/", search: "", ...notAllowed, demo: true })).toEqual({
        kind: "signOutAndRedirect",
        to: "/login?error=not_allowed",
      });
    });

    it("lets everyone reach the demo entry points", () => {
      for (const path of ["/demo", "/demo/exit", "/demo/unavailable"]) {
        expect(routeRequest({ path, search: "", ...signedOut })).toEqual({ kind: "continue" });
      }
    });
  });
});
