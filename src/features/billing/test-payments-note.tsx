/** Shown next to the buy buttons while Stripe runs in test mode (src/lib/stripe/mode.ts). */
export function TestPaymentsNote() {
  return (
    <p className="text-13 text-gray-11">
      Test payments: card{" "}
      <span className="whitespace-nowrap tabular-nums">4242 4242 4242 4242</span>, any future date
      and CVC. No money is charged.
    </p>
  );
}
