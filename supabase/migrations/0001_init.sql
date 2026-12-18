-- ════════════════════════════════════════════════════════════════
--  Nutes Kartel · initial schema
--  Run once in Supabase → SQL Editor (or `supabase db push`).
--  done
--  passes        one paid pass per enrollment number
--  payments      Razorpay orders (written only by edge functions)
--  device_locks  the single device allowed to use a trainee's pass
--  progress      one JSON document of game progress per trainee
--
--  Login: a code is emailed to <enrollment>@bennett.edu.in, so the
--  signed-in email IS the proof of the enrollment number.
--  Browsers never write passes/payments/device_locks directly: they
--  call the security-definer functions below. Progress writes are
--  only accepted from the device that holds the lock (x-device-id).
-- ════════════════════════════════════════════════════════════════

-- ─── tables ────────────────────────────────────────────────────
create table if not exists public.passes (
  enrollment  text primary key check (enrollment ~ '^[A-Z0-9]{6,16}$'),
  name        text not null check (char_length(name) between 2 and 40),
  plan        text not null default 'Semester pass',
  status      text not null default 'active' check (status in ('active', 'expired', 'revoked')),
  user_id     uuid unique references auth.users (id) on delete set null,
  paid_at     timestamptz not null default now(),
  expires_at  timestamptz,
  created_at  timestamptz not null default now()
);

create table if not exists public.payments (
  id                   uuid primary key default gen_random_uuid(),
  user_id              uuid not null references auth.users (id) on delete cascade,
  enrollment           text not null,
  name                 text not null,
  amount_paise         integer not null check (amount_paise > 0),
  razorpay_order_id    text not null unique,
  razorpay_payment_id  text unique,
  status               text not null default 'created' check (status in ('created', 'paid', 'failed')),
  created_at           timestamptz not null default now(),
  paid_at              timestamptz
);

create table if not exists public.device_locks (
  user_id      uuid primary key references auth.users (id) on delete cascade,
  device_id    text not null,
  device_name  text,
  claimed_at   timestamptz not null default now(),
  last_seen    timestamptz not null default now()
);

create table if not exists public.progress (
  user_id     uuid primary key references auth.users (id) on delete cascade,
  data        jsonb not null default '{}'::jsonb,
  updated_at  timestamptz not null default now()
);

-- ─── row level security ────────────────────────────────────────
alter table public.passes       enable row level security;
alter table public.payments     enable row level security;
alter table public.device_locks enable row level security;
alter table public.progress     enable row level security;

-- Read-only access to your own rows. No insert/update/delete policies:
-- those happen through the functions below or the service role.
drop policy if exists "own pass" on public.passes;
create policy "own pass" on public.passes for select to authenticated using (user_id = (select auth.uid()));

drop policy if exists "own payments" on public.payments;
create policy "own payments" on public.payments for select to authenticated using (user_id = (select auth.uid()));

drop policy if exists "own device lock" on public.device_locks;
create policy "own device lock" on public.device_locks for select to authenticated using (user_id = (select auth.uid()));

-- ─── helpers ───────────────────────────────────────────────────
-- The device id the browser sends in the x-device-id header.
create or replace function public.request_device_id()
returns text language sql stable as $$
  select coalesce(current_setting('request.headers', true)::json ->> 'x-device-id', '')
$$;

-- True when this request comes from the device that holds the trainee's lock.
create or replace function public.is_active_device()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.device_locks
    where user_id = auth.uid() and device_id = public.request_device_id()
  )
$$;

-- The college's email domain. Change it here (and in js/config.js + the
-- COLLEGE_EMAIL_DOMAIN edge-function secret) if you use another college.
create or replace function public.college_domain()
returns text language sql immutable as $$ select 'bennett.edu.in' $$;

-- Enrollment number of the signed-in user, taken from their verified email
-- (e23cseu0001@bennett.edu.in → E23CSEU0001). Empty for any other email.
create or replace function public.my_enrollment()
returns text language sql stable security definer set search_path = public, auth as $$
  select case when split_part(e, '@', 2) = public.college_domain() and upper(split_part(e, '@', 1)) ~ '^[A-Z0-9]{6,16}$'
              then upper(split_part(e, '@', 1)) else '' end
  from (select lower(coalesce((select email from auth.users where id = auth.uid()), '')) as e) x
