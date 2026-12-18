// The trainee's mon follows Nuto around: beside him on the login screen, in the chat dock and on the World map.
// It is the mon of the trainee's course (the one picked on login, or saved with their progress).
import { initCourseMons, monFor } from './courseMons.js';
import { COURSES } from './content/index.js';

const SPOTS = [['gateMon', -.55], ['guideMon', -.6], ['mapMon', -.6]];   // canvas id, facing (turned towards Nuto)
const views = [];
let ready = false, key = '';

export function setBuddy(courseId, pick = false) {
  if (!ready) {
    ready = true;
    SPOTS.forEach(([id, face]) => { const c = document.getElementById(id); if (!c) return; const v = initCourseMons(c, { face }); if (v) views.push(v); else c.hidden = true; });
  }
  if (!courseId) return;
  const i = Math.max(0, COURSES.findIndex(c => c.id === courseId)), k = monFor(courseId, i);
  if (k === key && !pick) return;
  key = k; views.forEach(v => v.show(k, pick));
}
