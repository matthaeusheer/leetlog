"use client";

import { lazy, Suspense } from "react";
import { cn } from "@/lib/cn";
import { Textarea } from "./input";

export type CodeEditorProps = {
  value: string;
  onChange?: (value: string) => void;
  /** A value from the language registry (`src/lib/code-languages.ts`). */
  language: string;
  readOnly?: boolean;
  placeholder?: string;
  className?: string;
  "aria-label"?: string;
};

/** The box: the code block's surface, the field's border and focus. */
export const codeEditorBoxClass = cn(
  "block overflow-hidden rounded-control border border-line bg-surface font-mono text-16 sm:text-13",
  "transition-colors duration-150 ease-out hover:border-line-strong",
  "focus-within:border-accent focus-within:hover:border-accent",
);

/** Same box, same lines, until the editor is ready: no jump when it swaps in. */
export function CodeEditorFallback({
  value,
  placeholder,
  className,
}: Pick<CodeEditorProps, "value" | "placeholder" | "className">) {
  return (
    <pre
      aria-busy
      className={cn(
        codeEditorBoxClass,
        "max-h-code-max min-h-code-min overflow-auto px-3 py-2 leading-5",
        className,
      )}
    >
      {value || <span className="text-fg-faint">{placeholder}</span>}
    </pre>
  );
}

/** Plain text, if the editor's chunk cannot load (offline, a deploy removed it). */
export function CodeTextarea({
  value,
  onChange,
  readOnly,
  placeholder,
  className,
  "aria-label": label,
}: CodeEditorProps) {
  return (
    <Textarea
      mono
      tabIndents={!readOnly}
      wrap="off"
      aria-label={label}
      readOnly={readOnly}
      placeholder={placeholder}
      className={cn("max-h-code-max min-h-code-min field-sizing-content bg-surface", className)}
      value={value}
      onChange={(event) => onChange?.(event.target.value)}
    />
  );
}

// CodeMirror is its own chunk, fetched once an editor mounts.
const Live = lazy(() => import("./code-editor-live").catch(() => ({ default: CodeTextarea })));

/**
 * A code editor: highlighting in the code block's colors, Tab / Shift-Tab indent, Enter keeps
 * (and after `:` adds) the indent, brackets close and match. Esc, then Tab, moves on; a second
 * Esc reaches the host (closes the Editor).
 */
export function CodeEditor(props: CodeEditorProps) {
  return (
    <Suspense fallback={<CodeEditorFallback {...props} />}>
      <Live {...props} />
    </Suspense>
  );
}
