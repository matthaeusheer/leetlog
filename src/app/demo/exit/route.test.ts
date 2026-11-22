import { describe, expect, it } from "vitest";
import { GET } from "./route";

const call = (query = "") => GET(new Request(`http://localhost/demo/exit${query}`));

describe("GET /demo/exit", () => {
  it("drops the demo cookie and lands on the landing page", () => {
    const response = call();
    expect(response.status).toBe(303);
    expect(response.headers.get("location")).toBe("/home");
    expect(response.headers.get("set-cookie")).toMatch(/ll_demo=;.*(Max-Age=0|Expires=)/i);
    // The page it lands on clears what was kept in the tab.
    expect(response.headers.get("set-cookie")).toMatch(/ll_clear_unsaved=1/);
  });

  it("drops the demo cookie before the sign-up page (the demo's Create account button)", () => {
    const response = call("?to=signup");
    expect(response.headers.get("location")).toBe("/login?mode=signup");
    expect(response.headers.get("set-cookie")).toMatch(/ll_demo=;.*(Max-Age=0|Expires=)/i);
  });

  it("only follows a whitelisted destination", () => {
    expect(call("?to=https://evil.test").headers.get("location")).toBe("/home");
    expect(call("?to=//evil.test").headers.get("location")).toBe("/home");
  });
});
