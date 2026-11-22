"use client";

import type { ReactNode } from "react";
import type { ChipOption } from "@/components/ui/chip-select";
import { DatePicker } from "@/components/ui/date-picker";
import { FilterBar as Bar, type FilterFieldView } from "@/components/ui/filter-bar";
import { MultiSelectList } from "@/components/ui/multi-select-list";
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
  type BeforeFilter,
  EMPTY_FILTERS,
  type SolvedFilter,
  type TrackerFilters,
} from "./grouping";

export const SEARCH_LABEL = "Search problems";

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
  /** Field whose editor is open. */
  editing: FilterField | null;
  onEditingChange: (field: FilterField | null) => void;
  /** Fields shown as pills even while still empty (just added). */
  pending: FilterField[];
  onPendingChange: (fields: FilterField[]) => void;
  /** e.g. "8 of 19", shown only while filtering. */
  summary: string | null;
  focusSearchOnOpen: boolean;
  /** The Sort order, beside the filters. */
  sortControl: ReactNode;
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
  focusSearchOnOpen,
  sortControl,
}: Props) {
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

  const views: FilterFieldView<FilterField>[] = (Object.keys(FILTER_LABELS) as FilterField[]).map(
    (field) => ({
      id: field,
      label: FILTER_LABELS[field],
      active: isFieldActive(filters, field),
      connector:
        field === "date" ? "in" : (filters[field] as string[]).length > 1 ? "is any of" : "is",
      summary: valueSummary(field),
      editor: editor(field),
    }),
  );

  return (
    <Bar
      search={{
        value: filters.query,
        onChange: (query) => onChange({ ...filters, query }),
        label: SEARCH_LABEL,
        placeholder: "Search problems...",
        focusOnOpen: focusSearchOnOpen,
      }}
      fields={views}
      editing={editing}
      onEditingChange={onEditingChange}
      pending={pending}
      onPendingChange={onPendingChange}
      onRemove={remove}
      onClear={() => {
        onPendingChange([]);
        onChange(EMPTY_FILTERS);
      }}
      summary={summary}
      extra={sortControl}
    />
  );
}
