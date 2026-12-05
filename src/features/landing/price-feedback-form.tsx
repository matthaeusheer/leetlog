"use client";

import { useEffect, useId, useRef, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Input, Label, Textarea } from "@/components/ui/input";
import { sendPriceFeedback } from "./actions";
import { PLANS } from "./plans";
import {
  FEEDBACK_PLANS,
  type FeedbackPlan,
  HONEYPOT_FIELD,
  MAX_NOTE_LENGTH,
} from "./price-feedback";

const PLAN_NAME: Record<FeedbackPlan, "Pro" | "Lifetime"> = { pro: "Pro", lifetime: "Lifetime" };

/** `/month` or `once`, as the Plan's card says it. */
const cadenceOf = (plan: FeedbackPlan) =>
  PLANS.find((p) => p.name === PLAN_NAME[plan])?.cadence ?? "";

/**
 * Price feedback (ADR 0022) below the pricing cards: a quiet text button that opens an
 * inline form (Plan, price, optional note). Sending replaces it with "Thanks, noted.";
 * a failure keeps what was typed and allows a retry.
 */
export function PriceFeedbackForm() {
  const [open, setOpen] = useState(false);
  const [sent, setSent] = useState(false);
  const [plan, setPlan] = useState<FeedbackPlan>("pro");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const formId = useId();
  const errorId = useId();
  const firstField = useRef<HTMLInputElement>(null);
  const thanks = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    if (open) firstField.current?.focus();
  }, [open]);
  useEffect(() => {
    if (sent) thanks.current?.focus();
  }, [sent]);

  if (sent) {
    return (
      <p ref={thanks} tabIndex={-1} role="status" className="text-14 text-gray-12 outline-none">
        Thanks, noted.
      </p>
    );
  }

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setError(null);
    startTransition(async () => {
      try {
        const result = await sendPriceFeedback(data);
        if (result.ok) setSent(true);
        else setError(result.error);
      } catch {
        setError("Couldn't send. Try again.");
      }
    });
  }

  return (
    <div className="flex flex-col gap-4">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={formId}
        onClick={() => setOpen((value) => !value)}
        className="cursor-pointer self-start rounded-chip text-14 text-gray-11 transition-colors duration-150 ease-out hover:text-gray-12"
      >
        Too pricey? Tell us what you'd pay.
      </button>
      {open ? (
        <form
          id={formId}
          aria-label="Price feedback"
          onSubmit={submit}
          className="flex w-full max-w-sheet flex-col gap-4"
        >
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-2 font-medium text-12 text-gray-11">Plan</legend>
            <div className="flex gap-2">
              {FEEDBACK_PLANS.map((option, index) => (
                <label
                  key={option}
                  className="flex cursor-pointer items-center gap-2 rounded-control px-2 py-1 text-14 text-gray-12 hover:bg-gray-3 has-checked:bg-gray-3"
                >
                  <input
                    ref={index === 0 ? firstField : undefined}
                    type="radio"
                    name="plan"
                    value={option}
                    checked={plan === option}
                    onChange={() => setPlan(option)}
                    className="size-4 accent-accent"
                  />
                  {PLAN_NAME[option]}
                </label>
              ))}
            </div>
          </fieldset>
          <div className="flex flex-col gap-2">
            <Label htmlFor={`${formId}-price`}>Price</Label>
            <div className="flex items-center gap-2">
              <div className="relative w-32">
                <span
                  aria-hidden
                  className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-14 text-gray-11"
                >
                  $
                </span>
                <Input
                  id={`${formId}-price`}
                  name="price"
                  inputMode="decimal"
                  autoComplete="off"
                  required
                  aria-describedby={error ? errorId : undefined}
                  className="pl-6 tabular-nums"
                />
              </div>
              <span className="text-14 text-gray-11">{cadenceOf(plan)}</span>
            </div>
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor={`${formId}-note`}>Note</Label>
            <Textarea id={`${formId}-note`} name="note" rows={3} maxLength={MAX_NOTE_LENGTH} />
          </div>
          {/* Honeypot: hidden from people and assistive tech; bots fill it in. */}
          <div aria-hidden className="sr-only">
            <input type="text" name={HONEYPOT_FIELD} tabIndex={-1} autoComplete="off" />
          </div>
          {error ? (
            <p id={errorId} role="alert" className="text-13 text-danger">
              {error}
            </p>
          ) : null}
          <Button type="submit" variant="primary" disabled={pending} className="self-start">
            Send
          </Button>
        </form>
      ) : null}
    </div>
  );
}
