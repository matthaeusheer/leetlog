"use client";

import type * as React from "react";
import { lazy, Suspense } from "react";
import { cn } from "@/lib/cn";
import { fieldClass, Textarea } from "./input";
import { LazyMarkdown } from "./lazy-markdown";

export type MarkdownEditorProps = {
  /** Markdown in; `onChange` gets Markdown back (normalised, ADR 0015). */
  value: string;
  onChange?: (value: string) => void;
  readOnly?: boolean;
  required?: boolean;
  /** Characters of text (the live editor counts what shows, not the Markdown marks). */
  maxLength?: number;
  placeholder?: string;
  id?: string;
  autoFocus?: boolean;
  /** On the field box: height limits, e.g. `max-h-reflection-room`. */
  className?: string;
  /** Bubbles from the text: hosts read ⌘↵ here. */
  onKeyDown?: React.KeyboardEventHandler<HTMLElement>;
  "aria-label"?: string;
  "aria-labelledby"?: string;
};

/** The field look of `Textarea`; the box grows with the text and scrolls past its max height. */
export const markdownEditorBoxClass = cn(
  fieldClass,
  "block min-h-16 overflow-y-auto py-2 focus-within:border-accent focus-within:hover:border-accent",
);

/** The text as it will look, in the same box, until the editor is ready. */
export function MarkdownEditorFallback({
  value,
  placeholder,
  className,
}: Pick<MarkdownEditorProps, "value" | "placeholder" | "className">) {
  return (
    <div className={cn(markdownEditorBoxClass, className)} aria-busy>
      {value.trim() ? (
        <LazyMarkdown className="text-16 sm:text-14">{value}</LazyMarkdown>
      ) : (
        <span className="text-fg-faint">{placeholder}</span>
      )}
    </div>
  );
}

/** Plain Markdown text: for text the live editor cannot hold, or if its chunk fails to load. */
export function MarkdownTextarea({
  value,
  onChange,
  readOnly,
  required,
  maxLength,
  placeholder,
  id,
  autoFocus,
  className,
  onKeyDown,
  ...aria
}: MarkdownEditorProps) {
  return (
    <Textarea
      id={id}
      rows={4}
      className={cn("field-sizing-content min-h-16 resize-none overflow-y-auto", className)}
      value={value}
      readOnly={readOnly}
      aria-disabled={readOnly || undefined}
      required={required}
      maxLength={maxLength}
      placeholder={placeholder}
      autoFocus={autoFocus && !readOnly}
      onChange={(event) => onChange?.(event.target.value)}
      onKeyDown={onKeyDown}
      {...aria}
    />
  );
}

// Tiptap and ProseMirror are a big chunk: fetched only once a field mounts.
// A chunk that cannot load (offline, a deploy removed it) still leaves a field to type in.
const Live = lazy(() =>
  import("./markdown-editor-live").catch(() => ({ default: MarkdownTextarea })),
);

/**
 * One field that is both input and result: `**bold**` turns bold as typed, `* ` / `- ` starts a
 * bullet, Tab or two spaces nest it, Cmd+B / Cmd+I. Reads and writes Markdown.
 */
export function MarkdownEditor(props: MarkdownEditorProps) {
  return (
    <Suspense fallback={<MarkdownEditorFallback {...props} />}>
      <Live {...props} />
    </Suspense>
  );
}

/** Starts fetching the editor early, e.g. when the pointer nears a field that opens on click. */
export function preloadMarkdownEditor() {
  void import("./markdown-editor-live");
}
