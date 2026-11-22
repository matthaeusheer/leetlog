# Account deletion: tickets

1. **DB cascade completeness test** (`supabase/tests/account-deletion.test.ts`). Proves the SQL half.
2. **Deletion orchestration** (`src/features/account/delete-account.ts` + unit tests): email check, Stripe cleanup, user deletion, error cases.
3. **Server action + Danger zone UI** (`actions.ts`, `delete-account-dialog.tsx`, `server.ts`, one insert in `account/page.tsx`), verified visually.
