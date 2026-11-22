import "server-only";
import { createServerClient } from "@supabase/ssr";
import type { User } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import type { Database } from "@/lib/database.types";
import { getDemoClient } from "@/lib/demo/client";
import {
  DEMO_COOKIE,
  DEMO_READONLY_MESSAGE,
  isDemoEnabled,
  pickViewerKind,
  type ViewerKind,
} from "@/lib/demo/config";
import { DemoUnavailableError } from "@/lib/demo/token-cache";
import { supabasePublishableKey, supabaseUrl } from "./env";

/** Server client for Server Components, Server Actions and Route Handlers. */
export async function createClient() {
  const cookieStore = await cookies();
  return createServerClient<Database>(supabaseUrl(), supabasePublishableKey(), {
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll: (cookiesToSet) => {
        try {
          for (const { name, value, options } of cookiesToSet) {
            cookieStore.set(name, value, options);
          }
        } catch {
          // Called from a Server Component: the proxy refreshes the session instead.
        }
      },
    },
  });
}

export type ServerClient = Awaited<ReturnType<typeof createClient>>;

export type Viewer = {
  kind: ViewerKind;
  supabase: ServerClient;
  user: User;
};

/**
 * Who the server is acting for: the signed-in user, or (flag on, `ll_demo`
 * cookie, no session) the seeded demo user through a server-only client.
 * A real session always wins. Null when nobody. Cached per request.
 * Throws `DemoUnavailableError` if the demo user cannot sign in.
 */
export const getViewer = cache(async (): Promise<Viewer | null> => {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  const cookieStore = await cookies();
  const kind = pickViewerKind({
    hasSession: Boolean(data.user),
    demoCookie: cookieStore.has(DEMO_COOKIE),
    demoEnabled: isDemoEnabled(),
  });
  if (kind === "user" && data.user) return { kind, supabase, user: data.user };
  if (kind === "demo") {
    const demo = await getDemoClient();
    // The demo client is a plain supabase-js client; it is structurally the same API.
    return { kind, supabase: demo.supabase as unknown as ServerClient, user: demo.user };
  }
  return null;
});

/** The viewer (user or demo), or a redirect to /login (or the "Demo unavailable" page). */
export const requireUser = cache(async (): Promise<Viewer> => {
  let viewer: Viewer | null;
  try {
    viewer = await getViewer();
  } catch (error) {
    if (error instanceof DemoUnavailableError) redirect("/demo/unavailable");
    throw error;
  }
  if (!viewer) redirect("/login");
  return viewer;
});

export type WritableResult =
  | ({ ok: true } & Viewer)
  | { ok: false; error: typeof DEMO_READONLY_MESSAGE };

/**
 * Like `requireUser`, but refuses the demo viewer with a friendly failure
 * (`{ ok: false, error }`, shaped like an `ActionResult`). Every Server Action
 * calls this; the database refuses demo writes regardless (restrictive RLS).
 */
export async function requireWritableUser(): Promise<WritableResult> {
  const viewer = await requireUser();
  if (viewer.kind === "demo") return { ok: false, error: DEMO_READONLY_MESSAGE };
  return { ok: true, ...viewer };
}
