"use client";

import { ChevronDown } from "lucide-react";
import { Fragment, type ReactNode, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { cn } from "@/lib/cn";
import { fuzzyScoreFields } from "@/lib/fuzzy";
import { tintStyle } from "@/lib/tints";
import { groupByTopic, type TopicSection } from "@/lib/topic-groups";
import type { Topic } from "@/lib/types";
import {
  EMPTY_KNOWLEDGE_FILTERS,
  isFiltering,
  KnowledgeFilterBar,
  type KnowledgeFilters,
} from "./knowledge-filter-bar";

/**
 * The Templates and Patterns pages: search and Topic filter, then one section per Topic. Cards
 * are laid out here and only the matching ones are in the DOM; nothing is fetched.
 */
export function KnowledgeList<T>({
  items,
  topics,
  initialTopic,
  noun,
  topicIdsOf,
  searchText,
  keyOf,
  renderCard,
}: {
  items: T[];
  topics: Topic[];
  /** `?topic=<id>` from a link elsewhere in the app. */
  initialTopic: string | null;
  /** Plural, lowercase: "templates". */
  noun: string;
  topicIdsOf: (item: T) => string[];
  /** The title (matched fuzzily) and the other text the search looks through. */
  searchText: (item: T) => { title: string; others: string[] };
  keyOf: (item: T) => string;
  renderCard: (item: T) => ReactNode;
}) {
  const [filters, setFilters] = useState<KnowledgeFilters>({
    ...EMPTY_KNOWLEDGE_FILTERS,
    topics: initialTopic && topics.some((topic) => topic.id === initialTopic) ? [initialTopic] : [],
  });
  const topicName = useMemo(() => new Map(topics.map((topic) => [topic.id, topic.name])), [topics]);

  const topicOptions = useMemo(
    () =>
      topics
        .filter((topic) => items.some((item) => topicIdsOf(item).includes(topic.id)))
        .map((topic) => ({ value: topic.id, label: topic.name, tint: topic.hue })),
    [topics, items, topicIdsOf],
  );

  const visible = useMemo(() => {
    const query = filters.query.trim();
    const scored = items.flatMap((item) => {
      const ids = topicIdsOf(item);
      if (filters.topics.length && !ids.some((id) => filters.topics.includes(id))) return [];
      if (!query) return [{ item, score: 0 }];
      const { title, others } = searchText(item);
      const score = fuzzyScoreFields(query, title, [
        ...others,
        ...ids.map((id) => topicName.get(id) ?? ""),
      ]);
      return score > 0 ? [{ item, score }] : [];
    });
    // Best match first while searching; otherwise the order the page was given.
    if (query) scored.sort((a, b) => b.score - a.score);
    return scored.map((entry) => entry.item);
  }, [items, filters, topicIdsOf, searchText, topicName]);

  const filtering = isFiltering(filters);
  const sections = useMemo(
    () => groupByTopic(visible, topics, topicIdsOf),
    [visible, topics, topicIdsOf],
  );

  return (
    <>
      <div className="-mx-4 lg:-mx-8">
        <KnowledgeFilterBar
          filters={filters}
          onChange={setFilters}
          topicOptions={topicOptions}
          className="px-2 lg:px-6"
          searchLabel={`Search ${noun}`}
          placeholder={`Search ${noun}`}
          summary={filtering ? `${visible.length} of ${items.length}` : null}
        />
      </div>
      {sections.length ? (
        <div className="flex flex-col gap-10 pt-6">
          {sections.map((section) => (
            <Section key={section.key} section={section} filtering={filtering}>
              {section.items.map((item) => (
                <Fragment key={keyOf(item)}>{renderCard(item)}</Fragment>
              ))}
            </Section>
          ))}
        </div>
      ) : (
        <EmptyState
          title={`No ${noun} match`}
          description="Try fewer words or remove a filter."
          action={
            <Button size="sm" onClick={() => setFilters(EMPTY_KNOWLEDGE_FILTERS)}>
              Clear filters
            </Button>
          }
        />
      )}
    </>
  );
}

/** One Topic: tinted header with the count, collapsible. Always open while filtering. */
function Section<T>({
  section,
  filtering,
  children,
}: {
  section: TopicSection<T>;
  filtering: boolean;
  children: ReactNode;
}) {
  const [collapsed, setCollapsed] = useState(false);
  const open = filtering || !collapsed;
  const name = section.topic?.name ?? "No topic";
  return (
    <section aria-label={name} data-topic-section={section.key} className="flex flex-col">
      <h2 className="border-gray-6 border-b">
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setCollapsed(open)}
          className="flex h-10 w-full items-center gap-2 rounded-control text-left hover:bg-gray-2"
        >
          <ChevronDown
            className={cn(
              "size-4 shrink-0 text-gray-10 transition-transform",
              !open && "-rotate-90",
            )}
            strokeWidth={1.5}
          />
          <span
            style={tintStyle(section.topic?.hue ?? null)}
            className="tint-solid size-2 shrink-0 rounded-full"
            aria-hidden="true"
          />
          <span className="font-semibold text-16 text-gray-12 tracking-tight">{name}</span>
          <span className="text-13 text-gray-10 tabular-nums">{section.items.length}</span>
        </button>
      </h2>
      {open ? <div className="gap-4 pt-4 lg:columns-2 2xl:columns-3">{children}</div> : null}
    </section>
  );
}
