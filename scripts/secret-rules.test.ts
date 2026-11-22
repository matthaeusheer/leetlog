import { describe, expect, it } from "vitest";
import { checkEnvNames, checkSourceFile } from "./lib/secret-rules.mjs";

const serverOnly = 'import "server-only";\n';

describe("checkSourceFile", () => {
  it("accepts a server-only module that reads a secret", () => {
    const text = `${serverOnly}const k = process.env.STRIPE_SECRET_KEY;`;
    expect(checkSourceFile({ path: "src/lib/stripe/client.ts", text })).toEqual([]);
  });

  it("accepts a route handler that reads a secret", () => {
    const text = "const s = process.env.STRIPE_WEBHOOK_SECRET;";
    expect(checkSourceFile({ path: "src/app/api/stripe/webhook/route.ts", text })).toEqual([]);
  });

  it("flags a plain module that reads a secret", () => {
    const text = "export const k = process.env.SUPABASE_SECRET_KEY;";
    const found = checkSourceFile({ path: "src/lib/oops.ts", text });
    expect(found).toHaveLength(1);
    expect(found[0]).toContain("SUPABASE_SECRET_KEY");
  });

  it("flags a client component that reads a secret, even in a route-like name", () => {
    const text = `"use client";\n${serverOnly}const k = process.env.DEMO_USER_PASSWORD;`;
    expect(checkSourceFile({ path: "src/app/x/route.ts", text })).toHaveLength(1);
  });

  it("flags a NEXT_PUBLIC_ variable that looks like a secret", () => {
    const text = `${serverOnly}const k = process.env.NEXT_PUBLIC_STRIPE_SECRET_KEY;`;
    expect(checkSourceFile({ path: "src/lib/a.ts", text }).length).toBeGreaterThan(0);
  });

  it("ignores public variables and test files", () => {
    const publicKey = "const k = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;";
    expect(checkSourceFile({ path: "src/lib/a.ts", text: publicKey })).toEqual([]);
    const test = "process.env.STRIPE_SECRET_KEY";
    expect(checkSourceFile({ path: "src/lib/a.test.ts", text: test })).toEqual([]);
  });
});

describe("checkEnvNames", () => {
  it("flags secret-looking NEXT_PUBLIC_ names in an env template", () => {
    const text = "NEXT_PUBLIC_SUPABASE_URL=\n# NEXT_PUBLIC_DEMO_PASSWORD=\nSTRIPE_SECRET_KEY=";
    expect(checkEnvNames("x/.env.example", text)).toHaveLength(1);
  });

  it("accepts the real template names", () => {
    const text =
      "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=\nNEXT_PUBLIC_DEV_LOGIN=\nNEXT_PUBLIC_SITE_URL=";
    expect(checkEnvNames(".env.example", text)).toEqual([]);
  });
});
