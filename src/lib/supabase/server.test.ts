import { beforeEach, describe, expect, it, vi } from "vitest";

// getViewer / requireUser / requireWritableUser with the framework and clients mocked.
const state = vi.hoisted(() => ({
  sessionUser: null as { id: string } | null,
  cookies: new Set<string>(),
  demoEnabled: true,
  demoFails: false,
}));

vi.mock("server-only", () => ({}));
vi.mock("react", () => ({ cache: <T>(fn: T) => fn }));
vi.mock("next/headers", () => ({
  cookies: async () => ({
    has: (name: string) => state.cookies.has(name),
    getAll: () => [],
    set() {},
  }),
}));
vi.mock("next/navigation", () => ({
  redirect: (to: string) => {
    throw new Error(`redirect:${to}`);
  },
}));
vi.mock("@supabase/ssr", () => ({
  createServerClient: () => ({
    kind: "session-client",
    auth: {
      getUser: async () => ({ data: { user: state.sessionUser } }),
      getClaims: async () => ({
        data: state.sessionUser ? { claims: { sub: state.sessionUser.id, email: "a@b.c" } } : null,
      }),
    },
  }),
}));
vi.mock("@/lib/supabase/env", () => ({
  supabaseUrl: () => "http://x",
  supabasePublishableKey: () => "k",
}));
vi.mock("@/lib/demo/config", async (importOriginal) => {
  const original = await importOriginal<typeof import("@/lib/demo/config")>();
  return { ...original, isDemoEnabled: () => state.demoEnabled };
});
vi.mock("@/lib/demo/client", async () => {
  const { DemoUnavailableError } = await import("@/lib/demo/token-cache");
  return {
    getDemoClient: async () => {
      if (state.demoFails) throw new DemoUnavailableError();
      return { supabase: { kind: "demo-client" }, user: { id: "demo-user" } };
    },
  };
});

const { getViewer, requireUser, requireWritableUser } = await import("./server");

beforeEach(() => {
  state.sessionUser = null;
  state.cookies = new Set();
  state.demoEnabled = true;
  state.demoFails = false;
});

describe("getViewer", () => {
  it("is nobody without a session or the demo cookie", async () => {
    expect(await getViewer()).toBeNull();
  });

  it("is the signed-in user with a session", async () => {
    state.sessionUser = { id: "u1" };
    expect(await getViewer()).toMatchObject({ kind: "user", user: { id: "u1" } });
  });

  it("is the demo user with the cookie and the flag on", async () => {
    state.cookies.add("ll_demo");
    expect(await getViewer()).toMatchObject({ kind: "demo", user: { id: "demo-user" } });
  });

  it("lets a real session beat a stale demo cookie", async () => {
    state.cookies.add("ll_demo");
    state.sessionUser = { id: "u1" };
    expect(await getViewer()).toMatchObject({ kind: "user", user: { id: "u1" } });
  });

  it("ignores the cookie while the flag is off", async () => {
    state.cookies.add("ll_demo");
    state.demoEnabled = false;
    expect(await getViewer()).toBeNull();
  });
});

describe("requireUser", () => {
  it("redirects nobody to /login", async () => {
    await expect(requireUser()).rejects.toThrow("redirect:/login");
  });

  it("reads the signed-in user from the token without asking the Auth server", async () => {
    state.sessionUser = { id: "u1" };
    expect(await requireUser()).toMatchObject({
      kind: "user",
      user: { id: "u1", email: "a@b.c", user_metadata: {} },
    });
  });

  it("sends a demo that cannot sign in to the friendly page", async () => {
    state.cookies.add("ll_demo");
    state.demoFails = true;
    await expect(requireUser()).rejects.toThrow("redirect:/demo/unavailable");
  });
});

describe("requireWritableUser", () => {
  it("passes a real user through", async () => {
    state.sessionUser = { id: "u1" };
    expect(await requireWritableUser()).toMatchObject({ ok: true, kind: "user" });
  });

  it("refuses the demo with the friendly message", async () => {
    state.cookies.add("ll_demo");
    expect(await requireWritableUser()).toEqual({
      ok: false,
      error: "Demo is read-only. Sign up to keep your own log",
    });
  });
});
