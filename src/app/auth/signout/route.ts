import { CLEAR_UNSAVED_COOKIE } from "@/features/tracker/pending-rows";
import { redirectTo } from "@/lib/demo/app-url";
import { DEMO_COOKIE } from "@/lib/demo/config";
import { createClient } from "@/lib/supabase/server";

export async function POST() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  const response = redirectTo("/home");
  // A user who tried the demo before signing up must not land back in it after signing out.
  response.cookies.delete(DEMO_COOKIE);
  // The landing page then clears attempts kept in the tab (root layout, clearUnsavedScript).
  response.cookies.set(CLEAR_UNSAVED_COOKIE, "1", { path: "/", maxAge: 300, sameSite: "lax" });
  return response;
}
