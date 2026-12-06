"use client";

import { Check, Copy } from "lucide-react";
import { Fragment, useEffect, useRef, useState } from "react";
import type { HighlighterCore } from "shiki/core";
import { cn } from "@/lib/cn";

let highlighterPromise: Promise<HighlighterCore> | null = null;
/** Set once loaded: a block mounted after that is highlighted from its first frame. */
let loadedHighlighter: HighlighterCore | null = null;

const LANGS = ["python", "typescript", "javascript", "bash", "sql", "json", "java", "cpp", "go"];
/** Shiki's own plain grammar: nothing to load. */
const PLAIN = "text";

function getHighlighter() {
  highlighterPromise ??= (async () => {
    const [{ createHighlighterCore }, { createJavaScriptRegexEngine }] = await Promise.all([
      import("shiki/core"),
      import("shiki/engine/javascript"),
    ]);
    const highlighter = await createHighlighterCore({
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
    loadedHighlighter = highlighter;
    return highlighter;
  })();
  return highlighterPromise;
}

/** Loads the highlighter ahead, so code shown once it is ready never flashes plain. */
export function preloadHighlighter(): Promise<unknown> {
  return getHighlighter();
}

function highlight(highlighter: HighlighterCore, code: string, language: string): string {
  const lang = language === PLAIN || LANGS.includes(language) ? language : "python";
  return highlighter.codeToHtml(code, {
    lang,
    themes: { light: "github-light-high-contrast", dark: "github-dark-high-contrast" },
    defaultColor: "light",
  });
}

/**
 * Shiki-highlighted code (dual light/dark theme) with a copy button. `language`: a grammar, or
 * `text` for none. `lineNumbers`: numbered in a gutter that selecting and copying leave out.
 */
export function CodeBlock({
  code,
  language = "python",
  title,
  lineNumbers = false,
  className,
}: {
  code: string;
  language?: string;
  title?: string;
  lineNumbers?: boolean;
  className?: string;
}) {
  const [html, setHtml] = useState<string | null>(() =>
    loadedHighlighter ? highlight(loadedHighlighter, code, language) : null,
  );
  const [copied, setCopied] = useState(false);
  // What `html` shows, so a block highlighted at its first frame is not highlighted twice.
  const shown = useRef(html === null ? null : `${language}\n${code}`);

  useEffect(() => {
    const key = `${language}\n${code}`;
    if (shown.current === key) return;
    let cancelled = false;
    getHighlighter().then((highlighter) => {
      if (cancelled) return;
      shown.current = key;
      setHtml(highlight(highlighter, code, language));
    });
    return () => {
      cancelled = true;
    };
  }, [code, language]);

  const lines = code.split("\n");
  const body = cn("code-block overflow-x-auto font-mono text-13", lineNumbers && "line-numbers");
  // The gutter is as wide as the last line's number.
  const gutter = lineNumbers
    ? ({ "--gutter": `${String(lines.length).length}ch` } as React.CSSProperties)
    : undefined;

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
          className={body}
          style={gutter}
          // biome-ignore lint/security/noDangerouslySetInnerHtml: Shiki output is escaped HTML
          dangerouslySetInnerHTML={{ __html: html }}
        />
      ) : (
        <pre className={body} style={gutter}>
          <code>
            {/* Lines as Shiki writes them, so the numbers already stand where they stay. */}
            {lines.map((line, index) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: a line has no identity but its place
              <Fragment key={index}>
                {index > 0 ? "\n" : null}
                <span className="line">{line}</span>
              </Fragment>
            ))}
          </code>
        </pre>
      )}
    </figure>
  );
}
