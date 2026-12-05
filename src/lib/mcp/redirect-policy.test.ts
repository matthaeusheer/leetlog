import { describe, expect, it } from "vitest";
import { judgeRedirect, registrationRefusal } from "./redirect-policy";

describe("judgeRedirect", () => {
  it("lets the code go back to an app on this computer, any port", () => {
    for (const uri of [
      "http://localhost:33418/callback",
      "http://127.0.0.1:5000/cb",
      "http://[::1]:8080/callback",
    ]) {
      expect(judgeRedirect(uri)).toMatchObject({ ok: true, kind: "loopback" });
    }
  });

  it("lets it go to Claude's own callback page", () => {
    expect(judgeRedirect("https://claude.ai/api/mcp/auth_callback")).toEqual({
      ok: true,
      kind: "known",
      label: "Claude",
      host: "claude.ai",
    });
  });

  it("refuses anything else, however it is dressed up", () => {
    for (const uri of [
      "https://evil.example/callback",
      "https://claude.ai.evil.example/cb", // lookalike suffix
      "https://evilclaude.ai/cb",
      "http://claude.ai/api/mcp/auth_callback", // not https
      "https://localhost:3000/cb", // loopback is http only (as clients use it)
      "https://claude.ai@evil.example/cb", // credentials trick: host is evil.example
      "https://user:pw@claude.ai/cb",
      "javascript:alert(1)",
      "cursor://anysphere/oauth",
      "not a url",
    ]) {
      expect(judgeRedirect(uri).ok, uri).toBe(false);
    }
  });

  it("names the refused host so the consent page can show it", () => {
    expect(judgeRedirect("https://evil.example/cb")).toEqual({ ok: false, host: "evil.example" });
  });
});

describe("registrationRefusal", () => {
  it("accepts a registration with allowed return addresses only", () => {
    expect(registrationRefusal(["http://localhost:1/cb", "https://claude.ai/cb"])).toBeNull();
  });

  it("refuses one with any other address, or none", () => {
    expect(registrationRefusal(["http://localhost:1/cb", "https://evil.example/cb"])).toContain(
      "https://evil.example/cb",
    );
    expect(registrationRefusal([])).not.toBeNull();
    expect(registrationRefusal(undefined)).not.toBeNull();
  });
});
