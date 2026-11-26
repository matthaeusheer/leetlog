"use client";

import { useState } from "react";
import { useDemo } from "@/components/shell/demo";
import { Input, Label } from "@/components/ui/input";
import { type EditorProps, EditorSheet } from "@/features/knowledge/editor-sheet";
import { MarkdownField } from "@/features/knowledge/markdown-field";
import { isUntouched, MakeItYours } from "@/features/library/make-it-yours";
import { DraftLinks, EditableLinks } from "@/features/links/editable-links";
import type { LinkedEntity } from "@/features/links/queries";
import type { Pattern } from "@/lib/types";
import { createPattern, deletePattern, type PatternFields, savePattern } from "./actions";
import type { PatternEntry } from "./topics";

/** Problems get their own row above the generic Links section. */
const PROBLEM_ROW = ["problem"] as const;

const fieldsOf = (pattern: Pattern | null): PatternFields => ({
  title: pattern?.title ?? "",
  rule: pattern?.rule ?? "",
  why: pattern?.why ?? null,
  example: pattern?.example ?? null,
  trap: pattern?.trap ?? null,
});

/** The Editor's form for a pattern. */
export function PatternEditor({ entry, editor, gone }: EditorProps<PatternEntry>) {
  const demo = useDemo();
  const pattern = entry?.pattern ?? null;
  const [fields, setFields] = useState(() => fieldsOf(pattern));
  const [draftLinks, setDraftLinks] = useState<LinkedEntity[]>([]);
  const set = (key: keyof PatternFields, value: string) =>
    setFields((current) => ({ ...current, [key]: value }));

  return (
    <EditorSheet
      kind="pattern"
      id={pattern?.id ?? null}
      name={pattern?.title ?? ""}
      value={[fields, draftLinks]}
      editor={editor}
      gone={gone}
      onSave={() =>
        pattern
          ? savePattern(pattern.id, fields, pattern.updated_at)
          : createPattern(
              fields,
              draftLinks.map(({ kind, id }) => ({ kind, id })),
            )
      }
      onDelete={() => deletePattern(pattern?.id ?? "")}
      banner={
        pattern && !demo && isUntouched(pattern) ? <MakeItYours whyNote={pattern.why_note} /> : null
      }
    >
      <div className="flex flex-col gap-1">
        <Label htmlFor="pattern-title">Title</Label>
        <Input
          id="pattern-title"
          data-autofocus
          required
          readOnly={demo}
          value={fields.title}
          onChange={(event) => set("title", event.target.value)}
        />
      </div>
      <MarkdownField
        label="Rule"
        rows={2}
        required
        readOnly={demo}
        value={fields.rule}
        onChange={(value) => set("rule", value)}
      />
      {(
        [
          ["why", "Why"],
          ["example", "Example"],
          ["trap", "Trap"],
        ] as const
      ).map(([key, label]) => (
        <MarkdownField
          key={key}
          label={label}
          readOnly={demo}
          value={fields[key]}
          onChange={(value) => set(key, value)}
        />
      ))}
      {pattern ? (
        <EditableLinks
          self={{ kind: "pattern", id: pattern.id }}
          initial={entry?.links}
          rows={PROBLEM_ROW}
        />
      ) : (
        <DraftLinks links={draftLinks} onChange={setDraftLinks} rows={PROBLEM_ROW} />
      )}
    </EditorSheet>
  );
}
