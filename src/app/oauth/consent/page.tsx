import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Wordmark } from "@/components/shell/wordmark";
import { isAuthorizationId } from "@/features/agents/authorization-id";
import { ConsentButtons } from "@/features/agents/consent-buttons";
import { GlowMark } from "@/features/landing/glow-mark";
import { LandingContainer } from "@/features/landing/landing-container";
import { judgeRedirect, KNOWN_CLIENT_HOSTS, type RedirectVerdict } from "@/lib/mcp/redirect-policy";
import { getViewer } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Connect an agent",
  robots: { index: false, follow: false },
};

type SearchParams = Promise<{ authorization_id?: string | string[] }>;

/**
 * An Agent asks for the signed-in user's log (ADR 0019). Signed out, the proxy sends the visitor
 * to log in and back; the Demo never connects. Dark like the login page it follows.
 */
export default async function ConsentPage({ searchParams }: { searchParams: SearchParams }) {
  const raw = (await searchParams).authorization_id;
  const authorizationId = typeof raw === "string" && isAuthorizationId(raw) ? raw : null;
  const viewer = await getViewer();
  if (viewer?.kind !== "user") {
    const next = authorizationId ? `/oauth/consent?authorization_id=${authorizationId}` : "/";
    redirect(`/login?next=${encodeURIComponent(next)}`);
  }

  const { data, error } = authorizationId
    ? await viewer.supabase.auth.oauth.getAuthorizationDetails(authorizationId)
    : { data: null, error: true };
  // Allowed before: Supabase hands back the callback at once, if it still passes the policy.
  if (data && "redirect_url" in data && !("authorization_id" in data)) {
    if (judgeRedirect(data.redirect_url).ok) redirect(data.redirect_url);
  }
  const details = !error && data && "client" in data ? data : null;
  // Anyone can register a client under any name: where the code goes is what can be trusted.
  const verdict: RedirectVerdict | null = details
    ? judgeRedirect(details.redirect_uri)
    : data && "redirect_url" in data
      ? judgeRedirect(data.redirect_url)
      : null;
  const refused = verdict !== null && !verdict.ok;

  return (
    <div
      data-surface="marketing"
      className="dark flex min-h-screen-safe flex-col overflow-x-clip bg-gray-1 text-gray-12"
    >
      <header>
        <LandingContainer className="flex h-16 items-center">
          <Link
            href="/"
            className="flex items-center gap-2 font-semibold text-16 text-gray-12 tracking-tight"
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
              {refused
                ? "Not allowed"
                : details
                  ? `Connect ${details.client.name || "this agent"}?`
                  : "Request expired"}
            </h1>
          </div>
          {refused ? (
            <p className="text-center text-14 text-gray-11">
              This app wants your sign-in sent to{" "}
              <span className="text-gray-12">{verdict.host ?? "an unknown address"}</span>. LeetLog
              sends sign-ins only to apps on your computer and to{" "}
              {[...new Set(Object.values(KNOWN_CLIENT_HOSTS))].join(", ")}.
            </p>
          ) : details && authorizationId && verdict?.ok ? (
            <>
              <p className="text-center text-14 text-gray-11">
                It can read, add, change and delete your Problems, Attempts, templates, patterns and
                links as <span className="text-gray-12">{viewer.user.email}</span>. Your sign-in
                goes back to{" "}
                <span className="text-gray-12">
                  {verdict.kind === "known" ? `${verdict.label} (${verdict.host})` : verdict.label}
                </span>
                .
              </p>
              <ConsentButtons authorizationId={authorizationId} />
            </>
          ) : (
            <p className="text-center text-14 text-gray-11">
              Start the connection again from your agent.
            </p>
          )}
        </div>
      </main>
    </div>
  );
}
