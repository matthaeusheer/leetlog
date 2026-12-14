import { describe, expect, it } from "vitest";
import {
  afterAuthorize,
  authorizationServerMetadata,
  bearerChallenge,
  protectedResourceMetadata,
  publicOrigin,
} from "./oauth";

describe("publicOrigin", () => {
  it("uses the forwarded host and protocol", () => {
    const headers = new Headers({
      "x-forwarded-host": "leetlog.dev",
      "x-forwarded-proto": "https",
    });
    expect(publicOrigin("http://localhost:3000/api/mcp", headers)).toBe("https://leetlog.dev");
  });

  it("uses the Host header of a dev server reached from another machine", () => {
    const headers = new Headers({ host: "100.92.170.15:3110" });
    expect(publicOrigin("http://localhost:3110/api/mcp", headers)).toBe(
      "http://100.92.170.15:3110",
    );
  });

  it("refuses a host with anything but a name and a port", () => {
    const headers = new Headers({ host: "evil.com/path@x" });
    expect(publicOrigin("http://localhost:3110/x", headers)).toBe("http://localhost:3110");
  });

  it("ignores a protocol that is not http(s)", () => {
    const headers = new Headers({ host: "a.dev", "x-forwarded-proto": "javascript" });
    expect(publicOrigin("https://b.dev/x", headers)).toBe("https://a.dev");
  });
});

describe("metadata", () => {
  it("names us as the authorization server of the MCP endpoint", () => {
    expect(protectedResourceMetadata("https://leetlog.dev")).toMatchObject({
      resource: "https://leetlog.dev/api/mcp",
      authorization_servers: ["https://leetlog.dev"],
    });
  });

  it("re-issues Supabase's metadata for our origin", () => {
    const meta = authorizationServerMetadata(
      {
        issuer: "http://127.0.0.1:55321/auth/v1",
        authorization_endpoint: "http://127.0.0.1:55321/auth/v1/oauth/authorize",
        token_endpoint: "http://127.0.0.1:55321/auth/v1/oauth/token",
        registration_endpoint: "http://127.0.0.1:55321/auth/v1/oauth/clients/register",
        userinfo_endpoint: "http://127.0.0.1:55321/auth/v1/oauth/userinfo",
        jwks_uri: "http://127.0.0.1:55321/auth/v1/.well-known/jwks.json",
        code_challenge_methods_supported: ["S256", "plain"],
      },
      "http://100.92.170.15:3110",
    );
    expect(meta).toMatchObject({
      issuer: "http://100.92.170.15:3110",
      authorization_endpoint: "http://100.92.170.15:3110/oauth/authorize",
      token_endpoint: "http://100.92.170.15:3110/api/oauth/token",
      registration_endpoint: "http://100.92.170.15:3110/api/oauth/register",
      jwks_uri: "http://127.0.0.1:55321/auth/v1/.well-known/jwks.json",
      code_challenge_methods_supported: ["S256", "plain"],
    });
    expect(meta.userinfo_endpoint).toBeUndefined();
  });

  it("points a 401 at the resource metadata", () => {
    expect(bearerChallenge("https://leetlog.dev", "invalid_token")).toBe(
      'Bearer error="invalid_token", resource_metadata="https://leetlog.dev/.well-known/oauth-protected-resource/api/mcp"',
    );
  });
});

describe("afterAuthorize", () => {
  const origin = "http://100.92.170.15:3110";

  it("sends a started request to our consent page, whatever Site URL Supabase used", () => {
    expect(
      afterAuthorize("http://localhost:3000/oauth/consent?authorization_id=abc123", origin),
    ).toEqual({ kind: "consent", to: `${origin}/oauth/consent?authorization_id=abc123` });
  });

  it("passes an error redirect back to the client", () => {
    const to = "http://localhost:33418/callback?error=invalid_request&state=x";
    expect(afterAuthorize(to, origin)).toEqual({ kind: "pass", to });
  });

  it("passes an error redirect to a known hosted client", () => {
    const to = "https://claude.ai/api/mcp/auth_callback?error=access_denied&state=x";
    expect(afterAuthorize(to, origin)).toEqual({ kind: "pass", to });
  });

  it("refuses to send the browser anywhere the redirect policy does not allow", () => {
    // Clients can register at Supabase directly, with any return address: our origin must not
    // become an open redirect to it.
    for (const to of [
      "https://evil.example/cb?error=invalid_request&state=x",
      "http://evil.example/cb?error=invalid_request",
      "https://claude.ai.evil.example/cb?error=x",
      "javascript:alert(1)",
    ]) {
      expect(afterAuthorize(to, origin), to).toEqual({ kind: "refused" });
    }
  });

  it("passes a redirect to our own origin", () => {
    expect(afterAuthorize("/login?error=x", origin)).toEqual({
      kind: "pass",
      to: `${origin}/login?error=x`,
    });
  });

  it("has nothing to do without a Location", () => {
    expect(afterAuthorize(null, origin)).toEqual({ kind: "none" });
  });
});
