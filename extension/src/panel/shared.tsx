import { ChevronLeft, X } from "lucide-react";
import { Wordmark } from "@/components/shell/wordmark";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { ProblemName } from "@/components/ui/problem-name";
import { type Difficulty, difficultyTint } from "@/lib/enums";
import type { ProblemFacts } from "@/lib/extension/problem-facts";
import { LEETLOG_URL } from "./chrome";

const iconButton =
  "inline-flex size-8 shrink-0 items-center justify-center rounded-control text-gray-11 hover:bg-gray-4 hover:text-gray-12 focus-visible:-outline-offset-2";

/** Opens LeetLog's Log in in a new tab; the panel asks again when it gets the focus back. */
export function LoginButton({ className }: { className?: string }) {
  return (
    <Button asChild variant="primary" className={className}>
      <a href={`${LEETLOG_URL}/login`} target="_blank" rel="noreferrer">
        Log in to LeetLog
      </a>
    </Button>
  );
}

/**
 * LeetLog's mark and name on every step (a link to LeetLog), with Close in a page and Import
 * history (LeetLog's Import page, a new tab) in the popup.
 */
export function BrandBar({
  onClose,
  importLink = false,
}: {
  onClose: (() => void) | null;
  importLink?: boolean;
}) {
  return (
    <div className="flex h-10 shrink-0 items-center justify-between gap-2 border-gray-6 border-b pr-2 pl-4">
      <a
        href={LEETLOG_URL}
        target="_blank"
        rel="noreferrer"
        className="flex items-center gap-2 rounded-control font-semibold text-14 text-gray-12 tracking-tight"
      >
        <Wordmark className="size-5" />
        LeetLog
      </a>
      {importLink ? (
        <a
          href={`${LEETLOG_URL}/import`}
          target="_blank"
          rel="noreferrer"
          className="inline-flex h-8 items-center rounded-control px-2 text-13 text-gray-11 hover:bg-gray-4 hover:text-gray-12 focus-visible:-outline-offset-2"
        >
          Import history
        </a>
      ) : null}
      {onClose ? (
        <button type="button" className={iconButton} onClick={onClose}>
          <X className="size-4" strokeWidth={1.5} />
          <span className="sr-only">Close</span>
        </button>
      ) : null}
    </div>
  );
}

/** The problem the panel logs to, with Back (to the search). */
export function ProblemHeader({
  facts,
  onBack,
  children,
}: {
  facts: ProblemFacts;
  onBack: (() => void) | null;
  children?: React.ReactNode;
}) {
  return (
    <header className="flex shrink-0 flex-col gap-2 border-gray-6 border-b px-2 py-2">
      <div className="flex h-8 items-center gap-1">
        {onBack ? (
          <button type="button" className={iconButton} onClick={onBack}>
            <ChevronLeft className="size-4" strokeWidth={1.5} />
            <span className="sr-only">Back</span>
          </button>
        ) : (
          <span className="w-2 shrink-0" />
        )}
        <h1 className="min-w-0 flex-1 font-medium text-14">
          <ProblemName name={facts.name} number={facts.number} align={false} />
        </h1>
      </div>
      {children ? <div className="flex min-h-8 items-center gap-2 px-2">{children}</div> : null}
    </header>
  );
}

/** Difficulty as colored text, as in the Tracker. */
export function DifficultyText({ value }: { value: Difficulty | null }) {
  return value ? (
    <Chip appearance="text" tint={difficultyTint[value]}>
      {value}
    </Chip>
  ) : null;
}
