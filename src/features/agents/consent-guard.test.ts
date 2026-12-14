import { describe, expect, it } from "vitest";
import { mayApprove } from "./consent-guard";

const oauthWith = (data: unknown, error: unknown = null) => ({
  getAuthorizationDetails: async () => ({ data, error }),
});

describe("mayApprove", () => {
  it("approves a request whose code goes back to this computer or to Claude", async () => {
    expect(
      await mayApprove(oauthWith({ redirect_uri: "http://localhost:4000/callback" }), "a"),
    ).toBe(true);
    expect(
      await mayApprove(oauthWith({ redirect_uri: "https://claude.ai/api/mcp/auth_callback" }), "a"),
    ).toBe(true);
  });

  it("refuses one registered straight at Supabase with another address", async () => {
    expect(
      await mayApprove(oauthWith({ redirect_uri: "https://evil.example/callback" }), "a"),
    ).toBe(false);
  });

  it("refuses when the details are missing, failed, or only a finished redirect", async () => {
    expect(await mayApprove(oauthWith(null), "a")).toBe(false);
    expect(
      await mayApprove(oauthWith({ redirect_uri: "http://localhost/cb" }, { message: "x" }), "a"),
    ).toBe(false);
    expect(await mayApprove(oauthWith({ redirect_url: "http://localhost/cb?code=1" }), "a")).toBe(
      false,
    );
  });
});
