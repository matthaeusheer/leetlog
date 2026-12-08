"use client";

import { type ReactNode, useEffect, useRef, useState } from "react";
import { createGoogleNonce } from "@/lib/auth/google-nonce";

/** `hl=en`: the UI is English. Without it Google picks the language from the visitor's IP. */
const GSI_SRC = "https://accounts.google.com/gsi/client?hl=en";
/** Past this, Google's script counts as blocked (extension, network) and the redirect button shows. */
const LOAD_TIMEOUT_MS = 4000;
/** Google's button takes a width in px between these. */
const [MIN_WIDTH, MAX_WIDTH] = [200, 400];

type GoogleId = {
  initialize(config: {
    client_id: string;
    nonce: string;
    callback: (response: { credential?: string }) => void;
    ux_mode: "popup";
    context: "signin";
    use_fedcm_for_button: boolean;
    itp_support: boolean;
  }): void;
  renderButton(
    parent: HTMLElement,
    options: {
      type: "standard";
      theme: "outline";
      size: "medium";
      text: "continue_with";
      shape: "rectangular";
      logo_alignment: "center";
      width: number;
    },
  ): void;
};

declare global {
  interface Window {
    google?: { accounts?: { id?: GoogleId } };
  }
}

const NOT_LOADED = "Google Identity Services did not load";
let scriptLoad: Promise<GoogleId> | null = null;

/** Loads Google's script once per page; rejects if it fails or never arrives. */
function loadGoogleId(): Promise<GoogleId> {
  scriptLoad ??= new Promise<GoogleId>((resolve, reject) => {
    const ready = () => {
      const id = window.google?.accounts?.id;
      if (id) resolve(id);
      else reject(new Error(NOT_LOADED));
    };
    if (window.google?.accounts?.id) return ready();
    const script = document.createElement("script");
    script.src = GSI_SRC;
    script.async = true;
    script.onload = ready;
    script.onerror = () => reject(new Error(NOT_LOADED));
    document.head.append(script);
    setTimeout(() => reject(new Error("Google Identity Services timed out")), LOAD_TIMEOUT_MS);
  }).catch((error) => {
    scriptLoad = null; // a later visit may try again
    throw error;
  });
  return scriptLoad;
}

type Handlers = { next: string; onPending: () => void; onError: (message: string) => void };

/** Trades Google's ID token for a session (`/auth/google`), then loads where the user was going. */
async function signIn(credential: string, nonce: string, { next, onPending, onError }: Handlers) {
  onPending();
  try {
    const response = await fetch("/auth/google", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ credential, nonce, next }),
    });
    const body = (await response.json().catch(() => ({}))) as { redirect?: string };
    if (!response.ok || !body.redirect) throw new Error(`sign-in failed (${response.status})`);
    // A full load, so the server renders with the new session cookie.
    window.location.assign(body.redirect);
  } catch {
    onError("Could not log in with Google. Try again.");
  }
}

/**
 * Google's own "Continue with Google" button (Google Identity Services). Its dialog names
 * this site, not the Supabase project: the ID token comes back here and `/auth/google`
 * turns it into a session. Shows `fallback` (the redirect flow) if Google's script can't load.
 * The space is kept while it loads, and whichever button wins fades in, so nothing jumps.
 */
export function GoogleButton({
  clientId,
  next,
  fallback,
  onPending,
  onError,
}: Handlers & { clientId: string; fallback: ReactNode }) {
  const container = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<"loading" | "ready" | "fallback">("loading");
  // The latest handlers, so Google's callback (set once) never calls stale ones.
  const handlers = useRef<Handlers>({ next, onPending, onError });
  handlers.current = { next, onPending, onError };

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const [googleId, nonce] = await Promise.all([loadGoogleId(), createGoogleNonce()]);
      const parent = container.current;
      if (cancelled || !parent) return;
      googleId.initialize({
        client_id: clientId,
        nonce: nonce.hashed,
        ux_mode: "popup",
        context: "signin",
        use_fedcm_for_button: true,
        itp_support: true,
        callback: ({ credential }) => {
          if (credential) void signIn(credential, nonce.raw, handlers.current);
        },
      });
      googleId.renderButton(parent, {
        type: "standard",
        theme: "outline",
        size: "medium",
        text: "continue_with",
        shape: "rectangular",
        logo_alignment: "center",
        width: Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, Math.floor(parent.offsetWidth))),
      });
      setState("ready");
    })().catch(() => {
      if (!cancelled) setState("fallback");
    });
    return () => {
      cancelled = true;
    };
  }, [clientId]);

  if (state === "fallback") return <div className="animate-fade-in">{fallback}</div>;
  return (
    <div
      ref={container}
      className={
        state === "ready"
          ? "flex h-8 justify-center animate-fade-in [color-scheme:normal]"
          : "h-8 opacity-0"
      }
    />
  );
}
