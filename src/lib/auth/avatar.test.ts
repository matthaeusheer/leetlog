import { describe, expect, it } from "vitest";
import { avatarUrl } from "./avatar";

describe("avatarUrl", () => {
  it("prefers avatar_url, then falls back to picture", () => {
    expect(
      avatarUrl({ avatar_url: "https://a.example/1.png", picture: "https://b.example/2.png" }),
    ).toBe("https://a.example/1.png");
    expect(avatarUrl({ picture: "https://b.example/2.png" })).toBe("https://b.example/2.png");
  });

  it("returns none when missing or not a string", () => {
    expect(avatarUrl({})).toBeUndefined();
    expect(avatarUrl(undefined)).toBeUndefined();
    expect(avatarUrl({ avatar_url: 42, picture: null })).toBeUndefined();
    expect(avatarUrl({ avatar_url: "" })).toBeUndefined();
  });

  it("skips a non-string avatar_url in favour of a valid picture", () => {
    expect(avatarUrl({ avatar_url: { url: "x" }, picture: "https://b.example/2.png" })).toBe(
      "https://b.example/2.png",
    );
  });
});
