import { NextResponse } from "next/server";
import { appUrl } from "@/lib/demo/app-url";
import { DEMO_COOKIE, isDemoEnabled } from "@/lib/demo/config";

/**
 * `GET /demo`: "Try the demo". Sets the plain `ll_demo` flag cookie and sends
 * the visitor to the app. The cookie grants nothing a visitor could not get by
 * clicking the button: the demo user's token stays on the server. Off by
 * default (`DEMO_ENABLED`), in which case this route does not exist (404).
 */
export function GET(request: Request) {
  if (!isDemoEnabled()) return new NextResponse(null, { status: 404 });
  const response = NextResponse.redirect(appUrl(request, "/"), { status: 303 });
  response.cookies.set(DEMO_COOKIE, "1", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
  });
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}
