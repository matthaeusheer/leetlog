"use client";

import { Link2, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { useDemo } from "@/components/shell/demo";
import { Button } from "@/components/ui/button";
import { LinkPicker } from "@/components/ui/link-picker";
import { useToast } from "@/components/ui/toast";
import { DEMO_DISABLED_HINT } from "@/lib/demo/config";
import type { EntityRef } from "@/lib/links";
import { addLink, getLinks, removeLink, searchEntities } from "./actions";
import { LinksPanel } from "./links-panel";
import type { LinkedEntity } from "./queries";

/**
 * Links + backlinks of an entity with a picker to add links and a button to
 * remove them. Pass `initial` from the server, or omit it to fetch on mount.
 */
export function EditableLinks({
  self,
  initial,
  title = "Links",
}: {
  self: EntityRef;
  initial?: LinkedEntity[];
  title?: string;
}) {
  const [links, setLinks] = useState<LinkedEntity[]>(initial ?? []);
  const router = useRouter();
  const { notify } = useToast();
  const demo = useDemo();

  const { kind, id } = self;
  const hasInitial = initial !== undefined;
  useEffect(() => {
    if (hasInitial) return;
    getLinks({ kind, id }).then((result) => result.ok && setLinks(result.data));
  }, [hasInitial, kind, id]);

  const search = useCallback((query: string) => searchEntities(query), []);

  return (
    <LinksPanel
      self={self}
      links={links}
      title={title}
      actions={
        demo ? (
          <Button size="sm" disabled title={DEMO_DISABLED_HINT}>
            <Link2 strokeWidth={1.5} />
            Link
          </Button>
        ) : (
          <LinkPicker
            onSearch={search}
            exclude={[`${self.kind}:${self.id}`, ...links.map((link) => `${link.kind}:${link.id}`)]}
            onPick={async (option) => {
              const optimistic: LinkedEntity = {
                linkId: null,
                kind: option.kind,
                id: option.id,
                title: option.title,
                createdAt: new Date().toISOString(),
              };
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
          />
        )
      }
      renderRemove={(link) =>
        link.linkId && !demo ? (
          <button
            type="button"
            aria-label={`Remove link to ${link.title}`}
            className="mr-1 inline-flex size-4 items-center justify-center rounded-chip text-gray-9 opacity-0 hover:bg-gray-4 hover:text-gray-12 focus-visible:opacity-100 group-hover/link:opacity-100"
            onClick={async () => {
              const before = links;
              setLinks((list) => list.filter((item) => item.linkId !== link.linkId));
              const result = await removeLink(link.linkId as string);
              if (!result.ok) {
                setLinks(before);
                notify(`Not removed: ${result.error}`, "danger");
              } else router.refresh();
            }}
          >
            <X className="size-3" strokeWidth={1.5} />
          </button>
        ) : null
      }
    />
  );
}
