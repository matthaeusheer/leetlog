"use client";

import { useState } from "react";
import type { ChipOption } from "@/components/ui/chip-select";
import { FilterBar, type FilterFieldView } from "@/components/ui/filter-bar";
import { MultiSelectList } from "@/components/ui/multi-select-list";
import { DIFFICULTIES, type Difficulty, difficultyTint } from "@/lib/enums";
import { PROBLEM_SITES, type ProblemSite } from "@/lib/extension/problem-facts";
import { type ImportFilters, NO_FILTERS } from "@/lib/import/review";

type Field = "difficulties" | "topics" | "sites";

const DIFFICULTY_OPTIONS: ChipOption<Difficulty>[] = DIFFICULTIES.map((difficulty) => ({
  value: difficulty,
  label: difficulty,
  tint: difficultyTint[difficulty],
}));
const SITE_OPTIONS: ChipOption<ProblemSite>[] = PROBLEM_SITES.map((site) => ({
  value: site,
  label: site === "leetcode" ? "LeetCode" : "NeetCode",
  tint: null,
}));

function toggled<V extends string>(list: V[], value: V) {
  return list.includes(value) ? list.filter((item) => item !== value) : [...list, value];
}

function pillSummary(labels: string[]) {
  if (!labels.length) return "…";
  return labels.length <= 2 ? labels.join(", ") : `${labels.length} selected`;
}

/** The Import page's search + Difficulty, Topic and Site filters: the app's one filter design. */
export function ImportFilterBar({
  filters,
  onChange,
  topicOptions,
  summary,
  className,
}: {
  filters: ImportFilters;
  onChange: (filters: ImportFilters) => void;
  topicOptions: ChipOption[];
  summary: string | null;
  className?: string;
}) {
  const [editing, setEditing] = useState<Field | null>(null);
  const [pending, setPending] = useState<Field[]>([]);
  const label = (options: ChipOption[], value: string) =>
    options.find((option) => option.value === value)?.label ?? value;
  const connector = (list: string[]) => (list.length > 1 ? "is any of" : "is");

  const fields: FilterFieldView<Field>[] = [
    {
      id: "difficulties",
      label: "Difficulty",
      active: filters.difficulties.length > 0,
      connector: connector(filters.difficulties),
      summary: pillSummary(filters.difficulties),
      editor: (
        <MultiSelectList
          options={DIFFICULTY_OPTIONS}
          selected={filters.difficulties}
          appearance="text"
          onToggle={(value) =>
            onChange({ ...filters, difficulties: toggled(filters.difficulties, value) })
          }
        />
      ),
    },
    {
      id: "topics",
      label: "Topic",
      active: filters.topics.length > 0,
      connector: connector(filters.topics),
      summary: pillSummary(filters.topics.map((topic) => label(topicOptions, topic))),
      editor: (
        <MultiSelectList
          options={topicOptions}
          selected={filters.topics}
          onToggle={(value) => onChange({ ...filters, topics: toggled(filters.topics, value) })}
          searchable
        />
      ),
    },
    {
      id: "sites",
      label: "Site",
      active: filters.sites.length > 0,
      connector: connector(filters.sites),
      summary: pillSummary(filters.sites.map((site) => label(SITE_OPTIONS, site))),
      editor: (
        <MultiSelectList
          options={SITE_OPTIONS}
          selected={filters.sites}
          appearance="text"
          onToggle={(value) => onChange({ ...filters, sites: toggled(filters.sites, value) })}
        />
      ),
    },
  ];

  return (
    <FilterBar
      search={{
        value: filters.query,
        onChange: (query) => onChange({ ...filters, query }),
        label: "Search problems",
        placeholder: "Search problems",
      }}
      fields={fields}
      editing={editing}
      onEditingChange={setEditing}
      pending={pending}
      onPendingChange={setPending}
      onRemove={(field) => {
        setPending((list) => list.filter((item) => item !== field));
        onChange({ ...filters, [field]: [] });
      }}
      onClear={() => {
        setPending([]);
        onChange(NO_FILTERS);
      }}
      summary={summary}
      className={className}
    />
  );
}
