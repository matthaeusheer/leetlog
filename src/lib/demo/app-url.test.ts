import { describe, expect, it } from "vitest";
import { redirectTo } from "./app-url";

describe("redirectTo", () => {
  it("answers 303 with a relative Location, so no forwarded host can steer it", () => {
    const response = redirectTo("/home");
    expect(response.status).toBe(303);
    expect(response.headers.get("location")).toBe("/home");
  });

  it("refuses anything that is not a local path", () => {
    expect(() => redirectTo("https://evil.test")).toThrow();
    expect(() => redirectTo("//evil.test")).toThrow();
  });
});
