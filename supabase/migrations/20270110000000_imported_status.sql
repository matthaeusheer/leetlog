-- "Imported": an Attempt an Import brought, solved on the site, how is unknown (no hints or
-- solution recorded, no Minutes). Its own migration: a new enum value is usable only after commit.
alter type public.solve_status add value 'Imported' before 'No';
