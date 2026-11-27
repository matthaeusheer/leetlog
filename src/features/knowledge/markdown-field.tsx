"use client";

import { useId } from "react";
import { Label } from "@/components/ui/input";
import { MarkdownEditor } from "@/components/ui/markdown-editor";

/** A labelled live Markdown field (formatted as typed); short fields start smaller. */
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
  return (
    <div className="flex flex-col gap-1">
      {/* A contenteditable is not labelable: the label names it and a click focuses it. */}
      <Label id={`${id}-label`} onClick={() => document.getElementById(id)?.focus()}>
        {label}
      </Label>
      <MarkdownEditor
        id={id}
        aria-labelledby={`${id}-label`}
        className={rows > 2 ? "min-h-24" : "min-h-16"}
        value={value ?? ""}
        readOnly={readOnly}
        required={required}
        onChange={onChange}
      />
    </div>
  );
}
