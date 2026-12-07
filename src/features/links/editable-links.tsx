"use client";

import { Link2, Plus, X } from "lucide-react";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { useDemo } from "@/components/shell/demo";
import { Button } from "@/components/ui/button";
import { LinkPicker, type PickerKind, type PickerOption } from "@/components/ui/link-picker";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/cn";
import { DEMO_DISABLED_HINT } from "@/lib/demo/config";
import { ENTITY_KINDS } from "@/lib/entity-kinds";
import type { EntityRef } from "@/lib/links";
import { addLink, getLinks, removeLink, type Suggestions, searchEntities } from "./actions";
import { linkGroups, PANEL_LINKS_SHOWN } from "./group";
import { LinkChip, LinksPanel } from "./links-panel";
import { LinkGroupList } from "./more-links";
import type { LinkedEntity } from "./queries";
import type { RowKind } from "./search";

const toLink = (option: PickerOption, pending = false): LinkedEntity => ({
  kind: option.kind,
  id: option.id,
  title: option.title,
  ...(pending ? { pending } : {}),
});

/**
 * The links of one entity and how to change them. One list feeds the entity's kind rows and its
 * generic Links section, so each link shows exactly once.
 */
export type LinksState = {
  links: LinkedEntity[];
  /** Hidden from the pickers: an entry cannot link to itself. */
  self?: EntityRef;
  add: (option: PickerOption) => void;
  remove: (link: LinkedEntity) => void;
};

/**
 * Links + backlinks of a stored entity, saved as they change (optimistically, rolled back on a
 * failure). Pass `initial` from the server, or omit it to fetch on mount. The action's response
 * already carries the refreshed page, so nothing is fetched again here. `onChange` hears every
 * change once the links are known (a summary elsewhere on the page, such as the Tracker's).
 */
export function useStoredLinks(
  self: EntityRef,
  initial?: LinkedEntity[],
  onChange?: (links: LinkedEntity[]) => void,
): LinksState {
  const [links, setLinks] = useState<LinkedEntity[]>(initial ?? []);
  const [loaded, setLoaded] = useState(initial !== undefined);
  const { notify } = useToast();

  const { kind, id } = self;
  const hasInitial = initial !== undefined;
  useEffect(() => {
    if (hasInitial) return;
    getLinks({ kind, id })
      .then((result) => {
        if (!result.ok) return notify(`Links: ${result.error}`, "danger");
        setLinks(result.data);
        setLoaded(true);
      })
      .catch(() => notify("Links could not be loaded.", "danger"));
  }, [hasInitial, kind, id, notify]);

  const report = useRef(onChange);
  report.current = onChange;
  useEffect(() => {
    if (loaded) report.current?.(links);
  }, [loaded, links]);

  return {
    links,
    self,
    add: async (option) => {
      const optimistic = toLink(option, true);
      setLinks((list) => [...list, optimistic]);
      const result = await addLink(self, { kind: option.kind, id: option.id }).catch(() => ({
        ok: false as const,
        error: "the server could not be reached",
      }));
      if (!result.ok) {
        setLinks((list) => list.filter((link) => link !== optimistic));
        return notify(`Not linked: ${result.error}`, "danger");
      }
      setLinks((list) => list.map((link) => (link === optimistic ? toLink(option) : link)));
    },
    remove: async (link) => {
      setLinks((list) => list.filter((item) => item !== link));
      const result = await removeLink(self, { kind: link.kind, id: link.id }).catch(() => ({
        ok: false as const,
        error: "the server could not be reached",
      }));
      if (!result.ok) {
        setLinks((list) => [...list, link]);
        notify(`Not removed: ${result.error}`, "danger");
      }
    },
  };
}

/**
 * The Editors' own rows, the same in both: Problems, Patterns, Templates (each with its Suggested
 * links). Topics are in the Topic picker; the Links section lists anything else.
 */
export const EDITOR_LINK_ROWS = ["problem", "pattern", "template"] as const;

const ROW_LABELS: Record<RowKind, { label: string; singular: string }> = {
  problem: { label: "Problems", singular: "problem" },
  template: { label: "Templates", singular: "template" },
  pattern: { label: "Patterns", singular: "pattern" },
};

/** Links of an entity that is not stored yet: kept by the caller until it is saved. */
export function draftLinksState(
  links: LinkedEntity[],
  onChange: (links: LinkedEntity[]) => void,
): LinksState {
  return {
    links,
    add: (option) => onChange([...links, toLink(option)]),
    remove: (link) => onChange(links.filter((item) => item !== link)),
  };
}

