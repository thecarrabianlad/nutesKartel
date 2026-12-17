// DEMO backend: no server. Passes and progress live in this browser's localStorage,
// the session in sessionStorage, and the one-device lock works between tabs of one browser.
import { dk, today, devName, uid } from '../utils.js';
import { collegeEmail, freePass } from '../config.js';

const KEY = 'nk:v3';   // v3: a pass is just its enrollment number (email = enrollment@college domain)
const lockKey = e => 'nk:lock:' + e;
const FRESH_MS = 30000;

function readDB() { try { const d = JSON.parse(localStorage.getItem(KEY)); if (d && d.passes) { d.users ||= {}; return d; } } catch (e) { } return { passes: {}, users: {} }; }
function writeDB(d) { try { localStorage.setItem(KEY, JSON.stringify(d)); } catch (e) { } }
function lockGet(e) { try { return JSON.parse(localStorage.getItem(lockKey(e))); } catch (x) { return null; } }
function lockSet(e, v) { try { v ? localStorage.setItem(lockKey(e), JSON.stringify(v)) : localStorage.removeItem(lockKey(e)); } catch (x) { } }

let MEM = null;
const sess = {
  get() { try { const v = sessionStorage.getItem('nk:s'); return v ? JSON.parse(v) : MEM; } catch (e) { return MEM; } },
  set(v) { MEM = v; try { v ? sessionStorage.setItem('nk:s', JSON.stringify(v)) : sessionStorage.removeItem('nk:s'); } catch (e) { } },
};

let current = null;   // { enr, token } of this tab's session
let pending = null;   // { enr } being logged in
let timer = null, onStorage = null, onFocus = null;
const passOut = (enr, p) => ({ status: 'ok', enrollment: enr, name: p.name, plan: p.plan, email: collegeEmail(enr), since: p.since, expires_at: p.expires_at || null });

export const localBackend = {
  name: 'demo',
  needsOtp: false,

  async init() {
    const d = readDB();
    if (!d.passes.E23CSEU0001) { d.passes.E23CSEU0001 = { name: 'Demo Trainee', plan: 'Semester pass', since: dk(today()) }; writeDB(d); }
  },

  async sendOtp() { },
  async verifyOtp() { },

  async myPass(enr) {
    pending = { enr };
    const p = readDB().passes[enr];
    return p ? passOut(enr, p) : { status: 'no_pass' };
  },

  async deviceStatus() {
    const l = lockGet(pending.enr);
    if (!l || Date.now() - l.ts > FRESH_MS) return { state: 'free' };
    if (current && l.token === current.token) return { state: 'mine' };
    return { state: 'other', device_name: l.dev, seconds_ago: Math.round((Date.now() - l.ts) / 1000) };
  },

  async claimDevice() {
    const token = uid() + uid();
    lockSet(pending.enr, { token, ts: Date.now(), dev: devName() });
    current = { enr: pending.enr, token };
    sess.set(current);
  },

  async buyPass({ enr, name }) {
    const d = readDB();
    d.passes[enr] = { name, plan: 'Semester pass', since: dk(today()) };
    writeDB(d);
  },

  async resume() {
    const s = sess.get(); if (!s) return null;
    const p = readDB().passes[s.enr];
    const l = lockGet(s.enr);
    if (!l || l.token !== s.token) { sess.set(null); return l ? { kicked: true, device_name: l.dev } : null; }
    current = s; pending = { enr: s.enr };
    return p ? passOut(s.enr, p) : freePass(s.enr);   // no pass → free plan
  },

  watchDevice(onKicked) {
    localBackend.stopWatch();
    const check = () => {
      if (!current) return;
      const l = lockGet(current.enr);
      if (!l || l.token !== current.token) { localBackend.stopWatch(); current = null; sess.set(null); onKicked(l?.dev); return; }
      l.ts = Date.now(); lockSet(current.enr, l);   // heartbeat
    };
    timer = setInterval(check, 8000);
    onStorage = e => { if (current && e.key === lockKey(current.enr)) check(); };
    onFocus = check;
    addEventListener('storage', onStorage);
    addEventListener('focus', onFocus);
  },
  stopWatch() {
    clearInterval(timer);
    if (onStorage) removeEventListener('storage', onStorage);
    if (onFocus) removeEventListener('focus', onFocus);
    onStorage = onFocus = null;
  },

  async loadProgress() { return readDB().users[current.enr] || {}; },
  async saveProgress(data) { if (!current) return; const d = readDB(); d.users[current.enr] = data; writeDB(d); },

  async logout() {
    localBackend.stopWatch();
    if (current) { const l = lockGet(current.enr); if (l && l.token === current.token) lockSet(current.enr, null); }
    current = null; sess.set(null);
  },
  async forget() { localBackend.stopWatch(); current = null; sess.set(null); },
};
