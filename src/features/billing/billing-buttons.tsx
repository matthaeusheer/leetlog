"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import type { CheckoutPlan } from "@/lib/billing/policy";
import { openBillingPortal, startCheckout } from "./actions";
import { TestPaymentsNote } from "./test-payments-note";

type Failure = { ok: false; error: string };

/** Runs a billing action; on success the action redirects away, so only failures return. */
function useBillingAction() {
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const run = (action: () => Promise<Failure>) =>
    start(async () => {
      setError(null);
      const result = await action();
      setError(result.error);
    });
  return { error, pending, run };
}

export function BillingButtons({
  canBuyPro,
  canBuyLifetime,
  showPortal,
  lifetimeNotice,
  testPayments = false,
}: {
  canBuyPro: boolean;
  canBuyLifetime: boolean;
  showPortal: boolean;
  lifetimeNotice: boolean;
  testPayments?: boolean;
}) {
  const { error, pending, run } = useBillingAction();
  const buy = (plan: CheckoutPlan) => () => run(() => startCheckout(plan));
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        {canBuyPro ? (
          <Button variant="primary" disabled={pending} onClick={buy("pro")}>
            Upgrade to Pro ($5/month)
          </Button>
        ) : null}
        {canBuyLifetime ? (
          <Button
            variant={canBuyPro ? "secondary" : "primary"}
            disabled={pending}
            onClick={buy("lifetime")}
          >
            Get Lifetime ($100 once)
          </Button>
        ) : null}
        {showPortal ? (
          <Button disabled={pending} onClick={() => run(() => openBillingPortal())}>
            Manage billing
          </Button>
        ) : null}
      </div>
      {canBuyLifetime && lifetimeNotice ? (
        <p className="text-13 text-fg-muted">
          Buying Lifetime cancels your Pro subscription immediately. The remaining Pro time you have
          already paid for is not refunded.
        </p>
      ) : null}
      {testPayments && (canBuyPro || canBuyLifetime) ? <TestPaymentsNote /> : null}
      {error ? (
        <p role="alert" className="text-13 text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}
