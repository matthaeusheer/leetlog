"use client";

import { type ReactNode, useState } from "react";
import type { ChipOption } from "@/components/ui/chip-select";
import { FilterBar, type FilterFieldView } from "@/components/ui/filter-bar";
import { MultiSelectList } from "@/components/ui/multi-select-list";

export type KnowledgeFilters = { query: string; topics: string[] };
export const EMPTY_KNOWLEDGE_FILTERS: KnowledgeFilters = { query: "", topics: [] };

export function isFiltering(filters: KnowledgeFilters) {
  return filters.query.trim() !== "" || filters.topics.length > 0;
}

type Field = "topics";

/**
 * Search + Topic filter for Templates, Patterns and Graph: the Tracker's filter design with the
 * one field these pages share. The same bar takes more fields when a page gets more to filter by.
 */
export function KnowledgeFilterBar({
  filters,
  onChange,
  topicOptions,
  searchLabel,
  placeholder,
  summary,
  extra,
  className,
}: {
  filters: KnowledgeFilters;
  onChange: (filters: KnowledgeFilters) => void;
  topicOptions: ChipOption[];
  searchLabel: string;
  placeholder: string;
  /** e.g. "8 of 40", shown only while filtering. */
  summary: string | null;
  /** The page's own control after the Filter button (Collapse all). */
  extra?: ReactNode;
  className?: string;
}) {
  const [editing, setEditing] = useState<Field | null>(null);
  const [pending, setPending] = useState<Field[]>([]);

  const toggle = (value: string) =>
    onChange({
      ...filters,
      topics: filters.topics.includes(value)
        ? filters.topics.filter((id) => id !== value)
        : [...filters.topics, value],
    });

  const labels = filters.topics.map(
    (id) => topicOptions.find((option) => option.value === id)?.label ?? id,
  );
  const fields: FilterFieldView<Field>[] = [
    {
      id: "topics",
      label: "Topic",
      active: filters.topics.length > 0,
      connector: filters.topics.length > 1 ? "is any of" : "is",
      summary: !labels.length
        ? "…"
        : labels.length <= 2
          ? labels.join(", ")
          : `${labels.length} selected`,
      editor: (
        <MultiSelectList
          options={topicOptions}
          selected={filters.topics}
          onToggle={toggle}
          searchable
        />
      ),
    },
  ];

  return (
    <FilterBar
      search={{
        value: filters.query,
        onChange: (query) => onChange({ ...filters, query }),
        label: searchLabel,
        placeholder,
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
        onChange(EMPTY_KNOWLEDGE_FILTERS);
      }}
      summary={summary}
      extra={extra}
      className={className}
    />
  );
}
