# A Display Name is a label, not a unique handle

Status: accepted.

## Context

Settings had a "Username": short, unique ignoring case, letters, numbers, `-` and `_` only. Nothing looks a user up by it; it is only shown in the user menu and used for the generated avatar's initial. A product manager typing "Peter Pan" was refused, and two people called "Alex" could not both have one.

## Decision

- The word in the product is **Display Name**. Nothing identifies a user by it (the id and the email do), so it need not be unique: the unique index and the "taken" error are gone.
- Format: 2 to 30 characters (counted as code points) after cleaning. Ends are trimmed and every run of whitespace collapses to one space; the case is kept; letters of any alphabet, spaces and punctuation are fine; control characters, invisible format characters (zero-width, joiners, bidi overrides) and blank-looking fillers are refused, and a name needs at least one letter or number. The app cleans and checks; the database check (`profiles_username_format`) is the safety net and is deliberately a little looser (a regex cannot test Unicode categories, so it lists the invisible characters and does not require a letter). TS is stricter than SQL; a name that passes TS always passes SQL, and a check failure in the database is shown as the same "Use letters, numbers and punctuation." message.
- The default for a new account stays the email's local part, lowercased and URL-safe, but no number is appended any more (nothing to collide with).
- The column keeps its name, `profiles.username`. Renaming it would break the app already running during a deploy for no user-facing gain; only the product word changed.
- Progress Goal saves when an option is chosen (optimistic, reverted with an error if the write fails). It is one click on one of three options, so a Save button only added a step. The Display Name is typed text, so it keeps its Save button.

## Persona data

- Some test personas have a full Display Name seeded (Peter Pro, Lulu Lifetime, Larry Lapsed, Newton New), the others none (Fiona, Frank, Emil), so both the seeded and the email-rule cases are on the sign-in form.
- Seasoned personas get extra Templates, Patterns and links from one catalog in the seed generator (`scripts/lib/seed/knowledge.ts`), linked to the Problems each persona actually logged, so the Graph is worth looking at. The demo's library is still hand-written in `supabase/demo-seed.sql`; folding it into the catalog is a possible follow-up.
- Newton New is a brand-new account: exactly what the sign-up trigger creates (one Template, one Pattern, the solved sample Problem), nothing deleted. Emil Empty is unchanged.
- `supabase/seed.sql` is re-runnable and scoped: each persona is deleted by its fixed id and created again, so applying it to a running database touches no other user.

## Consequences

- Existing lowercase usernames are valid Display Names; nobody is migrated.
- The sample Problem a new account gets is now "My First Problem" (same note). Already-created sample Problems keep their old name.
- Anything that wants an identifier must use the user id, never the Display Name.
