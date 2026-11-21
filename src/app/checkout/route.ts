import { NextResponse } from "next/server";
import { checkoutUrlForCurrentUser } from "@/features/billing/server";
import { parseCheckoutPlan } from "@/lib/billing/policy";

/**
 * `GET /checkout?plan=pro|lifetime`: a plain-link entry to hosted Checkout for
 * pricing buttons and upgrade prompts. Signed-out visitors are sent to /login
 * (with a `next` back here) by the proxy, since this path is not public. The
 * plan is validated against an allow-list; anything else goes to the account page.
 */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const plan = parseCheckoutPlan(url.searchParams.get("plan"));
  if (!plan) return NextResponse.redirect(new URL("/account", url), { status: 303 });
  const result = await checkoutUrlForCurrentUser(plan);
  if (!result.ok) {
    return NextResponse.redirect(new URL("/account?checkout=error", url), { status: 303 });
  }
  return NextResponse.redirect(result.url, { status: 303 });
}
