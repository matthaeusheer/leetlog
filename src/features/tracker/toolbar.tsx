"use client";

import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { type ChipOption, ChipSelect } from "@/components/ui/chip-select";
import { DatePicker } from "@/components/ui/date-picker";
import { Input } from "@/components/ui/input";
import type { Difficulty, SolveStatus } from "@/lib/enums";
import { EMPTY_FILTERS, type TrackerFilters } from "./grouping";
import { DIFFICULTY_OPTIONS, SOLVED_OPTIONS } from "./tracker-table";

const STATUS_FILTER_OPTIONS: ChipOption<SolveStatus | "none">[] = [
  ...SOLVED_OPTIONS,
  { value: "none", label: "Not set", hue: "gray" },
];

export function Toolbar({
  filters,
  onChange,
  topicOptions,
}: {
  filters: TrackerFilters;
  onChange: (filters: TrackerFilters) => void;
  topicOptions: ChipOption[];
}) {
  const active = JSON.stringify(filters) !== JSON.stringify(EMPTY_FILTERS);
  const set = <K extends keyof TrackerFilters>(key: K, value: TrackerFilters[K]) =>
    onChange({ ...filters, [key]: value });

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Input
        value={filters.query}
        onChange={(event) => set("query", event.target.value)}
        placeholder="Filter by name"
        aria-label="Filter by name"
        className="w-col-md"
      />
      <ChipSelect
        ariaLabel="Topic filter"
        className="w-col-md"
        placeholder="Topic"
        value={filters.topicId}
        options={topicOptions}
        onChange={(value) => set("topicId", value)}
      />
      <ChipSelect<Difficulty>
        ariaLabel="Difficulty filter"
        className="w-col-sm"
        placeholder="Difficulty"
        value={filters.difficulty}
        options={DIFFICULTY_OPTIONS}
        onChange={(value) => set("difficulty", value)}
      />
      <ChipSelect<SolveStatus | "none">
        ariaLabel="Solved filter"
        className="w-col-md"
        placeholder="Solved?"
        value={filters.solved}
        options={STATUS_FILTER_OPTIONS}
        onChange={(value) => set("solved", value)}
      />
      <div className="flex items-center gap-1">
        <DatePicker
          ariaLabel="From date"
          className="w-col-sm"
          placeholder="From"
          value={filters.from}
          onChange={(value) => set("from", value)}
        />
        <span className="text-gray-9">–</span>
        <DatePicker
          ariaLabel="To date"
          className="w-col-sm"
          placeholder="To"
          value={filters.to}
          onChange={(value) => set("to", value)}
        />
      </div>
      {active ? (
        <Button variant="ghost" size="md" onClick={() => onChange(EMPTY_FILTERS)}>
          <X strokeWidth={1.5} />
          Clear
        </Button>
      ) : null}
    </div>
  );
}
