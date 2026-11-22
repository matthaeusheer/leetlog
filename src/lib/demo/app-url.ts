/**
 * Absolute URL for a redirect, built from the Host the visitor used (behind a
 * proxy the request URL can carry the bind address, e.g. 0.0.0.0 in dev).
 */
export function appUrl(request: Request, path: string): URL {
  const url = new URL(request.url);
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host") ?? url.host;
  const proto = request.headers.get("x-forwarded-proto") ?? url.protocol.replace(":", "");
  return new URL(path, `${proto}://${host}`);
}
