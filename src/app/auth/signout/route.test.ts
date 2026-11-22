import { describe, expect, it, vi } from "vitest";

const signOut = vi.fn(async () => ({}));
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => ({ auth: { signOut } }) }));

import { POST } from "./route";

describe("POST /auth/signout", () => {
  it("signs out, clears the demo cookie and lands on the landing page", async () => {
    const response = await POST();
    expect(signOut).toHaveBeenCalled();
    expect(response.status).toBe(303);
    expect(response.headers.get("location")).toBe("/home");
    expect(response.headers.get("set-cookie")).toMatch(/ll_demo=;.*(Max-Age=0|Expires=)/i);
    // The page it lands on clears the attempts kept in the tab.
    expect(response.headers.get("set-cookie")).toMatch(/ll_clear_unsaved=1/);
  });
});
