"use client";

import { ChevronDown, type LucideIcon, Plus } from "lucide-react";
import Link from "next/link";
import { Fragment, type ReactNode, useEffect, useId, useMemo, useRef, useState } from "react";
import { useDemo } from "@/components/shell/demo";
import { ListPageHeader } from "@/components/shell/page-header";
import { useSpotlight } from "@/components/shell/spotlight";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Spotlight } from "@/components/ui/spotlight";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/cn";
import { DEMO_DISABLED_HINT } from "@/lib/demo/config";
import { fuzzyScoreFields } from "@/lib/fuzzy";
import { groupByTopic, type TopicSection } from "@/lib/topic-groups";
import type { Topic } from "@/lib/types";
import { CollapseAllButton } from "./collapse-all";
import type { EditorProps } from "./editor-sheet";
import { type EditorKind, findEntry, NEW_ENTRY } from "./editor-url";
import { showEntry } from "./entry-title";
import {
  EMPTY_KNOWLEDGE_FILTERS,
  isFiltering,
  KnowledgeFilterBar,
  type KnowledgeFilters,
} from "./knowledge-filter-bar";
import { topicOptions } from "./topic-options";
import { useEntryEditor } from "./use-entry-editor";
import { useSectionCollapse } from "./use-section-collapse";

const SECTION_PAGE = { template: "templates", pattern: "patterns" } as const;

/**
 * The Overview of Templates or Patterns: search and Topic filter, then one section per Topic, with
 * the Editor over it. Cards are laid out here and only the matching ones are in the DOM; nothing
 * is fetched.
 */
