/**
 * Security headers for every response (see docs/specs/security-hardening.md).
 * Pure so it is unit tested; `next.config.ts` applies it.
 */

export type HeaderOptions = {
  /** `NEXT_PUBLIC_SUPABASE_URL`: the browser client's REST, auth and realtime origin. */
  supabaseUrl?: string;
  production: boolean;
  /** `CSP_MODE=enforce`: send the policy as enforced instead of report-only. */
  enforce: boolean;
};

/** Google Identity Services (the "Sign in with Google" button on /login), per Google's CSP guide. */
const GSI = "https://accounts.google.com/gsi/";

const HOSTED_SUPABASE = ["https://*.supabase.co", "wss://*.supabase.co"];

function supabaseOrigins(raw: string | undefined): string[] {
  try {
    const url = new URL(raw ?? "");
    const secure = url.protocol === "https:";
    if (!secure && url.protocol !== "http:") return HOSTED_SUPABASE;
    return [url.origin, `${secure ? "wss" : "ws"}://${url.host}`];
  } catch {
    return HOSTED_SUPABASE;
  }
}

/**
 * Inline scripts stay allowed: Next's bootstrap scripts and our theme script
 * are inline, and a nonce would make every page dynamic. The policy still pins
 * where the page may connect, post forms, embed, and be embedded.
 * Stripe Checkout and the billing portal are plain redirects (no Stripe.js);
 * `form-action` lists them because Chrome applies it to redirects after a post.
 * Google Identity Services loads a script, styles and its button frame from `GSI`.
 */
export function buildCsp({ supabaseUrl, production }: Omit<HeaderOptions, "enforce">): string {
  const directives = [
    "default-src 'self'",
    `script-src 'self' 'unsafe-inline'${production ? "" : " 'unsafe-eval'"} ${GSI}client`,
    `style-src 'self' 'unsafe-inline' ${GSI}style`,
    `frame-src ${GSI}`,
    "img-src 'self' data: blob:",
    "font-src 'self'",
    "media-src 'self'",
    `connect-src 'self' ${supabaseOrigins(supabaseUrl).join(" ")} ${GSI}`,
    "form-action 'self' https://checkout.stripe.com https://billing.stripe.com",
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "object-src 'none'",
  ];
  return directives.join("; ");
}

export function securityHeaders(options: HeaderOptions): { key: string; value: string }[] {
  const headers = [
    {
      key: options.enforce ? "Content-Security-Policy" : "Content-Security-Policy-Report-Only",
      value: buildCsp(options),
    },
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "X-Frame-Options", value: "DENY" },
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    {
      key: "Permissions-Policy",
      value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()",
    },
  ];
  // Two years. No `preload`: that is a one-way door for every subdomain.
  if (options.production) {
    headers.push({
      key: "Strict-Transport-Security",
      value: "max-age=63072000; includeSubDomains",
    });
  }
  return headers;
}
