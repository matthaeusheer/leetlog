"use client";

import { Command as C } from "cmdk";
import { BookOpen, Hash, Lightbulb, Link2, Table2 } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "./button";
import { CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "./command";
import { Popover, PopoverContent, PopoverTrigger } from "./popover";

export type PickerKind = "problem" | "template" | "pattern" | "topic";
export type PickerOption = { kind: PickerKind; id: string; title: string; detail?: string };

const META: Record<PickerKind, { label: string; icon: typeof Table2 }> = {
  problem: { label: "Problems", icon: Table2 },
  template: { label: "Templates", icon: BookOpen },
  pattern: { label: "Patterns", icon: Lightbulb },
  topic: { label: "Topics", icon: Hash },
};

/** Search any entity and pick one to link. Data comes from `onSearch`. */
export function LinkPicker({
  onSearch,
  onPick,
  exclude = [],
  label = "Link",
}: {
  onSearch: (query: string) => Promise<PickerOption[]>;
  onPick: (option: PickerOption) => void;
  /** `kind:id` keys already linked (hidden from results). */
  exclude?: string[];
  label?: string;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [options, setOptions] = useState<PickerOption[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setLoading(true);
    const timer = setTimeout(async () => {
      const results = await onSearch(query);
      if (!cancelled) {
        setOptions(results);
        setLoading(false);
      }
    }, 150);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [open, query, onSearch]);

  const visible = options.filter((option) => !exclude.includes(`${option.kind}:${option.id}`));

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) setQuery("");
      }}
    >
      <PopoverTrigger asChild>
        <Button size="sm">
          <Link2 strokeWidth={1.5} />
          {label}
        </Button>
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
            placeholder="Search problems, templates, patterns, topics"
          />
          <CommandList>
            {!loading && !visible.length ? <CommandEmpty>No matches</CommandEmpty> : null}
            {(Object.keys(META) as PickerKind[]).map((kind) => {
              const items = visible.filter((option) => option.kind === kind);
              if (!items.length) return null;
              const Icon = META[kind].icon;
              return (
                <CommandGroup key={kind} heading={META[kind].label}>
                  {items.map((option) => (
                    <CommandItem
                      key={`${option.kind}:${option.id}`}
                      value={`${option.kind}:${option.id}`}
                      onSelect={() => {
                        onPick(option);
                        setOpen(false);
                        setQuery("");
                      }}
                    >
                      <Icon strokeWidth={1.5} />
                      <span className="truncate">{option.title}</span>
                      {option.detail ? (
                        <span className="ml-auto text-12 text-gray-10 tabular-nums">
                          {option.detail}
                        </span>
                      ) : null}
                    </CommandItem>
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
