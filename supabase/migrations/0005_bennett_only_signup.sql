-- ════════════════════════════════════════════════════════════════
--  Nutes Kartel · Bennett accounts only, one account per student
--  An Auth hook that runs before Supabase creates any user (Microsoft
--  sign-in or email code). It refuses:
--    • any email that isn't <enrollment number>@bennett.edu.in
--    • a second account for an email that already has one
--  Run in the SQL Editor, then turn it on in Supabase →
--  Authentication → Hooks → "Before User Created" → Postgres →
--  public.hook_before_user_created.
--  (Microsoft sign-in is also locked to Bennett's Microsoft tenant in
--  the Azure provider settings, so other organisations can't sign in.)
-- ════════════════════════════════════════════════════════════════

create or replace function public.hook_before_user_created(event jsonb)
returns jsonb language plpgsql security definer set search_path = public, auth as $$
declare
  e   text := lower(trim(coalesce(event -> 'user' ->> 'email', '')));
  enr text := upper(split_part(e, '@', 1));
begin
  if split_part(e, '@', 2) <> public.college_domain() or enr !~ '^[A-Z0-9]{6,16}$' then
    return jsonb_build_object('error', jsonb_build_object('http_code', 403,
      'message', 'Use your Bennett student account (enrollment number @' || public.college_domain() || ').'));
  end if;
  if exists (select 1 from auth.users where lower(email) = e) then
    return jsonb_build_object('error', jsonb_build_object('http_code', 409,
      'message', 'This college email already has a Nutes Kartel account. Contact the team to sign in with it.'));
  end if;
  return '{}'::jsonb;
end $$;

-- Only Supabase Auth may call the hook.
grant execute on function public.hook_before_user_created(jsonb) to supabase_auth_admin;
revoke execute on function public.hook_before_user_created(jsonb) from authenticated, anon, public;
