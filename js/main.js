// Entry point: boots the backend, wires clicks/tabs, restores the session, enters the app.
import { $ } from './utils.js';
import { CONFIG } from './config.js';
import { TABS, SUB, setContent, courseName, liveCourse } from './content/index.js';
import { S, U, on, save, toast } from './state.js';
import { IMG, makeImgs } from './sprites.js';
import { genMap, PAT } from './mapgen.js';
import { route } from './router.js';
import { renderMe } from './ui.js';
import { initBackend, backend } from './backend/index.js';
import { initGate, screen, showKicked, finishMicrosoftLogin, pickedCourse, rememberedCourse } from './auth.js';
import { upgrade } from './access.js';
import { Guide } from './guide3d.js';
import { greet, renderChat, initDock } from './chat.js';
import { actions as mapActions, canOpen, openLevel, renderLevel } from './views/map.js';
import { actions as battleActions } from './views/battle.js';
import { actions as dailyActions } from './views/daily.js';
import { actions as plannerActions } from './views/planner.js';
import { actions as cardActions } from './views/cards.js';
import { actions as traineeActions } from './views/trainee.js';
import { applyLook } from './nutoLook.js';
import { courseChanged } from './course.js';
import { initGateNuto } from './gateNuto.js';

// ---- every data-act="…" button in <main> lands here
const ACT = {
  ...mapActions, ...battleActions, ...dailyActions, ...plannerActions, ...cardActions, ...traineeActions,
  flip(b) {
    if (b.classList.contains('opening')) return;
    const set = v => { b.classList.toggle('on', v); if (S.route === 'map' && S.LV) S.LV.flip = v; else S.cards.flip = v; };
    if (b.classList.contains('on') || matchMedia('(prefers-reduced-motion: reduce)').matches) return set(!b.classList.contains('on'));
    // Opening: the capture ball drops in, wobbles, bursts, then the card turns over.
    b.classList.add('opening');
    setTimeout(() => { b.classList.remove('opening'); if (b.isConnected) set(true); }, 1150);
  },
  upgrade(b) { upgrade('', b.dataset.s, b.dataset.plan); },
  async logout() { save(true); await backend.logout(); resetApp(); $('inEnr').value = ''; screen('fLogin'); },
};
$('main').addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (!b || !S.me) return; ACT[b.dataset.act]?.(b, e); });
$('tabs').addEventListener('click', e => { const b = e.target.closest('[data-tab]'); if (!b) return; if (b.dataset.tab === 'map') S.LV = null; route(b.dataset.tab); });
addEventListener('hashchange', () => { const h = location.hash.slice(1); if (S.me && TABS.includes(h) && h !== S.route) route(h); });
addEventListener('visibilitychange', () => { if (document.hidden) save(true); });
on('me', renderMe);
on('cheer', () => Guide.cheer());
on('nod', () => Guide.nod());

// Course content comes from the backend, filtered to what this trainee may open, so it is
// loaded again on every entry (login, purchase, resume).
async function loadCourse() {
  // The trainee's course: the one picked on the login screen just now, else the one saved with
  // their progress, else the last one picked in this browser.
  // Only finished courses count; a trainee saved on a coming-soon course gets the default one.
  const u = U(), course = liveCourse(pickedCourse() || u.course || rememberedCourse());
  if (u.course !== course) { u.course = course; save(); }
  let ok = true;
  try { ok = setContent(await backend.loadContent(), course); }
  catch (e) { console.error('Could not load the course', e); setContent([], course); }
  if (!ok) toast(`${courseName(course)} notes are coming soon. Showing ${courseName(CONFIG.DEFAULT_COURSE)} for now.`);
  courseChanged();
}

function resetApp() { S.me = null; S.user = null; S.BT = null; S.LV = null; S.chat = []; }

// Called once the trainee holds the device lock
async function enter(pass, d = {}) {
  // Upgrading from the free plan re-enters with the same trainee: keep the progress in memory.
  const same = S.me && S.me.enrollment === pass.enrollment && S.user;
  // all = an old Semester pass (every subject). Otherwise each subject has its own pass: { sid: expires_at }.
  let subs = { name: null, subjects: {}, courses: {} };
  if (pass.free) { try { subs = await backend.mySubjects(); } catch (e) { console.warn('Could not load subject passes', e); } }
  subs.courses ||= {};
  const active = [...Object.values(subs.subjects), ...Object.values(subs.courses)].some(e => new Date(e) > new Date());
  S.me = { enrollment: pass.enrollment, name: subs.name || pass.name, email: pass.email, plan: pass.plan, since: pass.since, expires_at: pass.expires_at, all: !pass.free, admin: !!subs.admin, subjects: subs.subjects, courses: subs.courses, free: pass.free && !active && !subs.admin };
  if (CONFIG.PAY_MODE === 'upi' && backend.isApprover) { try { S.me.approver = !!(await backend.isApprover()); } catch (e) { S.me.approver = false; } }
  if (!same) { try { S.user = await backend.loadProgress(); } catch (e) { console.warn('Could not load progress', e); S.user = {}; } }
  U();
  await loadCourse();
  applyLook();   // this trainee's Nuto (saved with their progress)
  backend.watchDevice(deviceName => { resetApp(); showKicked(deviceName); });
  $('gate').hidden = true; $('app').hidden = false; $('dock').hidden = false;
  greet(); renderMe(); renderChat(); Guide.start();
  const h = location.hash.slice(1);
  route(TABS.includes(h) ? h : (d.route || 'map'));
  if (d.lv && SUB[d.lv.s] && d.lv.i < SUB[d.lv.s].topics.length && canOpen(SUB[d.lv.s], d.lv.i)) { openLevel(d.lv.s, d.lv.i); S.LV.step = Math.min(d.lv.step | 0, 1); renderLevel(); }
  setTimeout(() => Guide.wave(), 700);
}

async function start(d) {
  d = d || {};
  makeImgs();
  $('gateBg').style.backgroundImage = `url(${genMap(PAT[0], 20, 12, 31).url})`;
  initGateNuto();   // the tap-to-hit Nuto on the login screen
  if (d.map) S.map.sid = d.map;   // checked against the course once it loads
  if (Array.isArray(d.chat)) S.chat = d.chat.filter(m => m && typeof m.text === 'string');
  try { await initBackend(); }
  catch (e) { screen('fLogin'); $('eLogin').textContent = 'Can’t connect to the Nutes Kartel server. Refresh to try again.'; console.error(e); return; }
  initGate(pass => enter(pass));
  initDock();
  if (d.f) for (const [k, v] of Object.entries(d.f)) if (v && $(k)) $(k).value = v;
  try { if (await finishMicrosoftLogin()) return; } catch (e) { console.warn(e); }   // back from Microsoft
  let r = null;
  try { r = await backend.resume(); } catch (e) { console.warn(e); }
  if (r && r.status === 'ok') await enter(r, d);
  else if (r && r.kicked) showKicked(r.device_name);
  else screen('fLogin');
}

// Keep state across live reloads of the claude.ai preview (no effect elsewhere)
const hot = window.claude && window.claude.hot;
if (hot && hot.snapshot) hot.snapshot(() => ({ route: S.route, map: S.map.sid, lv: S.LV && !S.LV.vault ? { s: S.LV.s.id, i: S.LV.i, step: S.LV.step } : null, chat: S.chat.slice(-30), f: Object.fromEntries(['inEnr', 'inName', 'qTitle', 'chatIn'].map(i => [i, $(i) ? $(i).value : ''])) }));
if (hot && hot.ready) hot.ready(start); else start(hot && hot.data || {});
