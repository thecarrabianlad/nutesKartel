-- ════════════════════════════════════════════════════════════════
--  Nutes Kartel · courses
--  Students pick their course on the login screen (B.Tech CSE,
--  B.Tech AI, BBA, LLB, BCA, Mass Communication). Every subject belongs to one course, and
--  the World map, gym battles, daily questions and flashcards show the
--  subjects of the student's course.
--  Run in the SQL Editor after 0006_gym_leaders.sql, then run
--  seed_courses.sql to add the placeholder subjects of the new courses.
-- ════════════════════════════════════════════════════════════════

create table if not exists public.courses (
  id         text primary key check (id ~ '^[a-z0-9-]{1,24}$'),
  position   integer not null default 0,
  name       text not null,
  published  boolean not null default true
);
alter table public.courses enable row level security;
-- The login screen lists courses before anyone signs in, so anyone may read published courses.
drop policy if exists "read published courses" on public.courses;
create policy "read published courses" on public.courses for select to anon, authenticated using (published);
grant select on public.courses to anon, authenticated;

insert into public.courses (id, position, name) values
  ('btech-cse', 0, 'B.Tech CSE'),
  ('btech-ai',  1, 'B.Tech AI'),
  ('bba',       2, 'BBA'),
  ('llb',       3, 'LLB'),
  ('bca',       4, 'BCA'),
  ('mass-comm', 5, 'Mass Communication')
on conflict (id) do update set name = excluded.name, position = excluded.position;

-- Each subject belongs to a course; the existing six are B.Tech CSE.
alter table public.subjects add column if not exists course_id text references public.courses (id) on update cascade;
update public.subjects set course_id = 'btech-cse' where course_id is null;
alter table public.subjects alter column course_id set default 'btech-cse';
alter table public.subjects alter column course_id set not null;
create index if not exists subjects_course on public.subjects (course_id, position);

-- get_content() now also says which course each subject belongs to.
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
