import { NextResponse } from "next/server";

/**
 * A 303 redirect to a path on this site. The `Location` is relative, so the
 * browser resolves it against the host it used: no `Host` or `X-Forwarded-*`
 * header is ever trusted (no host injection), nothing can throw on bad
 * configuration, and a host-scoped cookie set on the response stays valid.
 */
export function redirectTo(path: string): NextResponse {
  if (!path.startsWith("/") || path.startsWith("//"))
    throw new Error("Redirect path must be local");
  return new NextResponse(null, { status: 303, headers: { Location: path } });
}
