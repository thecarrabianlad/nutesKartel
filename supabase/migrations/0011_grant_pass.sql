-- ════════════════════════════════════════════════════════════════════
--  Nutes Kartel · grant a pass by enrollment number (manual UPI payments)
--  Students pay by UPI with the note "NK <enrollment> <subject id>" or
--  "NK <enrollment> ALL <course id>". Once the money is seen, an admin runs
--  (SQL Editor, or `supabase db query`), for example:
--    select public.admin_grant_pass('S26CSEU2614', 'phy');          -- one subject
--    select public.admin_grant_pass('S26CSEU2614', 'ALL btech-cse'); -- whole course
--  It adds 14 days (on top of any active pass) exactly like a Razorpay
--  payment. Only the database owner can run it: no app user can.
--  The student must have logged in to Nutes Kartel at least once.
--  Run after 0010_upi_requests.sql.
-- ════════════════════════════════════════════════════════════════════

create or replace function public.admin_grant_pass(p_enrollment text, p_what text, p_days integer default 14)
returns json language plpgsql volatile security definer set search_path = public, auth as $$
declare
  enr   text := upper(trim(p_enrollment));
  what  text := trim(p_what);
  uid   uuid;
  nm    text;
  cur   timestamptz;
  starts timestamptz;
  course text;
begin
  if enr !~ '^[A-Z0-9]{6,16}$' then raise exception 'Bad enrollment number: %', p_enrollment; end if;
  if p_days < 1 or p_days > 120 then raise exception 'Days must be 1–120'; end if;
  select id into uid from auth.users where lower(email) = lower(enr) || '@' || public.college_domain();
  if uid is null then raise exception 'No account for % yet: they must log in to Nutes Kartel once first.', enr; end if;
  nm := coalesce((select name from public.subject_passes where user_id = uid order by created_at desc limit 1),
                 (select name from public.course_passes  where user_id = uid order by created_at desc limit 1), enr);

  if upper(what) like 'ALL %' then
    course := lower(trim(substr(what, 5)));
    if not exists (select 1 from public.courses where id = course) then raise exception 'No course %', course; end if;
    select max(expires_at) into cur from public.course_passes where user_id = uid and course_id = course;
    starts := greatest(now(), coalesce(cur, now()));
    insert into public.course_passes (user_id, enrollment, name, course_id, starts_at, expires_at)
      values (uid, enr, nm, course, starts, starts + make_interval(days => p_days));
    return json_build_object('enrollment', enr, 'course', course, 'until', starts + make_interval(days => p_days));
  end if;

  what := lower(what);
  if not exists (select 1 from public.subjects where id = what) then raise exception 'No subject %', what; end if;
  select max(expires_at) into cur from public.subject_passes where user_id = uid and subject_id = what;
  starts := greatest(now(), coalesce(cur, now()));
  insert into public.subject_passes (user_id, enrollment, name, subject_id, starts_at, expires_at)
    values (uid, enr, nm, what, starts, starts + make_interval(days => p_days));
  return json_build_object('enrollment', enr, 'subject', what, 'until', starts + make_interval(days => p_days));
end $$;

revoke all on function public.admin_grant_pass(text, text, integer) from public, anon, authenticated;
