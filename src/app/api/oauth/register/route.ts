import { forwardPost } from "@/lib/mcp/supabase-auth";

/** Dynamic client registration (RFC 7591), passed on to Supabase Auth. */
export function POST(request: Request) {
  return forwardPost(request, "/oauth/clients/register");
}
