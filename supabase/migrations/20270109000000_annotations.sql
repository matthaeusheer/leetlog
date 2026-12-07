-- ---------------------------------------------------------------------------
-- Annotations (#476, #514): what the user chose for each one-off offer card,
-- per Annotation key: { "snoozed_on": "YYYY-MM-DD" } (Maybe later) or
-- { "dismissed": true } (Don't show again). Saved for every device.
-- Users have no write grant on profiles: the app writes it with the service
-- role in Server Actions, filtered by the caller's own id (ADR 0002).
-- ---------------------------------------------------------------------------
alter table public.profiles add column annotations jsonb not null default '{}'::jsonb;
