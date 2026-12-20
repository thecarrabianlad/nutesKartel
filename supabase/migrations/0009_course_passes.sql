-- ════════════════════════════════════════════════════════════════════
--  Nutes Kartel · course passes
--  Besides the ₹19 Subject pass (one subject, 14 days), a ₹99 Course
--  pass unlocks every subject of one course (B.Tech CSE, B.Tech AI,
--  BBA, …) for 14 days. Price and length are edge-function secrets:
--  COURSE_PRICE_PAISE (default 9900) and SUBJECT_PASS_DAYS (default 14).
--  The pass covers the course, not a fixed list: a "Coming soon"
--  subject that gets its notes while the pass runs is covered too.
--  Buying again while it is active adds the days on top.
--  Run after 0008_service_role_grants.sql.
-- ════════════════════════════════════════════════════════════════════

-- Which course a payment is for (subject_id stays null for course passes).
alter table public.payments add column if not exists course_id text;

-- One row per paid period. A course's access ends at the latest expires_at.
create table if not exists public.course_passes (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users (id) on delete cascade,
  enrollment  text not null,
  name        text not null,
  course_id   text not null references public.courses (id) on update cascade,
  payment_id  uuid unique references public.payments (id) on delete set null,
  starts_at   timestamptz not null default now(),
  expires_at  timestamptz not null,
  created_at  timestamptz not null default now()
);
create index if not exists course_passes_user_course on public.course_passes (user_id, course_id, expires_at desc);

alter table public.course_passes enable row level security;
drop policy if exists "own course passes" on public.course_passes;
create policy "own course passes" on public.course_passes for select to authenticated using (user_id = (select auth.uid()));

-- The payment functions (service_role) read courses and record course passes.
grant select         on public.courses       to service_role;
grant select, insert on public.course_passes to service_role;

-- A subject is unlocked by an old Semester pass, its own Subject pass, or a Course pass for its course.
create or replace function public.has_subject(p_subject text)
returns boolean language sql stable security definer set search_path = public as $$
  select public.has_active_pass()
      or exists (select 1 from public.subject_passes
                 where user_id = auth.uid() and subject_id = p_subject and expires_at > now())
      or exists (select 1 from public.course_passes cp join public.subjects s on s.course_id = cp.course_id
                 where cp.user_id = auth.uid() and s.id = p_subject and cp.expires_at > now())
$$;

-- Active passes of the signed-in trainee:
-- { name, subjects: { "phy": "2027-01-01T…", … }, courses: { "btech-ai": "2027-01-01T…", … } }
create or replace function public.my_subjects()
returns json language sql stable security definer set search_path = public as $$
  select json_build_object(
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

-- True when the trainee has any paid access.
create or replace function public.has_any_pass()
returns boolean language sql stable security definer set search_path = public as $$
  select public.has_active_pass()
      or exists (select 1 from public.subject_passes where user_id = auth.uid() and expires_at > now())
      or exists (select 1 from public.course_passes  where user_id = auth.uid() and expires_at > now())
$$;

revoke all on function public.has_subject(text) from public;
revoke all on function public.my_subjects()     from public;
revoke all on function public.has_any_pass()    from public;
grant execute on function public.has_subject(text) to authenticated;
grant execute on function public.my_subjects()     to authenticated;
grant execute on function public.has_any_pass()    to authenticated;
