-- ════════════════════════════════════════════════════════════════════
--  Nutes Kartel · function privileges (least privilege)
--  "revoke … from public" in earlier migrations does not remove the
--  direct EXECUTE grant Supabase gives the anon and authenticated roles
--  on every new function. This migration:
--    1. revokes EXECUTE on every function in schema public from public,
--       anon and authenticated;
--    2. grants it back to authenticated only where the app needs it:
--       the RPCs the browser calls (js/backend/supabase.js) and the two
--       helpers used inside RLS policies (progress uses
--       is_active_device() and my_enrollment()). All other helpers are
--       only called from SECURITY DEFINER functions, which run as the
--       owner and keep working;
--    3. keeps hook_before_user_created callable by supabase_auth_admin;
--    4. stops future functions from being executable by anon/public by
--       default.
--  The browser calls no function before login (the login screen only
--  reads the courses table), so anon needs none.
--  Run after 0013_admins.sql (safe to re-run).
-- ════════════════════════════════════════════════════════════════════

do $$
declare f record;
begin
  for f in
    select p.oid::regprocedure as sig
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.prokind = 'f'
  loop
    execute format('revoke execute on function %s from public, anon, authenticated', f.sig);
  end loop;
end $$;

-- RPCs the signed-in app calls.
grant execute on function public.my_pass()                              to authenticated;
grant execute on function public.device_status(text)                    to authenticated;
grant execute on function public.claim_device(text, text)               to authenticated;
grant execute on function public.heartbeat(text)                        to authenticated;
grant execute on function public.release_device(text)                   to authenticated;
grant execute on function public.get_content()                          to authenticated;
grant execute on function public.my_subjects()                          to authenticated;
grant execute on function public.my_upi_requests()                      to authenticated;
grant execute on function public.submit_upi(text, text, text, text)     to authenticated;
grant execute on function public.is_approver()                          to authenticated;
grant execute on function public.upi_queue()                            to authenticated;
grant execute on function public.upi_decide(uuid, boolean)              to authenticated;
-- Helpers evaluated inside RLS policies (progress table).
grant execute on function public.is_active_device()                     to authenticated;
grant execute on function public.my_enrollment()                        to authenticated;

-- Supabase Auth's "Before User Created" hook.
grant execute on function public.hook_before_user_created(jsonb) to supabase_auth_admin;

-- Future functions created by the postgres role: not executable by anon/public unless granted.
alter default privileges for role postgres in schema public revoke execute on functions from public, anon;
