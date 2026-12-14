"use client";

import { useRouter } from "next/navigation";
import { type ReactNode, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { safeNext as toSafeNext } from "@/lib/auth/safe-next";
import { DEV_PASSWORD, DEV_PERSONAS } from "@/lib/dev-personas";
import { track } from "@/lib/telemetry";
import { GoogleButton } from "./google-button";

/**
 * The browser Supabase client is about 70 kB gzipped and only needed once someone signs in, so it
 * loads on first use (or when the pointer reaches a button) instead of with the page.
 */
const loadSupabase = () => import("@/lib/supabase/client").then((module) => module.createClient());

/**
 * The Google button and its error, then `children` (the mode switch link), then the dev login if enabled.
 * With `googleClientId`, the same button signs in through Google's (invisible, on top), whose dialog names this site; without it, or when
 * Google's script is blocked, the redirect flow (its dialog names the Supabase project).
 */
export function LoginForm({
  next,
  devLogin,
  googleClientId,
  children,
}: {
  next?: string;
  devLogin: boolean;
  googleClientId?: string;
  children?: ReactNode;
}) {
  const router = useRouter();
  const [pending, setPending] = useState<"google" | "dev" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const safeNext = toSafeNext(next);

  function failedToLoad() {
    setError("Could not load the login. Check your connection and try again.");
    setPending(null);
  }

  async function signInWithGoogle() {
    setPending("google");
    setError(null);
    const supabase = await loadSupabase().catch(() => null);
    if (!supabase) return failedToLoad();
    const redirectTo = `${window.location.origin}/auth/callback?next=${encodeURIComponent(safeNext)}`;
    const { error: oauthError } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo },
    });
    if (oauthError) {
      setError(oauthError.message);
      setPending(null);
    }
  }

  async function signInWithPassword(email: string, password: string) {
    setPending("dev");
    setError(null);
    const supabase = await loadSupabase().catch(() => null);
    if (!supabase) return failedToLoad();
    const { error: signInError } = await supabase.auth.signInWithPassword({ email, password });
    if (signInError) {
      setError(signInError.message);
      setPending(null);
      return;
    }
    // A beacon: it survives the navigation below and never delays it. Personas (@leetlog.test)
    // are Seeded accounts, which business numbers leave out, so their sign-ins are not Logins.
    if (!email.trim().toLowerCase().endsWith("@leetlog.test")) {
      void track("login", { method: "password" });
    }
    router.replace(safeNext);
    router.refresh();
  }

  /** The redirect-flow button; `covered`: Google's invisible button lies on top (GoogleButton). */
  const redirectButton = (covered = false) => (
    <Button
      variant="primary"
      className={
        covered
          ? "w-full group-hover:bg-inverse-hover group-focus-within:outline-2 group-focus-within:outline-accent group-focus-within:outline-offset-1"
          : "w-full"
      }
      // Covered, Google's button is the one that is focused and read out.
      tabIndex={covered ? -1 : undefined}
      aria-hidden={covered || undefined}
      onClick={signInWithGoogle}
      onPointerEnter={() => void loadSupabase().catch(() => {})}
      onFocus={() => void loadSupabase().catch(() => {})}
      disabled={pending !== null}
    >
      <GoogleMark />
      {pending === "google" ? "Logging in…" : "Continue with Google"}
    </Button>
  );

  return (
    <div className="flex flex-col gap-6">
      {googleClientId ? (
        <GoogleButton
          clientId={googleClientId}
          next={safeNext}
          button={redirectButton}
          onPending={() => {
            setPending("google");
            setError(null);
          }}
          onError={(message) => {
            setError(message);
            setPending(null);
          }}
        />
      ) : (
        redirectButton()
      )}

      {error ? (
        <p role="alert" className="text-13 text-danger">
          {error}
        </p>
      ) : null}

      {children}

      {devLogin ? (
        <form
          action={(formData) =>
            signInWithPassword(String(formData.get("email")), String(formData.get("password")))
          }
          className="flex flex-col gap-3 border-line border-t pt-6"
        >
          <p className="font-medium text-12 text-fg-muted">Dev login (local stack only)</p>
          <div className="flex flex-col gap-2">
            {DEV_PERSONAS.map((persona) => (
              <Button
                key={persona.email}
                type="button"
                data-persona={persona.email}
                disabled={pending !== null}
                className="h-auto min-h-8 w-full justify-between whitespace-normal py-2 text-left"
                onClick={() => signInWithPassword(persona.email, DEV_PASSWORD)}
              >
                <span className="whitespace-nowrap">{persona.name}</span>
                <span className="whitespace-nowrap text-12 text-fg-muted">
                  {persona.plan} · {persona.problems} problems
                </span>
              </Button>
            ))}
          </div>
          <div className="flex flex-col gap-1">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              name="email"
              type="email"
              defaultValue={DEV_PERSONAS[0].email}
              required
            />
          </div>
          <div className="flex flex-col gap-1">
            <Label htmlFor="password">Password</Label>
            <Input id="password" name="password" type="password" required />
          </div>
          <Button type="submit" disabled={pending !== null}>
            {pending === "dev" ? "Logging in…" : "Log in"}
          </Button>
        </form>
      ) : null}
    </div>
  );
}

function GoogleMark() {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true">
      <path
        fill="currentColor"
        d="M15.68 8.18c0-.57-.05-1.11-.15-1.64H8v3.1h4.3a3.68 3.68 0 0 1-1.6 2.41v2h2.58c1.51-1.39 2.4-3.44 2.4-5.87ZM8 16c2.16 0 3.97-.72 5.29-1.94l-2.58-2c-.72.48-1.63.76-2.71.76-2.08 0-3.85-1.4-4.48-3.3H.86v2.07A8 8 0 0 0 8 16Zm-4.48-6.48a4.8 4.8 0 0 1 0-3.04V4.41H.86a8 8 0 0 0 0 7.18l2.66-2.07ZM8 3.18c1.17 0 2.23.4 3.06 1.2l2.29-2.3A7.7 7.7 0 0 0 8 0 8 8 0 0 0 .86 4.41l2.66 2.07C4.15 4.58 5.92 3.18 8 3.18Z"
      />
    </svg>
  );
}
