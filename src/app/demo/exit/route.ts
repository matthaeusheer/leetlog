import { redirectTo } from "@/lib/demo/app-url";
import { DEMO_COOKIE } from "@/lib/demo/config";

/** Where `?to=` may send the visitor after leaving (a whitelist, never a free-form URL). */
const DESTINATIONS: Record<string, string> = { signup: "/login?mode=signup" };

/**
 * `GET /demo/exit`: leaves the demo and lands on the landing page, or (`?to=signup`) on the
 * sign-up page. The demo's "Create account" buttons come through here so the `ll_demo` cookie is
 * gone before the auth page loads.
 */
export function GET(request: Request) {
  const to = new URL(request.url).searchParams.get("to") ?? "";
  const response = redirectTo(DESTINATIONS[to] ?? "/home");
  response.cookies.delete(DEMO_COOKIE);
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}
