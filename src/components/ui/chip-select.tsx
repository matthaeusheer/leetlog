"use client";

import { Check, ChevronDown } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/cn";
import { DEMO_DISABLED_HINT } from "@/lib/demo/config";
import type { Tint } from "@/lib/tints";
import { Chip, type ChipAppearance } from "./chip";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "./command";
import { Popover, PopoverContent, PopoverTrigger } from "./popover";
import { CLEAR_VALUE, chipFilter, typeAheadKey } from "./type-ahead";

export type ChipOption<V extends string = string> = { value: V; label: string; tint: Tint };

type ChipSelectProps<V extends string> = {
  value: V | null;
  options: ChipOption<V>[];
  onChange: (value: V | null) => void;
  placeholder?: string;
  /** Allow clearing the value. */
  clearable?: boolean;
  /** Render as a bare table cell trigger (no border). */
  variant?: "cell" | "field";
  className?: string;
  ariaLabel?: string;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** Grid coordinate (`row:col`) for keyboard navigation in tables. */
  cell?: string;
  appearance?: ChipAppearance;
  /** Visible but not editable (read-only demo); `disabledHint` explains why. */
  disabled?: boolean;
  disabledHint?: string;
};

/**
 * Searchable popover of colored chips with a check on the selected one,
 * modelled on the Google Sheets dropdown chip. A letter typed on the focused trigger opens it
 * with that letter searched, so `y` + Enter picks Yes.
 */
export function ChipSelect<V extends string>({
  value,
  options,
  onChange,
  placeholder = "Select",
  clearable = true,
  variant = "field",
  className,
  ariaLabel,
  open: openProp,
  onOpenChange,
  cell,
  appearance = "chip",
  disabled = false,
  disabledHint = DEMO_DISABLED_HINT,
}: ChipSelectProps<V>) {
  const [openState, setOpenState] = useState(false);
  const [search, setSearch] = useState("");
  const open = openProp ?? openState;
  const setOpen = (next: boolean, typed = "") => {
    setSearch(typed);
    setOpenState(next);
    onOpenChange?.(next);
  };
  const selected = options.find((option) => option.value === value) ?? null;

  return (
    <Popover open={open} onOpenChange={(next) => setOpen(next)}>
      <PopoverTrigger
        data-cell={cell}
        disabled={disabled}
        aria-disabled={disabled || undefined}
        title={disabled ? disabledHint : undefined}
        onKeyDown={(event) => {
          const typed = typeAheadKey(event);
          if (disabled || open || typed === null) return;
          // Not also a shortcut of the page (`g` + key).
          event.preventDefault();
          event.stopPropagation();
          setOpen(true, typed);
        }}
        className={cn(
          disabled && "cursor-not-allowed",
          "group flex min-w-0 items-center gap-1 text-left outline-none",
          variant === "field" &&
            "h-8 w-full rounded-control border border-line bg-canvas px-2 hover:border-line-strong focus-visible:border-accent",
          variant === "cell" && "relative h-full w-full px-2",
          className,
        )}
      >
        {ariaLabel ? <span className="sr-only">{ariaLabel}: </span> : null}
        {selected ? (
          <Chip
            tint={selected.tint}
            appearance={appearance}
            // Compact in a table cell: the Topic column fits "Arrays & Hashing".
            className={variant === "cell" && appearance === "chip" ? "px-1" : undefined}
          >
            {selected.label}
          </Chip>
        ) : (
          <span className="truncate text-13 text-fg-faint">{placeholder}</span>
        )}
        <ChevronDown
          className={cn(
            "ml-auto size-4 shrink-0 text-fg-faint",
            disabled && "hidden",
            // In table cells the chevron overlays the value, so it costs no width.
            variant === "cell" &&
              "absolute right-1 rounded-chip bg-surface opacity-0 group-hover:opacity-100",
          )}
          strokeWidth={1.5}
        />
      </PopoverTrigger>
      <PopoverContent className="w-popover p-0" onOpenAutoFocus={(event) => event.preventDefault()}>
        <Command loop filter={chipFilter}>
          <CommandInput placeholder="Search" autoFocus value={search} onValueChange={setSearch} />
          <CommandList>
            <CommandEmpty>No match</CommandEmpty>
            <CommandGroup>
              {options.map((option) => (
                <CommandItem
                  key={option.value}
                  value={option.label}
                  onSelect={() => {
                    onChange(option.value);
                    setOpen(false);
                  }}
                >
                  <Chip tint={option.tint} appearance={appearance}>
                    {option.label}
                  </Chip>
                  {option.value === value ? (
                    <Check className="ml-auto text-fg" strokeWidth={1.5} />
                  ) : null}
                </CommandItem>
              ))}
              {clearable && value !== null ? (
                <CommandItem
                  value={CLEAR_VALUE}
                  keywords={["clear", "none"]}
                  onSelect={() => {
                    onChange(null);
                    setOpen(false);
                  }}
                >
                  <span className="text-fg-muted">Clear</span>
                </CommandItem>
              ) : null}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
