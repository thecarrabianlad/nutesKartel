// App-wide state + XP/progress helpers. Progress (S.user) is saved through the active backend.
import { $, dk, today, addD } from './utils.js';
import { backend } from './backend/index.js';

export const S = {
  me: null,        // signed-in trainee: { enrollment, name, email, plan, since, expires_at }
  user: null,      // progress object, saved to the backend (see U() for its shape)
  route: 'map',    // current tab
  LV: null,        // open level { s, i, t, step, ... } or { vault:true, s }
  BT: null,        // running battle
  map: { sid: 'phy' },
  cards: { sid: 'phy', only: false, i: 0, flip: false, order: null },
  planner: { sel: null, week: null },
  chat: [],        // [{ who:'me'|'bot', text }]
};

// Tiny event bus so modules don't import each other in circles.
const listeners = {};
export const on = (name, fn) => (listeners[name] ||= []).push(fn);
export const emit = (name, data) => (listeners[name] || []).forEach(fn => fn(data));

// Progress shape (stored as one JSON object per trainee)
export function U() {
  const u = S.user || (S.user = {});
  u.xp ||= 0; u.stars ||= {}; u.bosses ||= {}; u.read ||= {}; u.cp ||= {}; u.quests ||= [];
  u.daily ||= {}; u.streak ||= 0; u.streakDate ||= ''; u.cards ||= {}; u.won ||= 0; u.played ||= 0;
  return u;
}

let saveTimer = null;
export function save(now = false) {
  clearTimeout(saveTimer);
  const run = () => { if (S.me && S.user && backend) backend.saveProgress(S.user).catch(e => console.warn('Progress not saved:', e)); };
  if (now) run(); else saveTimer = setTimeout(run, 600);
}

export const first = () => (S.me?.name || 'Trainee').split(' ')[0];
export const lvlOf = xp => 1 + Math.floor(xp / 120);
export function streakNow() {
  const u = U(), t = dk(today()), y = dk(addD(today(), -1));
  return (u.streakDate === t || u.streakDate === y) ? u.streak : 0;
}

export function toast(msg, kind = '') {
  const el = document.createElement('div'); el.className = 'toast ' + kind; el.textContent = msg;
  $('toasts').append(el); setTimeout(() => el.remove(), 2800);
}

export function gain(n, why) {
  if (!n || !S.me) return;
  const u = U(), before = lvlOf(u.xp);
  u.xp += n; save(); toast(`+${n} XP · ${why}`);
  if (lvlOf(u.xp) > before) { toast(`Trainee level up! You're now Lv ${lvlOf(u.xp)}`, 'gold'); emit('cheer'); }
  emit('me');
}
