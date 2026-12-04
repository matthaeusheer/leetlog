import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const { bearerToken, tokenClientId } = await import("./auth");

const jwt = (payload: object) =>
  `e30.${Buffer.from(JSON.stringify(payload)).toString("base64url")}.sig`;

describe("bearerToken", () => {
  it("reads the token of a Bearer header", () => {
    expect(bearerToken(new Headers({ authorization: "Bearer abc.def-_.g" }))).toBe("abc.def-_.g");
  });

  it("has none without one, or with another scheme", () => {
    expect(bearerToken(new Headers())).toBeNull();
    expect(bearerToken(new Headers({ authorization: "Basic dXNlcg==" }))).toBeNull();
  });
});

describe("tokenClientId", () => {
  it("finds the OAuth client of a Connection's token", () => {
    expect(tokenClientId(jwt({ sub: "u", client_id: "c1" }))).toBe("c1");
  });

  it("refuses a browser session's token (no client) and garbage", () => {
    expect(tokenClientId(jwt({ sub: "u" }))).toBeNull();
    expect(tokenClientId("not-a-jwt")).toBeNull();
  });
});
