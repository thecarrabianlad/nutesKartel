-- ════════════════════════════════════════════════════════════════════
--  Nutes Kartel · manual UPI payments (temporary, while Razorpay KYC is pending)
--  Students scan a fixed UPI QR (₹19 Subject pass / ₹99 Course pass), pay,
--  and submit the 12-digit UPI transaction ID (UTR). The request waits as
--  "pending" until an approver checks the UTR in their UPI app and approves
--  it; approving adds the pass period (14 days, on top of any active pass)
--  exactly like a Razorpay payment would. Rejected requests unlock nothing.
--  The app uses this flow when js/config.js PAY_MODE is 'upi'.
--  Run after 0009_course_passes.sql.
-- ════════════════════════════════════════════════════════════════════

-- Who may approve payments (enrollment numbers, upper case).
create table if not exists public.approvers (
  enrollment text primary key check (enrollment ~ '^[A-Z0-9]{6,16}$')
);
alter table public.approvers enable row level security;   -- no policies: only the functions below read it
insert into public.approvers (enrollment) values ('S26CSEU2614'), ('S26CSEU2142') on conflict do nothing;

create table if not exists public.upi_requests (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users (id) on delete cascade,
  enrollment  text not null,
  name        text not null,
  plan        text not null check (plan in ('subject', 'course')),
  subject_id  text,
  course_id   text,
  amount      integer not null,                    -- rupees
  utr         text not null unique check (utr ~ '^[0-9]{12}$'),
  status      text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  created_at  timestamptz not null default now(),
  decided_at  timestamptz,
  decided_by  text,
  check ((plan = 'subject' and subject_id is not null) or (plan = 'course' and course_id is not null))
);
create index if not exists upi_requests_status on public.upi_requests (status, created_at);
alter table public.upi_requests enable row level security;   -- read and written only through the functions below

create or replace function public.is_approver()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.approvers where enrollment = public.my_enrollment() and public.my_enrollment() <> '')
$$;

-- Student: record a payment for review. Prices are fixed here (₹19 Subject pass, ₹99 Course pass).
create or replace function public.submit_upi(p_name text, p_plan text, p_target text, p_utr text)
returns json language plpgsql volatile security definer set search_path = public as $$
declare enr text := public.my_enrollment(); nm text := left(trim(coalesce(p_name, '')), 40); u text := regexp_replace(coalesce(p_utr, ''), '\s', '', 'g'); r public.upi_requests;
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

-- Student: their own recent requests (newest first).
create or replace function public.my_upi_requests()
returns json language sql stable security definer set search_path = public as $$
  select coalesce(json_agg(json_build_object('id', id, 'plan', plan, 'subject', subject_id, 'course', course_id, 'amount', amount,
                                             'utr', utr, 'status', status, 'created_at', created_at) order by created_at desc), '[]'::json)
  from (select * from public.upi_requests where user_id = auth.uid() order by created_at desc limit 20) x
$$;

-- Approver: pending requests plus the last few decisions.
create or replace function public.upi_queue()
returns json language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_approver() then raise exception 'Only approvers can see payments.'; end if;
  return (select coalesce(json_agg(row_to_json(x) order by x.pending desc, x.created_at), '[]'::json) from (
    (select r.id, r.enrollment, r.name, r.plan, r.subject_id, r.course_id, coalesce(s.name, c.name) as target_name, r.amount, r.utr,
            r.status, r.created_at, r.decided_at, r.decided_by, true as pending
       from public.upi_requests r left join public.subjects s on s.id = r.subject_id left join public.courses c on c.id = r.course_id
      where r.status = 'pending')
    union all
    (select r.id, r.enrollment, r.name, r.plan, r.subject_id, r.course_id, coalesce(s.name, c.name), r.amount, r.utr,
            r.status, r.created_at, r.decided_at, r.decided_by, false
       from public.upi_requests r left join public.subjects s on s.id = r.subject_id left join public.courses c on c.id = r.course_id
      where r.status <> 'pending' order by r.decided_at desc limit 15)) x);
end $$;

-- Approver: approve (adds the pass period) or reject a pending request.
create or replace function public.upi_decide(p_id uuid, p_approve boolean)
returns json language plpgsql volatile security definer set search_path = public as $$
declare r public.upi_requests; n_days int := 14; cur timestamptz; starts timestamptz;
begin
  if not public.is_approver() then raise exception 'Only approvers can approve payments.'; end if;
  select * into r from public.upi_requests where id = p_id for update;
  if not found then raise exception 'Request not found.'; end if;
  if r.status <> 'pending' then raise exception 'This request was already %.', r.status; end if;
  if p_approve then
    if r.plan = 'course' then
      select max(expires_at) into cur from public.course_passes where user_id = r.user_id and course_id = r.course_id;
      starts := greatest(now(), coalesce(cur, now()));
      insert into public.course_passes (user_id, enrollment, name, course_id, starts_at, expires_at)
        values (r.user_id, r.enrollment, r.name, r.course_id, starts, starts + make_interval(days => n_days));
    else
      select max(expires_at) into cur from public.subject_passes where user_id = r.user_id and subject_id = r.subject_id;
      starts := greatest(now(), coalesce(cur, now()));
      insert into public.subject_passes (user_id, enrollment, name, subject_id, starts_at, expires_at)
        values (r.user_id, r.enrollment, r.name, r.subject_id, starts, starts + make_interval(days => n_days));
    end if;
  end if;
  update public.upi_requests set status = case when p_approve then 'approved' else 'rejected' end,
         decided_at = now(), decided_by = public.my_enrollment() where id = p_id;
  return json_build_object('ok', true, 'status', case when p_approve then 'approved' else 'rejected' end);
end $$;

revoke all on function public.is_approver()                      from public;
revoke all on function public.submit_upi(text, text, text, text)  from public;
revoke all on function public.my_upi_requests()                  from public;
revoke all on function public.upi_queue()                        from public;
revoke all on function public.upi_decide(uuid, boolean)          from public;
grant execute on function public.is_approver()                     to authenticated;
grant execute on function public.submit_upi(text, text, text, text) to authenticated;
grant execute on function public.my_upi_requests()                 to authenticated;
grant execute on function public.upi_queue()                       to authenticated;
grant execute on function public.upi_decide(uuid, boolean)         to authenticated;
