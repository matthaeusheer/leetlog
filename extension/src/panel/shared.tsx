import { ChevronLeft, X } from "lucide-react";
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

/** The problem the panel logs to, with Back (to the search) and, in a page, Close. */
export function ProblemHeader({
  facts,
  onBack,
  onClose,
  children,
}: {
  facts: ProblemFacts;
  onBack: (() => void) | null;
  /** Only in a page: the popup closes by clicking outside it. */
  onClose: (() => void) | null;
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
        {onClose ? (
          <button type="button" className={iconButton} onClick={onClose}>
            <X className="size-4" strokeWidth={1.5} />
            <span className="sr-only">Close</span>
          </button>
        ) : null}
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
