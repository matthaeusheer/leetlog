"use client";

import { CircleCheck, ImagePlus, X } from "lucide-react";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/input";
import { useModKey } from "@/components/ui/use-mod-key";
import { cn } from "@/lib/cn";
import { FEEDBACK_TEXT_MAX, type FeedbackKind } from "@/lib/feedback/issue";
import { TINT, tintStyle } from "@/lib/tints";
import { sendFeedback } from "./actions";
import { MAX_SCREENSHOT_SOURCE_BYTES, shrinkScreenshot } from "./shrink-screenshot";

const KINDS: { value: FeedbackKind; label: string }[] = [
  { value: "bug", label: "Bug" },
  { value: "idea", label: "Idea" },
  { value: "other", label: "Other" },
];

const PLACEHOLDER: Record<FeedbackKind | "none", string> = {
  none: "What's on your mind?",
  bug: "What went wrong?",
  idea: "What would make LeetLog better?",
  other: "What's on your mind?",
};

const IMAGE_TYPES = "image/png,image/jpeg,image/webp";

type Screenshot = { blob: Blob; url: string };

/** "Issue #454 on GitHub": the link to the issue just filed, by its number. */
function issueLabel(url: string): string {
  const number = /\/issues\/(\d+)$/.exec(url)?.[1];
  return number ? `Issue #${number} on GitHub` : "View on GitHub";
}

/** The first image among pasted or dropped items, if any. */
function imageFrom(items: DataTransferItemList | undefined): File | null {
  for (const item of Array.from(items ?? [])) {
    if (item.kind === "file" && item.type.startsWith("image/")) return item.getAsFile();
  }
  return null;
}

/**
 * "Send feedback" (ADR 0024). The draft (kind, text, screenshot) lives here, above the dialog's
 * content, so closing keeps it while the page is open; a sent one clears it. A screenshot comes
 * from a paste anywhere in the dialog, a drop on it, or the picker; a new one replaces the last.
 */
