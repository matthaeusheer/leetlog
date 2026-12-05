import { Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { formatDate } from "@/lib/dates";
import { solveTint } from "@/lib/enums";
import type { ProblemFacts } from "@/lib/extension/problem-facts";
import type { Saved } from "../protocol";
import { LEETLOG_URL } from "./chrome";
import { trackerHref } from "./log-form";
import type { PanelMode, SavedSummary } from "./panel";
import { ProblemHeader } from "./shared";

/** Logged: what was, and the row in the Tracker. Stays until the user closes the panel. */
export function SavedStep({
  facts,
  saved,
  summary,
  mode,
  onClose,
  onAnother,
}: {
  facts: ProblemFacts;
  saved: Saved;
  summary: SavedSummary;
  mode: PanelMode;
  onClose: () => void;
  onAnother: () => void;
}) {
  const tracker = trackerHref(LEETLOG_URL, saved.problemId);
  return (
    <div className="flex min-h-0 flex-1 animate-fade-in flex-col">
      <ProblemHeader facts={facts} onBack={null} onClose={mode === "page" ? onClose : null} />
      <div className="flex flex-1 flex-col items-center justify-center gap-3 p-4">
        <span className="flex size-10 items-center justify-center rounded-full bg-gray-3 text-gray-12">
          <Check className="size-5" strokeWidth={1.5} />
        </span>
        <p className="font-medium text-16">Logged</p>
        <p className="flex items-center gap-3 text-13 text-gray-11 tabular-nums">
          <span>{formatDate(summary.date)}</span>
          {summary.minutes ? <span>{summary.minutes} min</span> : null}
          {summary.solved ? (
            <Chip appearance="dot" tint={solveTint[summary.solved]}>
              {summary.solved}
            </Chip>
          ) : null}
        </p>
      </div>
      <footer className="flex shrink-0 gap-2 border-gray-6 border-t p-4">
        <Button className="flex-1" onClick={onAnother}>
          Log another
        </Button>
        <Button asChild variant="primary" className="flex-1">
          {/* biome-ignore lint/a11y/noAutofocus: the next click is most likely this one */}
          <a href={tracker} target="_blank" rel="noreferrer" autoFocus>
            Open in Tracker
          </a>
        </Button>
      </footer>
    </div>
  );
}
