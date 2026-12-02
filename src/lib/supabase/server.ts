import "server-only";
import { createServerClient } from "@supabase/ssr";
import { createClient as createPlainClient, type User } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { SIGNED_OUT_MESSAGE } from "@/lib/auth/messages";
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

/**
 * A client with no session and no cookies, for Auth calls that start nothing in this browser
 * (sending an Email code). Implicit flow: the cookie client above always uses PKCE, whose
 * `signInWithOtp` would leave a code-verifier cookie behind that a code typed in never uses.
 */
export function createSessionlessClient() {
  return createPlainClient<Database>(supabaseUrl(), supabasePublishableKey(), {
    auth: {
      flowType: "implicit",
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
}

export type Viewer = {
  kind: ViewerKind;
  supabase: ServerClient;
  user: User;
};

/** What a page needs from the signed-in user, readable from the access token alone. */
export function userFromClaims(claims: {
  sub: string;
  email?: string;
  user_metadata?: Record<string, unknown>;
  app_metadata?: Record<string, unknown>;
}): User {
  return {
    id: claims.sub,
    email: claims.email,
    user_metadata: claims.user_metadata ?? {},
    app_metadata: claims.app_metadata ?? {},
    aud: "authenticated",
    created_at: "",
  };
}

/**
 * Who the server is acting for: the signed-in user, or (flag on, `ll_demo`
 * cookie, no session) the seeded demo user through a server-only client.
 * A real session always wins. Null when nobody. Cached per request.
 * Throws `DemoUnavailableError` if the demo user cannot sign in.
 *
 * `verify: false` reads the user from the session's access token, which `getClaims()`
 * checks locally against the project's signing keys (about 3 ms; it falls back to Auth
 * for projects on a shared secret). `verify: true` asks the Auth server (`getUser()`,
 * about 90 ms), which also catches a session revoked since the token was issued.
 * Reads can take the quick path: RLS still scopes every query by the same token.
 * Writes verify.
 */
async function resolveViewer(verify: boolean): Promise<Viewer | null> {
  const supabase = await createClient();
  let user: User | null;
  if (verify) {
    user = (await supabase.auth.getUser()).data.user;
  } else {
    const { data } = await supabase.auth.getClaims();
    user = data?.claims ? userFromClaims(data.claims) : null;
  }
  const cookieStore = await cookies();
  const kind = pickViewerKind({
    hasSession: Boolean(user),
    demoCookie: cookieStore.has(DEMO_COOKIE),
    demoEnabled: isDemoEnabled(),
  });
  if (kind === "user" && user) return { kind, supabase, user };
  if (kind === "demo") {
    const demo = await getDemoClient();
    // The demo client is a plain supabase-js client; it is structurally the same API.
    return { kind, supabase: demo.supabase as unknown as ServerClient, user: demo.user };
  }
  return null;
}

/**
 * The signed-in visitor's id on a public page, or null, read from the session's token once
 * per request. Only for what the page shows ("Log in" or "Dashboard"); RLS still scopes
 * every query, and anything that writes verifies the session (`requireWritableUser`).
 */
export const sessionUserId = cache(async (): Promise<string | null> => {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  return data?.claims.sub ?? null;
});

/** The viewer with the session verified by the Auth server. */
export const getViewer = cache(() => resolveViewer(true));
const getQuickViewer = cache(() => resolveViewer(false));

const SIGNED_OUT = Symbol("signed out");

async function requireViewer<V extends Viewer | typeof SIGNED_OUT>(
  load: () => Promise<V | null>,
): Promise<V> {
  let viewer: V | null;
  try {
    viewer = await load();
  } catch (error) {
    if (error instanceof DemoUnavailableError) redirect("/demo/unavailable");
    throw error;
  }
  if (!viewer) redirect("/login");
  return viewer;
}

/**
 * The viewer (user or demo), or a redirect to /login (or the "Demo unavailable" page).
 * For rendering pages: the session is read from its token, not re-verified (see above).
 */
export const requireUser = cache(() => requireViewer(getQuickViewer));

/**
 * For Server Actions that only read: the viewer (user or demo), or null when signed out, instead
 * of a redirect that would take an open form with it.
 */
export async function readableUser(): Promise<Viewer | null> {
  const viewer = await requireViewer(async () => (await getQuickViewer()) ?? SIGNED_OUT);
  return viewer === SIGNED_OUT ? null : viewer;
}

export type WritableResult =
  | ({ ok: true } & Viewer)
  | { ok: false; error: typeof DEMO_READONLY_MESSAGE | typeof SIGNED_OUT_MESSAGE };

/**
 * Like `requireUser`, but refuses the demo viewer with a friendly failure
 * (`{ ok: false, error }`, shaped like an `ActionResult`), and verifies the session with
 * the Auth server. Every Server Action calls this; the database refuses demo writes
 * regardless (restrictive RLS).
 */
export async function requireWritableUser({
  redirectIfSignedOut = true,
}: {
  /** False for forms that must keep their text: answer `SIGNED_OUT_MESSAGE` instead of leaving. */
  redirectIfSignedOut?: boolean;
} = {}): Promise<WritableResult> {
  const viewer = redirectIfSignedOut
    ? await requireViewer(getViewer)
    : await requireViewer(async () => (await getViewer()) ?? SIGNED_OUT);
  if (viewer === SIGNED_OUT) return { ok: false, error: SIGNED_OUT_MESSAGE };
  if (viewer.kind === "demo") return { ok: false, error: DEMO_READONLY_MESSAGE };
  return { ok: true, ...viewer };
}