export function FeedbackDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const pathname = usePathname();
  const [kind, setKind] = useState<FeedbackKind | null>(null);
  const [text, setText] = useState("");
  const [screenshot, setScreenshot] = useState<Screenshot | null>(null);
  const [attaching, setAttaching] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sentUrl, setSentUrl] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const picker = useRef<HTMLInputElement>(null);
  const modKey = useModKey();
  const empty = text.trim() === "";
  const busy = pending || attaching;

  // Free the preview's object URL when it is replaced or the dialog goes away.
  useEffect(
    () => () => {
      if (screenshot) URL.revokeObjectURL(screenshot.url);
    },
    [screenshot],
  );

  const attach = async (file: File | null | undefined) => {
    if (!file || busy) return;
    setError(null);
    if (!file.type.startsWith("image/")) {
      setError("Use a PNG, JPEG or WebP image.");
      return;
    }
    if (file.size > MAX_SCREENSHOT_SOURCE_BYTES) {
      setError("That image is too large. Try a smaller one.");
      return;
    }
    setAttaching(true);
    try {
      const blob = await shrinkScreenshot(file);
      setScreenshot({ blob, url: URL.createObjectURL(blob) });
    } catch {
      setError("That image couldn't be read. Try another one.");
    } finally {
      setAttaching(false);
    }
  };

  const send = () => {
    if (empty || busy) return;
    start(async () => {
      setError(null);
      const form = new FormData();
      form.set("kind", kind ?? "");
      form.set("text", text);
      form.set("path", pathname);
      if (screenshot) {
        const extension = screenshot.blob.type === "image/webp" ? "webp" : "jpg";
        form.set("screenshot", screenshot.blob, `screenshot.${extension}`);
      }
      const result = await sendFeedback(form);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setKind(null);
      setText("");
      setScreenshot(null);
      setSentUrl(result.data.url);
    });
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        onOpenChange(next);
        // Closed after a send: the next open starts a fresh form.
        if (!next) {
          setSentUrl(null);
          setError(null);
          setDragging(false);
        }
      }}
    >
      <DialogContent
        title="Send feedback"
        onPaste={(event) => {
          if (sentUrl) return;
          const image = imageFrom(event.clipboardData?.items);
          if (!image) return;
          event.preventDefault();
          void attach(image);
        }}
        onDragOver={(event) => {
          if (sentUrl || !event.dataTransfer.types.includes("Files")) return;
          event.preventDefault();
          setDragging(true);
        }}
        onDragLeave={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDragging(false);
        }}
        onDrop={(event) => {
          if (sentUrl) return;
          event.preventDefault();
          setDragging(false);
          void attach(imageFrom(event.dataTransfer.items) ?? event.dataTransfer.files[0]);
        }}
      >
        {sentUrl ? (
          <div className="flex flex-col items-center gap-3 px-4 pt-8 pb-4 text-center">
            <CircleCheck
              style={tintStyle(TINT.green)}
              className="tint-text size-8"
              strokeWidth={1.5}
              aria-hidden="true"
            />
            <p role="status" className="text-14 text-gray-12">
              Thanks! We'll take a look.
            </p>
            <a
              href={sentUrl}
              target="_blank"
              rel="noreferrer"
              className="text-13 text-accent-text underline underline-offset-2"
            >
              {issueLabel(sentUrl)}
            </a>
            <DialogClose asChild>
              <Button variant="primary" className="mt-3 self-stretch sm:self-end">
                Done
              </Button>
            </DialogClose>
          </div>
        ) : (
          <form
            className="flex flex-col gap-3 p-4"
            onSubmit={(event) => {
              event.preventDefault();
              send();
            }}
          >
            <fieldset className="flex gap-2">
              <legend className="sr-only">Kind</legend>
              {KINDS.map(({ value, label }) => {
                const selected = kind === value;
                return (
                  <button
                    key={value}
                    type="button"
                    aria-pressed={selected}
                    // Clicking the chosen one again clears it: the kind is only a hint.
                    onClick={() => setKind(selected ? null : value)}
                    className={cn(
                      "flex h-8 items-center rounded-control border px-3 text-13 transition-colors duration-150 ease-out",
                      selected
                        ? "border-gray-8 bg-gray-4 font-medium text-gray-12"
                        : "border-gray-6 bg-gray-1 text-gray-11 hover:border-gray-7 hover:text-gray-12",
                    )}
                  >
                    {label}
                  </button>
                );
              })}
            </fieldset>
            <Textarea
              aria-label="Feedback"
              autoFocus
              rows={6}
              maxLength={FEEDBACK_TEXT_MAX}
              value={text}
              placeholder={PLACEHOLDER[kind ?? "none"]}
              onChange={(event) => setText(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
                  event.preventDefault();
                  send();
                }
              }}
              className={cn("resize-none", dragging && "border-dashed bg-gray-2")}
            />
            {screenshot ? (
              <div className="relative self-start">
                {/* biome-ignore lint/performance/noImgElement: a local object URL, not an asset */}
                <img
                  src={screenshot.url}
                  alt="Screenshot to send"
                  className="h-24 max-w-full rounded-control border border-gray-6 object-cover"
                />
                <button
                  type="button"
                  aria-label="Remove screenshot"
                  onClick={() => setScreenshot(null)}
                  className="-top-2 -right-2 absolute flex size-6 items-center justify-center rounded-full border border-gray-6 bg-gray-1 text-gray-11 hover:text-gray-12"
                >
                  <X className="size-3" strokeWidth={2} />
                </button>
              </div>
            ) : null}
            {error ? (
              <p role="alert" className="text-13 text-danger">
                {error}
              </p>
            ) : null}
            <div className="flex items-center justify-between gap-3">
              <p className="text-13 text-gray-11">This will create an anonymous GitHub issue.</p>
              <div className="flex shrink-0 items-center gap-6">
                {/* The picker and the paste hint read as one control, apart from Send. */}
                <div className="flex items-center">
                  <input
                    ref={picker}
                    type="file"
                    accept={IMAGE_TYPES}
                    hidden
                    onChange={(event) => {
                      void attach(event.target.files?.[0]);
                      event.target.value = "";
                    }}
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label={screenshot ? "Replace screenshot" : "Attach screenshot"}
                    disabled={busy}
                    onClick={() => picker.current?.click()}
                  >
                    <ImagePlus strokeWidth={1.5} />
                  </Button>
                  {/* Pasting is invisible otherwise; phones paste through the picker. */}
                  <span className="text-13 text-gray-11 max-sm:hidden">
                    or {modKey === "⌘" ? "⌘V" : "Ctrl+V"}
                  </span>
                </div>
                <Button type="submit" variant="primary" disabled={empty || busy}>
                  Send
                </Button>
              </div>
            </div>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
