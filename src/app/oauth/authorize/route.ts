import { afterAuthorize, publicOrigin } from "@/lib/mcp/oauth";
import { authBase, authHeaders } from "@/lib/mcp/supabase-auth";

/**
 * Starts an Agent's authorization at Supabase Auth (it checks the client, redirect URI and PKCE),
 * then sends the browser to our consent page. Supabase would send it to its Site URL, which on the
 * local stack is not where the browser is.
 */
export async function GET(request: Request) {
  const { search } = new URL(request.url);
  const answer = await fetch(`${authBase()}/oauth/authorize${search}`, {
    headers: authHeaders(),
    redirect: "manual",
    cache: "no-store",
  });
  const next = afterAuthorize(
    answer.headers.get("location"),
    publicOrigin(request.url, request.headers),
  );
  if (next.kind === "refused") {
    return new Response(
      "This app's sign-in address is not allowed. LeetLog sends sign-ins only to apps on your computer and to known clients.",
      {
        status: 400,
        headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" },
      },
    );
  }
  if (next.kind !== "none") {
    return new Response(null, {
      status: 302,
      headers: { location: next.to, "cache-control": "no-store" },
    });
  }
  return new Response(await answer.text(), {
    status: answer.status,
    headers: { "content-type": answer.headers.get("content-type") ?? "text/plain" },
  });
}
