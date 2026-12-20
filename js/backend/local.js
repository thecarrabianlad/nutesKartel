// DEMO backend: no server. Passes and progress live in this browser's localStorage,
// the session in sessionStorage, and the one-device lock works between tabs of one browser.
import { devName, uid } from '../utils.js';
import { CONFIG, collegeEmail, freePass } from '../config.js';

const KEY = 'nk:v4';   // v4: passes are per subject: subs[enr] = { name, subjects: { sid: expires ISO }, courses: { courseId: expires ISO } }
const lockKey = e => 'nk:lock:' + e;
const FRESH_MS = 30000;

function readDB() { try { const d = JSON.parse(localStorage.getItem(KEY)); if (d && d.passes) { d.users ||= {}; d.subs ||= {}; return d; } } catch (e) { } return { passes: {}, users: {}, subs: {} }; }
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
    // Demo trainee: Physics unlocked for CONFIG.PASS_DAYS days, every other subject on the free levels.
    if (!d.subs.E23CSEU0001) { d.subs.E23CSEU0001 = { name: 'Demo Trainee', subjects: { phy: new Date(Date.now() + CONFIG.PASS_DAYS * 864e5).toISOString() } }; writeDB(d); }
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

  // Adds CONFIG.PASS_DAYS days to the subject's pass (from now, or from its current end if still active).
  // Same for a Course pass ({ course }), which covers every subject of that course.
  async buyPass({ enr, name, subject, course }) {
    const d = readDB(), me = d.subs[enr] ||= { name, subjects: {} };
    const box = course ? (me.courses ||= {}) : me.subjects, key = course || subject;
    const cur = box[key], from = cur && new Date(cur) > new Date() ? new Date(cur) : new Date();
    me.name = name; box[key] = new Date(from.getTime() + CONFIG.PASS_DAYS * 864e5).toISOString();
    writeDB(d);
  },

  // Manual UPI payments, kept in this browser (d.upi). Approving adds the pass like buyPass does.
  async submitUpi({ name, plan, target, utr }) {
    const d = readDB(), u = String(utr || '').replace(/\s/g, ''), enr = current?.enr;
    if (!enr) throw new Error('Please log in again.');
    if (!/^\d{12}$/.test(u)) throw new Error('Enter the 12-digit UPI transaction ID (UTR) from your payment app.');
    d.upi ||= [];
    if (d.upi.filter(r => r.enrollment === enr && Date.now() - new Date(r.created_at) < 864e5).length >= 10) throw new Error('Too many payment submissions today. Please try again tomorrow or contact the Nutes Kartel team.');
    if (d.upi.some(r => r.utr === u)) throw new Error('That UTR has already been submitted.');
    const r = { id: uid(), enrollment: enr, name, plan, subject_id: plan === 'subject' ? target : null, course_id: plan === 'course' ? target : null,
      amount: plan === 'course' ? CONFIG.COURSE_PASS_PRICE_RUPEES : CONFIG.PASS_PRICE_RUPEES, utr: u, status: 'pending', created_at: new Date().toISOString() };
    d.upi.push(r); writeDB(d); return { id: r.id, status: r.status };
  },
  async myUpiRequests() {
    const enr = current?.enr;
    return (readDB().upi || []).filter(r => r.enrollment === enr).reverse().slice(0, 20)
      .map(r => ({ id: r.id, plan: r.plan, subject: r.subject_id, course: r.course_id, amount: r.amount, utr: r.utr, status: r.status, created_at: r.created_at }));
  },
  async isApprover() { return (CONFIG.DEMO_APPROVERS || []).includes(current?.enr); },
  async upiQueue() {
    if (!(await localBackend.isApprover())) throw new Error('Only approvers can see payments.');
    const all = readDB().upi || [];
    return [...all.filter(r => r.status === 'pending'), ...all.filter(r => r.status !== 'pending').reverse().slice(0, 15)]
      .map(r => ({ ...r, target_name: r.subject_id || r.course_id, pending: r.status === 'pending' }));
  },
  async upiDecide(id, approve) {
    if (!(await localBackend.isApprover())) throw new Error('Only approvers can approve payments.');
    const d = readDB(), r = (d.upi || []).find(x => x.id === id);
    if (!r) throw new Error('Request not found.');
    if (r.status !== 'pending') throw new Error(`This request was already ${r.status}.`);
    if (approve && r.enrollment === current?.enr) throw new Error('You can’t approve your own payment. Ask another approver.');
    r.status = approve ? 'approved' : 'rejected'; r.decided_at = new Date().toISOString(); r.decided_by = current?.enr;
    writeDB(d);
    if (approve) await localBackend.buyPass({ enr: r.enrollment, name: r.name, ...(r.plan === 'course' ? { course: r.course_id } : { subject: r.subject_id }) });
    return { ok: true, status: r.status };
  },

  async mySubjects() {
    const enr = current?.enr || pending?.enr, me = readDB().subs[enr];
    return { admin: (CONFIG.DEMO_ADMINS || []).includes(enr), name: me?.name || null, subjects: { ...(me?.subjects || {}) }, courses: { ...(me?.courses || {}) } };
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

  async loadCourses() { return CONFIG.COURSES; },

  // Demo course content. assets/demo-content.json is the full course (generated with the seed files;
  // kept out of git because it holds the paid notes). Without it, demo mode uses the small public
  // sample assets/demo-sample.json, and with neither the map shows "Course content unavailable".
  async loadContent() {
    for (const f of ['demo-content.json', 'demo-sample.json']) {
      try {
        const r = await fetch(new URL('../../assets/' + f, import.meta.url));
        if (r.ok) return await r.json();
      } catch (e) { /* try the next file */ }
    }
    throw new Error('Could not load the course content.');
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
