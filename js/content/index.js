// Course content store. Nothing is hardcoded here: the active backend loads the course
// (Supabase: rpc get_content, tables subjects/modules/topics/note_blocks/flashcards/questions;
// demo: assets/demo-content.json) and main.js hands it to setContent() after login.
// Every subject belongs to a course (B.Tech CSE, BBA, …). SUBJECTS and SUB hold only the trainee's
// course and are filled in place, so modules that imported them see the new content.
import { CONFIG } from '../config.js';
import { blocksPlain } from '../blocks.js';

export const SUBJECTS = [];
export const SUB = {};
// Subjects of the trainee's course that only have sample notes (sample = true). They are kept out of
// SUBJECTS, so no tab can open them, and the World map lists them as locked "Coming soon" regions.
export const SOON = [];
export const TABS = ['map', 'cards', 'daily', 'battle', 'planner', 'trainee'];
export const subName = id => SUB[id]?.name || 'General';

// Courses (from the backend; CONFIG.COURSES until then).
export const COURSES = [...CONFIG.COURSES];
export function setCourses(list) { if (list && list.length) COURSES.splice(0, COURSES.length, ...list); }
export const courseName = id => COURSES.find(c => c.id === id)?.name || id;
// Only finished courses can be picked; any other id falls back to the default course.
export const isLive = id => (CONFIG.LIVE_COURSES || [CONFIG.DEFAULT_COURSE]).includes(id);
export const liveCourse = id => (id && isLive(id) ? id : CONFIG.DEFAULT_COURSE);
// A course chip; courses that aren't live are tagged “Coming soon”. Normally they are disabled; with
// preview (the login screen) they stay clickable so their mon can be seen, but still can't be chosen.
export const courseChip = (c, cur, attrs = '', preview) => {
  const e = s => String(s).replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[ch]);
  if (!isLive(c.id)) return preview === undefined
    ? `<button type="button" class="chipb soon" role="radio" aria-checked="false" aria-disabled="true" disabled>${e(c.name)} <small>Coming soon</small></button>`
    : `<button type="button" class="chipb soon peek${c.id === preview ? ' on' : ''}" role="radio" aria-checked="${c.id === preview}" aria-disabled="true" data-course="${e(c.id)}">${e(c.name)} <small>Coming soon</small></button>`;
  return `<button type="button" class="chipb${c.id === cur ? ' on' : ''}" role="radio" aria-checked="${c.id === cur}" ${attrs}data-course="${e(c.id)}">${e(c.name)}</button>`;
};

let ALL = [], course = CONFIG.DEFAULT_COURSE, version = 0;
export const contentVersion = () => version;   // bumps on every load or course change (lets caches reset)
export const currentCourse = () => course;
// Subjects of a course (subjects with no course count as the default one).
export const subjectsOf = id => ALL.filter(s => (s.course || CONFIG.DEFAULT_COURSE) === id);

// Topic shape after setContent:
//   { id, title, tag, mod, intro, blocks, cards:[[front,back]], quiz:[[q,[options],answer,why]],
//     nCards, nQuiz, locked? (from the server: notes/cards/quiz withheld), plain }
export function setContent(list, courseId = course) {
  (list || []).forEach(s => {
    s.topics ||= [];
    s.mods = s.mods && s.mods.length ? s.mods : null;
    s.vaultPlain = s.vault ? blocksPlain(s.vault) : '';
    s.hasPyq = !!(s.hasPyq || (s.pyq && s.pyq.length));   // demo content has pyq blocks, Supabase sends hasPyq
    s.topics.forEach(t => {
      t.mod = t.mod || 0; t.blocks ||= []; t.cards ||= []; t.quiz ||= [];
      t.nCards ??= t.cards.length; t.nQuiz ??= t.quiz.length;
      t.plain = blocksPlain(t.blocks);
    });
  });
  ALL = list || [];
  return useCourse(courseId);
}

// Show one course's subjects. Returns false when that course has no subjects yet (the default
// course is shown instead, so the app never runs with an empty map).
export function useCourse(id) {
  course = id || CONFIG.DEFAULT_COURSE;
  const ready = id => subjectsOf(id).filter(s => !s.sample);
  let list = ready(course), soon = subjectsOf(course).filter(s => s.sample), ok = true;
  if (!list.length) {
    ok = false; soon = [];
    list = ready(CONFIG.DEFAULT_COURSE);
    if (!list.length) list = subjectsOf(CONFIG.DEFAULT_COURSE);
    if (!list.length) list = ALL;
  }
  SUBJECTS.splice(0, SUBJECTS.length, ...list);
  SOON.splice(0, SOON.length, ...soon);
  for (const k of Object.keys(SUB)) delete SUB[k];
  SUBJECTS.forEach(s => { SUB[s.id] = s; });
  version++;
  return ok;
}
