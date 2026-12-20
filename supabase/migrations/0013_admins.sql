-- ════════════════════════════════════════════════════════════════════
--  Nutes Kartel · admins
--  Enrollment numbers in public.admins get everything unlocked: every
--  subject of every course (all levels, gym leaders, formula vaults and
--  PYQs), without a pass, and every level opens at once (no clearing in
--  order). Manage the list in Supabase → Table Editor → admins, or:
--    insert into public.admins (enrollment) values ('E23CSEU0001');
--    delete from public.admins where enrollment = 'E23CSEU0001';
--  Run after 0012_pyqs.sql.
-- ════════════════════════════════════════════════════════════════════

create table if not exists public.admins (
  enrollment text primary key check (enrollment ~ '^[A-Z0-9]{6,16}$'),
  added_at   timestamptz not null default now()
);
alter table public.admins enable row level security;   -- no policies: only the functions below read it
insert into public.admins (enrollment) values ('S26CSEU2614') on conflict do nothing;

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select public.my_enrollment() <> '' and exists (select 1 from public.admins where enrollment = public.my_enrollment())
$$;

-- A subject is unlocked for admins, an old Semester pass, its own Subject pass, or a Course pass for its course.
create or replace function public.has_subject(p_subject text)
returns boolean language sql stable security definer set search_path = public as $$
  select public.is_admin()
      or public.has_active_pass()
      or exists (select 1 from public.subject_passes
                 where user_id = auth.uid() and subject_id = p_subject and expires_at > now())
      or exists (select 1 from public.course_passes cp join public.subjects s on s.course_id = cp.course_id
                 where cp.user_id = auth.uid() and s.id = p_subject and cp.expires_at > now())
$$;

-- As in 0009_course_passes.sql, plus admin: true for admins.
create or replace function public.my_subjects()
returns json language sql stable security definer set search_path = public as $$
  select json_build_object(
    'admin', public.is_admin(),
    'name', (select name from (
        select name, created_at from public.subject_passes where user_id = auth.uid()
        union all select name, created_at from public.course_passes where user_id = auth.uid()) n
      order by created_at desc limit 1),
    'subjects', coalesce((select json_object_agg(subject_id, until) from (
        select subject_id, max(expires_at) as until from public.subject_passes
        where user_id = auth.uid() group by subject_id having max(expires_at) > now()) a), '{}'::json),
    'courses', coalesce((select json_object_agg(course_id, until) from (
        select course_id, max(expires_at) as until from public.course_passes
        where user_id = auth.uid() group by course_id having max(expires_at) > now()) c), '{}'::json))
$$;

-- Admins count as having paid access (e.g. for features that check any pass).
create or replace function public.has_any_pass()
returns boolean language sql stable security definer set search_path = public as $$
  select public.is_admin()
      or public.has_active_pass()
      or exists (select 1 from public.subject_passes where user_id = auth.uid() and expires_at > now())
      or exists (select 1 from public.course_passes  where user_id = auth.uid() and expires_at > now())
$$;

revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to authenticated;
