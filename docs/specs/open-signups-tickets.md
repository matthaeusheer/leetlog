# P-06 tickets

1. **Login notice is not "beta"** (test first): `login-view.test.ts` expects kind `not_allowed`; rename in `login-view.ts` and `page.tsx`, reword copy.
2. **Owner Lifetime SQL**: add `docs/ops/beta-users.sql`.
3. **Docs say ALLOWED_EMAILS is optional**: `.env.example`, README steps 4-5.
