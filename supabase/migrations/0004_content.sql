-- ════════════════════════════════════════════════════════════════
--  Nutes Kartel · course content in the database --done
--  Subjects, modules, topics (levels), note blocks, flashcards and
--  quiz questions now live in tables instead of the page's JS.
--  Edit them in Supabase → Table Editor; the app picks up changes on
--  the next login.
--
--  subjects      one row per subject (region, boss, badge, colour)
--  modules       optional groups of topics inside a subject
--  topics        one row per level, in `position` order
--  note_blocks   a topic's notes as ordered blocks (topic_id set), or
--                a subject's formula vault (subject_id set)
--  flashcards    front/back cards of a topic
--  questions     multiple-choice quiz questions of a topic
--
--  Browsers never read these tables directly. They call get_content(),
--  which only sends the notes, cards and questions of levels the
--  trainee may open (free levels, or a subject they have a pass for).
--  Run after 0003_subject_passes.sql, then run supabase/seed.sql once
--  to load the current notes.
-- ════════════════════════════════════════════════════════════════

-- ─── tables ────────────────────────────────────────────────────
create table if not exists public.subjects (
  id          text primary key check (id ~ '^[a-z0-9]{1,16}$'),
  position    integer not null default 0,
  name        text not null,
  region      text not null,
  boss        text not null,
  badge       text not null,
  color       text not null check (color ~ '^#[0-9a-fA-F]{6}$'),
  sample      boolean not null default false,   -- placeholder notes (shows a "sample notes" line)
  published   boolean not null default true,
  updated_at  timestamptz not null default now()
);

create table if not exists public.modules (
  subject_id  text not null references public.subjects (id) on delete cascade on update cascade,
  idx         integer not null check (idx >= 0),  -- topics.mod points here
  name        text not null,
  hours       text,
  primary key (subject_id, idx)
);

create table if not exists public.topics (
  id          text primary key check (id ~ '^[a-z0-9-]{1,32}$'),   -- progress is saved against this id: don't rename
  subject_id  text not null references public.subjects (id) on delete cascade on update cascade,
  position    integer not null default 0,
  mod         integer not null default 0,
  title       text not null,
  tag         text,
  intro       text not null default '',
  published   boolean not null default true,
  updated_at  timestamptz not null default now()
);
create index if not exists topics_subject_pos on public.topics (subject_id, position);

-- Block kinds and their data:
--   heading  { level: 3|4, text }          text     { html }
--   formula  { lines: [html, …] }          note     { html }  (shown as "Nuto's tip")
--   list     { ordered: bool, items: [html, …] }
--   table    { head: bool, rows: [[html, …], …] }   (first row is the header when head = true)
--   example  { text, code: bool }          html     { html }  (anything else, as is)
-- html fields may use inline tags (b, i, sub, sup, br). Only trusted editors can write here.
create table if not exists public.note_blocks (
  id          bigint generated always as identity primary key,
  topic_id    text references public.topics (id) on delete cascade on update cascade,
  subject_id  text references public.subjects (id) on delete cascade on update cascade,
  position    integer not null default 0,
  kind        text not null check (kind in ('heading', 'text', 'formula', 'list', 'table', 'note', 'example', 'html')),
  data        jsonb not null default '{}'::jsonb,
  check ((topic_id is null) <> (subject_id is null))
);
create index if not exists note_blocks_topic on public.note_blocks (topic_id, position);
create index if not exists note_blocks_vault on public.note_blocks (subject_id, position);

-- Flashcard and question progress is saved as "<topic id>:<index in position order>",
-- so add new ones at the end of a topic rather than in the middle.
create table if not exists public.flashcards (
  id          bigint generated always as identity primary key,
  topic_id    text not null references public.topics (id) on delete cascade on update cascade,
  position    integer not null default 0,
  front       text not null,
  back        text not null
);
create index if not exists flashcards_topic on public.flashcards (topic_id, position);

create table if not exists public.questions (
  id          bigint generated always as identity primary key,
  topic_id    text not null references public.topics (id) on delete cascade on update cascade,
  position    integer not null default 0,
  prompt      text not null,
  options     text[] not null check (array_length(options, 1) between 2 and 6),
  answer      integer not null,                  -- 0-based index into options
  why         text not null default '',
  check (answer >= 0 and answer < array_length(options, 1))
);
create index if not exists questions_topic on public.questions (topic_id, position);

-- ─── row level security: no direct browser access ──────────────
alter table public.subjects    enable row level security;
alter table public.modules     enable row level security;
alter table public.topics      enable row level security;
alter table public.note_blocks enable row level security;
alter table public.flashcards  enable row level security;
alter table public.questions   enable row level security;

-- ─── access rules ──────────────────────────────────────────────
-- Free levels per module. Keep in step with FREE_LEVELS_PER_MODULE in js/config.js.
create or replace function public.free_levels_per_module()
returns integer language sql immutable as $$ select 3 $$;

-- True when the signed-in trainee has paid access to a subject.
create or replace function public.has_subject(p_subject text)
returns boolean language sql stable security definer set search_path = public as $$
  select public.has_active_pass()
      or exists (select 1 from public.subject_passes
                 where user_id = auth.uid() and subject_id = p_subject and expires_at > now())
$$;

-- ─── the whole course for the signed-in trainee ────────────────
-- [{ id, name, region, boss, badge, color, sample, paid, mods:[{name,hours}], hasVault, vault:[blocks]|null,
--    topics:[{ id, title, tag, mod, locked, nCards, nQuiz, intro, blocks:[…], cards:[[front,back]], quiz:[[q,[opts],answer,why]] }] }]
-- Locked topics come with their title and counts only.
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
      'id', s.id, 'name', s.name, 'region', s.region, 'boss', s.boss, 'badge', s.badge, 'color', s.color,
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

-- Subjects that can be bought (used by the create-order edge function through the service role).
create or replace function public.subject_name(p_subject text)
returns text language sql stable security definer set search_path = public as $$
  select name from public.subjects where id = p_subject and published
$$;

revoke all on function public.get_content()          from public;
revoke all on function public.has_subject(text)      from public;
revoke all on function public.subject_name(text)     from public;
grant execute on function public.get_content()       to authenticated;
grant execute on function public.has_subject(text)   to authenticated;
grant execute on function public.subject_name(text)  to service_role;
