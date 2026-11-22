"use client";

import { useId } from "react";
import { Label, Textarea } from "@/components/ui/input";
import { Markdown } from "@/components/ui/markdown";

/** Markdown textarea with a live preview beside it from `lg`; tall enough to read its text. */
export function MarkdownField({
  label,
  value,
  onChange,
  rows = 4,
  readOnly,
  required,
}: {
  label: string;
  value: string | null;
  onChange: (value: string) => void;
  rows?: number;
  readOnly?: boolean;
  required?: boolean;
}) {
  const id = useId();
  const text = value ?? "";
  return (
    <div className="flex flex-col gap-1">
      <Label htmlFor={id}>{label}</Label>
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
        <Textarea
          id={id}
          rows={Math.min(24, Math.max(rows, text.split("\n").length + 1))}
          className="field-sizing-content min-h-16"
          value={text}
          readOnly={readOnly}
          required={required}
          onChange={(event) => onChange(event.target.value)}
        />
        <div className="hidden min-w-0 overflow-auto rounded-control border border-gray-6 border-dashed px-3 py-2 lg:block">
          {text.trim() ? (
            <Markdown className="text-13">{text}</Markdown>
          ) : (
            <span className="text-13 text-gray-9">Preview</span>
          )}
        </div>
      </div>
    </div>
  );
}
