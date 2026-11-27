"use client";

import { Link2, Plus, X } from "lucide-react";
import { useCallback, useEffect, useId, useState } from "react";
import { useDemo } from "@/components/shell/demo";
import { Button } from "@/components/ui/button";
import { LinkPicker, type PickerKind, type PickerOption } from "@/components/ui/link-picker";
import { useToast } from "@/components/ui/toast";
import { DEMO_DISABLED_HINT } from "@/lib/demo/config";
import { ENTITY_KINDS } from "@/lib/entity-kinds";
import type { EntityRef } from "@/lib/links";
import { addLink, getLinks, removeLink, searchEntities } from "./actions";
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
 * already carries the refreshed page, so nothing is fetched again here.
 */
export function useStoredLinks(self: EntityRef, initial?: LinkedEntity[]): LinksState {
  const [links, setLinks] = useState<LinkedEntity[]>(initial ?? []);
  const { notify } = useToast();

  const { kind, id } = self;
  const hasInitial = initial !== undefined;
  useEffect(() => {
    if (hasInitial) return;
    getLinks({ kind, id })
      .then((result) =>
        result.ok ? setLinks(result.data) : notify(`Links: ${result.error}`, "danger"),
      )
      .catch(() => notify("Links could not be loaded.", "danger"));
  }, [hasInitial, kind, id, notify]);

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

/** Problems get their own row in the Template and Pattern Editors. */
export const PROBLEM_LINK_ROWS = ["problem"] as const;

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

type RowOptions = {
  /** Kinds that get their own row above the generic Links section. */
  rows?: readonly RowKind[];
  /**
   * The entity's Topics: their items are suggested first in the rows' pickers. Defaults to its
   * Topic links (a Pattern's Topics).
   */
  topics?: string[];
};

/** A stored entity's links: its kind rows, then the generic Links section. */
export function EditableLinks({
  self,
  initial,
  rows = [],
  topics,
}: { self: EntityRef; initial?: LinkedEntity[] } & RowOptions) {
  const state = useStoredLinks(self, initial);
  return <LinksSections state={state} rows={rows} topics={topics} />;
}

/** The links of a draft, as `EditableLinks` shows them. */
export function DraftLinks({
  links,
  onChange,
  rows = [],
  topics,
}: { links: LinkedEntity[]; onChange: (links: LinkedEntity[]) => void } & RowOptions) {
  return <LinksSections state={draftLinksState(links, onChange)} rows={rows} topics={topics} />;
}

/**
 * The kind rows, then the generic Links section, over links the caller holds (when something else,
 * such as the Topic picker, changes the same links). Kinds in `hide` show nowhere here.
 */
export function LinksSections({
  state,
  rows,
  topics,
  hide = [],
}: {
  state: LinksState;
  rows: NonNullable<RowOptions["rows"]>;
  topics?: string[];
  hide?: readonly PickerKind[];
}) {
  return (
    <>
      <KindLinkRows
        state={state}
        rows={rows}
        topics={
          topics ?? state.links.filter((link) => link.kind === "topic").map((link) => link.id)
        }
      />
      <LinksSection state={state} hide={[...rows, ...hide]} />
    </>
  );
}

/** One `KindLinks` row per kind, stacked as one block. */
export function KindLinkRows({
  state,
  rows,
  topics,
}: {
  state: LinksState;
  rows: NonNullable<RowOptions["rows"]>;
  topics?: string[];
}) {
  if (!rows.length) return null;
  return (
    <div className="flex flex-col gap-3">
      {rows.map((kind) => (
        <KindLinks key={kind} state={state} kind={kind} topics={topics} />
      ))}
    </div>
  );
}

const excludeKeys = ({ links, self }: LinksState) =>
  [...(self ? [self] : []), ...links].map((item) => `${item.kind}:${item.id}`);

/** Removing a link; nothing while it is still being stored (that would race the add). */
function RemoveButton({ state, link }: { state: LinksState; link: LinkedEntity }) {
  const demo = useDemo();
  if (demo || link.pending) return null;
  return (
    <button
      type="button"
      aria-label={`Remove link to ${link.title}`}
      className="mr-1 inline-flex size-4 shrink-0 items-center justify-center rounded-chip text-gray-10 hover:bg-gray-4 hover:text-gray-12"
      onClick={() => state.remove(link)}
    >
      <X className="size-3" strokeWidth={1.5} />
    </button>
  );
}

/**
 * One kind's links as a labelled row of chips, with a "+" picker of that kind only. Before typing
 * it suggests items sharing `topics` first, then the most recently updated.
 */
function KindLinks({
  state,
  kind,
  topics = [],
}: {
  state: LinksState;
  kind: RowKind;
  topics?: string[];
}) {
  const demo = useDemo();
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
      variant="ghost"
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
      exclude={excludeKeys(state)}
      onPick={state.add}
    />
  );

  return (
    <section className="flex flex-col gap-1" aria-labelledby={labelId}>
      <h3 id={labelId} className="font-medium text-12 text-gray-11">
        {label}
      </h3>
      {group ? (
        <LinkGroupList
          group={group}
          className="flex flex-wrap items-center gap-1"
          trailing={<li className="flex items-center">{picker}</li>}
        >
          {(items) =>
            items.map((link) => (
              <LinkChip
                key={`${link.kind}:${link.id}`}
                link={link}
                remove={<RemoveButton state={state} link={link} />}
              />
            ))
          }
        </LinkGroupList>
      ) : (
        <div className="flex">{picker}</div>
      )}
    </section>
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
