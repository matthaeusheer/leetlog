"use client";

import { Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { type ReactNode, useEffect, useRef, useState, useTransition } from "react";
import { useDemo } from "@/components/shell/demo";
import { Button } from "@/components/ui/button";
import { useConfirm } from "@/components/ui/confirm";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Input, Label } from "@/components/ui/input";
import { LibraryOriginal } from "@/features/library/library-original";
import { SIGNED_OUT_MESSAGE } from "@/lib/auth/messages";
import { DEMO_DISABLED_HINT } from "@/lib/demo/config";
import type { ActionResult } from "@/lib/types";
import {
  DETAIL_LAYOUT_CLASS,
  DETAIL_SHEET_CLASS,
  DetailFooter,
  DetailSections,
} from "./detail-sheet";
import { type EditorKind, readEditor, sameDraft } from "./editor-url";
import { showEntry } from "./entry-title";
import type { EntryEditor } from "./use-entry-editor";

/**
 * What every form in the Editor is given. `entry` is null for a new item; `gone` means it was
 * deleted elsewhere while open (the form keeps its text so it can be copied).
 */
export type EditorProps<T> = { entry: T | null; editor: EntryEditor; gone: boolean };

/**
 * The top of every Editor, above the body fields: the name (full width, the largest text), then
 * the Topic picker with the "Library original" mark of an untouched copy, then the link rows.
 */
export function EditorHeader({
  id,
  label,
  value,
  onChange,
  readOnly,
  topics,
  original,
  links,
}: {
  /** The name field's id. */
  id: string;
  /** "Name" or "Title". */
  label: string;
  value: string;
  onChange: (value: string) => void;
  readOnly: boolean;
  /** The Topic picker. */
  topics: ReactNode;
  /** An untouched copy from the Library (`isUntouched`). */
  original: boolean;
  /** The link rows (`LinksSections`). */
  links: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <Label htmlFor={id}>{label}</Label>
        <Input
          id={id}
          data-autofocus
          required
          readOnly={readOnly}
          className="h-10 font-medium sm:text-16"
          value={value}
          onChange={(event) => onChange(event.target.value)}
        />
      </div>
      <div className="flex items-end gap-3">
        {topics}
        {original ? (
          // As high as the picker's box, so the mark sits on its line.
          <div className="flex h-8 shrink-0 items-center">
            <LibraryOriginal />
          </div>
        ) : null}
      </div>
      {links}
    </div>
  );
}

type Problem = { message: string; signIn?: boolean };

