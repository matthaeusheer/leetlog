"use client";

import { CircleCheck } from "lucide-react";
import { usePathname } from "next/navigation";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/input";
import { cn } from "@/lib/cn";
import { FEEDBACK_TEXT_MAX, type FeedbackKind } from "@/lib/feedback/issue";
import { TINT, tintStyle } from "@/lib/tints";
import { sendFeedback } from "./actions";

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

/**
 * "Send feedback" (ADR 0024). The draft lives here, above the dialog's content, so closing
 * keeps it while the page is open; a sent one clears it.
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
  const [error, setError] = useState<string | null>(null);
  const [sentUrl, setSentUrl] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const empty = text.trim() === "";

  const send = () => {
    if (empty || pending) return;
    start(async () => {
      setError(null);
      const result = await sendFeedback({ kind, text, path: pathname });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setKind(null);
      setText("");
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
        }
      }}
    >
      <DialogContent title="Send feedback">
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
              View on GitHub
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
              className="resize-none"
            />
            {error ? (
              <p role="alert" className="text-13 text-danger">
                {error}
              </p>
            ) : null}
            <div className="flex items-center justify-between gap-3">
              <p className="text-13 text-gray-11">Posted publicly on GitHub, without your name.</p>
              <Button type="submit" variant="primary" disabled={empty || pending}>
                Send
              </Button>
            </div>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
