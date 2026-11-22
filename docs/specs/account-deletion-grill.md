# Account deletion: grill (skeptic vs. product owner/architect)

No human was available, so both roles were played in one pass. Decisions feed `account-deletion.md`.

**Q1. Stripe first or user first?** If we delete the user first and Stripe fails, a live subscription keeps billing a customer we can no longer map back.
Decision: Stripe first, then the user. Any Stripe failure other than "already gone" aborts before touching the user, so the user can retry.

**Q2. The package says "best effort" Stripe. Is that safe?**
Decision: no. Best effort only for "resource missing / already cancelled". Real failures (network, auth) abort with a retry message. A silent failure means an orphan billing relationship.

**Q3. Cancel the subscription or just delete the customer?**
Decision: both. Cancel `stripe_subscription_id` explicitly (clear intent, auditable), then delete the customer. Lifetime (one-off payment) needs only the customer deletion; Stripe keeps payment records for accounting, which the privacy policy must say.

**Q4. Is the user in Stripe at all?** Many users are Free with no customer.
Decision: no `stripe_customer_id` means no Stripe client is created (so deployments without Stripe keys can still delete accounts).

**Q5. Who verifies the "type your email" confirmation: client or server?**
Decision: the server. Server actions are public endpoints. The action compares the typed text (trimmed, case-insensitive) with the session user's email. The client dialog only disables the button until it matches, as UX.

**Q6. Which user id does the action delete?**
Decision: only the one from `requireUser()`. The action accepts no user id from the client.

**Q7. Does the cascade really cover every table, including future ones?**
Decision: a DB test creates a row in every user-owned table (topics, problems, attempts, templates, code_examples, patterns, links, profiles), deletes the user through the admin API and asserts all are gone. The table list is hand-maintained (commented in the test); an exhaustiveness guard was considered and left out as over-engineering for launch.

**Q8. What happens to the session after the user is gone?**
Decision: after `deleteUser`, call `signOut({ scope: "local" })` ignoring errors (clears cookies), then `redirect("/home")`.

**Q9. Partial failure: Stripe done, user delete fails?**
Decision: return an error and let the user retry. Stripe calls tolerate resource-missing, so retry is safe.

**Q10. Demo user and re-auth?**
Decision: `profiles.is_demo` is not on main (PR #32), so no Demo check now; follow-up once #32 lands. No recent-login re-auth in v1: the typed email is the friction.

**Q11. Where does the logic live so it is testable?**
Decision: `src/features/account/delete-account.ts` holds a pure `deleteAccount(deps, input)` with injected ports (style of `lib/billing/sessions.ts`). `actions.ts` wires real clients. `server.ts` (server-only) holds the admin wiring, `delete-account-dialog.tsx` is the dialog.

**Q12. UI?**
Decision: "Danger zone" Card on `/account`, danger Button opening the existing `Dialog`, email input, confirm disabled until it matches, inline error. Copy says what is deleted and that an active Pro subscription is cancelled without refund.
