"use client";

import { useId, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { Input, Label, Textarea } from "@/components/ui/input";
import { TextButton } from "@/components/ui/text-button";
import type { CheckoutPlan } from "@/lib/billing/policy";
import { sendPriceFeedback } from "./actions";
import { PLANS } from "./plans";
import {
  FEEDBACK_PLANS,
  HONEYPOT_FIELD,
  MAX_NOTE_LENGTH,
  PRICE_FEEDBACK_COOKIE,
  SEND_FAILED,
} from "./price-feedback";

/** The Plan's card: its name (`Pro`) and cadence (`/month`, `once`), as the pricing section shows them. */
const cardOf = (plan: CheckoutPlan) => PLANS.find((p) => p.name.toLowerCase() === plan);

const TRIGGER = "Too pricey? Tell us what you'd pay.";

/**
 * Price feedback (ADR 0024) below the pricing cards: a quiet text button that opens a
 * small dialog with a price per Plan (either or both) and a note. Sending shows
 * "Thanks, noted."; once closed, the button is gone (a cookie keeps it gone on reload).
 * A failure keeps what was typed and allows a retry.
 */
export function PriceFeedbackForm() {
  const [open, setOpen] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  // Held here, not in the dialog: closing and reopening keeps what was typed.
  const [values, setValues] = useState<Record<string, string>>({});
  const field = (name: string) => ({
    name,
    value: values[name] ?? "",
    onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      setError(null);
      setValues((current) => ({ ...current, [name]: event.target.value }));
    },
  });
  const id = useId();

  if (sent && !open) return null;

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setError(null);
    startTransition(async () => {
      try {
        const result = await sendPriceFeedback(data);
        if (result.ok) {
          rememberSent();
          setSent(true);
        } else setError(result.error);
      } catch {
        setError(SEND_FAILED);
      }
    });
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {/* Below the pricing cards it only fades to full text: no underline. */}
        <TextButton className="cursor-pointer self-start text-14 transition-colors duration-150 ease-out hover:no-underline">
          {TRIGGER}
        </TextButton>
      </DialogTrigger>
      <DialogContent title="What would you pay?">
        {sent ? (
          <p role="status" className="p-4 text-14 text-gray-12">
            Thanks, noted.
          </p>
        ) : (
          <form aria-label="Price feedback" onSubmit={submit} className="flex flex-col gap-4 p-4">
            <div className="grid grid-cols-2 gap-3">
              {FEEDBACK_PLANS.map((plan) => (
                <div key={plan} className="flex flex-col gap-1">
                  <Label htmlFor={`${id}-${plan}`}>{cardOf(plan)?.name}</Label>
                  <div className="relative">
                    <span
                      aria-hidden
                      className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-14 text-gray-11"
                    >
                      $
                    </span>
                    <Input
                      id={`${id}-${plan}`}
                      {...field(plan)}
                      inputMode="decimal"
                      autoComplete="off"
                      aria-describedby={error ? `${id}-error` : undefined}
                      className="pr-16 pl-6 tabular-nums"
                    />
                    <span
                      aria-hidden
                      className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-14 text-gray-11"
                    >
                      {cardOf(plan)?.cadence}
                    </span>
                  </div>
                </div>
              ))}
            </div>
            <Label htmlFor={`${id}-note`} className="sr-only">
              Note
            </Label>
            <Textarea
              id={`${id}-note`}
              {...field("note")}
              rows={3}
              maxLength={MAX_NOTE_LENGTH}
              placeholder="Anything else?"
            />
            {/* Honeypot: hidden from people and assistive tech; bots fill it in. */}
            <div aria-hidden className="sr-only">
              <input type="text" name={HONEYPOT_FIELD} tabIndex={-1} autoComplete="off" />
            </div>
            {error ? (
              <p id={`${id}-error`} role="alert" className="text-13 text-danger">
                {error}
              </p>
            ) : null}
            <Button type="submit" variant="primary" disabled={pending} className="self-end">
              Send
            </Button>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}

/**
 * Set in the browser, not by the action: a cookie set in a server action refreshes the
 * page, which would drop this dialog before it says thanks. The server reads it on the
 * next load and leaves the button out.
 */
function rememberSent() {
  const secure = window.location.protocol === "https:" ? "; secure" : "";
  // biome-ignore lint/suspicious/noDocumentCookie: one flag, read by the server on the next load
  document.cookie = `${PRICE_FEEDBACK_COOKIE}=sent; path=/; max-age=31536000; samesite=lax${secure}`;
}
