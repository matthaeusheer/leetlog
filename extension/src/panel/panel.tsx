import { useCallback, useEffect, useState } from "react";
import type { SolveStatus } from "@/lib/enums";
import type { ProblemFacts } from "@/lib/extension/problem-facts";
import type { Prefill } from "../problem-state";
import type { Context, Saved } from "../protocol";
import { activeTabProblem, ask, closePagePanel, lastProblem } from "./chrome";
import { FormStep } from "./form-step";
import { draftKey, readFacts } from "./log-form";
import { PickStep } from "./pick-step";
import { SavedStep } from "./saved-step";
import { BrandBar } from "./shared";

/** `popup`: the toolbar icon's. `page`: a card at a problem page's top right (#379, #390). */
export type PanelMode = "popup" | "page";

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
  /**
   * `back`: the search is a step back (else the panel was opened on this problem). `prefill`:
   * what the problem page knows, for a new draft.
   */
  | { step: "form"; facts: ProblemFacts; back: boolean; prefill: Prefill | null }
  | { step: "saved"; facts: ProblemFacts; saved: Saved; summary: SavedSummary };

export type SavedSummary = { date: string; minutes: string; solved: SolveStatus | null };

function close(mode: PanelMode) {
  if (mode === "popup") window.close();
  else closePagePanel();
}

export function Panel({
  mode,
  opened,
}: {
  mode: PanelMode;
  /** The problem the in-page panel was opened on. */
  opened: { facts: ProblemFacts; prefill: Prefill | null } | null;
}) {
  const [account, setAccount] = useState<Account>({ status: "loading" });
  const [step, setStep] = useState<Step>(
    opened ? { step: "form", ...opened, back: false } : { step: "starting" },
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

  // The popup starts on the problem page's problem, else on the problem whose form was left with
  // a draft, else on the search.
  useEffect(() => {
    if (step.step !== "starting") return;
    (async () => {
      const page = await activeTabProblem();
      if (page) return setStep({ step: "form", ...page, back: true });
      const kept = readFacts(await lastProblem.load());
      setStep(
        kept
          ? { step: "form", facts: kept, back: true, prefill: null }
          : { step: "pick", query: "" },
      );
    })();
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
      {/* Close only in a page: the popup closes by clicking outside it. */}
      <BrandBar
        onClose={mode === "page" ? () => close(mode) : null}
        importLink={mode === "popup"}
      />
      {step.step === "pick" ? (
        <PickStep
          account={account}
          query={step.query}
          onQuery={(query) => setStep({ step: "pick", query })}
          onPick={(picked) => setStep({ step: "form", facts: picked, back: true, prefill: null })}
          onRetry={refresh}
        />
      ) : step.step === "form" ? (
        <FormStep
          key={draftKey(step.facts)}
          facts={step.facts}
          prefill={step.prefill}
          account={account}
          mode={mode}
          onBack={step.back ? toSearch : null}
          onCancel={() => (step.back ? toSearch() : close(mode))}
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
          onAnother={toSearch}
        />
      ) : null}
    </div>
  );
}
