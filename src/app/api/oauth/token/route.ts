import { forwardPost } from "@/lib/mcp/supabase-auth";

/** An Agent client's code or refresh-token exchange, passed on to Supabase Auth. */
export function POST(request: Request) {
  return forwardPost(request, "/oauth/token");
}
