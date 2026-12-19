// Daily: 3 random questions per day (one per subject), the same set all day, streaks.
import { $, esc, dk, today, addD, hash, rng, shuffle } from '../utils.js';
import { S, U, save, gain, emit, toast, streakNow, first, lvlOf } from '../state.js';
import { SUBJECTS, SUB, COURSES, currentCourse } from '../content/index.js';
import { MONS, MON_KEYS, monFor } from '../courseMons.js';
import { IMG } from '../sprites.js';
import { optsHTML } from '../ui.js';
import { views } from '../router.js';
import { openTopics } from '../access.js';

export function dailyQs() {
  const key = dk(today());
  const all = SUBJECTS.flatMap(s => openTopics(s).flatMap(t => t.quiz.map((q, k) => ({ q, sid: s.id, sub: s.name, topic: t.title, id: t.id + ':' + k }))));
  const r = rng(hash(key + (S.me ? S.me.enrollment : '')));
  const pick = [], used = new Set();
  for (const x of shuffle(all, r)) { if (used.has(x.sid)) continue; pick.push(x); used.add(x.sid); if (pick.length === 3) break; }
  return { key, qs: pick };
}

const untilMidnight = () => { const m = Math.max(1, Math.ceil((addD(today(), 1) - Date.now()) / 6e4)); return `${Math.floor(m / 60)}h ${m % 60}m`; };

// Each daily question is a wild mon encounter: answer right to catch it, wrong and it flees.
const wild = (x, key) => { const h = hash(x.id + key) >>> 0; return { m: MONS[MON_KEYS[h % MON_KEYS.length]], lv: 5 + (h >>> 3) % 36 }; };
const monChip = (m, cls = '') => `<span class="dmon ${cls}" style="--t:${m.color}" aria-hidden="true">${m.icon}</span>`;
const typeTag = m => `<span class="dtype" style="--t:${m.color}">${esc(m.type)}</span>`;

export function renderDaily() {
  const { key, qs } = dailyQs(), u = U();
  if (u.daily.date !== key) u.daily = { date: key, ans: {} };
  const A = u.daily.ans, done = qs.filter(x => x.id in A).length, caught = qs.filter(x => A[x.id] === x.q[2]).length;
  const ci = Math.max(0, COURSES.findIndex(c => c.id === currentCourse())), pk = monFor(currentCourse(), ci), pm = MONS[pk], st = streakNow();
  const hearts = Math.min(5, Math.ceil(st / 2));
  $('v-daily').innerHTML = `<div class="dhero">
    <div class="dtitle"><h2>Daily Quest</h2><p>${today().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })} · new wild mons in <span id="dCount">${untilMidnight()}</span></p>
      <div class="dballs" aria-label="${caught} of 3 caught today">${qs.map(x => `<span class="dball ${x.id in A ? (A[x.id] === x.q[2] ? 'got' : 'miss') : ''}"></span>`).join('')}<b>${caught}/3 caught</b></div></div>
    <div class="dpartner" style="--t:${pm.color}"><p class="dlab">Your partner</p>${monChip(pm, 'big')}<div><b>${esc(pm.name)}</b> <small>No. ${String(pm.no).padStart(3, '0')}</small><div>${typeTag(pm)} <span class="dlv">Lv ${lvlOf(u.xp)}</span></div><p class="dheart" title="Friendship grows with your streak">${[0, 1, 2, 3, 4].map(k => `<svg class="hrt${k < hearts ? ' on' : ''}" viewBox="0 0 24 24"><path d="M12 21s-8-5.2-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 10c0 5.8-8 11-8 11z"/></svg>`).join('')}</p></div></div>
    <div class="streak big dstreak"><img src="${IMG.flame}" alt=""><b>${st}</b><small>day streak</small></div></div>
  <div class="dlist">${qs.map((x, qi) => {
    const p = A[x.id], w = wild(x, key), ok = p === x.q[2], st2 = p == null ? '' : ok ? ' caught' : ' fled';
    const msg = p == null ? `A wild <b>${esc(w.m.name)}</b> appeared!` : ok ? `Gotcha! <b>${esc(w.m.name)}</b> was caught!` : `Oh no! The wild <b>${esc(w.m.name)}</b> fled!`;
    return `<div class="box dq${st2}" style="--c:${SUB[x.sid].color};--t:${w.m.color}">
      <div class="denc">${monChip(w.m)}<div class="dinfo"><p class="dmsg">${msg}</p><p class="ddex">${typeTag(w.m)} <span class="dlv">Lv ${w.lv}</span> <span class="dno">No. ${String(w.m.no).padStart(3, '0')}</span> · ${esc(w.m.dex)}</p>
        <span class="dhp"><small>HP</small><span class="dhpbar"><i style="width:${p == null ? 100 : ok ? 0 : 100}%"></i></span></span></div>${p != null ? `<span class="dstamp">${ok ? 'Caught' : 'Fled'}</span>` : ''}</div>
      <p class="sub"><span class="pill" style="--c:${SUB[x.sid].color}">${esc(x.sub)}</span> ${esc(x.topic)}</p><h3 class="q">${esc(x.q[0])}</h3>${optsHTML(x.q, p ?? null, 'dPick', `data-q="${qi}"`)}${p != null ? `<p class="why ${ok ? 'good' : 'bad'}"><b>${ok ? 'Correct! +15 XP.' : 'Not this time. +3 XP for trying.'}</b> ${esc(x.q[3])}</p>` : `<p class="note">Pick the right answer to throw a capture ball.</p>`}</div>`; }).join('')}</div>
  ${done === 3 ? `<p class="box ddone">${caught === 3 ? `Perfect catch, ${esc(first())}! All three wild mons caught.` : `Quest complete: ${caught} of 3 caught.`} Come back tomorrow for new wild mons and keep the streak going.</p>` : ''}`;
}
setInterval(() => { const c = $('dCount'); if (c && S.route === 'daily') c.textContent = untilMidnight(); }, 30000);

views.daily = renderDaily;

export const actions = {
  dPick(b) {
    const { qs } = dailyQs(), u = U(), x = qs[+b.dataset.q];
    if (!x || x.id in u.daily.ans) return;
    const p = +b.dataset.i; u.daily.ans[x.id] = p; save();
    gain(p === x.q[2] ? 15 : 3, 'daily question');
    if (qs.every(y => y.id in u.daily.ans)) {
      const t = dk(today()), y = dk(addD(today(), -1));
      if (u.streakDate !== t) { u.streak = u.streakDate === y ? u.streak + 1 : 1; u.streakDate = t; save(); toast(`Streak: ${u.streak} day${u.streak > 1 ? 's' : ''}!`, 'gold'); emit('cheer'); }
    }
    emit('me'); renderDaily();
  },
};
