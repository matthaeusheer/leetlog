import { beforeEach, describe, expect, it, vi } from "vitest";

const exchange = vi.fn();
const signOut = vi.fn(async () => ({}));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({ auth: { exchangeCodeForSession: exchange, signOut } }),
}));
vi.mock("@/lib/telemetry", () => ({ captureError: vi.fn(), track: vi.fn() }));

import { GET } from "./route";

const call = (query: string) => GET(new Request(`http://localhost/auth/callback${query}`));
const cleared = /ll_demo=;.*(Max-Age=0|Expires=)/i;

describe("GET /auth/callback", () => {
  beforeEach(() => {
    exchange.mockReset();
    vi.stubEnv("ALLOWED_EMAILS", "");
  });

  it("ends the demo after a successful Google sign-in", async () => {
    exchange.mockResolvedValue({
      data: { user: { email: "a@b.c", created_at: "2020-01-01T00:00:00Z" } },
      error: null,
    });
    const response = await call("?code=abc&next=%2Ftracker");
    expect(response.headers.get("location")).toBe("http://localhost/tracker");
    expect(response.headers.get("set-cookie")).toMatch(cleared);
  });
});
