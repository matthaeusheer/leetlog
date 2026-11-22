"use client";

import { useEffect } from "react";
import { captureError } from "@/lib/telemetry";

/**
 * Last resort: the root layout itself failed. It replaces the whole document
 * and gets no global CSS or fonts, so it is self-contained: inline styles,
 * system fonts, colour scheme from the OS.
 */
const css = `
  :root { color-scheme: light dark; --bg: #fcfcfc; --fg: #202020; --muted: #646464; }
  @media (prefers-color-scheme: dark) { :root { --bg: #111111; --fg: #eeeeee; --muted: #b4b4b4; } }
  body { margin: 0; background: var(--bg); color: var(--fg);
    font-family: ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif; }
  main { max-width: 28rem; min-height: 100vh; margin: 0 auto; padding: 0 1rem; box-sizing: border-box;
    display: flex; flex-direction: column; justify-content: center; gap: 1rem; align-items: flex-start; }
  h1 { margin: 0; font-size: 1.25rem; letter-spacing: -0.01em; }
  p { margin: 0; font-size: 0.875rem; color: var(--muted); }
  button, a.link { font: inherit; font-size: 0.875rem; cursor: pointer; border-radius: 6px; padding: 0.4rem 0.8rem; }
  button { background: var(--fg); color: var(--bg); border: 0; }
  a.link { color: var(--muted); text-decoration: none; }
  .row { display: flex; gap: 0.5rem; align-items: center; }
`;

export default function GlobalError({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  useEffect(() => {
    void captureError(error, { source: "global", digest: error.digest });
  }, [error]);

  return (
    <html lang="en">
      <head>
        <title>Something went wrong · LeetLog</title>
        <style>{css}</style>
      </head>
      <body>
        <main>
          <svg viewBox="0 0 16 16" width="24" height="24" aria-hidden="true">
            <rect x="1" y="1" width="14" height="14" rx="3" fill="currentColor" />
            <path d="M5 4.5v7h6" stroke="var(--bg)" strokeWidth="1.75" fill="none" />
          </svg>
          <h1>Something went wrong</h1>
          <p>LeetLog hit an unexpected error. Your data is safe. Try again in a moment.</p>
          <div className="row">
            <button type="button" onClick={() => retry()}>
              Try again
            </button>
            {/* A plain anchor: the router may be what broke. */}
            <a className="link" href="/home">
              Go to home
            </a>
          </div>
          {error.digest ? <p>Reference: {error.digest}</p> : null}
        </main>
      </body>
    </html>
  );
}
