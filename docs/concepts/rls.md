# Row-level security is the security boundary

Supabase exposes Postgres through an HTTP API (PostgREST) that anyone holding the project URL and the publishable key can call, straight from the browser. What stops one user from reading another's rows is **row-level security (RLS)**. Postgres itself evaluates a policy for every row a query touches. The policy uses the caller's verified JWT (`auth.uid()`). Because the check sits in the database, it holds no matter which client sends the query: the Next.js app, `curl`, or a malicious script. Everything else (the proxy, the allowlist, hidden buttons) is convenience.

## What happens on a query

```mermaid
sequenceDiagram
    participant C as Client (browser or server action)
    participant R as PostgREST
    participant P as Postgres
    C->>R: GET /rest/v1/attempts<br/>apikey: publishable · Authorization: Bearer <JWT>
    R->>R: verify JWT signature
    R->>P: SET ROLE authenticated; request.jwt.claims = {sub: …}
    P->>P: SELECT … FROM attempts<br/>+ implicit WHERE user_id = auth.uid()
    P-->>C: only this user's rows
```

## How it works here

Every table in `supabase/migrations/20261120000000_schema.sql` has:

```sql
user_id uuid not null default auth.uid() references auth.users (id) on delete cascade
```

and one policy per table, created in a loop:

```sql
create policy "owner can do everything" on public.<table> for all to authenticated
  using (user_id = (select auth.uid()))        -- which rows are visible / updatable / deletable
  with check (user_id = (select auth.uid()));  -- which rows may be written
```

- `default auth.uid()` means the app never sends `user_id`. Inserts are owned by the caller automatically, and `with check` rejects any attempt to write someone else's id.
- `(select auth.uid())` instead of a bare `auth.uid()` lets Postgres evaluate it once per query, not once per row.
- The `anon` role has no grants, and `authenticated` only gets table privileges plus RLS.
- The RPCs `search`, `dashboard_stats` and `due_items` are `security invoker`, so they run with the caller's rights and RLS filters them too. Only `handle_new_user` (which seeds topics on signup) is `security definer`, and nobody else can execute it.
- The smoke test run during development: a second user sees `0` problems, attempts, links and search results, and only their own 19 topics.

## Why the publishable key is safe in the browser

The publishable key identifies the project; it doesn't authorize anything by itself. Requests made with it run as `anon`, which can't do anything here, or as `authenticated` with a JWT the user got by signing in. RLS then limits them to their own rows.

## Why the secret key must never leave the server

The secret key runs as `service_role`, which has `BYPASSRLS`, so every policy is skipped. LeetLog uses it only in `scripts/lib.ts` → `adminClient()` for the import and seed scripts, which set `user_id` explicitly. It's never imported by app code and never prefixed with `NEXT_PUBLIC_`. If it leaks, rotate it in the dashboard.

## Pitfalls

- **Enabling RLS without a policy** denies everything, which is safe but confusing. **Adding a table without enabling RLS** exposes everything.
- **`security definer` functions bypass RLS**. Keep them few, and set `search_path = ''`.
- **Views run with the owner's rights** unless created `with (security_invoker = true)`.
- **Forgetting `with check`** lets a user insert rows owned by someone else.
- **Testing as `postgres` in the SQL editor** bypasses RLS. Test with `set role authenticated` and `request.jwt.claims` instead.

## References

- [PostgreSQL: Row Security Policies](https://www.postgresql.org/docs/current/ddl-rowsecurity.html)
- [PostgreSQL: CREATE POLICY](https://www.postgresql.org/docs/current/sql-createpolicy.html)
- [Supabase: Row Level Security](https://supabase.com/docs/guides/database/postgres/row-level-security) (including the `(select auth.uid())` performance note)
- [Supabase: API keys](https://supabase.com/docs/guides/api/api-keys)
- [Supabase: Securing your API](https://supabase.com/docs/guides/api/securing-your-api)
