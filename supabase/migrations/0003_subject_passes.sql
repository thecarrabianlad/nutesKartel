-- ════════════════════════════════════════════════════════════════
--  Nutes Kartel · subject passes -- done
--  Each subject is bought on its own: ₹19 unlocks one subject for
--  14 days (amount and length are edge-function secrets:
--  SUBJECT_PRICE_PAISE, SUBJECT_PASS_DAYS). Buying again while it is
--  active adds the days on top. The first levels of every module stay
--  free (js/config.js FREE_LEVELS_PER_MODULE).
--  Old Semester passes in public.passes keep unlocking everything
--  until they expire.
--  Run after 0002_free_plan.sql (SQL Editor, or `supabase db push`).
-- ════════════════════════════════════════════════════════════════

-- Which subject a payment is for (null = an old Semester pass payment).
alter table public.payments add column if not exists subject_id text;

-- One row per paid period. A subject's access ends at the latest expires_at.
create table if not exists public.subject_passes (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users (id) on delete cascade,
  enrollment  text not null,
  name        text not null,
  subject_id  text not null check (subject_id ~ '^[a-z0-9]{1,16}$'),
  payment_id  uuid unique references public.payments (id) on delete set null,
  starts_at   timestamptz not null default now(),
  expires_at  timestamptz not null,
  created_at  timestamptz not null default now()
);
create index if not exists subject_passes_user_subject on public.subject_passes (user_id, subject_id, expires_at desc);

alter table public.subject_passes enable row level security;
drop policy if exists "own subject passes" on public.subject_passes;
create policy "own subject passes" on public.subject_passes for select to authenticated using (user_id = (select auth.uid()));

-- Active subject passes of the signed-in trainee: { name, subjects: { "phy": "2027-01-01T…", … } }
create or replace function public.my_subjects()
returns json language sql stable security definer set search_path = public as $$
  select json_build_object(
    'name', (select name from public.subject_passes where user_id = auth.uid() order by created_at desc limit 1),
    'subjects', coalesce((select json_object_agg(subject_id, until) from (
        select subject_id, max(expires_at) as until from public.subject_passes
        where user_id = auth.uid() group by subject_id having max(expires_at) > now()) a), '{}'::json))
$$;

-- True when the trainee has any paid access (old Semester pass or an active subject pass).
create or replace function public.has_any_pass()
returns boolean language sql stable security definer set search_path = public as $$
  select public.has_active_pass()
      or exists (select 1 from public.subject_passes where user_id = auth.uid() and expires_at > now())
$$;

revoke all on function public.my_subjects()  from public;
revoke all on function public.has_any_pass() from public;
grant execute on function public.my_subjects()  to authenticated;
grant execute on function public.has_any_pass() to authenticated;
