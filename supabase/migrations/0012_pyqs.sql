-- ════════════════════════════════════════════════════════════════════
--  Nutes Kartel · PYQs (past-year / PYQ-style questions) per subject
--  Each subject can have a paid PYQ section: ordered blocks in the same
--  format as note_blocks (heading, text, formula, list, table, note,
--  example, html). get_content() says whether a subject has PYQs
--  (hasPyq) and sends the blocks only to trainees with that subject's
--  pass (Subject pass, Course pass or an old Semester pass); everyone
--  else sees the section locked, or "Coming soon" when there are none.
--  The table has no foreign key to subjects on purpose: re-running
--  seed.sql / seed_courses.sql (which delete and re-create subjects)
--  leaves the PYQs alone. Load them with supabase/seed_pyqs.sql.
--  Run after 0011_grant_pass.sql.
-- ════════════════════════════════════════════════════════════════════

create table if not exists public.pyq_blocks (
  id          bigint generated always as identity primary key,
  subject_id  text not null check (subject_id ~ '^[a-z0-9]{1,16}$'),
  position    integer not null default 0,
  kind        text not null check (kind in ('heading', 'text', 'formula', 'list', 'table', 'note', 'example', 'html')),
  data        jsonb not null default '{}'::jsonb
);
create index if not exists pyq_blocks_subject on public.pyq_blocks (subject_id, position);
alter table public.pyq_blocks enable row level security;   -- no policies: only get_content() reads it

-- get_content(): as in 0007_courses.sql, plus hasPyq and pyq (paid only).
create or replace function public.get_content()
returns json language plpgsql stable security definer set search_path = public as $$
declare result json;
begin
  if auth.uid() is null or public.my_enrollment() = '' then raise exception 'not signed in'; end if;

  with paid as (
    select s.id, public.has_subject(s.id) as ok from public.subjects s where s.published
  ), t as (
    select tp.*, (row_number() over (partition by tp.subject_id, tp.mod order by tp.position, tp.id) - 1) as k
    from public.topics tp where tp.published
  ), tv as (
    select t.*, not (p.ok or t.k < public.free_levels_per_module()) as locked
    from t join paid p on p.id = t.subject_id
  )
  select coalesce(json_agg(js order by pos, sid), '[]'::json) into result from (
    select s.position as pos, s.id as sid, json_build_object(
      'id', s.id, 'course', s.course_id, 'name', s.name, 'region', s.region, 'boss', s.boss, 'badge', s.badge, 'color', s.color,
      'sample', s.sample, 'paid', p.ok,
      'mods', (select json_agg(json_build_object('name', m.name, 'hours', m.hours) order by m.idx)
               from public.modules m where m.subject_id = s.id),
      'hasVault', exists (select 1 from public.note_blocks b where b.subject_id = s.id),
      'vault', case when p.ok then (select json_agg(b.data || jsonb_build_object('kind', b.kind) order by b.position, b.id)
                                    from public.note_blocks b where b.subject_id = s.id) end,
      'hasPyq', exists (select 1 from public.pyq_blocks q where q.subject_id = s.id),
      'pyq', case when p.ok then (select json_agg(q.data || jsonb_build_object('kind', q.kind) order by q.position, q.id)
                                  from public.pyq_blocks q where q.subject_id = s.id) end,
      'topics', coalesce((select json_agg(json_build_object(
          'id', tv.id, 'title', tv.title, 'tag', tv.tag, 'mod', tv.mod, 'locked', tv.locked,
          'nCards', (select count(*) from public.flashcards f where f.topic_id = tv.id),
          'nQuiz',  (select count(*) from public.questions q where q.topic_id = tv.id),
          'intro',  case when tv.locked then '' else tv.intro end,
          'blocks', case when tv.locked then '[]'::json else coalesce((
              select json_agg(b.data || jsonb_build_object('kind', b.kind) order by b.position, b.id)
              from public.note_blocks b where b.topic_id = tv.id), '[]'::json) end,
          'cards',  case when tv.locked then '[]'::json else coalesce((
              select json_agg(json_build_array(f.front, f.back) order by f.position, f.id)
              from public.flashcards f where f.topic_id = tv.id), '[]'::json) end,
          'quiz',   case when tv.locked then '[]'::json else coalesce((
              select json_agg(json_build_array(q.prompt, to_json(q.options), q.answer, q.why) order by q.position, q.id)
              from public.questions q where q.topic_id = tv.id), '[]'::json) end
        ) order by tv.position, tv.id) from tv where tv.subject_id = s.id), '[]'::json)
    ) as js
    from public.subjects s join paid p on p.id = s.id
  ) x;
  return result;
end $$;
