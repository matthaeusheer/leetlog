"use client";

import { Command as C } from "cmdk";
import { Link2, Plus } from "lucide-react";
import { useEffect, useState } from "react";
import { ENTITY_KINDS } from "@/lib/entity-kinds";
import { Button } from "./button";
import { CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "./command";
import { Popover, PopoverContent, PopoverTrigger } from "./popover";

export type PickerKind = "problem" | "template" | "pattern" | "topic";
export type PickerOption = { kind: PickerKind; id: string; title: string; detail?: string };

const listFormat = new Intl.ListFormat("en", { type: "unit" });
const ALL_KINDS: PickerKind[] = ["problem", "template", "pattern", "topic"];

/** Search entities and pick one to link. Data comes from `onSearch`. */
export function LinkPicker({
  onSearch,
  onPick,
  exclude = [],
  label = "Link",
  kinds = ALL_KINDS,
  compact = false,
  suggested = [],
  touch = false,
}: {
  /** Results, or why there are none (signed out, offline). */
  onSearch: (
    query: string,
  ) => Promise<{ ok: true; data: PickerOption[] } | { ok: false; error: string }>;
  onPick: (option: PickerOption) => void;
  /** `kind:id` keys already linked (hidden from results). */
  exclude?: string[];
  label?: string;
  /** The kinds listed; one kind lists its results without a heading. */
  kinds?: PickerKind[];
  /** A "+" icon button, `label` as its accessible name. */
  compact?: boolean;
  /** Suggested links: a "Suggested" group on top until the user types. */
  suggested?: PickerOption[];
  /** In a phone form: the "+" is a bordered 44px button, the options 44px rows. */
  touch?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [options, setOptions] = useState<PickerOption[]>([]);
  const [loading, setLoading] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setLoading(true);
    const timer = setTimeout(async () => {
      let next: PickerOption[] = [];
      let failed: string | null = null;
      try {
        const result = await onSearch(query);
        if (result.ok) next = result.data;
        else failed = result.error;
      } catch {
        failed = "Search is not reachable right now.";
      }
      if (cancelled) return;
      setOptions(next);
      setProblem(failed);
      setLoading(false);
    }, 150);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [open, query, onSearch]);

  const keyOf = (option: PickerOption) => `${option.kind}:${option.id}`;
  const shown = (option: PickerOption) =>
    kinds.includes(option.kind) && !exclude.includes(keyOf(option));
  // Only before typing: a search lists what matches it.
  const top = query.trim() ? [] : suggested.filter(shown);
  const topKeys = new Set(top.map(keyOf));
  const visible = options.filter((option) => shown(option) && !topKeys.has(keyOf(option)));
  const listed = ENTITY_KINDS.filter(({ kind }) => kinds.includes(kind));
  const single = listed.length === 1;
  const pick = (option: PickerOption) => {
    onPick(option);
    setOpen(false);
    setQuery("");
  };

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) setQuery("");
      }}
    >
      <PopoverTrigger asChild>
        {compact ? (
          <Button
            size="icon-sm"
            variant={touch ? "secondary" : "ghost"}
            className={touch ? "size-tap" : undefined}
            aria-label={label}
          >
            <Plus strokeWidth={1.5} />
          </Button>
        ) : (
          <Button size="sm">
            <Link2 strokeWidth={1.5} />
            {label}
          </Button>
        )}
      </PopoverTrigger>
      <PopoverContent
        align="end"
        collisionPadding={8}
        className="w-sheet p-0"
        // Never wider than the screen (a phone).
        style={{ maxWidth: "var(--radix-popover-content-available-width)" }}
      >
        <C shouldFilter={false} loop>
          <CommandInput
            autoFocus
            value={query}
            onValueChange={setQuery}
            placeholder={`Search ${listFormat.format(listed.map(({ label }) => label.toLowerCase()))}`}
          />
          <CommandList>
            {!loading && !visible.length && !top.length ? (
              <CommandEmpty>{problem ?? "No matches"}</CommandEmpty>
            ) : null}
            {top.length ? (
              <CommandGroup heading="Suggested">
                {top.map((option) => (
                  <PickerItem key={keyOf(option)} option={option} onSelect={pick} touch={touch} />
                ))}
              </CommandGroup>
            ) : null}
            {listed.map(({ kind, label }) => {
              const items = visible.filter((option) => option.kind === kind);
              if (!items.length) return null;
              return (
                <CommandGroup key={kind} heading={single && !top.length ? undefined : label}>
                  {items.map((option) => (
                    <PickerItem key={keyOf(option)} option={option} onSelect={pick} touch={touch} />
                  ))}
                </CommandGroup>
              );
            })}
          </CommandList>
        </C>
      </PopoverContent>
    </Popover>
  );
}

/** One option: its kind's icon, title and detail (a Problem's number). */
function PickerItem({
  option,
  onSelect,
  touch,
}: {
  option: PickerOption;
  onSelect: (option: PickerOption) => void;
  touch: boolean;
}) {
  const Icon = ENTITY_KINDS.find(({ kind }) => kind === option.kind)?.icon ?? Link2;
  return (
    <CommandItem
      value={`${option.kind}:${option.id}`}
      onSelect={() => onSelect(option)}
      className={touch ? "min-h-tap text-14" : undefined}
    >
      <Icon strokeWidth={1.5} />
      <span className="truncate">{option.title}</span>
      {option.detail ? (
        <span className="ml-auto text-12 text-fg-subtle tabular-nums">{option.detail}</span>
      ) : null}
    </CommandItem>
  );
}
