"use client";

import { Check } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useMemo, useRef, useState, useTransition } from "react";
import { ListPageHeader } from "@/components/shell/page-header";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { EmptyState } from "@/components/ui/empty-state";
import { CollapseAllButton } from "@/features/knowledge/collapse-all";
import {
  EMPTY_KNOWLEDGE_FILTERS,
  isFiltering,
  KnowledgeFilterBar,
  type KnowledgeFilters,
} from "@/features/knowledge/knowledge-filter-bar";
import { Section, TopicSections } from "@/features/knowledge/knowledge-list";
import { useSectionCollapse } from "@/features/knowledge/use-section-collapse";
import { fuzzyScoreFields } from "@/lib/fuzzy";
import type { ItemState } from "@/lib/library/unlock";
import { groupByTopic } from "@/lib/topic-groups";
import type { Topic } from "@/lib/types";
import type { LibraryDetail } from "./detail";
import { LibrarySheet } from "./library-sheet";
import type { OverviewItem } from "./queries";

const STATE_LABEL: Record<ItemState, string | null> = {
  locked: null,
  unlocked: "Unlocked",
  added: "Added",
  newer: "Added, newer version",
};

export const KIND_LABEL = { template: "Template", pattern: "Pattern" } as const;

/** Where an item opens: the Library with its sheet. `/library/<slug>` redirects here. */
export const libraryItemHref = (slug: string) => `/library?item=${encodeURIComponent(slug)}`;

/**
 * The Library: search and Topic filter, then one section per Topic, like Templates and Patterns.
 * An item opens in the detail sheet over it (`?item=<slug>`); its body is loaded by the page.
 */
export function LibraryList({
  items,
  topics,
  detail,
  initialSections,
}: {
  items: OverviewItem[];
  topics: Topic[];
  /** The page's open and closed sections, from its cookie. */
  initialSections: string | undefined;
  /** The item named in the URL, when there is one. */
  detail: LibraryDetail | null;
}) {
  const router = useRouter();
  const [filters, setFilters] = useState<KnowledgeFilters>(EMPTY_KNOWLEDGE_FILTERS);
  // What is shown leads the URL: the sheet opens with the teaser at once and closes at once, and
  // follows the URL when it changes otherwise (Back, Forward).
  const loaded = detail?.item.slug ?? null;
  const [shown, setShown] = useState(loaded);
  const [lastLoaded, setLastLoaded] = useState(loaded);
  if (loaded !== lastLoaded) {
    setLastLoaded(loaded);
    setShown(loaded);
  }
  const [loading, startLoading] = useTransition();
  /** Opened from this list, so the entry behind the sheet is the list: Back closes it. */
  const openedHere = useRef(false);

  const openItem = (slug: string) => {
    setShown(slug);
    openedHere.current = true;
    startLoading(() => router.push(libraryItemHref(slug), { scroll: false }));
  };
  const closeItem = () => {
    setShown(null);
    if (openedHere.current) router.back();
    else router.replace("/library", { scroll: false });
    openedHere.current = false;
  };
  const shownTeaser = shown
    ? ((detail?.item.slug === shown ? detail.item : null) ??
      items.find((item) => item.slug === shown) ??
      null)
    : null;
  const topicIds = useMemo(() => new Map(topics.map((topic) => [topic.name, topic.id])), [topics]);
  const topicNames = useMemo(
    () => new Map(topics.map((topic) => [topic.id, topic.name])),
    [topics],
  );
  const topicIdsOf = useMemo(
    () => (item: OverviewItem) => {
      const id = topicIds.get(item.topic);
      return id ? [id] : [];
    },
    [topicIds],
  );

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
      const score = fuzzyScoreFields(query, item.title, [
        item.summary,
        KIND_LABEL[item.kind],
        ...ids.map((id) => topicNames.get(id) ?? item.topic),
      ]);
      return score > 0 ? [{ item, score }] : [];
    });
    if (query) scored.sort((a, b) => b.score - a.score);
    return scored.map((entry) => entry.item);
  }, [items, filters, topicIdsOf, topicNames]);

  const filtering = isFiltering(filters);
  const sections = useMemo(
    () => groupByTopic(visible, topics, topicIdsOf),
    [visible, topics, topicIdsOf],
  );
  const sectionsId = useId();
  const collapse = useSectionCollapse({
    page: "library",
    initial: initialSections,
    keys: sections.map((section) => section.key),
    filtering,
  });

  return (
    <div className="flex h-viewport flex-col">
      <ListPageHeader
        title="Library"
        filterBar={
          <KnowledgeFilterBar
            filters={filters}
            onChange={setFilters}
            topicOptions={topicOptions}
            searchLabel="Search the library"
            placeholder="Search the library..."
            summary={filtering ? `${visible.length} of ${items.length}` : null}
            extra={
              sections.length ? (
                <CollapseAllButton
                  expanded={collapse.anyOpen}
                  onToggle={collapse.toggleAll}
                  controls={sectionsId}
                />
              ) : null
            }
          />
        }
      />
      <div className="relative min-h-0 flex-1 overflow-y-auto">
        {sections.length ? (
          <TopicSections id={sectionsId}>
            {sections.map((section) => (
              <Section
                key={section.key}
                section={section}
                open={collapse.isOpen(section.key)}
                onToggle={() => collapse.toggle(section.key)}
              >
                {section.items.map((item) => (
                  <LibraryCard key={item.id} item={item} onOpen={openItem} />
                ))}
              </Section>
            ))}
          </TopicSections>
        ) : (
          <EmptyState
            title={items.length ? "Nothing matches" : "The library is empty"}
            description={items.length ? "Try fewer words or remove a filter." : undefined}
            action={
              items.length ? (
                <Button size="sm" onClick={() => setFilters(EMPTY_KNOWLEDGE_FILTERS)}>
                  Clear filters
                </Button>
              ) : undefined
            }
          />
        )}
      </div>
      {shownTeaser ? (
        <LibrarySheet
          key={shownTeaser.slug}
          teaser={shownTeaser}
          topic={topics.find((topic) => topic.name === shownTeaser.topic) ?? null}
          detail={!loading && detail?.item.slug === shownTeaser.slug ? detail : null}
          onClose={closeItem}
        />
      ) : null}
    </div>
  );
}

function LibraryCard({ item, onOpen }: { item: OverviewItem; onOpen: (slug: string) => void }) {
  const state = STATE_LABEL[item.state];
  return (
    <article className="mb-4 flex break-inside-avoid flex-col gap-2 rounded-card border border-gray-6 p-4">
      <header className="flex items-start justify-between gap-3">
        <h3 className="min-w-0 font-semibold text-16 tracking-tight">
          <Link
            href={libraryItemHref(item.slug)}
            prefetch={false}
            scroll={false}
            onClick={(event) => {
              if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
              event.preventDefault();
              onOpen(item.slug);
            }}
            className="rounded-chip hover:underline"
          >
            {item.title}
          </Link>
        </h3>
        <Chip className="shrink-0">{KIND_LABEL[item.kind]}</Chip>
      </header>
      <p className="text-13 text-gray-11">{item.summary}</p>
      {state ? (
        <p className="flex items-center gap-1 text-12 text-gray-11">
          {item.state === "added" || item.state === "newer" ? (
            <Check className="size-3" strokeWidth={1.5} aria-hidden="true" />
          ) : null}
          {state}
        </p>
      ) : null}
    </article>
  );
}
