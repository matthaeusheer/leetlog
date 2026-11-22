# Account deletion (P-01)

## Why
Launch requirement (erasure, `docs/LAUNCH.md`): a user can delete their account and everything they own, and stop being billed.

## Behaviour
- `/account` shows a "Danger zone" card with "Delete account".
- The dialog explains the consequences and asks for the account email. Confirm stays disabled until it matches.
- Server action `deleteAccount(confirmation)`:
  1. `requireUser()` supplies the user; no ids come from the client.
  2. The typed text must equal the account email (trim, case-insensitive), checked on the server.
  3. Read the profile with the admin client. If it has `stripe_subscription_id`, cancel it; if it has `stripe_customer_id`, delete the customer. Stripe `resource_missing` is fine; any other Stripe error aborts and nothing is deleted.
  4. After Stripe succeeded, null the profile's Stripe ids and set Plan Free (so a failed delete leaves no dead ids), then `auth.admin.deleteUser(user.id)`; all rows cascade.
  5. Local sign-out (errors ignored), redirect to `/home`.
- Errors return `{ ok: false, error }` and show in the dialog.

## Out of scope
Demo-user guard (needs `profiles.is_demo` from #32), recent-login re-auth, grace period or undo, confirmation email.

## Tests (seams)
- `deleteAccount` in `src/features/account/delete-account.test.ts`, with fake Stripe and store ports: email mismatch, Free user (no Stripe), Pro (cancel, delete customer, delete user in order), Lifetime (customer only), resource-missing tolerated, other Stripe error aborts before user deletion, user-deletion failure reported.
- `supabase/tests/account-deletion.test.ts`: cascade completeness across all user-owned tables.
