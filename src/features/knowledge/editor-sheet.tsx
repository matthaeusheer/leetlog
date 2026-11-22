"use client";

import { Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { type ReactNode, useEffect, useRef, useState, useTransition } from "react";
import { useDemo } from "@/components/shell/demo";
import { Button } from "@/components/ui/button";
import { useConfirm } from "@/components/ui/confirm";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { DEMO_DISABLED_HINT } from "@/lib/demo/config";
import type { ActionResult } from "@/lib/types";
import type { EditorKind } from "./editor-url";
import { showEntry } from "./entry-title";
import type { EntryEditor } from "./use-entry-editor";

/** What every form in the Editor is given. `entry` is null for a new item. */
export type EditorProps<T> = { entry: T | null; editor: EntryEditor };

/**
 * The Editor: a sheet over the Overview with one item's form. It owns saving, deleting and the
 * guard for unsaved changes; the form inside owns its fields and says what they hold (`value`).
 */
export function EditorSheet({
  kind,
  id,
  name,
  value,
  editor,
  onSave,
  onDelete,
  actions,
  children,
}: {
  kind: EditorKind;
  /** Null for a new item. */
  id: string | null;
  /** The stored name, for the delete question. */
  name: string;
  /** Everything the user can change: unsaved while it differs from what it was on opening. */
  value: unknown;
  editor: EntryEditor;
  /** Stores the fields and returns the item's id. */
  onSave: () => Promise<ActionResult<{ id: string }>>;
  onDelete: () => Promise<ActionResult>;
  /** Further actions, beside Delete. */
  actions?: ReactNode;
  children: ReactNode;
}) {
  const demo = useDemo();
  const confirm = useConfirm();
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const contentRef = useRef<HTMLDivElement>(null);
  /** The name that opened the Editor. */
  const opener = useRef<Element | null>(null);
  const created = useRef<string | null>(null);

  const label = kind === "template" ? "Template" : "Pattern";
  const title = demo ? label : id ? `Edit ${kind}` : `New ${kind}`;

  const json = JSON.stringify(value);
  const [initial] = useState(json);
  const { setDirty, close, mayLeave } = editor;
  useEffect(() => {
    setDirty(json !== initial);
    return () => setDirty(false);
  }, [json, initial, setDirty]);

  // The text is only known to be gone once the question is answered, so hand the focus back.
  const requestClose = async () => {
    await close();
    contentRef.current?.focus();
  };

  const save = () => {
    if (demo || pending) return;
    startTransition(async () => {
      setError(null);
      const result = await onSave();
      if (!result.ok) return setError(result.error);
      if (!id) created.current = editor.reveal.current = result.data.id;
      await close({ force: true });
    });
  };

  const remove = async () => {
    if (!(await confirm({ title: `Delete “${name}”?` }))) return contentRef.current?.focus();
    const result = await onDelete();
    if (!result.ok) return setError(result.error);
    await close({ force: true });
  };

  return (
    <Dialog open onOpenChange={(open) => !open && requestClose()}>
      <DialogContent
        ref={contentRef}
        side="right"
        className="max-w-article"
        title={title}
        onOpenAutoFocus={(event) => {
          opener.current = document.activeElement;
          // A new item starts in its name; an existing one is read first, so no field is grabbed
          // (and no on-screen keyboard opens).
          event.preventDefault();
          const first = contentRef.current?.querySelector<HTMLElement>("[data-autofocus]");
          (id || !first ? contentRef.current : first)?.focus();
        }}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          const names = [...document.querySelectorAll<HTMLElement>("a[data-entry]")];
          const same = names.filter((element) => element.dataset.entry === (id ?? created.current));
          // An item with several Topics is listed more than once: back to the one clicked.
          const back = same.find((element) => element === opener.current) ?? same[0];
          if (back) showEntry(back);
          else document.getElementById("main")?.focus();
        }}
        onKeyDown={(event) => {
          if (event.key === "s" && (event.metaKey || event.ctrlKey)) {
            event.preventDefault();
            contentRef.current?.querySelector("form")?.requestSubmit();
          }
          // The page's `g` + key navigation must not run behind the Editor.
          if (!event.metaKey && !event.ctrlKey && !event.altKey) event.stopPropagation();
        }}
        onClickCapture={async (event) => {
          const link = (event.target as HTMLElement).closest?.("a[href^='/']");
          if (!link || event.metaKey || event.ctrlKey || event.shiftKey) return;
          event.preventDefault();
          event.stopPropagation();
          const href = link.getAttribute("href") as string;
          if (await mayLeave()) router.push(href);
          else contentRef.current?.focus();
        }}
      >
        <form
          className="flex min-h-full flex-col"
          onSubmit={(event) => {
            event.preventDefault();
            save();
          }}
        >
          <div className="flex flex-1 flex-col gap-6 p-4">{children}</div>
          <footer className="sticky bottom-0 z-10 flex flex-wrap items-center gap-2 border-gray-6 border-t bg-gray-1 px-4 py-3">
            {id && !demo ? (
              <Button
                variant="danger"
                className="px-2 sm:px-3"
                aria-label="Delete"
                onClick={remove}
              >
                <Trash2 strokeWidth={1.5} />
                <span className="hidden sm:inline">Delete</span>
              </Button>
            ) : null}
            {actions}
            <div className="ml-auto flex items-center gap-2">
              <Button variant="ghost" onClick={requestClose}>
                {demo ? "Close" : "Cancel"}
              </Button>
              <Button
                type="submit"
                variant="primary"
                disabled={pending || demo}
                title={demo ? DEMO_DISABLED_HINT : undefined}
              >
                {pending ? "Saving…" : "Save"}
              </Button>
            </div>
            {error ? (
              <p role="alert" className="w-full text-13 text-danger">
                {error}
              </p>
            ) : null}
          </footer>
        </form>
      </DialogContent>
    </Dialog>
  );
}
