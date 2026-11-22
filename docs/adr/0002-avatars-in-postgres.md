# Avatars live in Postgres, not Supabase Storage

Status: accepted.

## Context

Settings lets a user upload an Avatar. Supabase Storage is the usual home for uploads, but this repo runs the Supabase CLI stack with `[storage] enabled = false`: local development, CI and the database tests have no storage service, and enabling it changes every developer's stack (more containers on a small VM).

## Decision

The browser crops and shrinks the picture to 256x256 (WebP, JPEG fallback), so it is a few tens of KB. The Server Action checks the type by magic bytes and caps it at 100 KB, then stores it base64-encoded in `profiles.avatar_data` with `avatar_type` and `avatar_updated_at`. `GET /settings/avatar` serves the signed-in user's own picture with long-lived caching, busted by `?v=<avatar_updated_at>`. SVG is refused (script risk). Writes use the service role like other `profiles` writes: users have no write grant on `profiles`.

## Consequences

- Works identically in dev, CI, tests and production; no bucket policies to review.
- Account deletion removes the picture with the profile row.
- The layout reads only `avatar_type` and `avatar_updated_at`, never the data column.
- If avatars ever need to be public or large, move them to Storage and keep `avatar_updated_at` as the cache key.

## Alternatives rejected

Supabase Storage (not enabled locally or in CI; policies to maintain), a data URL in the page (bloats every render), server-side resizing (needs `sharp` on every deploy target).
