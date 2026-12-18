-- ════════════════════════════════════════════════════════════════
--  Nutes Kartel · free plan-- done
--  Every signed-in student (a verified college email) can now use
--  the app without a pass: the first levels of every module are
--  free. So a device lock and saved progress no longer need an
--  active pass. One device at a time still applies to everyone.
--  Run after 0001_init.sql (SQL Editor, or `supabase db push`).
-- ════════════════════════════════════════════════════════════════

-- Progress: own row, only from the device holding the lock (pass or not).
drop policy if exists "own progress on active device" on public.progress;
create policy "own progress on active device" on public.progress for all to authenticated
  using      (user_id = (select auth.uid()) and public.is_active_device())
  with check (user_id = (select auth.uid()) and public.is_active_device() and public.my_enrollment() <> '');

-- Device lock: any signed-in college account, not only pass holders.
create or replace function public.claim_device(p_device_id text, p_device_name text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  if public.my_enrollment() = '' then raise exception 'not a college account'; end if;
  if coalesce(p_device_id, '') = '' or p_device_id <> public.request_device_id() then
    raise exception 'device id mismatch';
  end if;
  insert into public.device_locks (user_id, device_id, device_name, claimed_at, last_seen)
  values (auth.uid(), p_device_id, left(coalesce(p_device_name, ''), 60), now(), now())
  on conflict (user_id) do update
    set device_id = excluded.device_id, device_name = excluded.device_name, claimed_at = now(), last_seen = now();
end $$;
