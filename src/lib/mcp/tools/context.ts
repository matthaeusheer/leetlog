import type { ServerClient } from "@/lib/supabase/server";

/** What every tool acts with: the user's own client (RLS) and their id. */
export type McpContext = { supabase: ServerClient; userId: string };
