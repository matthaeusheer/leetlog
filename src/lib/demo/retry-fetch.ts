/**
 * Wraps `fetch` for the demo client: when the API rejects the cached demo
 * token (401: expired, or the password was rotated), drop it from the cache
 * and retry once with a fresh token. `getToken` signs in when its cache is
 * empty; `invalidate` receives the rejected token so a stale rejection never
 * discards a token that another request already refreshed.
 */
export function withTokenRetry(
  getToken: () => Promise<string>,
  invalidate: (rejectedToken: string) => void,
  baseFetch: typeof fetch = fetch,
): typeof fetch {
  async function send(input: RequestInfo | URL, init: RequestInit | undefined, token: string) {
    const headers = new Headers(init?.headers);
    headers.set("Authorization", `Bearer ${token}`);
    return baseFetch(input, { ...init, headers });
  }
  return async (input, init) => {
    const token = await getToken();
    const response = await send(input, init, token);
    if (response.status !== 401) return response;
    await response.body?.cancel();
    invalidate(token);
    return send(input, init, await getToken());
  };
}
