"use client";

import { type ReactNode, useEffect, useRef, useState } from "react";
import { createGoogleNonce } from "@/lib/auth/google-nonce";

/** `hl=en`: the UI is English. Without it Google picks the language from the visitor's IP. */
const GSI_SRC = "https://accounts.google.com/gsi/client?hl=en";
/** Past this, Google's script counts as blocked (extension, network): the redirect button stays uncovered. */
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
 * "Continue with Google" through Google Identity Services, so Google's dialog names this
 * site, not the Supabase project: the ID token comes back here and `/auth/google` turns it
 * into a session. Looks like our own button: `button(covered)` is the redirect-flow button,
 * always shown (it works on its own before Google's script is ready, or if it never loads).
 * Once Google's button is ready it lies on top, invisible, and takes the click; `covered`
 * then takes the button out of the tab order and hands it the hover and focus look.
 */
export function GoogleButton({
  clientId,
  next,
  button,
  onPending,
  onError,
}: Handlers & { clientId: string; button: (covered: boolean) => ReactNode }) {
  const container = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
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
      setReady(true);
    })().catch(() => {
      // Google's script is blocked or failed: the redirect button stays, uncovered.
    });
    return () => {
      cancelled = true;
    };
  }, [clientId]);

  return (
    <div className="group relative">
      {button(ready)}
      <div
        ref={container}
        // Laid out (not `hidden`) from the start, so Google's button is measured at our
        // button's full width; clipped to it, so no click outside our button reaches Google.
        className={`absolute inset-0 flex items-center justify-center overflow-hidden opacity-0 ${ready ? "" : "pointer-events-none"}`}
      />
    </div>
  );
}
