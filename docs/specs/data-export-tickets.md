# Data export: tickets

1. **Export builder** (`src/features/account/export.ts` + test, `toCsv` in `src/lib/csv.ts`): paged fetch behind a port, JSON document, Attempts CSV.
2. **Route handler** (`src/app/(app)/account/export/route.ts`): auth, RLS client, headers, formats, errors; test of the handler logic.
3. **Account page card** ("Your data" with two links), visual check.
