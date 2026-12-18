// Switching the visible course: which subjects the map, gym battles, daily questions, flashcards,
// planner and Nuto use. The trainee's course is saved with their progress (U().course).
import { CONFIG } from './config.js';
import { S, U, save, toast } from './state.js';
import { SUBJECTS, SUB, useCourse, courseName, currentCourse } from './content/index.js';
import { setBuddy } from './buddyMon.js';
import { makeSubjectImgs } from './sprites.js';
import { clearMaps } from './mapgen.js';

// After the visible subjects change (login or a course switch): redraw sprites and maps, fix selections.
export function courseChanged() {
  makeSubjectImgs(); clearMaps();
  const first = SUBJECTS[0]?.id;
  if (!SUB[S.map.sid]) S.map.sid = first;
  if (!SUB[S.cards.sid]) Object.assign(S.cards, { sid: first, order: null, i: 0, flip: false });
  S.LV = null; S.BT = null;
  setBuddy(U()?.course || currentCourse());   // the trainee's mon beside Nuto
}

// Show a course and save it as the trainee's course. Returns false if it has no subjects yet.
export function switchCourse(id) {
  const u = U();
  if (u.course !== id) { u.course = id; save(); }
  const ok = useCourse(id);
  if (!ok) toast(`${courseName(id)} notes are coming soon. Showing ${courseName(CONFIG.DEFAULT_COURSE)} for now.`);
  courseChanged();
  return ok;
}
