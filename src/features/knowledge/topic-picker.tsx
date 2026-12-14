"use client";

import { Check, ChevronDown } from "lucide-react";
import { useState } from "react";
import { Chip } from "@/components/ui/chip";
import type { ChipOption } from "@/components/ui/chip-select";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { Label } from "@/components/ui/input";
import { MultiSelectList } from "@/components/ui/multi-select-list";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/cn";
import { DEMO_DISABLED_HINT } from "@/lib/demo/config";
import { tintStyle } from "@/lib/tints";

export type TopicPickerProps = {
  /** The trigger's id. */
  id: string;
  /** The label above it: "Topic" or "Topics". */
  label: string;
  /** Every Topic of the user, in their order (`topicOptions`). */
  options: ChipOption[];
  /** The chosen Topic ids. */
  value: string[];
  /** The next chosen ids: several for a Pattern (`multiple`), at most one for a Template. */
  onChange: (next: string[]) => void;
  multiple?: boolean;
  /** Read-only (the Demo). */
  disabled?: boolean;
  /**
   * Topic ids proposed for the item, shown as dashed "Suggested" chips after the chosen ones;
   * a click adds one (a Template's replaces its Topic).
   */
  suggestions?: string[];
};

/** Its cell in the Editor's header (`EditorHeader`): the row's width, less the Library mark. */
const TOPIC_CELL = "flex min-w-0 flex-1 flex-col gap-1";

/** The Topic picker of the Template and Pattern Editors, right under the name. */
export function TopicPicker({
  id,
  label,
  options,
  value,
  onChange,
  multiple = false,
  disabled = false,
  suggestions = [],
}: TopicPickerProps) {
  const [open, setOpen] = useState(false);
  const chosen = options.filter((option) => value.includes(option.value));
  const suggested = options.filter(
    (option) => suggestions.includes(option.value) && !value.includes(option.value),
  );
  const toggle = (topicId: string) => {
    if (value.includes(topicId)) return onChange(value.filter((item) => item !== topicId));
    onChange(multiple ? [...value, topicId] : [topicId]);
  };

  const named = chosen.map((option) => option.label).join(", ") || "No topic";

  return (
    <div className={TOPIC_CELL}>
      <Label htmlFor={id}>{label}</Label>
      <div
        className={cn(
          "flex min-h-8 w-full flex-wrap items-center gap-1 rounded-control border border-line bg-canvas px-2 py-1 focus-within:border-accent",
          disabled ? "cursor-not-allowed" : "hover:border-line-strong",
        )}
      >
        <Popover open={open} onOpenChange={setOpen}>
          <PopoverTrigger
            id={id}
            // The chips are its value: in the name, as the label alone would hide them.
            aria-label={`${label}: ${named}`}
            disabled={disabled}
            title={disabled ? DEMO_DISABLED_HINT : undefined}
            className={cn(
              "flex min-w-fit flex-1 flex-wrap items-center gap-1 text-left outline-none",
              disabled && "cursor-not-allowed",
            )}
          >
            {chosen.length ? (
              chosen.map((option) => (
                <Chip key={option.value} tint={option.tint}>
                  {option.label}
                </Chip>
              ))
            ) : (
              <span className="truncate text-13 text-fg-faint">No topic</span>
            )}
            <ChevronDown
              className={cn("ml-auto size-4 shrink-0 text-fg-faint", disabled && "hidden")}
              strokeWidth={1.5}
            />
          </PopoverTrigger>
          <PopoverContent
            className="w-popover p-0"
            onOpenAutoFocus={(event) => {
              // Straight into the search, so typing and arrow keys pick a Topic.
              event.preventDefault();
              (event.currentTarget as HTMLElement).querySelector("input")?.focus();
            }}
          >
            {multiple ? (
              <MultiSelectList options={options} selected={value} onToggle={toggle} searchable />
            ) : (
              <Command loop>
                <CommandInput placeholder="Search" autoFocus />
                <CommandList>
                  <CommandEmpty>No match</CommandEmpty>
                  <CommandGroup>
                    {options.map((option) => (
                      <CommandItem
                        key={option.value}
                        value={option.label}
                        onSelect={() => {
                          toggle(option.value);
                          setOpen(false);
                        }}
                      >
                        <Chip tint={option.tint}>{option.label}</Chip>
                        {value.includes(option.value) ? (
                          <Check className="ml-auto text-fg" strokeWidth={1.5} />
                        ) : null}
                      </CommandItem>
                    ))}
                    {value.length ? (
                      <CommandItem
                        value="__clear"
                        keywords={["clear", "none"]}
                        onSelect={() => {
                          onChange([]);
                          setOpen(false);
                        }}
                      >
                        <span className="text-fg-muted">Clear</span>
                      </CommandItem>
                    ) : null}
                  </CommandGroup>
                </CommandList>
              </Command>
            )}
          </PopoverContent>
        </Popover>
        {disabled
          ? null
          : suggested.map((option) => (
              <SuggestedTopicChip
                key={option.value}
                option={option}
                onPick={() => toggle(option.value)}
              />
            ))}
      </div>
    </div>
  );
}

/** A Suggested Topic: a dashed chip in its tint; a click adds it. */
export function SuggestedTopicChip({ option, onPick }: { option: ChipOption; onPick: () => void }) {
  return (
    <button
      type="button"
      style={tintStyle(option.tint)}
      aria-label={`Add suggested Topic ${option.label}`}
      className="tint-text inline-flex h-5 items-center rounded-chip border border-current border-dashed px-2 font-medium text-12 outline-none focus-visible:ring-2 focus-visible:ring-accent"
      onClick={onPick}
    >
      {option.label}
    </button>
  );
}
