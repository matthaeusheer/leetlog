"use client";

import { Check } from "lucide-react";
import { cn } from "@/lib/cn";
import { Chip, type ChipAppearance } from "./chip";
import type { ChipOption } from "./chip-select";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "./command";

/** Searchable checklist for multi-value filters ("is any of"). */
export function MultiSelectList<V extends string>({
  options,
  selected,
  onToggle,
  appearance = "chip",
  searchable = options.length > 6,
}: {
  options: ChipOption<V>[];
  selected: V[];
  onToggle: (value: V) => void;
  appearance?: ChipAppearance;
  searchable?: boolean;
}) {
  return (
    <Command loop>
      {searchable ? <CommandInput placeholder="Search" autoFocus /> : null}
      <CommandList>
        <CommandEmpty>No match</CommandEmpty>
        <CommandGroup>
          {options.map((option) => {
            const checked = selected.includes(option.value);
            return (
              <CommandItem
                key={option.value}
                value={option.label}
                onSelect={() => onToggle(option.value)}
              >
                <span
                  className={cn(
                    "flex size-4 shrink-0 items-center justify-center rounded-chip border",
                    checked
                      ? "border-line-inverse bg-inverse text-fg-inverse"
                      : "border-line-strong",
                  )}
                  aria-hidden="true"
                >
                  {checked ? <Check className="size-3 text-fg-inverse" strokeWidth={2} /> : null}
                </span>
                <Chip tint={option.tint} appearance={appearance}>
                  {option.label}
                </Chip>
              </CommandItem>
            );
          })}
        </CommandGroup>
      </CommandList>
    </Command>
  );
}
