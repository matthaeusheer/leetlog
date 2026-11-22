"use client";

import { Link2, X } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { useDemo } from "@/components/shell/demo";
import { Button } from "@/components/ui/button";
import { LinkPicker, type PickerOption } from "@/components/ui/link-picker";
import { useToast } from "@/components/ui/toast";
import { DEMO_DISABLED_HINT } from "@/lib/demo/config";
import type { EntityRef } from "@/lib/links";
import { addLink, getLinks, removeLink, searchEntities } from "./actions";
import { LinksPanel } from "./links-panel";
import type { LinkedEntity } from "./queries";

const toLink = (option: PickerOption, pending = false): LinkedEntity => ({
  kind: option.kind,
  id: option.id,
  title: option.title,
  ...(pending ? { pending } : {}),
});

/**
 * Links + backlinks of a stored entity, saved as they change: a picker to add, a button to
 * remove. Pass `initial` from the server, or omit it to fetch on mount. The action's response
 * already carries the refreshed page, so nothing is fetched again here.
 */
export function EditableLinks({ self, initial }: { self: EntityRef; initial?: LinkedEntity[] }) {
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

  return (
    <LinksEditor
      links={links}
      self={self}
      onAdd={async (option) => {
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
      }}
      onRemove={async (link) => {
        setLinks((list) => list.filter((item) => item !== link));
        const result = await removeLink(self, { kind: link.kind, id: link.id }).catch(() => ({
          ok: false as const,
          error: "the server could not be reached",
        }));
        if (!result.ok) {
          setLinks((list) => [...list, link]);
          notify(`Not removed: ${result.error}`, "danger");
        }
      }}
    />
  );
}

/** Links of an entity that is not stored yet: kept by the caller until it is saved. */
export function DraftLinks({
  links,
  onChange,
}: {
  links: LinkedEntity[];
  onChange: (links: LinkedEntity[]) => void;
}) {
  return (
    <LinksEditor
      links={links}
      onAdd={(option) => onChange([...links, toLink(option)])}
      onRemove={(link) => onChange(links.filter((item) => item !== link))}
    />
  );
}

function LinksEditor({
  links,
  self,
  onAdd,
  onRemove,
}: {
  links: LinkedEntity[];
  /** Hidden from the picker: an entry cannot link to itself. */
  self?: EntityRef;
  onAdd: (option: PickerOption) => void;
  onRemove: (link: LinkedEntity) => void;
}) {
  const demo = useDemo();
  const search = useCallback((query: string) => searchEntities(query), []);
  return (
    <LinksPanel
      links={links}
      actions={
        demo ? (
          <Button size="sm" disabled title={DEMO_DISABLED_HINT}>
            <Link2 strokeWidth={1.5} />
            Add link
          </Button>
        ) : (
          <LinkPicker
            label="Add link"
            onSearch={search}
            exclude={[...(self ? [self] : []), ...links].map((item) => `${item.kind}:${item.id}`)}
            onPick={onAdd}
          />
        )
      }
      renderRemove={(link) =>
        // Still being stored: removing it now would race the add.
        demo || link.pending ? null : (
          <button
            type="button"
            aria-label={`Remove link to ${link.title}`}
            className="mr-1 inline-flex size-4 shrink-0 items-center justify-center rounded-chip text-gray-10 hover:bg-gray-4 hover:text-gray-12"
            onClick={() => onRemove(link)}
          >
            <X className="size-3" strokeWidth={1.5} />
          </button>
        )
      }
    />
  );
}
