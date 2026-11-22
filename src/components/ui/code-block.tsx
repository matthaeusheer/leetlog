"use client";

import { Check, Copy } from "lucide-react";
import { useEffect, useState } from "react";
import type { HighlighterCore } from "shiki/core";
import { cn } from "@/lib/cn";

let highlighterPromise: Promise<HighlighterCore> | null = null;

const LANGS = ["python", "typescript", "javascript", "bash", "sql", "json", "java", "cpp", "go"];

function getHighlighter() {
  highlighterPromise ??= (async () => {
    const [{ createHighlighterCore }, { createJavaScriptRegexEngine }] = await Promise.all([
      import("shiki/core"),
      import("shiki/engine/javascript"),
    ]);
    return createHighlighterCore({
      themes: [
        import("shiki/themes/github-light-high-contrast.mjs"),
        import("shiki/themes/github-dark-high-contrast.mjs"),
      ],
      langs: [
        import("shiki/langs/python.mjs"),
        import("shiki/langs/typescript.mjs"),
        import("shiki/langs/javascript.mjs"),
        import("shiki/langs/bash.mjs"),
        import("shiki/langs/sql.mjs"),
        import("shiki/langs/json.mjs"),
        import("shiki/langs/java.mjs"),
        import("shiki/langs/cpp.mjs"),
        import("shiki/langs/go.mjs"),
      ],
      engine: createJavaScriptRegexEngine(),
    });
  })();
  return highlighterPromise;
}

/** Shiki-highlighted code (dual light/dark theme) with a copy button. */
export function CodeBlock({
  code,
  language = "python",
  title,
  className,
}: {
  code: string;
  language?: string;
  title?: string;
  className?: string;
}) {
  const [html, setHtml] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const lang = LANGS.includes(language) ? language : "python";
    getHighlighter().then((highlighter) => {
      if (cancelled) return;
      setHtml(
        highlighter.codeToHtml(code, {
          lang,
          themes: { light: "github-light-high-contrast", dark: "github-dark-high-contrast" },
          defaultColor: "light",
        }),
      );
    });
    return () => {
      cancelled = true;
    };
  }, [code, language]);

  return (
    <figure
      className={cn("overflow-hidden rounded-card border border-gray-6 bg-gray-2", className)}
    >
      <figcaption className="flex h-8 items-center justify-between gap-2 border-gray-6 border-b pr-1 pl-3">
        <span className="truncate font-medium text-12 text-gray-11">{title ?? language}</span>
        <button
          type="button"
          onClick={async () => {
            await navigator.clipboard.writeText(code);
            setCopied(true);
            setTimeout(() => setCopied(false), 1200);
          }}
          className="inline-flex h-6 items-center gap-1 rounded-control px-2 text-12 text-gray-11 hover:bg-gray-4 hover:text-gray-12"
          aria-label={copied ? "Copied" : "Copy code"}
        >
          {copied ? (
            <Check className="size-4" strokeWidth={1.5} />
          ) : (
            <Copy className="size-4" strokeWidth={1.5} />
          )}
          {copied ? "Copied" : "Copy"}
        </button>
      </figcaption>
      {html ? (
        <div
          className="code-block overflow-x-auto font-mono text-13"
          // biome-ignore lint/security/noDangerouslySetInnerHtml: Shiki output is escaped HTML
          dangerouslySetInnerHTML={{ __html: html }}
        />
      ) : (
        <pre className="code-block overflow-x-auto font-mono text-13">
          <code>{code}</code>
        </pre>
      )}
    </figure>
  );
}
