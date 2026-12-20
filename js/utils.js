// Small shared helpers (no app state in here).
export const $ = id => document.getElementById(id);
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---- dates (always local time, YYYY-MM-DD keys)
const pad = n => String(n).padStart(2, '0');
export function dk(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
export function pk(k) { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); }
export function today() { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), d.getDate()); }
export function addD(d, n) { const x = new Date(d); x.setDate(x.getDate() + n); return x; }
export function monday(d) { const x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); x.setDate(x.getDate() - (x.getDay() + 6) % 7); return x; }
export function daysTo(k) { return Math.round((pk(k) - today()) / 864e5); }
export function fmt(k) { return pk(String(k).slice(0, 10)).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }); }
export function fmtShort(k) { return pk(k).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' }); }

// ---- randomness
export function hash(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; }
export function rng(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
export function shuffle(arr, r = Math.random) { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = r() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; }
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

// ---- people & devices
export function devName() {
  const u = navigator.userAgent;
  const b = /Edg\//.test(u) ? 'Edge' : /OPR\//.test(u) ? 'Opera' : /Chrome\//.test(u) ? 'Chrome' : /Firefox\//.test(u) ? 'Firefox' : /Safari\//.test(u) ? 'Safari' : 'a browser';
  const o = /Android/.test(u) ? 'Android' : /iPhone|iPad/.test(u) ? 'iOS' : /Mac/.test(u) ? 'Mac' : /Win/.test(u) ? 'Windows' : /Linux/.test(u) ? 'Linux' : 'a device';
  return b + ' on ' + o;
}
// A stable random id for this browser/device (sent to the backend as x-device-id).
export function deviceId() {
  try {
    let id = localStorage.getItem('nk:device');
    if (!id) { id = crypto.randomUUID ? crypto.randomUUID() : uid() + uid(); localStorage.setItem('nk:device', id); }
    return id;
  } catch (e) { return window.__nkDevice || (window.__nkDevice = uid() + uid()); }
}
// Normalise user input
// The lower-case form must be plain ASCII before upper-casing ('ſ' and 'ı' upper-case to 'S' and 'I'),
// so look-alike input stays invalid instead of turning into someone else's enrollment.
export const cleanEnr = v => { const s = String(v || '').replace(/\s/g, ''), l = s.toLowerCase(); return /^[a-z0-9]+$/.test(l) ? l.toUpperCase() : s; };
export const validEnr = e => /^[A-Z0-9]{6,16}$/.test(e);