/**
 * The kind rows, then the generic Links section, over links the caller holds (when something else,
 * such as the Topic picker, changes the same links). Kinds in `hide` show nowhere here. The Links
 * section shows only while there are links of a kind with no row (a Template's Topic links, which
 * its one-Topic picker does not hold), so they can still be seen and removed.
 */
export function LinksSections({
  state,
  rows,
  topics,
  hide = [],
  suggestions,
}: {
  state: LinksState;
  /** Kinds that get their own row above the generic Links section. */
  rows: readonly RowKind[];
  /**
   * The entity's Topics: their items are listed early in the rows' pickers. Defaults to its
   * Topic links (a Pattern's Topics).
   */
  topics?: string[];
  hide?: readonly PickerKind[];
  /** Suggested links (`useSuggestions`): chips after each row, a group on top of its picker. */
  suggestions?: Suggestions;
}) {
  const elsewhere: readonly PickerKind[] = [...rows, ...hide];
  const rest = state.links.some((link) => !elsewhere.includes(link.kind));
  return (
    <>
      <KindLinkRows
        state={state}
        rows={rows}
        suggestions={suggestions}
        topics={
          topics ?? state.links.filter((link) => link.kind === "topic").map((link) => link.id)
        }
      />
      {rest ? <LinksSection state={state} hide={elsewhere} /> : null}
    </>
  );
}

/** One `KindLinks` row per kind, stacked as one block. */
export function KindLinkRows({
  state,
  rows,
  topics,
  suggestions,
  touch = false,
}: {
  state: LinksState;
  rows: readonly RowKind[];
  topics?: string[];
  suggestions?: Suggestions;
  /**
   * In a phone form (the Log sheet): every chip, "+" and remove button a 44px tap target, and
   * chips do not open their item (that would leave the form).
   */
  touch?: boolean;
}) {
  if (!rows.length) return null;
  return (
    <div className={cn("flex flex-col", touch ? "gap-4" : "gap-3")}>
      {rows.map((kind) => (
        <KindLinks
          key={kind}
          state={state}
          kind={kind}
          topics={topics}
          suggested={suggestions?.[kind]}
          touch={touch}
        />
      ))}
    </div>
  );
}

const excludeKeys = ({ links, self }: LinksState) =>
  [...(self ? [self] : []), ...links].map((item) => `${item.kind}:${item.id}`);

/** Removing a link; nothing while it is still being stored (that would race the add). */
function RemoveButton({
  state,
  link,
  touch = false,
}: {
  state: LinksState;
  link: LinkedEntity;
  touch?: boolean;
}) {
  const demo = useDemo();
  if (demo || link.pending) return null;
  return (
    <button
      type="button"
      aria-label={`Remove link to ${link.title}`}
      className={cn(
        "inline-flex shrink-0 items-center justify-center text-fg-subtle hover:text-fg",
        touch
          ? "-ml-2 h-full w-tap rounded-r-control focus-visible:-outline-offset-2 active:bg-element-hover"
          : "mr-1 size-4 rounded-chip hover:bg-element-hover",
      )}
      onClick={() => state.remove(link)}
    >
      <X className={touch ? "size-4" : "size-3"} strokeWidth={1.5} />
    </button>
  );
}

/** Up to 3 Suggested links as dashed chips: a click links one. */
const SUGGESTED_CHIPS = 3;

/**
 * One kind's links as a labelled row of chips, with a "+" picker of that kind only, then its
 * Suggested links. Before typing the picker lists the Suggested links, then items sharing
 * `topics`, then the most recently updated.
 */
