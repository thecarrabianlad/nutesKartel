// What the signed-in trainee can open. Each subject is unlocked by its own Subject pass
// (₹CONFIG.PASS_PRICE_RUPEES for CONFIG.PASS_DAYS days). Without one, the free plan opens the first
// CONFIG.FREE_LEVELS_PER_MODULE levels of every module of that subject (no boss, no formula vault).
// An old Semester pass (S.me.all) still unlocks every subject until it runs out.
// With Supabase the server enforces this (get_content() withholds locked levels); these rules drive the UI.
import { CONFIG } from './config.js';
import { S, emit } from './state.js';

export const FREE_N = CONFIG.FREE_LEVELS_PER_MODULE;
export const PASS_DAYS = CONFIG.PASS_DAYS;

// Expiry (ISO string) of the trainee's active pass for subject sid, or null.
export function subjectUntil(sid) {
  const e = S.me?.subjects?.[sid];
  return e && new Date(e) > new Date() ? e : null;
}
export const hasSubject = sid => !!S.me && (S.me.all || !!subjectUntil(sid));
// Any paid access at all (used for the AI tutor).
export const hasAnyPass = () => !!S.me && (S.me.all || Object.keys(S.me.subjects || {}).some(subjectUntil));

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

// Easy mode (a trainee setting, saved with their progress): in subjects they have paid for, every
// level and the boss are open at once instead of unlocking one after another.
export const easyOn = s => !!S.user?.easy && hasSubject(s.id);

export const FREE_LINE = `First ${FREE_N} levels of every module`;
export const PASS_LINE = `₹${CONFIG.PASS_PRICE_RUPEES} per subject for ${CONFIG.PASS_DAYS} days`;

// Ask to buy a subject's pass (auth.js shows the pay screen). sid preselects the subject.
export const upgrade = (why, sid) => emit('upgrade', { why, sid });
