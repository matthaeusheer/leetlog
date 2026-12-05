"use client";

import { type ReactNode, useState } from "react";
import type { ChipOption } from "@/components/ui/chip-select";
import { FilterBar, type FilterFieldView } from "@/components/ui/filter-bar";
import { MultiSelectList } from "@/components/ui/multi-select-list";
import type { EntityKind } from "@/lib/types";

/** `kinds`: the Graph's Kind filter (empty: every kind); the other pages leave it empty. */
export type KnowledgeFilters = { query: string; topics: string[]; kinds: EntityKind[] };
export const EMPTY_KNOWLEDGE_FILTERS: KnowledgeFilters = { query: "", topics: [], kinds: [] };

export function isFiltering(filters: KnowledgeFilters) {
  return filters.query.trim() !== "" || filters.topics.length > 0 || filters.kinds.length > 0;
}

type Field = "kinds" | "topics";

function toggled<V extends string>(list: V[], value: V) {
  return list.includes(value) ? list.filter((item) => item !== value) : [...list, value];
}

/** The pill's value: up to two labels, then a count. */
function pillSummary(labels: string[]) {
  if (!labels.length) return "…";
  return labels.length <= 2 ? labels.join(", ") : `${labels.length} selected`;
}

/**
 * Search + Topic filter for Templates, Patterns and Graph: the Tracker's filter design with the
 * one field these pages share, plus Kind where the page passes `kindOptions` (the Graph).
 */
export function KnowledgeFilterBar({
  filters,
  onChange,
  topicOptions,
  kindOptions,
  searchLabel,
  placeholder,
  summary,
  extra,
  className,
}: {
  filters: KnowledgeFilters;
  onChange: (filters: KnowledgeFilters) => void;
  topicOptions: ChipOption[];
  /** Offer a Kind filter over these kinds (the Graph). */
  kindOptions?: ChipOption<EntityKind>[];
  searchLabel: string;
  placeholder: string;
  /** e.g. "8 of 40", shown only while filtering. */
  summary: string | null;
  /** The page's own control after the Filter button (Collapse all, Reset view). */
  extra?: ReactNode;
  className?: string;
}) {
  const [editing, setEditing] = useState<Field | null>(null);
  const [pending, setPending] = useState<Field[]>([]);

  const labelOf = (options: ChipOption[] | undefined, value: string) =>
    options?.find((option) => option.value === value)?.label ?? value;
  const fields: FilterFieldView<Field>[] = [
    ...(kindOptions
      ? [
          {
            id: "kinds" as const,
            label: "Kind",
            active: filters.kinds.length > 0,
            connector: filters.kinds.length > 1 ? "is any of" : "is",
            summary: pillSummary(filters.kinds.map((kind) => labelOf(kindOptions, kind))),
            editor: (
              <MultiSelectList
                options={kindOptions}
                selected={filters.kinds}
                onToggle={(kind) => onChange({ ...filters, kinds: toggled(filters.kinds, kind) })}
              />
            ),
          },
        ]
      : []),
    {
      id: "topics",
      label: "Topic",
      active: filters.topics.length > 0,
      connector: filters.topics.length > 1 ? "is any of" : "is",
      summary: pillSummary(filters.topics.map((id) => labelOf(topicOptions, id))),
      editor: (
        <MultiSelectList
          options={topicOptions}
          selected={filters.topics}
          onToggle={(id) => onChange({ ...filters, topics: toggled(filters.topics, id) })}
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
