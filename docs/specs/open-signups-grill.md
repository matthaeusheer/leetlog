# P-06 Open sign-ups: grill (skeptic and owner, no human available)

1. **Q: Does an empty `ALLOWED_EMAILS` really mean open?** A: Yes. `isEmailAllowed` returns true for an empty list, in both `proxy.ts` and `auth/callback`. No code change needed to open sign-ups; only copy changes.
2. **Q: Keep the allowlist at all?** A: Yes, behind the env var. It is useful for staging/preview deployments that share nothing with prod. Default (unset) is open.
3. **Q: Then is the "private beta" notice still reachable?** A: Yes, on any gated deployment (`?error=not_allowed`). So it must be reworded to be deployment-neutral, not deleted: "This site is invite-only".
4. **Q: Should the view kind stay `beta`?** A: Rename to `not_allowed` so code no longer says beta. Update the test.
5. **Q: Which email do we show?** A: Keep `support@leetlog.dev`, as today (the address is a launch leftover, item 18).
6. **Q: Is a "closed beta" env flag needed?** A: No. `ALLOWED_EMAILS` is that flag.
7. **Q: What about existing beta users and plans?** A: `profiles` rows already exist for all users with `plan='free'` (migration backfill). Nothing to migrate. Only the owner needs Lifetime: a documented, idempotent SQL snippet in `docs/ops/beta-users.sql`, with a pre-check select and a verification select. It must run in the Supabase SQL editor (service role); users cannot write `plan` (RLS), so it is not an app feature.
8. **Q: Could the SQL silently update zero rows?** A: Yes if the email is wrong or has different case. Match `lower(email)`, and end with a select that shows the result so a miss is visible.
9. **Q: Does the Supabase "Allow new users to sign up" toggle need code?** A: No, it is a dashboard switch (leftover 8). Document in the SQL file header and in README step 5, which currently tells people to turn sign-ups off.
10. **Q: Which docs still say "set ALLOWED_EMAILS in Vercel"?** A: `.env.example` (comment), `README.md` step 4/5, `docs/LAUNCH.md` item (P-14 owns ticking; we do not touch LAUNCH.md). Update `.env.example` and README only. PLAN.md is a historical plan; leave.
