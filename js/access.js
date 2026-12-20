// What the signed-in trainee can open. Each subject is unlocked by its own Subject pass
// (₹CONFIG.PASS_PRICE_RUPEES for CONFIG.PASS_DAYS days). Without one, the free plan opens the first
// CONFIG.FREE_LEVELS_PER_MODULE levels of every module of that subject (no boss, no formula vault).
// A Course pass (₹CONFIG.COURSE_PASS_PRICE_RUPEES) unlocks every subject of one course for the same length.
// An old Semester pass (S.me.all) still unlocks every subject until it runs out.
// With Supabase the server enforces this (get_content() withholds locked levels); these rules drive the UI.
import { CONFIG } from './config.js';
import { S, emit } from './state.js';
import { SUB, currentCourse } from './content/index.js';

export const FREE_N = CONFIG.FREE_LEVELS_PER_MODULE;
export const PASS_DAYS = CONFIG.PASS_DAYS;
// The pass length in words: whole weeks read as weeks (14 → “2 weeks”), anything else in days.
export const PASS_LEN = PASS_DAYS % 7 === 0 ? (PASS_DAYS === 7 ? '1 week' : `${PASS_DAYS / 7} weeks`) : `${PASS_DAYS} days`;

const live = e => (e && new Date(e) > new Date() ? e : null);
// Expiry (ISO string) of the trainee's active Course pass for a course (default: the current one), or null.
export const courseUntil = (cid = currentCourse()) => live(S.me?.courses?.[cid]);
// Expiry of whatever unlocks subject sid (its Subject pass or its course's Course pass, the later one), or null.
export function subjectUntil(sid) {
  const a = live(S.me?.subjects?.[sid]), b = courseUntil(SUB[sid]?.course || currentCourse());
  return a && b ? (a > b ? a : b) : a || b;
}
// Admins (public.admins table) have every subject unlocked.
export const hasSubject = sid => !!S.me && (S.me.all || S.me.admin || !!subjectUntil(sid));
// Any paid access at all. (The Nuto AI tutor is free for everyone and doesn't check this.)
export const hasAnyPass = () => !!S.me && (S.me.all || S.me.admin || Object.values(S.me.subjects || {}).some(live) || Object.values(S.me.courses || {}).some(live));

// Topic i is free when it is among the first FREE_N levels of its module. The boss (i = N) never is.
export function freeTopic(s, i) {
  const t = s.topics[i]; if (!t) return false;
  let k = 0; for (let j = i - 1; j >= 0 && s.topics[j].mod === t.mod; j--) k++;
  return k < FREE_N;
}
// The server marks levels it withheld (locked); demo content has no such flag and uses the rule above.
export function inPlan(s, i) {
  const t = s.topics[i];
  if (t && t.locked !== undefined) return !t.locked;
  return hasSubject(s.id) || freeTopic(s, i);
}
export const openTopics = s => s.topics.filter((t, i) => inPlan(s, i));

// Easy mode (a free trainee setting, saved with their progress): every level the trainee can access
// opens at once instead of one after another. It never opens paid levels: canOpen() checks inPlan() first,
// so free subjects open their free levels, and the gym leader still needs the subject's pass.
export const easyOn = s => !!S.user?.easy;

export const FREE_LINE = `First ${FREE_N} levels of every module`;
export const PASS_LINE = `₹${CONFIG.PASS_PRICE_RUPEES} per subject or ₹${CONFIG.COURSE_PASS_PRICE_RUPEES} for every subject in your course, for ${PASS_LEN}`;

// Ask to buy a pass (auth.js shows the pay screen). sid preselects the subject; plan 'course' preselects the Course pass.
export const upgrade = (why, sid, plan) => emit('upgrade', { why, sid, plan });
