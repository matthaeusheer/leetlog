"use client";

import { ListFilter, Search, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { ChipOption } from "@/components/ui/chip-select";
import { DatePicker } from "@/components/ui/date-picker";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { MultiSelectList } from "@/components/ui/multi-select-list";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/cn";
import { addDays, formatDateCompact, todayIso } from "@/lib/dates";
import {
  DIFFICULTIES,
  type Difficulty,
  difficultyTint,
  SOLVE_STATUSES,
  solveTint,
} from "@/lib/enums";
import {
  activeFilterCount,
  type BeforeFilter,
  EMPTY_FILTERS,
  type SolvedFilter,
  type TrackerFilters,
} from "./grouping";

export type FilterField = "topics" | "difficulties" | "solved" | "solvedBefore" | "date";

export const FILTER_LABELS: Record<FilterField, string> = {
  topics: "Topic",
  difficulties: "Difficulty",
  solved: "Solved?",
  solvedBefore: "Solved before?",
  date: "Date",
};

const DIFFICULTY_OPTIONS: ChipOption<Difficulty>[] = DIFFICULTIES.map((value) => ({
  value,
  label: value,
  tint: difficultyTint[value],
}));
const SOLVED_OPTIONS: ChipOption<SolvedFilter>[] = [
  ...SOLVE_STATUSES.map((value) => ({ value, label: value, tint: solveTint[value] })),
  { value: "none", label: "Not set", tint: null },
];
const BEFORE_OPTIONS: ChipOption<BeforeFilter>[] = [
  { value: "yes", label: "Yes", tint: null },
  { value: "no", label: "No", tint: null },
  { value: "unset", label: "Not set", tint: null },
];

export function isFieldActive(filters: TrackerFilters, field: FilterField) {
  return field === "date" ? Boolean(filters.from || filters.to) : filters[field].length > 0;
}

type Props = {
  filters: TrackerFilters;
  onChange: (filters: TrackerFilters) => void;
  topicOptions: ChipOption[];
  /** Field whose editor is open (also opened from column headers). */
  editing: FilterField | null;
  onEditingChange: (field: FilterField | null) => void;
  /** Fields shown as pills even while still empty (just added). */
  pending: FilterField[];
  onPendingChange: (fields: FilterField[]) => void;
  /** e.g. "8 of 19", shown only while filtering. */
  summary: string | null;
};

export function FilterBar({
  filters,
  onChange,
  topicOptions,
  editing,
  onEditingChange,
  pending,
  onPendingChange,
  summary,
}: Props) {
  const fields = (Object.keys(FILTER_LABELS) as FilterField[]).filter(
    (field) => isFieldActive(filters, field) || pending.includes(field),
  );
  const available = (Object.keys(FILTER_LABELS) as FilterField[]).filter(
    (field) => !fields.includes(field),
  );
  const anything = activeFilterCount(filters) > 0 || filters.query || pending.length;

  const toggle = <K extends "topics" | "difficulties" | "solved" | "solvedBefore">(
    key: K,
    value: TrackerFilters[K][number],
  ) => {
    const list = filters[key] as string[];
    const next = list.includes(value) ? list.filter((item) => item !== value) : [...list, value];
    onChange({ ...filters, [key]: next });
  };

  const remove = (field: FilterField) => {
    onPendingChange(pending.filter((item) => item !== field));
    onChange(field === "date" ? { ...filters, from: null, to: null } : { ...filters, [field]: [] });
  };

  const valueSummary = (field: FilterField): string => {
    if (field === "date") {
      if (filters.from && filters.to)
        return `${formatDateCompact(filters.from)} – ${formatDateCompact(filters.to)}`;
      if (filters.from) return `since ${formatDateCompact(filters.from)}`;
      if (filters.to) return `until ${formatDateCompact(filters.to)}`;
      return "any";
    }
    const options: ChipOption[] =
      field === "topics"
        ? topicOptions
        : field === "difficulties"
          ? DIFFICULTY_OPTIONS
          : field === "solved"
            ? SOLVED_OPTIONS
            : BEFORE_OPTIONS;
    const values = filters[field] as string[];
    if (!values.length) return "…";
    const labels = values.map(
      (value) => options.find((option) => option.value === value)?.label ?? value,
    );
    return labels.length <= 2 ? labels.join(", ") : `${labels.length} selected`;
  };

  const editor = (field: FilterField) => {
    switch (field) {
      case "topics":
        return (
          <MultiSelectList
            options={topicOptions}
            selected={filters.topics}
            onToggle={(value) => toggle("topics", value)}
            searchable
          />
        );
      case "difficulties":
        return (
          <MultiSelectList
            options={DIFFICULTY_OPTIONS}
            selected={filters.difficulties}
            appearance="text"
            onToggle={(value) => toggle("difficulties", value)}
          />
        );
      case "solved":
        return (
          <MultiSelectList
            options={SOLVED_OPTIONS}
            selected={filters.solved}
            appearance="dot"
            onToggle={(value) => toggle("solved", value)}
          />
        );
      case "solvedBefore":
        return (
          <MultiSelectList
            options={BEFORE_OPTIONS}
            selected={filters.solvedBefore}
            appearance="text"
            onToggle={(value) => toggle("solvedBefore", value)}
          />
        );
      case "date": {
        const today = todayIso();
        const presets = [
          { label: "Today", from: today },
          { label: "Last 7 days", from: addDays(today, -6) },
          { label: "Last 30 days", from: addDays(today, -29) },
          { label: "This year", from: `${today.slice(0, 4)}-01-01` },
        ];
        return (
          <div className="flex flex-col gap-1 p-1">
            {presets.map((preset) => (
              <button
                key={preset.label}
                type="button"
                onClick={() => {
                  onChange({ ...filters, from: preset.from, to: null });
                  onEditingChange(null);
                }}
                className={cn(
                  "flex h-8 items-center rounded-control px-2 text-left text-13 hover:bg-gray-4",
                  filters.from === preset.from && !filters.to && "bg-gray-4",
                )}
              >
                {preset.label}
              </button>
            ))}
            <div className="flex items-center gap-1 border-gray-6 border-t px-1 pt-2 pb-1">
              <DatePicker
                ariaLabel="From"
                placeholder="From"
                value={filters.from}
                onChange={(value) => onChange({ ...filters, from: value })}
              />
              <span className="text-gray-9">–</span>
              <DatePicker
                ariaLabel="To"
                placeholder="To"
                value={filters.to}
                onChange={(value) => onChange({ ...filters, to: value })}
              />
            </div>
          </div>
        );
      }
    }
  };

  return (
    <div className="flex min-h-12 flex-wrap items-center gap-2 border-gray-6 border-b px-4 py-2">
      <label className="flex h-8 w-col-lg items-center gap-2 rounded-control px-2 text-gray-9 focus-within:bg-gray-3 hover:bg-gray-3">
        <Search className="size-4 shrink-0" strokeWidth={1.5} />
        <input
          value={filters.query}
          onChange={(event) => onChange({ ...filters, query: event.target.value })}
          placeholder="Search name or number"
          aria-label="Search problems"
          className="h-full w-full bg-transparent text-13 text-gray-12 outline-none placeholder:text-gray-9"
        />
      </label>

      {fields.map((field) => (
        <div
          key={field}
          className="flex h-6 items-stretch overflow-hidden rounded-control border border-gray-6 text-12"
        >
          <span className="flex items-center bg-gray-2 px-2 text-gray-11">
            {FILTER_LABELS[field]}
          </span>
          <span className="flex items-center border-gray-6 border-l px-2 text-gray-10">
            {field === "date" ? "in" : (filters[field] as string[]).length > 1 ? "is any of" : "is"}
          </span>
          <Popover
            open={editing === field}
            onOpenChange={(open) => {
              onEditingChange(open ? field : null);
              if (!open && !isFieldActive(filters, field)) remove(field);
            }}
          >
            <PopoverTrigger className="flex max-w-col-lg items-center truncate border-gray-6 border-l px-2 font-medium text-gray-12 hover:bg-gray-3">
              {valueSummary(field)}
            </PopoverTrigger>
            <PopoverContent className="w-popover p-0">{editor(field)}</PopoverContent>
          </Popover>
          <button
            type="button"
            aria-label={`Remove ${FILTER_LABELS[field]} filter`}
            onClick={() => remove(field)}
            className="flex items-center border-gray-6 border-l px-1 text-gray-10 hover:bg-gray-3 hover:text-gray-12"
          >
            <X className="size-3" strokeWidth={1.5} />
          </button>
        </div>
      ))}

      {available.length ? (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="sm">
              <ListFilter strokeWidth={1.5} />
              Filter
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            align="start"
            // Focus goes to the new filter's editor, not back to this button.
            onCloseAutoFocus={(event) => event.preventDefault()}
          >
            {available.map((field) => (
              <DropdownMenuItem
                key={field}
                onSelect={() => {
                  onPendingChange([...pending, field]);
                  // Open after the menu has closed and the pill exists.
                  setTimeout(() => onEditingChange(field), 0);
                }}
              >
                {FILTER_LABELS[field]}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      ) : null}

      {anything ? (
        <Button
          variant="ghost"
          size="sm"
          onClick={() => {
            onPendingChange([]);
            onChange(EMPTY_FILTERS);
          }}
        >
          Clear
        </Button>
      ) : null}

      {summary ? (
        <span className="ml-auto text-12 text-gray-10 tabular-nums">{summary}</span>
      ) : null}
    </div>
  );
}
