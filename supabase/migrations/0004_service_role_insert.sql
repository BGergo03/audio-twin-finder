-- The submit Edge Function inserts with the secret key (role service_role).
-- Newer Supabase projects no longer grant table privileges to service_role by default,
-- so production failed with 42501 "permission denied for table entries".
-- INSERT is all it needs: the insert doesn't read the row back, and every read goes
-- through the security definer RPCs.
grant insert on table public.entries to service_role;
