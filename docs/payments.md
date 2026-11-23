# Payments (Checkout, billing portal, webhook)

The Plan of each user (`profiles.plan`) is written only by the Stripe webhook at
`POST /api/stripe/webhook`, using the server-only `SUPABASE_SECRET_KEY`. Decision logic is a
pure function in `src/lib/stripe/plan-from-event.ts`; the route handler is a thin shell
(verify signature, dedupe, load profile, call the function, perform the follow-up, write, record).
Which events are a Payment (money received, for Revenue on the Business dashboard) is a second pure
function, `src/lib/stripe/payment-from-event.ts`; the route stores them in `public.payments`.

## Contract for creating Checkout sessions

Checkout sessions must be created like this, otherwise the webhook cannot map or classify them:

| What | Pro | Lifetime |
|---|---|---|
| `mode` | `subscription` | `payment` |
| `line_items` price | `STRIPE_PRICE_PRO` | `STRIPE_PRICE_LIFETIME` |
| `client_reference_id` | the Supabase user id | the Supabase user id |
| `customer` | the user's Stripe customer id (create on first purchase and store it in `profiles`) | same |

The Plan is decided by `mode`, never by price id. A session without `client_reference_id` is ignored.

## Starting Checkout and the billing portal

Pure rules live in `src/lib/billing/policy.ts` (what a profile may buy or see) and the Stripe calls in
`src/lib/billing/sessions.ts` (Stripe and the profile store are injected, so both are unit tested).
`src/features/billing/server.ts` wires them to the admin client and env vars.

Two entry points share the same code, so pricing buttons (#24) and upgrade prompts (#25) can use either:

- Server actions `startCheckout(plan)` and `openBillingPortal()` in `src/features/billing/actions.ts`.
  They redirect to Stripe and return only a failure. `plan` is untrusted and parsed strictly (`"pro"` or `"lifetime"`).
- A plain link `GET /checkout?plan=pro|lifetime` (`src/app/checkout/route.ts`). Not a public path, so a
  signed-out visitor is sent to `/login?next=/checkout?plan=...` by the proxy. An invalid plan goes to `/account`.

Rules: a Lifetime user can never start any checkout; a Pro user asking for Pro is sent to the portal;
Lifetime for a Pro user shows a "remaining Pro time is not refunded" note (Checkout `custom_text` and on the account page).
The Stripe customer is created on first purchase and stored with a conditional update (`stripe_customer_id is null`);
a request that loses the race uses the winner's id and deletes its own orphan customer.
The portal is only opened for profiles with a `stripe_customer_id`.

Redirect origin: `NEXT_PUBLIC_SITE_URL`, else `VERCEL_URL`; the request Host header is trusted only outside production.
Success, cancel and portal return URLs all go to `/account` (the billing section, reachable from the user menu).

## Events handled

| Event | Effect |
|---|---|
| `checkout.session.completed`, mode `subscription` | Plan `pro`, customer id, subscription id, period end (loaded from the subscription) |
| `checkout.session.completed`, mode `payment`, paid | Plan `lifetime`, clears subscription id and period end. If the profile has a Pro subscription, it is cancelled immediately (`prorate: false`, `invoice_now: false`, no refund) |
| `customer.subscription.updated` | Refreshes `current_period_end` (only for the profile's current subscription) |
| `customer.subscription.deleted` | Lapse: Plan `free`, subscription id and period end cleared, customer id kept, no data deleted |
| `invoice.payment_failed` | No change: Pro stays active while Stripe retries |
| `invoice.paid`, billing reason `subscription_cycle` | No Plan change. Records a Pro renewal Payment when the invoice's subscription (`parent.subscription_details.subscription`) is a profile's current one |
| anything else | Acknowledged (200) and ignored |

### Payments

Every paid `checkout.session.completed` of this environment whose profile exists records a first
Payment (`mode: subscription` is Pro, `mode: payment` is Lifetime; `amount_total`, `currency`, paid at
the event time), even when the Plan does not change (Stripe took the money). Each Pro renewal
(`invoice.paid` with billing reason `subscription_cycle`, `amount_paid`) records a renewal Payment.
Not Payments: amounts of 0, unpaid checkouts, a subscription's first invoice (`subscription_create`,
already counted by its checkout), other billing reasons, and invoices of subscriptions no profile
has. Amounts are in the smallest currency unit. Refunds are not recorded yet, and Payments from
before this shipped are not backfilled. Delayed payment methods (a checkout that completes unpaid and
is paid later, `checkout.session.async_payment_succeeded`) are not handled: such a first payment is
not recorded (and a Lifetime bought that way is not granted either). Renewals are matched by the
profile's current subscription; the billing rules keep a user from holding a second one.

`public.payments` is service role only (select and insert), unique on the Stripe object id (the
Checkout Session or invoice id): the webhook inserts with `on conflict do nothing`, so a replay or a
retry records nothing twice. Deleting an account keeps its Payments as Revenue, unlinked
(`user_id` set null). Grafana reads them through `insights.payments`, without ids (ADR 0013,
`ops/insights/README.md`).

Safety rules: Lifetime is never downgraded by a later Pro checkout or subscription event; events for a
subscription that is not the profile's current one are ignored (this covers the `subscription.deleted`
Stripe sends after our own Lifetime cancel).

