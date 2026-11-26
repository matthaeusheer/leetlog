"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/cn";
import { DEMO_DISABLED_HINT } from "@/lib/demo/config";

export const cellTriggerClass =
  "flex h-full w-full min-w-0 items-center px-cell text-left text-13 outline-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-inset";

/**
 * Click (or Enter) to edit; Enter/blur saves, Escape cancels. An Escape that has nothing to cancel
 * and Ctrl/Cmd+Enter are passed on: they belong to the row being logged. Switching to another
 * window is not a blur.
 */
export function InlineInputCell({
  value,
  onSave,
  onEnter,
  type = "text",
  cell,
  ariaLabel,
  placeholder,
  className,
  display,
  disabled = false,
}: {
  value: string;
  onSave: (value: string) => void;
  /** Where Enter goes after saving (default: back to this cell). */
  onEnter?: () => void;
  type?: "text" | "number";
  cell: string;
  ariaLabel: string;
  placeholder?: string;
  className?: string;
  display?: React.ReactNode;
  /** Visible but not editable (read-only demo). */
  disabled?: boolean;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);
  const inputRef = useRef<HTMLInputElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  // What to focus once the editor has closed (null: leave the focus alone).
  const afterClose = useRef<(() => void) | null>(null);
  // Enter commits on keydown and refocuses the trigger; the browser then fires
  // the button's Enter activation, which must not reopen the editor.
  const closedAt = useRef(0);

  useEffect(() => {
    if (editing) {
      inputRef.current?.focus();
      inputRef.current?.select();
    } else {
      afterClose.current?.();
      afterClose.current = null;
    }
  }, [editing]);

  if (editing && !disabled) {
    const commit = () => {
      closedAt.current = performance.now();
      setEditing(false);
      if (draft !== value) onSave(draft);
    };
    return (
      <input
        ref={inputRef}
        // Whole numbers: digits only, without the spin buttons that would cover a narrow cell.
        inputMode={type === "number" ? "numeric" : undefined}
        value={draft}
        aria-label={ariaLabel}
        onChange={(event) =>
          setDraft(type === "number" ? event.target.value.replace(/\D/g, "") : event.target.value)
        }
        onBlur={(event) => {
          // Only the window lost the focus (a look at the LeetCode tab): still being typed.
          if (document.activeElement !== event.currentTarget) commit();
        }}
        onKeyDown={(event) => {
          const focusCell = () => triggerRef.current?.focus();
          let passOn = false;
          if (event.key === "Enter") {
            passOn = event.metaKey || event.ctrlKey;
            afterClose.current = passOn ? null : (onEnter ?? focusCell);
            commit();
            if (!passOn) event.preventDefault();
          } else if (event.key === "Escape") {
            passOn = draft === value;
            afterClose.current = focusCell;
            closedAt.current = performance.now();
            setDraft(value);
            setEditing(false);
          }
          if (!passOn) event.stopPropagation();
        }}
        className={cn(
          "h-full w-full min-w-0 bg-gray-1 px-cell text-13 tabular-nums outline-none ring-2 ring-accent ring-inset",
          className,
        )}
      />
    );
  }

  return (
    <button
      ref={triggerRef}
      type="button"
      data-cell={cell}
      disabled={disabled}
      aria-disabled={disabled || undefined}
      title={disabled ? DEMO_DISABLED_HINT : undefined}
      onClick={() => {
        if (performance.now() - closedAt.current < 250) return;
        setDraft(value);
        setEditing(true);
      }}
      className={cn(
        cellTriggerClass,
        "tabular-nums",
        !value && "text-gray-9",
        disabled && "cursor-not-allowed",
        className,
      )}
    >
      {/* The field name stays part of the accessible name; the visible value completes it. */}
      <span className="sr-only">{ariaLabel}: </span>
      <span className="truncate">{display ?? (value || placeholder)}</span>
    </button>
  );
}

/**
 * Truncated reflection; click opens one box to write it in (Markdown, rendered in Problem details),
 * which grows with the text up to `max-h-reflection-max` and then scrolls.
 */
export function ReflectionCell({
  value,
  onSave,
  cell,
  readOnly = false,
}: {
  value: string | null;
  onSave: (value: string | null) => void;
  cell: string;
  /** Read-only demo: the reflection opens for reading but cannot be edited. */
  readOnly?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(value ?? "");
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // biome-ignore lint/correctness/useExhaustiveDependencies: measured again whenever the text changes
  useLayoutEffect(() => {
    const textarea = textareaRef.current;
    if (!textarea) return;
    textarea.style.height = "auto";
    // The border is outside scrollHeight; max-height caps the result.
    textarea.style.height = `${textarea.scrollHeight + textarea.offsetHeight - textarea.clientHeight}px`;
  }, [draft, open]);

  const handleOpenChange = (next: boolean) => {
    if (next) setDraft(value ?? "");
    else if (!readOnly && draft !== (value ?? "")) onSave(draft.trim() ? draft : null);
    setOpen(next);
  };

  return (
    <Popover open={open} onOpenChange={handleOpenChange}>
      <PopoverTrigger
        data-cell={cell}
        title={value ?? undefined}
        className={cn(cellTriggerClass, value ? "text-gray-12" : "text-gray-9")}
      >
        <span className="sr-only">Reflection: </span>
        <span className="truncate">{value ?? ""}</span>
      </PopoverTrigger>
      <PopoverContent className="flex w-sheet flex-col gap-2 p-3" align="end">
        <Textarea
          ref={textareaRef}
          autoFocus={!readOnly}
          readOnly={readOnly}
          aria-disabled={readOnly || undefined}
          aria-label="Reflection"
          rows={4}
          className="max-h-reflection-max resize-none overflow-y-auto"
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) handleOpenChange(false);
          }}
          placeholder="What did you learn? Markdown supported."
        />
        {readOnly ? (
          <span className="text-12 text-gray-10">{DEMO_DISABLED_HINT}</span>
        ) : (
          <div className="flex items-center justify-between">
            <span className="text-12 text-gray-10">⌘↵ to save</span>
            <Button size="sm" variant="primary" onClick={() => handleOpenChange(false)}>
              Save
            </Button>
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
}
