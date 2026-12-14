import { describe, expect, it } from "vitest";
import { bearerToken, firebaseToken, tokenKeeper } from "./neetcode-token";

/** A Firebase ID token's shape: header.payload.signature, `exp` in Unix seconds. */
const jwt = (expSeconds: number) =>
  `eyJhbGciOiJSUzI1NiJ9.${btoa(JSON.stringify({ exp: expSeconds })).replace(/=+$/, "")}.sig`;

describe("bearerToken: the Firebase token on the page's own NeetCode API calls", () => {
  const api = "https://neetcode.io/api/callableFunctionHttp";

  it("reads Authorization: Bearer from a plain object, Headers, or pairs", () => {
    expect(bearerToken(api, { Authorization: "Bearer abc.def.ghi" })).toBe("abc.def.ghi");
    expect(bearerToken(api, new Headers({ authorization: "bearer abc" }))).toBe("abc");
    expect(bearerToken(api, [["AUTHORIZATION", "Bearer abc"]])).toBe("abc");
  });

  it("ignores other sites, other paths, and other headers", () => {
    const auth = { Authorization: "Bearer abc" };
    expect(bearerToken("https://evil.example/api/x", auth)).toBeNull();
    expect(bearerToken("https://neetcode.io/problems/x", auth)).toBeNull();
    expect(bearerToken("https://neetcode.io.evil.example/api/x", auth)).toBeNull();
    expect(bearerToken(api, { Authorization: "Basic abc" })).toBeNull();
    expect(bearerToken(api, { Authorization: "Bearer " })).toBeNull();
    expect(bearerToken(api, undefined)).toBeNull();
    expect(bearerToken("not a url", auth)).toBeNull();
  });
});

describe("firebaseToken: the fallback in Firebase's IndexedDB", () => {
  const user = (accessToken: unknown, expirationTime: unknown) => ({
    fbase_key: "firebase:authUser:AIza:[DEFAULT]",
    value: { uid: "u1", stsTokenManager: { accessToken, expirationTime, refreshToken: "r" } },
  });

  it("takes the signed-in user's access token while it is valid", () => {
    expect(firebaseToken([user("tok", 1_000_000)], 0)).toBe("tok");
  });

  it("ignores an expired (or nearly expired) token and anything else", () => {
    expect(firebaseToken([user("tok", 1_000_000)], 1_000_000)).toBeNull();
    expect(firebaseToken([user("tok", 1_000_000)], 1_000_000 - 30_000)).toBeNull();
    expect(firebaseToken([user(42, 1_000_000)], 0)).toBeNull();
    expect(firebaseToken([{ fbase_key: "other", value: "x" }, null, "x"], 0)).toBeNull();
  });
});

describe("tokenKeeper: which token the neetcode.io tab sends", () => {
  it("prefers the token the page last used, else the stored one", async () => {
    let stored: string | null = "stored";
    const keeper = tokenKeeper({ stored: async () => stored, now: () => 0 });
    expect(await keeper.get()).toBe("stored");
    keeper.capture(jwt(3600));
    expect(await keeper.get()).toBe(jwt(3600));
    stored = null;
    expect(await keeper.get()).toBe(jwt(3600));
  });

  it("drops a token NeetCode refused, or one that expired, and looks again", async () => {
    const keeper = tokenKeeper({ stored: async () => "stored", now: () => 0 });
    keeper.capture("page");
    keeper.refused("page");
    expect(await keeper.get()).toBe("stored");
    keeper.refused("stored");
    expect(await keeper.get()).toBeNull();

    const late = tokenKeeper({ stored: async () => null, now: () => 3600_000 });
    late.capture(jwt(3600));
    expect(await late.get()).toBeNull();
  });

  it("has none when nothing is captured or stored, or the store can't be read", async () => {
    expect(await tokenKeeper({ stored: async () => null, now: () => 0 }).get()).toBeNull();
    const broken = tokenKeeper({
      stored: async () => {
        throw new Error("blocked");
      },
      now: () => 0,
    });
    expect(await broken.get()).toBeNull();
  });
});