/** Why a save did not happen, as the user can act on it. */
function problemOf(error: unknown): Problem {
  if (error === SIGNED_OUT_MESSAGE) return { message: SIGNED_OUT_MESSAGE, signIn: true };
  if (typeof error === "string") return { message: error };
  // A request that never got an answer: offline, or the app was updated while this tab was open.
  return { message: "Not saved: the server could not be reached. Your text is still here." };
}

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
  gone,
  onSave,
  onDelete,
  actions,
  children,
}: {
  kind: EditorKind;
  /** Null for a new item. */
  id: string | null;
  /** The stored name: the sheet's title and the delete question. */
  name: string;
  /** Everything the user can change: unsaved while it differs from what it was on opening. */
  value: unknown;
  editor: EntryEditor;
  gone: boolean;
  /** Stores the fields; returns the item's id and its new version. */
  onSave: () => Promise<ActionResult<{ id: string; version: string }>>;
  onDelete: () => Promise<ActionResult>;
  /** Further actions, beside Delete. */
  actions?: ReactNode;
  children: ReactNode;
}) {
  const demo = useDemo();
  const confirm = useConfirm();
  const router = useRouter();
  const [problem, setProblem] = useState<Problem | null>(null);
  const [saving, startTransition] = useTransition();
  const [deleting, setDeleting] = useState(false);
  const busy = saving || deleting;
  const contentRef = useRef<HTMLDivElement>(null);
  /** The name that opened the Editor. */
  const opener = useRef<Element | null>(null);
  const created = useRef<string | null>(null);

  const [initial] = useState(value);
  const dirty = !sameDraft(value, initial);
  const { setDirty, close, mayLeave, switchTo } = editor;
  useEffect(() => {
    setDirty(dirty);
    return () => setDirty(false);
  }, [dirty, setDirty]);

  // The text is only known to be gone once the question is answered, so hand the focus back.
  const requestClose = async () => {
    // A save or delete on its way decides when the Editor closes.
    if (busy) return;
    await close();
    contentRef.current?.focus();
  };

  // The form is disabled while saving, which takes the focus out of it: give it back after a
  // failed save, so typing (and Cmd/Ctrl+S) goes on where it was.
  const refocus = useRef<HTMLElement | null>(null);
  useEffect(() => {
    if (busy || !refocus.current) return;
    refocus.current.focus();
    refocus.current = null;
  }, [busy]);

  const save = () => {
    if (demo || busy || gone) return;
    const acting = editor.target;
    const focused = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const fail = (error: unknown) => {
      setProblem(problemOf(error));
      refocus.current = focused;
    };
    startTransition(async () => {
      setProblem(null);
      let result: ActionResult<{ id: string; version: string }>;
      try {
        result = await onSave();
      } catch (error) {
        fail(error);
        return;
      }
      if (!result.ok) return fail(result.error);
      const saved = result.data;
      if (!id) created.current = editor.reveal.current = saved.id;
      await close({
        force: true,
        expect: acting,
        settled: id ? { id, version: saved.version } : { id: saved.id, added: true },
      });
    });
  };

  const remove = async () => {
    if (!id || !(await confirm({ title: `Delete “${name}”?` }))) return contentRef.current?.focus();
    const acting = editor.target;
    setDeleting(true);
    setProblem(null);
    try {
      const result = await onDelete();
      if (!result.ok) return setProblem(problemOf(result.error));
      await close({ force: true, expect: acting, settled: { id, gone: true } });
    } catch (error) {
      setProblem(problemOf(error));
    } finally {
      setDeleting(false);
    }
  };

  const noun = kind === "template" ? "template" : "pattern";
  const here =
    typeof window === "undefined" ? "/" : window.location.pathname + window.location.search;

  return (
    <Dialog open onOpenChange={(open) => !open && requestClose()}>
      <DialogContent
        ref={contentRef}
        side="right"
        className={DETAIL_SHEET_CLASS}
        title={id ? name : `New ${noun}`}
        description={demo ? `${noun}, read-only` : id ? `Edit ${noun}` : `New ${noun}`}
        onOpenAutoFocus={(event) => {
          opener.current = document.activeElement;
          // A new item starts in its name; an existing one is read first, so no field is grabbed
          // (and no on-screen keyboard opens).
          event.preventDefault();
          const first = contentRef.current?.querySelector<HTMLElement>("[data-autofocus]");
          (id || !first ? contentRef.current : first)?.focus();
        }}
        onEscapeKeyDown={(event) => {
          // A code editor takes the first Esc (Tab then leaves it); the next one closes.
          if ((event.target as Element | null)?.closest?.('[data-escape="editor"]'))
            event.preventDefault();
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
          const save =
            (event.key === "s" || event.key === "Enter") && (event.metaKey || event.ctrlKey);
          if (save) {
            event.preventDefault();
            contentRef.current?.querySelector("form")?.requestSubmit();
          }
          // The page's `g` + key navigation must not run behind the Editor.
          if (!event.metaKey && !event.ctrlKey && !event.altKey) event.stopPropagation();
        }}
        onClickCapture={async (event) => {
          const link = (event.target as HTMLElement).closest?.("a[href^='/']");
          if (!link || link.getAttribute("target") === "_blank") return;
          if (event.metaKey || event.ctrlKey || event.shiftKey) return;
          event.preventDefault();
          event.stopPropagation();
          const href = new URL(link.getAttribute("href") as string, window.location.href);
          if (!(await mayLeave())) return contentRef.current?.focus();
          if (href.pathname !== window.location.pathname)
            return router.push(href.pathname + href.search);
          // This page: another item opens in the Editor's place, a Topic filter replaces it, so
          // Back still leads to the Overview.
          const next = readEditor(href.searchParams, kind);
          if (next) switchTo(next);
          else router.replace(href.pathname + href.search, { scroll: false });
        }}
      >
        <form
          className={DETAIL_LAYOUT_CLASS}
          onKeyDown={(event) => {
            // Enter in a one-line field does not save (Cmd/Ctrl+Enter or Cmd/Ctrl+S does).
            const field = event.target as HTMLElement;
            if (
              event.key === "Enter" &&
              !event.metaKey &&
              !event.ctrlKey &&
              field instanceof HTMLInputElement &&
              event.currentTarget.contains(field)
            )
              event.preventDefault();
          }}
          onSubmit={(event) => {
            event.preventDefault();
            save();
          }}
        >
          {gone ? (
            <p
              role="alert"
              className="mx-4 mt-4 rounded-control bg-danger-subtle px-3 py-2 text-13 text-danger"
            >
              This {noun} no longer exists (deleted elsewhere). Copy what you need, then close.
            </p>
          ) : null}
          {/* Read-only while saving: what is sent is what stays on screen. */}
          <DetailSections disabled={busy}>{children}</DetailSections>
          <DetailFooter
            end={
              <>
                <Button variant="ghost" disabled={busy} onClick={requestClose}>
                  {demo ? "Close" : "Cancel"}
                </Button>
                <Button
                  type="submit"
                  variant="primary"
                  disabled={busy || demo || gone}
                  title={demo ? DEMO_DISABLED_HINT : undefined}
                >
                  {saving ? "Saving…" : "Save"}
                </Button>
              </>
            }
            note={
              // Gone says it once, above the form.
              problem && !gone ? (
                <p role="alert" className="w-full text-13 text-danger">
                  {problem.message}
                  {problem.signIn ? (
                    <>
                      {" "}
                      <a
                        href={`/login?next=${encodeURIComponent(here)}`}
                        target="_blank"
                        rel="noreferrer"
                        className="underline"
                      >
                        Log in again
                      </a>{" "}
                      in a new tab, then save. Your text stays here.
                    </>
                  ) : null}
                </p>
              ) : null
            }
          >
            {id && !demo && !gone ? (
              <Button
                variant="danger"
                className="px-2 sm:px-3"
                aria-label="Delete"
                disabled={busy}
                onClick={remove}
              >
                <Trash2 strokeWidth={1.5} />
                <span className="hidden sm:inline">{deleting ? "Deleting…" : "Delete"}</span>
              </Button>
            ) : null}
            {actions}
          </DetailFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
