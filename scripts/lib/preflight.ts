/**
 * Pure launch checks (no process state, no real network): see scripts/launch-preflight.ts.
 * Results carry variable NAMES and verdicts only. Never put a variable's value in a message.
 */

export type Level = "pass" | "warn" | "fail";
export type Result = { id: string; level: Level; message: string };
export type Target = "production" | "test";
type Env = Record<string, string | undefined>;

const result = (id: string, level: Level, message: string): Result => ({ id, level, message });

const REQUIRED = [
  "NEXT_PUBLIC_SUPABASE_URL",
  "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
  "SUPABASE_SECRET_KEY",
  "STRIPE_SECRET_KEY",
  "STRIPE_WEBHOOK_SECRET",
  "STRIPE_PRICE_PRO",
  "STRIPE_PRICE_LIFETIME",
  "NEXT_PUBLIC_SITE_URL",
] as const;

/** Forbidden on Production only: the Test environment keeps the dev sign-in form. */
const FORBIDDEN_ON_PRODUCTION = ["NEXT_PUBLIC_DEV_LOGIN"];
const SECRET_LOOKING = /SECRET|SERVICE_ROLE|PRIVATE/;
const LOCAL_HOST = /^(localhost|127(\.\d+){3}|0\.0\.0\.0|\[::1\])$/;

function prefixCheck(env: Env, name: string, prefixes: string[], hint: string): Result {
  const value = env[name] ?? "";
  if (!value) return result(`format:${name}`, "pass", `${name} not set (reported above)`);
  return prefixes.some((p) => value.startsWith(p))
    ? result(`format:${name}`, "pass", `${name} has the expected format`)
    : result(`format:${name}`, "fail", `${name} has the wrong format: ${hint}`);
}

function checkSiteUrl(raw: string | undefined, target: Target): Result {
  if (!raw) return result("site-url", "pass", "NEXT_PUBLIC_SITE_URL not set (reported above)");
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return result("site-url", "fail", "NEXT_PUBLIC_SITE_URL is not a valid URL");
  }
  if (url.protocol !== "https:") {
    return result("site-url", "fail", "NEXT_PUBLIC_SITE_URL must be https");
  }
  if (url.pathname !== "/" || url.search || url.hash || raw.endsWith("/")) {
    return result(
      "site-url",
      "fail",
      "NEXT_PUBLIC_SITE_URL must be the bare origin, e.g. https://leetlog.dev",
    );
  }
  if (LOCAL_HOST.test(url.hostname)) {
    return result("site-url", "fail", "NEXT_PUBLIC_SITE_URL points at localhost");
  }
  if (target === "production" && url.hostname.endsWith(".vercel.app")) {
    return result(
      "site-url",
      "fail",
      "NEXT_PUBLIC_SITE_URL is a vercel.app address; use the real domain",
    );
  }
  if (url.hostname.startsWith("www.")) {
    return result(
      "site-url",
      "warn",
      "NEXT_PUBLIC_SITE_URL uses www; make sure the apex redirects to it",
    );
  }
  return result("site-url", "pass", "NEXT_PUBLIC_SITE_URL is an https origin");
}

/** The persona switcher's two server-only variables (docs/security/secrets.md). */
/**
 * Without it /login falls back to the redirect flow, whose Google dialog says
 * "Sign in to <ref>.supabase.co". Fine on Test, a warning on Production.
 */
function checkGoogleClientId(raw: string | undefined, target: Target): Result {
  const id = "google-client-id";
  if (!raw) {
    return target === "production"
      ? result(
          id,
          "warn",
          "NEXT_PUBLIC_GOOGLE_CLIENT_ID not set: Google's sign-in dialog names the Supabase project instead of the site",
        )
      : result(
          id,
          "pass",
          "NEXT_PUBLIC_GOOGLE_CLIENT_ID not set: Google sign-in uses the redirect flow",
        );
  }
  return raw.endsWith(".apps.googleusercontent.com")
    ? result(id, "pass", "NEXT_PUBLIC_GOOGLE_CLIENT_ID has the expected format")
    : result(
        id,
        "fail",
        "NEXT_PUBLIC_GOOGLE_CLIENT_ID has the wrong format: expected ...apps.googleusercontent.com (the client id, never the secret)",
      );
}

function checkPersonaSwitcher(env: Env): Result[] {
  const out: Result[] = [];
  for (const name of ["PERSONA_PASSWORD", "ADMIN_EMAILS"]) {
    if (env[`NEXT_PUBLIC_${name}`] !== undefined) {
      out.push(
        result(
          `public-persona:NEXT_PUBLIC_${name}`,
          "fail",
          `NEXT_PUBLIC_${name} must not exist: ${name} is server-only`,
        ),
      );
    }
  }
  if (env.ADMIN_EMAILS?.trim() && !env.PERSONA_PASSWORD) {
    out.push(
      result(
        "persona-switcher",
        "fail",
        "ADMIN_EMAILS is set but PERSONA_PASSWORD is missing: the persona switcher cannot sign in",
      ),
    );
  }
  return out;
}

