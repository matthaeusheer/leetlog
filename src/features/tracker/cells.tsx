"use client";

import { useEffect, useRef, useState } from "react";
import { MarkdownEditor, preloadMarkdownEditor } from "@/components/ui/markdown-editor";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/cn";
import { DEMO_DISABLED_HINT } from "@/lib/demo/config";

/** The one focus and editing indicator of every Tracker cell: an inset accent ring. */
export const cellRingClass = "outline-none ring-2 ring-accent ring-inset";

/**
 * Every cell's trigger: the ring on keyboard focus and while its picker or editor is open, whether
 * it was opened by click or by key (the inline editors draw it on their input, `cellRingClass`).
 */
export const cellTriggerClass =
  "flex h-full w-full min-w-0 items-center px-cell text-left text-13 outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-inset data-[state=open]:ring-2 data-[state=open]:ring-accent data-[state=open]:ring-inset";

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
          "h-full w-full min-w-0 bg-canvas px-cell text-13 tabular-nums",
          cellRingClass,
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
        !value && "text-fg-faint",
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
 * Truncated reflection; click opens the live Markdown box on the cell itself (top and right edge
 * on the cell's, at least as wide), growing with the text up to `reflection-max`, then scrolling. Closing
 * it saves: a click away, Escape or Ctrl/Cmd+Enter. No Save button.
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
  // The box opens over the cell: shifted up by the cell's height.
  const [cellHeight, setCellHeight] = useState(0);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const handleOpenChange = (next: boolean) => {
    if (next) {
      setDraft(value ?? "");
      setCellHeight(triggerRef.current?.offsetHeight ?? 0);
    } else if (!readOnly && draft !== (value ?? "")) onSave(draft.trim() ? draft : null);
    setOpen(next);
  };

  return (
    <Popover open={open} onOpenChange={handleOpenChange}>
      <PopoverTrigger
        ref={triggerRef}
        data-cell={cell}
        title={value ?? undefined}
        // The open box covers the cell and carries the ring itself.
        className={cn(
          cellTriggerClass,
          "data-[state=open]:ring-0",
          value ? "text-fg" : "text-fg-faint",
        )}
        onPointerEnter={preloadMarkdownEditor}
        onFocus={preloadMarkdownEditor}
      >
        <span className="sr-only">Reflection: </span>
        <span className="truncate">{value ?? ""}</span>
      </PopoverTrigger>
      <PopoverContent
        // One outline: an accent ring on the box itself, over the grey hairline of shadow-popover.
        className="flex max-h-popover-room w-sheet min-w-(--radix-popover-trigger-width) flex-col gap-2 overflow-y-auto rounded-control ring-1 ring-accent"
        align="end"
        sideOffset={-cellHeight}
        collisionPadding={8}
      >
        <MarkdownEditor
          autoFocus={!readOnly}
          readOnly={readOnly}
          aria-label="Reflection"
          className="min-h-24 max-h-reflection-room border-0"
          value={draft}
          onChange={setDraft}
          onKeyDown={(event) => {
            if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) handleOpenChange(false);
          }}
          placeholder="What did you learn?"
        />
        {readOnly && <span className="px-3 pb-2 text-12 text-fg-subtle">{DEMO_DISABLED_HINT}</span>}
      </PopoverContent>
    </Popover>
  );
}