$$;

create or replace function public.has_active_pass()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.passes
    where user_id = auth.uid() and status = 'active' and (expires_at is null or expires_at > now())
  )
$$;

-- Progress: only your own row, only from the device holding the lock, only with an active pass.
drop policy if exists "own progress on active device" on public.progress;
create policy "own progress on active device" on public.progress for all to authenticated
  using      (user_id = (select auth.uid()) and public.is_active_device())
  with check (user_id = (select auth.uid()) and public.is_active_device() and public.has_active_pass());

-- ─── login: after the emailed code (signed in) ──────────────────
-- Finds the pass for the signed-in college email, links it to this account
-- the first time, and returns it.
create or replace function public.my_pass()
returns json language plpgsql security definer set search_path = public as $$
declare
  v   public.passes;
  enr text := public.my_enrollment();
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  if enr = '' then return json_build_object('status', 'wrong_email'); end if;
  select * into v from public.passes where enrollment = enr;
  if not found then return json_build_object('status', 'no_pass', 'enrollment', enr); end if;
  if v.user_id is null then
    update public.passes set user_id = auth.uid() where enrollment = enr;
  elsif v.user_id <> auth.uid() then
    return json_build_object('status', 'wrong_email');
  end if;
  if v.status <> 'active' or (v.expires_at is not null and v.expires_at < now()) then
    return json_build_object('status', 'expired');
  end if;
  return json_build_object('status', 'ok', 'enrollment', v.enrollment, 'name', v.name, 'plan', v.plan,
                           'email', lower(v.enrollment) || '@' || public.college_domain(),
                           'since', v.paid_at, 'expires_at', v.expires_at);
end $$;

-- ─── one device per pass ────────────────────────────────────────
create or replace function public.device_status(p_device_id text)
returns json language plpgsql security definer set search_path = public as $$
declare d public.device_locks;
begin
  select * into d from public.device_locks where user_id = auth.uid();
  if not found then return json_build_object('state', 'free'); end if;
  if d.device_id = p_device_id then return json_build_object('state', 'mine'); end if;
  return json_build_object('state', 'other', 'device_name', d.device_name,
                           'seconds_ago', extract(epoch from now() - d.last_seen)::int);
end $$;

create or replace function public.claim_device(p_device_id text, p_device_name text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  if not public.has_active_pass() then raise exception 'no active pass'; end if;
  if coalesce(p_device_id, '') = '' or p_device_id <> public.request_device_id() then
    raise exception 'device id mismatch';
  end if;
  insert into public.device_locks (user_id, device_id, device_name, claimed_at, last_seen)
  values (auth.uid(), p_device_id, left(coalesce(p_device_name, ''), 60), now(), now())
  on conflict (user_id) do update
    set device_id = excluded.device_id, device_name = excluded.device_name, claimed_at = now(), last_seen = now();
end $$;

-- Keeps last_seen fresh; false means another device has taken over.
create or replace function public.heartbeat(p_device_id text)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  update public.device_locks set last_seen = now() where user_id = auth.uid() and device_id = p_device_id;
  return found;
end $$;

create or replace function public.release_device(p_device_id text)
returns void language sql security definer set search_path = public as $$
  delete from public.device_locks where user_id = auth.uid() and device_id = p_device_id
$$;

-- ─── permissions ───────────────────────────────────────────────
revoke all on function public.my_pass()                         from public;
revoke all on function public.device_status(text)               from public;
revoke all on function public.claim_device(text, text)          from public;
revoke all on function public.heartbeat(text)                   from public;
revoke all on function public.release_device(text)              from public;
grant execute on function public.my_pass()                      to authenticated;
grant execute on function public.device_status(text)            to authenticated;
grant execute on function public.claim_device(text, text)       to authenticated;
grant execute on function public.heartbeat(text)                to authenticated;
grant execute on function public.release_device(text)          to authenticated;

-- ─── realtime: tell the old device instantly when a new one claims the pass ──
do $$ begin
  alter publication supabase_realtime add table public.device_locks;
exception when duplicate_object then null; end $$;
