-- ════════════════════════════════════════════════════════════════════
--  Nutes Kartel · table privileges for the edge functions
--  New Supabase projects no longer grant table privileges to the API
--  roles automatically, so service_role (used by create-order and
--  verify-payment through the admin client) got "permission denied for
--  table subjects". These grants give it exactly what the functions use.
--  service_role bypasses RLS but still needs table privileges.
-- ════════════════════════════════════════════════════════════════════
grant usage on schema public to service_role;
grant select                 on public.subjects       to service_role;
grant select, insert, update on public.payments       to service_role;
grant select, insert         on public.subject_passes to service_role;
