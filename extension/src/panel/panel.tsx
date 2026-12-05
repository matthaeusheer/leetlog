import { useCallback, useEffect, useState } from "react";
import type { SolveStatus } from "@/lib/enums";
import type { ProblemFacts } from "@/lib/extension/problem-facts";
import type { Context, Saved } from "../protocol";
import { ask, lastProblem } from "./chrome";
import { FormStep } from "./form-step";
import { draftKey, readFacts } from "./log-form";
import { PickStep } from "./pick-step";
import { SavedStep } from "./saved-step";

/** `popup`: the toolbar icon's. `drawer`: inside a problem page, at its right edge (#379). */
export type PanelMode = "popup" | "drawer";

/** What LeetLog said about the user. */
export type Account =
  | { status: "loading" }
  | { status: "ready"; context: Context }
  /** Also the read-only Demo: it cannot log. */
  | { status: "signed_out" }
  | { status: "failed"; error: string };

type Step =
  | { step: "starting" }
  | { step: "pick"; query: string }
  /** `back`: the search is a step back (else the panel was opened on this problem). */
  | { step: "form"; facts: ProblemFacts; back: boolean }
  | { step: "saved"; facts: ProblemFacts; saved: Saved; summary: SavedSummary };

export type SavedSummary = { date: string; minutes: string; solved: SolveStatus | null };

function close(mode: PanelMode) {
  if (mode === "popup") window.close();
  else window.parent.postMessage({ source: "leetlog-panel", type: "close" }, "*");
}

export function Panel({ mode, facts }: { mode: PanelMode; facts: ProblemFacts | null }) {
  const [account, setAccount] = useState<Account>({ status: "loading" });
  const [step, setStep] = useState<Step>(
    facts ? { step: "form", facts, back: false } : { step: "starting" },
  );

  const refresh = useCallback(async () => {
    const answer = await ask({ type: "context" });
    if (answer.kind === "ok") setAccount({ status: "ready", context: answer.value });
    else if (answer.kind === "signed_out" || answer.kind === "read_only")
      setAccount({ status: "signed_out" });
    else
      setAccount((before) =>
        // A blip while already answered keeps what is shown.
        before.status === "ready" || before.status === "signed_out"
          ? before
          : {
              status: "failed",
              error: answer.kind === "network" ? "LeetLog can't be reached." : "LeetLog failed.",
            },
      );
  }, []);

  useEffect(() => {
    refresh();
    // Back from logging in (another tab), or from the Tracker: ask again.
    window.addEventListener("focus", refresh);
    return () => window.removeEventListener("focus", refresh);
  }, [refresh]);

  // The popup reopens on the problem whose form was left with a draft.
  useEffect(() => {
    if (step.step !== "starting") return;
    lastProblem.load().then((last) => {
      const kept = readFacts(last);
      setStep(kept ? { step: "form", facts: kept, back: true } : { step: "pick", query: "" });
    });
  }, [step.step]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      // An open picker closes first.
      if (event.key !== "Escape" || document.querySelector("[data-radix-popper-content-wrapper]"))
        return;
      close(mode);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [mode]);

  const toSearch = () => {
    lastProblem.clear();
    setStep({ step: "pick", query: "" });
  };

  return (
    <div
      role="dialog"
      aria-label="Log an attempt"
      className="flex min-h-0 flex-1 flex-col bg-gray-1 text-gray-12"
    >
      {step.step === "pick" ? (
        <PickStep
          account={account}
          query={step.query}
          onQuery={(query) => setStep({ step: "pick", query })}
          onPick={(picked) => setStep({ step: "form", facts: picked, back: true })}
          onRetry={refresh}
        />
      ) : step.step === "form" ? (
        <FormStep
          key={draftKey(step.facts)}
          facts={step.facts}
          account={account}
          mode={mode}
          onBack={step.back ? toSearch : null}
          onCancel={() => (step.back ? toSearch() : close(mode))}
          onClose={() => close(mode)}
          onSignedOut={() => setAccount({ status: "signed_out" })}
          onRetry={refresh}
          onSaved={(saved, summary) => {
            setStep({ step: "saved", facts: step.facts, saved, summary });
            // The new Problem is one of the user's now.
            refresh();
          }}
        />
      ) : step.step === "saved" ? (
        <SavedStep
          facts={step.facts}
          saved={step.saved}
          summary={step.summary}
          mode={mode}
          onClose={() => close(mode)}
          onAnother={toSearch}
        />
      ) : null}
    </div>
  );
}
