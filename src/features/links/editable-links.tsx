"use client";

import { Link2, X } from "lucide-react";
import { useRouter } from "next/navigation";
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

const toLink = (option: PickerOption): LinkedEntity => ({
  linkId: null,
  kind: option.kind,
  id: option.id,
  title: option.title,
  createdAt: null,
});

/**
 * Links + backlinks of a stored entity, saved as they change: a picker to add, a button to
 * remove. Pass `initial` from the server, or omit it to fetch on mount.
 */
export function EditableLinks({ self, initial }: { self: EntityRef; initial?: LinkedEntity[] }) {
  const [links, setLinks] = useState<LinkedEntity[]>(initial ?? []);
  const router = useRouter();
  const { notify } = useToast();

  const { kind, id } = self;
  const hasInitial = initial !== undefined;
  useEffect(() => {
    if (hasInitial) return;
    getLinks({ kind, id }).then((result) => result.ok && setLinks(result.data));
  }, [hasInitial, kind, id]);

  return (
    <LinksEditor
      links={links}
      self={self}
      onAdd={async (option) => {
        const optimistic = toLink(option);
        setLinks((list) => [...list, optimistic]);
        const result = await addLink(self, { kind: option.kind, id: option.id });
        if (!result.ok) {
          setLinks((list) => list.filter((link) => link !== optimistic));
          return notify(`Not linked: ${result.error}`, "danger");
        }
        const refreshed = await getLinks(self);
        if (refreshed.ok) setLinks(refreshed.data);
        router.refresh();
      }}
      onRemove={async (link) => {
        // Not stored yet: the refresh after adding brings its id.
        if (!link.linkId) return;
        const before = links;
        setLinks((list) => list.filter((item) => item.linkId !== link.linkId));
        const result = await removeLink(link.linkId);
        if (!result.ok) {
          setLinks(before);
          notify(`Not removed: ${result.error}`, "danger");
        } else router.refresh();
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
        demo ? null : (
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