export function KnowledgeList<T extends { id: string; slug?: string | null }>({
  items,
  topics,
  initialTopic,
  initialSections,
  kind,
  title,
  empty,
  topicIdsOf,
  versionOf,
  searchText,
  renderCard,
  renderEditor,
}: {
  items: T[];
  topics: Topic[];
  /** `?topic=<id>` from a link elsewhere in the app. */
  initialTopic: string | null;
  /** The page's open and closed sections, from its cookie. */
  initialSections: string | undefined;
  kind: EditorKind;
  title: string;
  /** Shown while there are no items at all. */
  empty: { icon: LucideIcon; description: string };
  topicIdsOf: (item: T) => string[];
  /** Changes with every save (`updated_at`): the Editor closes once the list shows the save. */
  versionOf: (item: T) => string;
  /** The title (matched fuzzily) and the other text the search looks through. */
  searchText: (item: T) => { title: string; others: string[] };
  renderCard: (item: T, onOpen: (id: string) => void) => ReactNode;
  renderEditor: (props: EditorProps<T>) => ReactNode;
}) {
  const noun = `${kind}s`;
  const demo = useDemo();
  const spotlight = useSpotlight();
  // Arrived from a Get-started banner action: New is spotlit once.
  const spotlit = spotlight?.arrival === (kind === "template" ? "/templates" : "/patterns");
  const { notify } = useToast();
  const editor = useEntryEditor(kind, items, versionOf);
  const { target, open, close } = editor;
  const found = findEntry(items, target);
  // Deleted elsewhere while open: keep showing it, so the text in the Editor is not lost.
  const lastOpen = useRef<T | null>(null);
  if (found) lastOpen.current = found;
  const entry = found ?? (lastOpen.current ? findEntry([lastOpen.current], target) : null);

  // A link to an item that is gone (deleted, or never ours). Only on arrival: while the Editor is
  // open, the item may leave the list because it was just deleted there.
  const missing = useRef<string | null>(null);
  // biome-ignore lint/correctness/useExhaustiveDependencies: checked once per target
  useEffect(() => {
    if (target === null) missing.current = null;
    if (target === null || target === NEW_ENTRY || entry || missing.current === target) return;
    missing.current = target; // Once per visit, also when React runs effects twice (development).
    notify(`That ${kind} no longer exists.`, "danger");
    close({ force: true });
  }, [target]);

  const [filters, setFilters] = useState<KnowledgeFilters>({
    ...EMPTY_KNOWLEDGE_FILTERS,
    topics: initialTopic && topics.some((topic) => topic.id === initialTopic) ? [initialTopic] : [],
  });
  // A Topic link followed from the Editor changes the query of the page we are already on.
  const [seenTopic, setSeenTopic] = useState(initialTopic);
  if (initialTopic !== seenTopic) {
    setSeenTopic(initialTopic);
    if (topics.some((topic) => topic.id === initialTopic))
      setFilters({ ...EMPTY_KNOWLEDGE_FILTERS, topics: [initialTopic as string] });
  }
  const topicName = useMemo(() => new Map(topics.map((topic) => [topic.id, topic.name])), [topics]);

  const filterOptions = useMemo(() => topicOptions(topics), [topics]);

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

  const sectionsId = useId();
  const collapse = useSectionCollapse({
    page: SECTION_PAGE[kind],
    initial: initialSections,
    keys: sections.map((section) => section.key),
    filtering,
  });
  const { state: collapseState, isOpen: isSectionOpen, toggle: toggleSection } = collapse;

  // Rendering every card takes a while; opening and closing the Editor must not.
  // biome-ignore lint/correctness/useExhaustiveDependencies: the section callbacks change only with these
  const cards = useMemo(
    () => (
      <TopicSections id={sectionsId}>
        {sections.map((section) => (
          <Section
            key={section.key}
            section={section}
            open={isSectionOpen(section.key)}
            onToggle={() => toggleSection(section.key)}
          >
            {section.items.map((item) => (
              <Fragment key={item.id}>{renderCard(item, open)}</Fragment>
            ))}
          </Section>
        ))}
      </TopicSections>
    ),
    [sections, collapseState, filtering, sectionsId, renderCard, open],
  );

  // A new item, once the Editor has closed (it waits for the list to have it). Tried once: the
  // focus must not jump there later, out of the search field.
  const { reveal } = editor;
  // biome-ignore lint/correctness/useExhaustiveDependencies: runs when the Editor closes
  useEffect(() => {
    const id = reveal.current;
    if (!id || target !== null) return;
    reveal.current = null;
    const name = document.querySelector<HTMLElement>(`a[data-entry="${id}"]`);
    if (name) showEntry(name);
    else if (items.some((item) => item.id === id))
      notify(`Saved. The search or filter hides the new ${kind}.`);
  }, [target]);

  const newButton = (
    <Button
      variant="primary"
      disabled={demo}
      title={demo ? DEMO_DISABLED_HINT : undefined}
      onClick={() => {
        if (spotlit) spotlight?.used();
        open(NEW_ENTRY);
      }}
    >
      <Plus strokeWidth={1.5} />
      New {kind}
      {spotlit ? <Spotlight /> : null}
    </Button>
  );

  return (
    <div className="flex h-viewport flex-col">
      <ListPageHeader
        title={title}
        actions={items.length ? newButton : null}
        filterBar={
          items.length ? (
            <KnowledgeFilterBar
              filters={filters}
              onChange={setFilters}
              topicOptions={filterOptions}
              searchLabel={`Search ${noun}`}
              placeholder={`Search ${noun}...`}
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
          ) : null
        }
      />
      {/* `relative` keeps the visually hidden text inside from stretching the document. */}
      <div className="relative min-h-0 flex-1 overflow-y-auto">
        {!items.length ? (
          <EmptyState
            icon={empty.icon}
            title={`No ${noun} yet`}
            description={empty.description}
            action={
              <div className="flex flex-wrap items-center gap-2">
                {newButton}
                <Button asChild variant="ghost">
                  <Link href="/library" prefetch={false}>
                    Browse the library
                  </Link>
                </Button>
              </div>
            }
          />
        ) : sections.length ? (
          cards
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
      </div>
      {target === NEW_ENTRY && !demo ? (
        <Fragment key={NEW_ENTRY}>{renderEditor({ entry: null, editor, gone: false })}</Fragment>
      ) : entry ? (
        <Fragment key={entry.id}>{renderEditor({ entry, editor, gone: !found })}</Fragment>
      ) : null}
    </div>
  );
}

/** The column of Topic sections under the Page header; Collapse all controls it. */
export function TopicSections({ id, children }: { id: string; children: ReactNode }) {
  return (
    <div id={id} className="flex flex-col px-4 pt-2 pb-16">
      {children}
    </div>
  );
}

/** One Topic: header with its name only (no count, no dot), collapsible (`useSectionCollapse`). */
export function Section<T>({
  section,
  open,
  onToggle,
  children,
}: {
  section: TopicSection<T>;
  open: boolean;
  onToggle: () => void;
  children: ReactNode;
}) {
  const name = section.topic?.name ?? "No topic";
  return (
    <section
      aria-label={name}
      data-topic-section={section.key}
      className={cn("flex flex-col", open && "not-last:pb-10")}
    >
      <h2>
        <button
          type="button"
          aria-expanded={open}
          onClick={onToggle}
          className="flex h-10 w-full items-center gap-2 rounded-control text-left hover:bg-gray-2"
        >
          <ChevronDown
            className={cn(
              "size-4 shrink-0 text-gray-10 transition-transform",
              !open && "-rotate-90",
            )}
            strokeWidth={1.5}
          />
          <span className="font-semibold text-16 text-gray-12 tracking-tight">{name}</span>
        </button>
      </h2>
      {open ? <div className="gap-4 pt-4 lg:columns-2 2xl:columns-3">{children}</div> : null}
    </section>
  );
}
