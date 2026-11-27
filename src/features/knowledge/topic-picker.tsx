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
import { MultiSelectList } from "@/components/ui/multi-select-list";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/cn";
import { DEMO_DISABLED_HINT } from "@/lib/demo/config";
import { tintStyle } from "@/lib/tints";

export type TopicPickerProps = {
  /** The trigger's id, for its `<Label htmlFor>`. */
  id: string;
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

/** The Topic picker: the first control of the Template and Pattern Editors, left of the title. */
export function TopicPicker({
  id,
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

  return (
    <div
      className={cn(
        "flex min-h-8 w-full flex-wrap items-center gap-1 rounded-control border border-gray-6 bg-gray-1 px-2 py-1 focus-within:border-accent",
        disabled ? "cursor-not-allowed" : "hover:border-gray-7",
      )}
    >
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger
          id={id}
          disabled={disabled}
          aria-disabled={disabled || undefined}
          title={disabled ? DEMO_DISABLED_HINT : undefined}
          className={cn(
            "flex min-w-0 flex-1 flex-wrap items-center gap-1 text-left outline-none",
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
            <span className="truncate text-13 text-gray-9">No topic</span>
          )}
          <ChevronDown
            className={cn("ml-auto size-4 shrink-0 text-gray-9", disabled && "hidden")}
            strokeWidth={1.5}
          />
        </PopoverTrigger>
        <PopoverContent
          className="w-popover p-0"
          onOpenAutoFocus={(event) => event.preventDefault()}
        >
          {multiple ? (
            <MultiSelectList options={options} selected={value} onToggle={toggle} />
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
                        <Check className="ml-auto text-gray-12" strokeWidth={1.5} />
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
                      <span className="text-gray-11">Clear</span>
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
            <button
              key={option.value}
              type="button"
              style={tintStyle(option.tint)}
              aria-label={`Add suggested Topic ${option.label}`}
              className="tint-text inline-flex h-5 items-center rounded-chip border border-current border-dashed px-2 font-medium text-12"
              onClick={() => toggle(option.value)}
            >
              {option.label}
            </button>
          ))}
    </div>
  );
}
