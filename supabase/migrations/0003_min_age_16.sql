-- Minimum age 16 for both halves (GDPR Art. 8: 16 is the default age of digital consent).
-- Must match supabase/functions/_shared/schema.ts. Fails if any existing row is under 16.

alter table public.entries
  drop constraint entries_my_age_check,
  drop constraint entries_twin_age_check,
  add constraint entries_my_age_check check (my_age between 16 and 100),
  add constraint entries_twin_age_check check (twin_age between 16 and 100);
