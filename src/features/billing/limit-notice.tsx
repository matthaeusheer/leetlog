"use client";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { type LimitState, limitNotice } from "@/lib/billing/limit";

type Shown = Exclude<LimitState, { kind: "hidden" }>;

/** Plain links: `/checkout` is a route handler that redirects to hosted Checkout. */
function UpgradeLinks({ size = "md" }: { size?: "sm" | "md" }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button asChild variant="primary" size={size}>
        <a href="/checkout?plan=pro">Upgrade to Pro ($5/month)</a>
      </Button>
      <Button asChild variant="secondary" size={size}>
        <a href="/checkout?plan=lifetime">Get Lifetime ($100 once)</a>
      </Button>
    </div>
  );
}

function explanation(state: Shown) {
  if (state.kind === "lapsed-over-limit") {
    return `You have ${state.used} problems, but Free allows ${state.limit}. You can't add new problems until you are at or under ${state.limit}, or upgrade. Everything else keeps working: adding attempts, editing and deleting.`;
  }
  return `Free includes ${state.limit} problems and you have used all ${state.limit}. Upgrade to add more. You can still add attempts to your existing problems, and templates and patterns are not limited.`;
}

/** Free users nearing, at or over the Problem limit: what is left, and the upgrade. */
export function LimitBar({ state }: { state: LimitState }) {
  const notice = limitNotice(state);
  if (!notice) return null;
  return (
    <output className="flex flex-wrap items-center justify-between gap-3 border-line border-t bg-surface px-4 py-2">
      <p className="text-13 text-fg-muted tabular-nums">{notice}</p>
      <UpgradeLinks size="sm" />
    </output>
  );
}

/** Shown when adding a Problem is refused (client check or the database's rejection). */
export function LimitDialog({
  state,
  open,
  onOpenChange,
}: {
  state: LimitState;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  if (state.kind === "hidden") return null;
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        title={
          state.kind === "lapsed-over-limit"
            ? "Over the problem limit"
            : "You have reached the problem limit"
        }
      >
        <div className="flex flex-col gap-4 p-4">
          <p className="text-14 text-fg-muted">{explanation(state)}</p>
          <UpgradeLinks />
        </div>
      </DialogContent>
    </Dialog>
  );
}
