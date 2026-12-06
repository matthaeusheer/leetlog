import { describe, expect, it } from "vitest";
import {
  DEMO_DIST_DIR,
  demoEnv,
  demoOptions,
  demoRefusals,
  ENV_FILES,
  tailnetSupabaseUrl,
} from "./demo-serve";
import { checkEnv } from "./preflight";

const local = { NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:55321" };

describe("demoRefusals", () => {
  it.each(["http://127.0.0.1:55321", "http://localhost:55321"])(
    "accepts the local stack %s",
    (url) => {
      expect(demoRefusals({ NEXT_PUBLIC_SUPABASE_URL: url })).toEqual([]);
    },
  );

  it.each([
    ["a hosted project", { NEXT_PUBLIC_SUPABASE_URL: "https://abc.supabase.co" }],
    ["a look-alike host", { NEXT_PUBLIC_SUPABASE_URL: "https://localhost.evil.example" }],
    ["no URL", {}],
    ["a broken URL", { NEXT_PUBLIC_SUPABASE_URL: "127.0.0.1" }],
    ["Vercel", { ...local, VERCEL: "1" }],
    ["CI", { ...local, CI: "true" }],
    ["a live Stripe key", { ...local, STRIPE_SECRET_KEY: "sk_live_x" }],
    ["a live restricted Stripe key", { ...local, STRIPE_SECRET_KEY: "rk_live_x" }],
  ])("refuses %s", (_, env) => {
    expect(demoRefusals(env)).toHaveLength(1);
  });

  it("never prints a value", () => {
    const text = demoRefusals({
      NEXT_PUBLIC_SUPABASE_URL: "https://secret-ref.supabase.co",
      STRIPE_SECRET_KEY: "sk_live_x",
    }).join();
    expect(text).not.toMatch(/secret-ref|sk_live_x/);
  });
});

describe("demoEnv", () => {
  it("prefers the shell, then the first file, and opens sign-in to every persona", () => {
    const env = demoEnv(
      { A: "shell", ALLOWED_EMAILS: "me@example.com" },
      { A: "dev", B: "dev", ALLOWED_EMAILS: "x@example.com" },
      { B: "base", C: "base" },
    );
    expect(env).toMatchObject({ A: "shell", B: "dev", C: "base", ALLOWED_EMAILS: "" });
    expect(env.LEETLOG_DIST_DIR).toBe(DEMO_DIST_DIR);
    expect(env.NODE_ENV).toBe("production");
  });

  it("reads every file next build and next start load, in Next's order", () => {
    const nextOrder = [".env.production.local", ".env.local", ".env.production", ".env"];
    const positions = nextOrder.map((name) => ENV_FILES.findIndex((file) => file === name));
    expect(positions.every((position) => position >= 0)).toBe(true);
    expect(positions).toEqual([...positions].sort((a, b) => a - b));
  });

  it("so a value that only sits in .env.production is still refused", () => {
    const files = ENV_FILES.map((name) =>
      name === ".env.production" ? { STRIPE_SECRET_KEY: "rk_live_x", CI: "1" } : {},
    );
    expect(demoRefusals(demoEnv(local, ...files))).toHaveLength(2);
  });

  it("cannot pass the production preflight", () => {
    const failed = checkEnv(demoEnv(local), "production").filter((r) => r.level === "fail");
    expect(failed.map((r) => r.id)).toContain("forbidden:NEXT_PUBLIC_DEV_LOGIN");
  });
});

describe("demoOptions", () => {
  it("listens on this machine only unless asked", () => {
    expect(demoOptions([])).toEqual({
      port: "3000",
      host: "127.0.0.1",
      build: true,
      tailnet: null,
    });
    expect(demoOptions(["--port", "3001", "--host", "0.0.0.0", "--no-build"])).toEqual({
      port: "3001",
      host: "0.0.0.0",
      build: false,
      tailnet: null,
    });
  });

  it("listens on the tailnet address with --tailnet", () => {
    expect(demoOptions(["--tailnet", "100.92.170.15"])).toMatchObject({
      host: "100.92.170.15",
      tailnet: "100.92.170.15",
    });
  });

  it.each(["0.0.0.0", "192.168.1.5", "100.128.0.1", "100.63.0.1", "agent-vm"])(
    "refuses --tailnet %s: not a Tailscale address",
    (address) => {
      expect(() => demoOptions(["--tailnet", address])).toThrow();
    },
  );

  it("refuses --tailnet together with --host", () => {
    expect(() => demoOptions(["--tailnet", "100.92.170.15", "--host", "0.0.0.0"])).toThrow();
  });

  it("rejects a port that is not a number and unknown flags", () => {
    expect(() => demoOptions(["--port", "x"])).toThrow();
    expect(() => demoOptions(["--prod"])).toThrow();
  });
});

describe("tailnetSupabaseUrl", () => {
  it("points the browser at the local stack on the tailnet address, same port", () => {
    expect(tailnetSupabaseUrl("http://127.0.0.1:55321", "100.92.170.15")).toBe(
      "http://100.92.170.15:55321",
    );
  });
});
