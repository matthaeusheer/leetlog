import { createVerify, generateKeyPairSync } from "node:crypto";
import { beforeEach, describe, expect, it } from "vitest";
import { appJwt, clearInstallationTokens, installationToken } from "./github-app";

const { privateKey, publicKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
const pem = privateKey.export({ type: "pkcs1", format: "pem" }).toString();
const NOW = Date.parse("2026-12-06T10:00:00Z");

function decode(part: string) {
  return JSON.parse(Buffer.from(part, "base64url").toString());
}

describe("appJwt", () => {
  it("signs RS256 claims GitHub accepts: issuer, issued a minute back, nine minutes long", () => {
    const [header, payload, signature] = appJwt("123456", pem, NOW).split(".");
    expect(decode(header)).toEqual({ alg: "RS256", typ: "JWT" });
    expect(decode(payload)).toEqual({ iat: NOW / 1000 - 60, exp: NOW / 1000 + 540, iss: "123456" });
    const verify = createVerify("RSA-SHA256");
    verify.update(`${header}.${payload}`);
    expect(verify.verify(publicKey, Buffer.from(signature, "base64url"))).toBe(true);
  });

  it("accepts a key whose newlines were stored escaped", () => {
    expect(() => appJwt("1", pem.replace(/\n/g, "\\n"), NOW)).not.toThrow();
  });
});

describe("installationToken", () => {
  beforeEach(() => clearInstallationTokens());

  function fakeGitHub(expiresAt = "2026-12-06T11:00:00Z") {
    const calls: { route: string; auth: string; body: unknown }[] = [];
    const fetch = (async (url: string | URL | Request, init?: RequestInit) => {
      const route = `${init?.method} ${String(url).replace("https://api.github.com", "")}`;
      calls.push({
        route,
        auth: (init?.headers as Record<string, string> | undefined)?.Authorization ?? "",
        body: init?.body ? JSON.parse(String(init.body)) : undefined,
      });
      if (route === "GET /repos/octo/app/installation")
        return new Response(JSON.stringify({ id: 42 }), { status: 200 });
      if (route === "POST /app/installations/42/access_tokens")
        return new Response(JSON.stringify({ token: "ghs_abc", expires_at: expiresAt }), {
          status: 201,
        });
      return new Response("{}", { status: 404 });
    }) as typeof globalThis.fetch;
    return { fetch, calls };
  }

  const app = { appId: "123456", privateKey: pem, repo: "octo/app" };

  it("finds the installation on the repo and asks for a token limited to it", async () => {
    const { fetch, calls } = fakeGitHub();
    expect(await installationToken(app, fetch, () => NOW)).toBe("ghs_abc");
    expect(calls.map((c) => c.route)).toEqual([
      "GET /repos/octo/app/installation",
      "POST /app/installations/42/access_tokens",
    ]);
    expect(calls[0].auth).toMatch(/^Bearer [\w-]+\.[\w-]+\.[\w-]+$/);
    expect(calls[1].body).toEqual({
      repositories: ["app"],
      permissions: { issues: "write", contents: "write" },
    });
  });

  it("reuses the token until five minutes before it expires", async () => {
    const { fetch, calls } = fakeGitHub();
    await installationToken(app, fetch, () => NOW);
    await installationToken(app, fetch, () => NOW + 54 * 60_000);
    expect(calls).toHaveLength(2);
    await installationToken(app, fetch, () => NOW + 56 * 60_000);
    expect(calls).toHaveLength(4);
  });

  it("fails as not_found when the App is not installed on the repo", async () => {
    const { fetch } = fakeGitHub();
    await expect(
      installationToken({ ...app, repo: "octo/other" }, fetch, () => NOW),
    ).rejects.toMatchObject({ code: "not_found" });
  });
});
