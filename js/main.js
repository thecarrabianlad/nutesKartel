// Entry point: boots the backend, wires clicks/tabs, restores the session, enters the app.
import { $ } from './utils.js';
import { TABS, SUB } from './content/index.js';
import { S, U, on, save } from './state.js';
import { IMG, makeImgs } from './sprites.js';
import { genMap, PAT } from './mapgen.js';
import { route } from './router.js';
import { renderMe } from './ui.js';
import { initBackend, backend } from './backend/index.js';
import { initGate, screen, showKicked } from './auth.js';
import { upgrade } from './access.js';
import { Guide } from './guide3d.js';
import { greet, renderChat, initDock } from './chat.js';
import { actions as mapActions, canOpen, openLevel, renderLevel } from './views/map.js';
import { actions as battleActions } from './views/battle.js';
import { actions as dailyActions } from './views/daily.js';
import { actions as plannerActions } from './views/planner.js';
import { actions as cardActions } from './views/cards.js';
import './views/trainee.js';

// ---- every data-act="…" button in <main> lands here
const ACT = {
  ...mapActions, ...battleActions, ...dailyActions, ...plannerActions, ...cardActions,
  flip(b) { b.classList.toggle('on'); const v = b.classList.contains('on'); if (S.route === 'map' && S.LV) S.LV.flip = v; else S.cards.flip = v; },
  upgrade() { upgrade(); },
  async logout() { save(true); await backend.logout(); resetApp(); $('inEnr').value = ''; screen('fLogin'); },
};
$('main').addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (!b || !S.me) return; ACT[b.dataset.act]?.(b, e); });
$('tabs').addEventListener('click', e => { const b = e.target.closest('[data-tab]'); if (!b) return; if (b.dataset.tab === 'map') S.LV = null; route(b.dataset.tab); });
addEventListener('hashchange', () => { const h = location.hash.slice(1); if (S.me && TABS.includes(h) && h !== S.route) route(h); });
addEventListener('visibilitychange', () => { if (document.hidden) save(true); });
on('me', renderMe);
on('cheer', () => Guide.cheer());
on('nod', () => Guide.nod());

function resetApp() { S.me = null; S.user = null; S.BT = null; S.LV = null; S.chat = []; }

// Called once the trainee holds the device lock
async function enter(pass, d = {}) {
  // Upgrading from the free plan re-enters with the same trainee: keep the progress in memory.
  const same = S.me && S.me.enrollment === pass.enrollment && S.user;
  S.me = { enrollment: pass.enrollment, name: pass.name, email: pass.email, plan: pass.plan, since: pass.since, expires_at: pass.expires_at, free: !!pass.free };
  if (!same) { try { S.user = await backend.loadProgress(); } catch (e) { console.warn('Could not load progress', e); S.user = {}; } }
  U();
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
  $('gateNuto').src = IMG.nuto;
  if (d.map && SUB[d.map]) S.map.sid = d.map;
  if (Array.isArray(d.chat)) S.chat = d.chat.filter(m => m && typeof m.text === 'string');
  try { await initBackend(); }
  catch (e) { screen('fLogin'); $('eLogin').textContent = 'Can’t connect to the Nutes Kartel server. Refresh to try again.'; console.error(e); return; }
  initGate(pass => enter(pass));
  initDock();
  if (d.f) for (const [k, v] of Object.entries(d.f)) if (v && $(k)) $(k).value = v;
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
