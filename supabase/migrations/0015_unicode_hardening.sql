-- ════════════════════════════════════════════════════════════════════
--  Nutes Kartel · Unicode hardening
--  1. Enrollment from email: my_enrollment() (0001) and the signup hook
--     (0005) used upper(local part) ~ '^[A-Z0-9]{6,16}$'. Some letters
--     upper-case to ASCII ('ſ' → 'S', 'ı' → 'I'), so a look-alike email
--     could map to a real student's enrollment. Now the LOWER-CASE local
--     part must be plain ASCII [a-z0-9]{6,16} before upper() is applied.
--  2. clean_name(): strips control, format and bidi characters from
--     user-typed names, collapses whitespace and caps the length.
--     submit_upi uses it.
--  3. progress.data is limited to under 200 kB.
--  Run after 0014_function_privileges.sql.
-- ════════════════════════════════════════════════════════════════════

create or replace function public.my_enrollment()
returns text language sql stable security definer set search_path = public, auth as $$
  select case when split_part(e, '@', 2) = public.college_domain()
                   and split_part(e, '@', 1) collate "C" ~ '^[a-z0-9]{6,16}$'
              then upper(split_part(e, '@', 1)) else '' end
  from (select lower(coalesce((select email from auth.users where id = auth.uid()), '')) as e) x
$$;

create or replace function public.hook_before_user_created(event jsonb)
returns jsonb language plpgsql security definer set search_path = public, auth as $$
declare
  e     text := lower(trim(coalesce(event -> 'user' ->> 'email', '')));
  local text := split_part(e, '@', 1);
begin
  if split_part(e, '@', 2) <> public.college_domain() or local collate "C" !~ '^[a-z0-9]{6,16}$' then
    return jsonb_build_object('error', jsonb_build_object('http_code', 403,
      'message', 'Use your Bennett student account (enrollment number @' || public.college_domain() || ').'));
  end if;
  if exists (select 1 from auth.users where lower(email) = e) then
    return jsonb_build_object('error', jsonb_build_object('http_code', 409,
      'message', 'This college email already has a Nutes Kartel account. Contact the team to sign in with it.'));
  end if;
  return '{}'::jsonb;
end $$;

-- Remove control (Cc), format/zero-width (Cf) and bidi-override characters, collapse whitespace, cap length.
create or replace function public.clean_name(p text, p_max integer default 40)
returns text language sql immutable set search_path = public as $$
  select left(btrim(regexp_replace(
           regexp_replace(coalesce(p, ''),
             '[[:cntrl:]\u00AD\u0600-\u0605\u061C\u06DD\u070F\u180E\u200B-\u200F\u2028-\u202E\u2060-\u2064\u2066-\u206F\uFEFF\uFFF9-\uFFFB]', '', 'g'),
           '\s+', ' ', 'g')), p_max)
$$;

-- submit_upi (0010) with clean_name() for the trainee's name; everything else unchanged.
create or replace function public.submit_upi(p_name text, p_plan text, p_target text, p_utr text)
returns json language plpgsql volatile security definer set search_path = public as $$
declare enr text := public.my_enrollment(); nm text := public.clean_name(p_name, 40); u text := regexp_replace(coalesce(p_utr, ''), '\s', '', 'g'); r public.upi_requests;
begin
  if auth.uid() is null or enr = '' then raise exception 'Please log in again.'; end if;
  if length(nm) < 2 then raise exception 'Add your name for the trainee card.'; end if;
  if u !~ '^[0-9]{12}$' then raise exception 'Enter the 12-digit UPI transaction ID (UTR) from your payment app.'; end if;
  if exists (select 1 from public.upi_requests where utr = u) then raise exception 'That UTR has already been submitted.'; end if;
  if (select count(*) from public.upi_requests where user_id = auth.uid() and status = 'pending') >= 5 then
    raise exception 'You already have several payments waiting for review. Please wait for them to be checked.';
  end if;
  if p_plan = 'subject' then
    if not exists (select 1 from public.subjects where id = p_target and published and not sample) then raise exception 'Pick a subject to unlock.'; end if;
    insert into public.upi_requests (user_id, enrollment, name, plan, subject_id, amount, utr) values (auth.uid(), enr, nm, 'subject', p_target, 19, u) returning * into r;
  elsif p_plan = 'course' then
    if not exists (select 1 from public.courses c where c.id = p_target and c.published
                   and exists (select 1 from public.subjects s where s.course_id = c.id and s.published and not s.sample)) then
      raise exception 'That course can''t be unlocked yet.';
    end if;
    insert into public.upi_requests (user_id, enrollment, name, plan, course_id, amount, utr) values (auth.uid(), enr, nm, 'course', p_target, 99, u) returning * into r;
  else
    raise exception 'Pick a pass.';
  end if;
  return json_build_object('id', r.id, 'status', r.status);
end $$;

-- Progress documents stay small (the app's is a few kB).
alter table public.progress drop constraint if exists progress_data_size;
alter table public.progress add constraint progress_data_size check (pg_column_size(data) < 200000);

-- Keep 0014's privileges for the redefined functions (create or replace keeps grants; clean_name is new).
revoke execute on function public.clean_name(text, integer) from public, anon, authenticated;
