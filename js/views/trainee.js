// Trainee tab: profile card, pass + device status, stats, badges, log out.
import { $, esc, fmt, devName } from '../utils.js';
import { S, U, lvlOf, streakNow } from '../state.js';
import { SUBJECTS } from '../content/index.js';
import { IMG } from '../sprites.js';
import { views } from '../router.js';
import { backend } from '../backend/index.js';
import { FREE_LINE } from '../access.js';

export function renderTrainee() {
  const u = U(), p = S.me;
  const cl = SUBJECTS.reduce((a, s) => a + s.topics.filter(t => u.stars[t.id]).length, 0), tot = SUBJECTS.reduce((a, s) => a + s.topics.length, 0);
  const known = Object.values(u.cards).filter(v => v === 1).length;
  const stats = [['Trainee level', lvlOf(u.xp)], ['Total XP', u.xp], ['Levels cleared', `${cl}/${tot}`], ['Badges', `${Object.keys(u.bosses).length}/${SUBJECTS.length}`], ['Day streak', streakNow()], ['Battles won', `${u.won}/${u.played}`], ['Cards mastered', known]];
  $('v-trainee').innerHTML = `<div class="tgrid"><div class="box tcard"><img class="tava" src="${IMG.nuto}" alt=""><div><p class="sub">Trainee card</p><h2>${esc(p.name)}</h2><dl>
    <dt>Enrollment</dt><dd>${esc(p.enrollment)}</dd><dt>College email</dt><dd>${esc(p.email)}</dd>
    <dt>Plan</dt><dd>${p.free ? `Free plan: ${esc(FREE_LINE.toLowerCase())}` : `${esc(p.plan)}, active since ${esc(fmt(p.since))}${p.expires_at ? ', until ' + esc(fmt(p.expires_at)) : ''}`}</dd>
    <dt>Device</dt><dd>${esc(devName())}, the one device on your account</dd><dt>Data</dt><dd>${backend?.name === 'supabase' ? 'Synced to your account' : 'Demo mode: saved in this browser only'}</dd></dl>
    <div class="row">${p.free ? '<button class="btn" data-act="upgrade">Get the Trainee Pass</button>' : ''}<button class="btn alt" data-act="logout">Log out</button></div></div></div>
  <div class="box"><h3>Stats</h3><div class="stats">${stats.map(([a, b]) => `<div><b>${esc(b)}</b><small>${a}</small></div>`).join('')}</div></div>
  <div class="box"><h3>Badges</h3><div class="badges">${SUBJECTS.map(s => { const on = u.bosses[s.id]; return `<div class="badge${on ? '' : ' off'}"><img src="${IMG.badge[s.id + (on ? '' : '_off')]}" alt=""><b>${esc(s.badge)}</b><small>${on ? 'Earned ' + esc(fmt(on)) : 'Beat the ' + esc(s.boss)}</small></div>`; }).join('')}</div></div></div>`;
}

views.trainee = renderTrainee;