export function checkEnv(env: Env, target: Target): Result[] {
  const out: Result[] = [];
  for (const name of REQUIRED) {
    out.push(
      env[name]
        ? result(`env:${name}`, "pass", `${name} is set`)
        : result(`env:${name}`, "fail", `${name} is missing`),
    );
  }
  for (const name of FORBIDDEN_ON_PRODUCTION) {
    if (target === "production" && env[name] !== undefined) {
      out.push(
        result(
          `forbidden:${name}`,
          "fail",
          `${name} must not exist in production, even with another value (it controls the dev sign-in form)`,
        ),
      );
    }
  }
  for (const name of Object.keys(env)) {
    if (name.startsWith("NEXT_PUBLIC_") && SECRET_LOOKING.test(name)) {
      out.push(
        result(
          `public-secret:${name}`,
          "fail",
          `${name} is public (NEXT_PUBLIC_) but its name looks like a secret`,
        ),
      );
    }
  }

  const supabaseUrl = env.NEXT_PUBLIC_SUPABASE_URL ?? "";
  if (supabaseUrl) {
    let ok = false;
    try {
      const u = new URL(supabaseUrl);
      ok = u.protocol === "https:" && !LOCAL_HOST.test(u.hostname);
    } catch {
      ok = false;
    }
    out.push(
      ok
        ? result(
            "format:NEXT_PUBLIC_SUPABASE_URL",
            "pass",
            "NEXT_PUBLIC_SUPABASE_URL is a remote https URL",
          )
        : result(
            "format:NEXT_PUBLIC_SUPABASE_URL",
            "fail",
            "NEXT_PUBLIC_SUPABASE_URL must be the https URL of a hosted project, not local",
          ),
    );
  }
  out.push(
    prefixCheck(
      env,
      "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
      ["sb_publishable_"],
      "expected sb_publishable_...",
    ),
  );
  out.push(prefixCheck(env, "SUPABASE_SECRET_KEY", ["sb_secret_"], "expected sb_secret_..."));
  out.push(
    target === "production"
      ? prefixCheck(
          env,
          "STRIPE_SECRET_KEY",
          ["sk_live_", "rk_live_"],
          "production needs a LIVE key (sk_live_...)",
        )
      : prefixCheck(
          env,
          "STRIPE_SECRET_KEY",
          ["sk_test_", "sk_live_", "rk_test_", "rk_live_"],
          "expected sk_test_... or sk_live_...",
        ),
  );
  out.push(prefixCheck(env, "STRIPE_WEBHOOK_SECRET", ["whsec_"], "expected whsec_..."));
  out.push(prefixCheck(env, "STRIPE_PRICE_PRO", ["price_"], "expected price_..."));
  out.push(prefixCheck(env, "STRIPE_PRICE_LIFETIME", ["price_"], "expected price_..."));
  if (env.STRIPE_PRICE_PRO && env.STRIPE_PRICE_PRO === env.STRIPE_PRICE_LIFETIME) {
    out.push(
      result(
        "prices-differ",
        "fail",
        "STRIPE_PRICE_PRO and STRIPE_PRICE_LIFETIME are the same price",
      ),
    );
  }
  out.push(checkSiteUrl(env.NEXT_PUBLIC_SITE_URL, target));
  out.push(checkGoogleClientId(env.NEXT_PUBLIC_GOOGLE_CLIENT_ID, target));
  out.push(
    env.ALLOWED_EMAILS?.trim()
      ? result(
          "allowlist",
          "warn",
          "ALLOWED_EMAILS is set: sign-ups are restricted to that list (fine for the Test environment, not for an open launch)",
        )
      : result("allowlist", "pass", "ALLOWED_EMAILS is empty: anyone can sign in"),
  );
  out.push(...checkPersonaSwitcher(env));
  return out.filter((r) => !r.message.endsWith("(reported above)"));
}

/** Source-text heuristic: the invented testimonials carry a "PLACEHOLDERS" header comment. */
export function checkTestimonials(source: string | null): Result[] {
  if (source === null) {
    return [
      result(
        "testimonials",
        "warn",
        "testimonials-data.ts not found; run from the repo root or pass --repo",
      ),
    ];
  }
  return /PLACEHOLDERS/.test(source)
    ? [
        result(
          "testimonials",
          "fail",
          "LAUNCH BLOCKER: testimonials-data.ts still has the PLACEHOLDERS marker (invented testimonials)",
        ),
      ]
    : [result("testimonials", "pass", "testimonials-data.ts has no PLACEHOLDERS marker")];
}

type Res = {
  status: number;
  headers: { get(name: string): string | null };
  text?: () => Promise<string>;
};
export type Fetch = (
  url: string,
  init?: {
    method?: string;
    redirect?: "manual";
    signal?: AbortSignal;
    headers?: Record<string, string>;
  },
) => Promise<Res>;

