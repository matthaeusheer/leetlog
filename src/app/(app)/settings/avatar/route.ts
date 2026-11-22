import { createClient } from "@/lib/supabase/server";

/**
 * The signed-in user's own uploaded Avatar. Read with their RLS client, so it
 * can only ever be their own row. Cached for a year: the URL carries
 * `?v=<avatar_updated_at>`, which changes with every upload or removal.
 */
export async function GET() {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return new Response(null, { status: 401 });
  const { data } = await supabase
    .from("profiles")
    .select("avatar_data, avatar_type")
    .eq("user_id", auth.user.id)
    .maybeSingle();
  if (!data?.avatar_data || !data.avatar_type) return new Response(null, { status: 404 });
  return new Response(Buffer.from(data.avatar_data, "base64"), {
    headers: {
      "Content-Type": data.avatar_type,
      "Cache-Control": "private, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