## Retries and replays

Bad or missing signature: `400`, nothing changes. Processed event ids are stored in
`stripe_events` (service role only); a replayed id returns `200` and changes nothing.
The order is: cancel subscription (follow-up), write the profile, record the event id.
The Payment, if any, is recorded after the profile write and before the event id.
A failure answers `500`, Stripe re-sends, and every step is idempotent, so retries are safe.
The follow-up runs before the write because the write clears the subscription id it needs.

## Running it locally

1. Put test-mode values in `.env.local`: `STRIPE_SECRET_KEY`, `STRIPE_PRICE_PRO`, `STRIPE_PRICE_LIFETIME`
   (see `.env.example`).
2. Forward events with the [Stripe CLI](https://docs.stripe.com/stripe-cli) to the dev server's port:

   ```sh
   stripe listen --forward-to localhost:3000/api/stripe/webhook
   ```

   It prints `Ready! Your webhook signing secret is whsec_...`. Put that in `.env.local` as
   `STRIPE_WEBHOOK_SECRET` and restart the dev server.
3. Trigger events with `stripe trigger <event>` or by buying in test mode (card `4242 4242 4242 4242`).
   Note that `stripe trigger` creates sessions without our `client_reference_id`, so they are ignored;
   real flows need a session created by the app.

In production, create a webhook endpoint in the Stripe dashboard for
`https://<host>/api/stripe/webhook` with the events `checkout.session.completed`,
`customer.subscription.updated`, `customer.subscription.deleted`, `invoice.payment_failed`
and `invoice.paid`, and use its signing secret as `STRIPE_WEBHOOK_SECRET`.

The Test endpoint (`leetlog-test.vercel.app`) has `invoice.paid` since #193. **The Production
endpoint (`leetlog-prod.vercel.app`) does not yet**: the owner adds it at go-live, in the Stripe
dashboard (Developers, Webhooks, the leetlog-prod endpoint, "Select events", add `invoice.paid`), or
with the API, passing the full list (it replaces the old one):

```sh
curl -u "$STRIPE_SECRET_KEY:" https://api.stripe.com/v1/webhook_endpoints/<prod endpoint id> \
  -d "enabled_events[]=checkout.session.completed" -d "enabled_events[]=customer.subscription.updated" \
  -d "enabled_events[]=customer.subscription.deleted" -d "enabled_events[]=invoice.payment_failed" \
  -d "enabled_events[]=invoice.paid"
```

Until then Production records first payments and Lifetime purchases, but no Pro renewals.