/** HTTP-only smoke test of a deployed site: no login, no cookies, no state-changing request. */
export async function checkRemote(
  siteUrl: string,
  opts: {
    fetch: Fetch;
    demo?: "on" | "off";
    /** Vercel Authentication protection bypass; sent only to the site's own host. */
    bypassSecret?: string;
    /** Check that the other of www/apex redirects here (default true). */
    wwwRedirect?: boolean;
    /** Whether /login must show the Test ribbon (`on` on Test, `off` on Production). */
    envRibbon?: "on" | "off";
  },
): Promise<Result[]> {
  const site = new URL(siteUrl);
  const origin = site.origin;
  const call = async (url: string, method = "GET"): Promise<Res | Error> => {
    const own = new URL(url).hostname === site.hostname;
    try {
      return await opts.fetch(url, {
        method,
        redirect: "manual",
        signal: AbortSignal.timeout(10_000),
        ...(opts.bypassSecret && own
          ? { headers: { "x-vercel-protection-bypass": opts.bypassSecret } }
          : {}),
      });
    } catch (e) {
      return e instanceof Error ? e : new Error(String(e));
    }
  };
  const out: Result[] = [];
  const add = (
    id: string,
    ok: boolean,
    good: string,
    bad: string,
    res: Res | Error,
    level: Level = "fail",
  ) => {
    if (res instanceof Error) {
      out.push(result(`remote:${id}`, level, `${bad} (request failed: ${res.message})`));
    } else {
      out.push(
        result(`remote:${id}`, ok ? "pass" : level, ok ? good : `${bad} (got ${res.status})`),
      );
    }
  };
  const is = (res: Res | Error, status: number) => !(res instanceof Error) && res.status === status;
  const redirectsTo = (res: Res | Error, ...prefixes: string[]) =>
    !(res instanceof Error) &&
    res.status >= 300 &&
    res.status < 400 &&
    prefixes.some((p) => (res.headers.get("location") ?? "").startsWith(p));

  const pages = [
    ["home", "/home"],
    ["login", "/login"],
    ["robots", "/robots.txt"],
    ["sitemap", "/sitemap.xml"],
  ] as const;
  for (const [id, path] of pages) {
    const res = await call(`${origin}${path}`);
    add(id, is(res, 200), `${path} answers 200`, `${path} should answer 200`, res);
  }
  if (opts.envRibbon) {
    // The ribbon is server-rendered into every page (src/components/shell/env-ribbon.tsx).
    const on = opts.envRibbon === "on";
    const [good, bad] = on
      ? ["/login shows the Test ribbon", "/login should show the Test ribbon"]
      : ["/login has no Test ribbon", "/login must not show the Test ribbon"];
    const res = await call(`${origin}/login`);
    let body: string | Error;
    try {
      body = res instanceof Error ? res : res.text ? await res.text() : new Error("no body");
    } catch (e) {
      body = e instanceof Error ? e : new Error(String(e));
    }
    if (body instanceof Error || (!(res instanceof Error) && res.status !== 200)) {
      add("env-ribbon", false, good, bad, body instanceof Error ? body : res);
    } else {
      const shown = body.includes("data-env-ribbon");
      out.push(
        result("remote:env-ribbon", shown === on ? "pass" : "fail", shown === on ? good : bad),
      );
    }
  }

  const guarded = [
    ["account-guard", "/account"],
    ["checkout-guard", "/checkout?plan=pro"],
  ] as const;
  for (const [id, path] of guarded) {
    const res = await call(`${origin}${path}`);
    add(
      id,
      redirectsTo(res, "/login", `${origin}/login`),
      `${path} sends signed-out visitors to /login`,
      `${path} should redirect to /login`,
      res,
    );
  }
  const hook = await call(`${origin}/api/stripe/webhook`, "POST");
  add(
    "webhook",
    is(hook, 400),
    "webhook rejects unsigned requests (400)",
    "webhook should answer 400 to an unsigned POST",
    hook,
  );

  const http = await call(`http://${site.host}/home`);
  add(
    "https-redirect",
    redirectsTo(http, `${origin}/`),
    "http redirects to https",
    "http should redirect to the https origin",
    http,
  );

  if (opts.wwwRedirect !== false) {
    const other = site.hostname.startsWith("www.")
      ? site.hostname.slice(4)
      : `www.${site.hostname}`;
    const alt = await call(`https://${other}/home`);
    add(
      "host-redirect",
      redirectsTo(alt, `${origin}/`),
      `${other} redirects to ${site.hostname}`,
      `${other} should redirect to ${site.hostname}`,
      alt,
      "warn",
    );
  }

  if (opts.demo) {
    // A live demo sets its cookie and redirects into the app (src/app/demo/route.ts).
    const demo = await call(`${origin}/demo`);
    const location = demo instanceof Error ? null : demo.headers.get("location");
    const live =
      !(demo instanceof Error) &&
      demo.status >= 300 &&
      demo.status < 400 &&
      (location === "/" || location === `${origin}/`);
    add(
      "demo",
      opts.demo === "on" ? live : !live,
      `/demo is ${opts.demo} as intended`,
      opts.demo === "on"
        ? "/demo should redirect into the app (demo is on)"
        : "/demo should not redirect into the app (demo is off)",
      demo,
    );
  }
  return out;
}
