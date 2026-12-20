-- ════════════════════════════════════════════════════════════════════
--  Nutes Kartel · UPI approval safeguards
--  1. upi_decide: an approver can't approve their own request (matched
--     by account and by enrollment). Rejecting your own is still allowed.
--  2. submit_upi: at most 10 submissions per user per 24 hours, on top of
--     the existing limit of 5 pending requests.
--  Both functions are otherwise unchanged (submit_upi as in 0015,
--  upi_decide as in 0010). Prices, pass length and approvers unchanged.
--  Run after 0015_unicode_hardening.sql.
-- ════════════════════════════════════════════════════════════════════

create or replace function public.submit_upi(p_name text, p_plan text, p_target text, p_utr text)
returns json language plpgsql volatile security definer set search_path = public as $$
declare enr text := public.my_enrollment(); nm text := public.clean_name(p_name, 40); u text := regexp_replace(coalesce(p_utr, ''), '\s', '', 'g'); r public.upi_requests;
begin
  if auth.uid() is null or enr = '' then raise exception 'Please log in again.'; end if;
  if length(nm) < 2 then raise exception 'Add your name for the trainee card.'; end if;
  if u !~ '^[0-9]{12}$' then raise exception 'Enter the 12-digit UPI transaction ID (UTR) from your payment app.'; end if;
  if (select count(*) from public.upi_requests where user_id = auth.uid() and created_at > now() - interval '24 hours') >= 10 then
    raise exception 'Too many payment submissions today. Please try again tomorrow or contact the Nutes Kartel team.';
  end if;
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

create or replace function public.upi_decide(p_id uuid, p_approve boolean)
returns json language plpgsql volatile security definer set search_path = public as $$
declare r public.upi_requests; n_days int := 14; cur timestamptz; starts timestamptz;
begin
  if not public.is_approver() then raise exception 'Only approvers can approve payments.'; end if;
  select * into r from public.upi_requests where id = p_id for update;
  if not found then raise exception 'Request not found.'; end if;
  if r.status <> 'pending' then raise exception 'This request was already %.', r.status; end if;
  if p_approve and (r.user_id = auth.uid() or r.enrollment = public.my_enrollment()) then
    raise exception 'You can''t approve your own payment. Ask another approver.';
  end if;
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
