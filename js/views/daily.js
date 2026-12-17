// Daily: 3 random questions per day (one per subject), the same set all day, streaks.
import { $, esc, dk, today, addD, hash, rng, shuffle } from '../utils.js';
import { S, U, save, gain, emit, toast, streakNow } from '../state.js';
import { SUBJECTS, SUB } from '../content/index.js';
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

export function renderDaily() {
  const { key, qs } = dailyQs(), u = U();
  if (u.daily.date !== key) u.daily = { date: key, ans: {} };
  const A = u.daily.ans, done = qs.filter(x => x.id in A).length;
  $('v-daily').innerHTML = `<div class="box dhead"><div><h2>Daily questions</h2><p class="sub">${today().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })} · ${done}/3 answered · new set in <span id="dCount">${untilMidnight()}</span></p></div><div class="streak big"><img src="${IMG.flame}" alt=""><b>${streakNow()}</b><small>day streak</small></div></div>
  <div class="dlist">${qs.map((x, qi) => { const p = A[x.id]; return `<div class="box"><p class="sub"><span class="pill" style="--c:${SUB[x.sid].color}">${esc(x.sub)}</span> ${esc(x.topic)}</p><h3 class="q">${esc(x.q[0])}</h3>${optsHTML(x.q, p ?? null, 'dPick', `data-q="${qi}"`)}${p != null ? `<p class="why ${p === x.q[2] ? 'good' : 'bad'}"><b>${p === x.q[2] ? 'Correct! +15 XP.' : 'Not this time. +3 XP for trying.'}</b> ${esc(x.q[3])}</p>` : ''}</div>`; }).join('')}</div>
  ${done === 3 ? `<p class="box">All three done. Come back tomorrow to keep the streak going.</p>` : ''}`;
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
