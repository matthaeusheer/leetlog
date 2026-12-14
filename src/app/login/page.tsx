import type { Metadata } from "next";
import Link from "next/link";
import { Wordmark } from "@/components/shell/wordmark";
import { GlowMark } from "@/features/landing/glow-mark";
import { LandingContainer } from "@/features/landing/landing-container";
import { LoginForm } from "./login-form";
import { loginView, param } from "./login-view";

type SearchParams = Promise<Record<"error" | "next" | "mode", string | string[] | undefined>>;

export async function generateMetadata({
  searchParams,
}: {
  searchParams: SearchParams;
}): Promise<Metadata> {
  const { mode } = await searchParams;
  // Crawlable (robots.txt allows it) so the noindex is seen; kept out of the sitemap.
  return {
    title: param(mode) === "signup" ? "Sign up" : "Log in",
    robots: { index: false, follow: false },
  };
}

/**
 * Log in and sign up: one page, one Google button; `?mode=signup` only changes
 * the heading. Dark-only like the landing (`data-surface="marketing"`, see
 * LandingShell), with the lamp-lit mark above a centred form.
 */
export default async function LoginPage({ searchParams }: { searchParams: SearchParams }) {
  const raw = await searchParams;
  const [error, next, mode] = [param(raw.error), param(raw.next), param(raw.mode)];
  const view = loginView({ mode, error, next });

  return (
    <div
      data-surface="marketing"
      className="dark flex min-h-screen-safe flex-col overflow-x-clip bg-canvas text-fg"
    >
      <header>
        <LandingContainer className="flex h-16 items-center">
          <Link
            href="/home"
            className="flex items-center gap-2 font-semibold text-16 text-fg tracking-tight"
          >
            <Wordmark className="size-6" />
            LeetLog
          </Link>
        </LandingContainer>
      </header>

      <main className="isolate flex flex-1 flex-col items-center justify-center px-4 pb-16">
        <div className="flex w-full max-w-popover flex-col gap-8">
          <div className="flex flex-col items-center gap-12">
            <GlowMark className="size-login-mark" />
            <h1 className="text-balance text-center font-semibold text-32 tracking-tight">
              {view.heading}
            </h1>
          </div>

          {view.notice?.kind === "not_allowed" ? (
            <output className="flex flex-col gap-1 rounded-card border border-line bg-surface p-4">
              <p className="font-medium text-14 text-fg">This site is invite-only</p>
              <p className="text-13 text-fg-muted">
                Your account isn't on the invite list. Email{" "}
                <a
                  href="mailto:support@leetlog.dev"
                  className="text-accent-text underline underline-offset-2"
                >
                  support@leetlog.dev
                </a>{" "}
                to request access.
              </p>
            </output>
          ) : view.notice?.kind === "error" ? (
            <p
              role="alert"
              className="rounded-control bg-danger-subtle px-3 py-2 text-13 text-danger"
            >
              {view.notice.message}
            </p>
          ) : null}

          <LoginForm
            next={next}
            devLogin={process.env.NEXT_PUBLIC_DEV_LOGIN === "true"}
            googleClientId={process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID || undefined}
          >
            <p className="text-center text-13 text-fg-muted">
              {view.switchPrompt}{" "}
              <Link href={view.switchHref} className="text-fg underline underline-offset-2">
                {view.switchLabel}
              </Link>
            </p>
          </LoginForm>
        </div>
      </main>
    </div>
  );
}