function KindLinks({
  state,
  kind,
  topics = [],
  suggested = [],
  touch = false,
}: {
  state: LinksState;
  kind: RowKind;
  topics?: string[];
  suggested?: Suggestions[RowKind];
  touch?: boolean;
}) {
  const demo = useDemo();
  const exclude = excludeKeys(state);
  const open = demo ? [] : suggested.filter((item) => !exclude.includes(`${item.kind}:${item.id}`));
  const chips = open.filter((item) => item.chip).slice(0, SUGGESTED_CHIPS);
  const own = state.links.filter((link) => link.kind === kind);
  // Keys, so the search (and with it the picker's request) only changes when the ids do.
  const topicKey = topics.join(",");
  const skipKey = [...(state.self?.kind === kind ? [state.self] : []), ...own]
    .map((item) => item.id)
    .join(",");
  const search = useCallback(
    (query: string) =>
      searchEntities(query, {
        kind,
        topics: topicKey ? topicKey.split(",") : [],
        skip: skipKey ? skipKey.split(",") : [],
      }),
    [kind, topicKey, skipKey],
  );
  const [group] = linkGroups(own, PANEL_LINKS_SHOWN);
  const { label, singular } = ROW_LABELS[kind];
  const labelId = useId();
  const picker = demo ? (
    <Button
      size="icon-sm"
      variant={touch ? "secondary" : "ghost"}
      className={touch ? "size-tap" : undefined}
      disabled
      aria-label={`Link ${singular}`}
      title={DEMO_DISABLED_HINT}
    >
      <Plus strokeWidth={1.5} />
    </Button>
  ) : (
    <LinkPicker
      compact
      label={`Link ${singular}`}
      kinds={[kind]}
      onSearch={search}
      exclude={exclude}
      onPick={state.add}
      suggested={open}
      touch={touch}
    />
  );
  const suggestedChips = chips.map((option) => (
    <SuggestedChip
      key={`${option.kind}:${option.id}`}
      option={option}
      onPick={state.add}
      touch={touch}
    />
  ));

  return (
    <section className="flex flex-col gap-1" aria-labelledby={labelId}>
      <h3 id={labelId} className="font-medium text-12 text-fg-muted">
        {label}
      </h3>
      {group ? (
        <LinkGroupList
          group={group}
          className={cn("flex flex-wrap items-center", touch ? "gap-2" : "gap-1")}
          touch={touch}
          trailing={
            <>
              <li className="flex items-center">{picker}</li>
              {suggestedChips}
            </>
          }
        >
          {(items) =>
            items.map((link) => (
              <LinkChip
                key={`${link.kind}:${link.id}`}
                link={link}
                touch={touch}
                remove={<RemoveButton state={state} link={link} touch={touch} />}
              />
            ))
          }
        </LinkGroupList>
      ) : (
        <ul className={cn("flex flex-wrap items-center", touch ? "gap-2" : "gap-1")}>
          <li className="flex items-center">{picker}</li>
          {suggestedChips}
        </ul>
      )}
    </section>
  );
}

/** A Suggested link: a dashed chip; a click links it. */
function SuggestedChip({
  option,
  onPick,
  touch = false,
}: {
  option: PickerOption;
  onPick: (option: PickerOption) => void;
  touch?: boolean;
}) {
  const number = option.detail?.replace(/^#/, "");
  return (
    <li className="flex max-w-full">
      <button
        type="button"
        aria-label={`Link suggested ${option.kind} ${option.title}`}
        className={cn(
          "flex min-w-0 items-center gap-1 rounded-control border border-line-strong border-dashed text-fg-muted outline-none hover:border-gray-9 hover:text-fg focus-visible:ring-2 focus-visible:ring-accent",
          touch ? "h-tap px-3 text-14 active:bg-element" : "h-6 px-2 text-13",
        )}
        onClick={() => onPick(option)}
      >
        {number ? (
          <span className="font-mono text-12 text-fg-subtle tabular-nums">{number}</span>
        ) : null}
        <span className="truncate">{option.title}</span>
      </button>
    </li>
  );
}

/** The generic Links section: every kind but `hide`, with one picker over those kinds. */
export function LinksSection({
  state,
  hide = [],
}: {
  state: LinksState;
  hide?: readonly PickerKind[];
}) {
  const demo = useDemo();
  const search = useCallback((query: string) => searchEntities(query), []);
  const kinds = ENTITY_KINDS.map(({ kind }) => kind).filter((kind) => !hide.includes(kind));
  return (
    <LinksPanel
      links={state.links}
      hide={hide}
      actions={
        demo ? (
          <Button size="sm" disabled title={DEMO_DISABLED_HINT}>
            <Link2 strokeWidth={1.5} />
            Add link
          </Button>
        ) : (
          <LinkPicker
            label="Add link"
            kinds={kinds}
            onSearch={search}
            exclude={excludeKeys(state)}
            onPick={state.add}
          />
        )
      }
      renderRemove={(link) => <RemoveButton state={state} link={link} />}
    />
  );
}
