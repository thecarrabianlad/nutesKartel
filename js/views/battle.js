// Gym battles against each region's gym leader (practice battles + badge matches for badges).
import { $, esc, dk, today, shuffle } from '../utils.js';
import { S, U, save, gain, emit, first } from '../state.js';
import { SUBJECTS, SUB } from '../content/index.js';
import { IMG } from '../sprites.js';
import { optsHTML, hp } from '../ui.js';
import { route, views } from '../router.js';
import { openTopics, hasSubject, upgrade } from '../access.js';

export const bossQs = s => s.topics.length > 4 ? 10 : 6; // questions in a region's boss battle

export function startBattle(sid, boss = false, n = 5) {
  const s = SUB[sid];
  if (boss && !hasSubject(s.id)) { upgrade(`The badge match with ${s.boss} needs the ${s.name} pass.`, s.id); return; }
  const pool = shuffle(openTopics(s).flatMap(t => t.quiz.map(q => [...q, t.title])));
  const N = boss ? Math.min(bossQs(s), pool.length) : Math.min(n, pool.length);
  // Beat the gym leader with ~60% right answers; each wrong answer costs 25 HP.
  S.BT = { s, boss, qs: pool.slice(0, N), i: 0, foe: 100, me: 100, dmg: 100 / Math.round(N * .6), pick: null, ok: 0, end: null, badge: false, msg: `${s.boss} accepts your challenge! Answer right to land a hit.` };
  S.LV = null;
  route('battle');
}

export function renderBattle() {
  const v = $('v-battle'), b = S.BT;
  if (!b) {
    v.innerHTML = `<div class="vhead"><h2>Gym battles</h2><p>Challenge a gym leader. Right answers land hits; wrong answers cost you 25 HP. Bring their HP to zero to win.</p></div>
    <div class="bgrid">${SUBJECTS.map(s => `<div class="box bcard" style="--c:${s.color}"><img src="${IMG.leader[s.id]}" alt=""><div><h3>${esc(s.boss)}</h3><p class="sub">${esc(s.name)} · ${openTopics(s).reduce((a, t) => a + t.quiz.length, 0)} questions in the pool</p><div class="row"><button class="btn" data-act="bt" data-s="${s.id}" data-n="5">5 questions</button><button class="btn alt" data-act="bt" data-s="${s.id}" data-n="10">10 questions</button></div></div></div>`).join('')}</div>
    <p class="note">Badge matches against each gym leader open on the World map once every level in a region is cleared.${SUBJECTS.every(s => hasSubject(s.id)) ? '' : ' Subjects without a pass draw questions from their free levels; their badge matches need that subject’s pass.'}</p>`;
    return;
  }
  const q = b.qs[b.i];
  v.innerHTML = `<div class="row"><h2 style="margin:0">${b.boss ? 'Badge match' : 'Gym battle'} · ${esc(b.s.name)}</h2><span class="grow"></span><button class="btn alt" data-act="btQuit">${b.end ? 'Leave' : 'Run away'}</button></div>
  <div class="arena"><div class="plate foeP"><b>${esc(b.s.boss)}</b>${hp(b.foe)}</div><img class="foe${b.hitFoe ? ' hit' : ''}" src="${IMG.leader[b.s.id]}" alt="${esc(b.s.boss)}"><img class="mine${b.hitMe ? ' hit' : ''}" src="${IMG.nuto}" alt="You"><div class="plate meP"><b>${esc(first())}</b>${hp(b.me)}<small>${Math.max(0, Math.round(b.me))}/100 HP</small></div></div>
  <div class="box tbox"><p class="msg">${esc(b.msg)}</p>${b.end
    ? `<div class="endbox"><p class="big">${b.end.win ? 'Victory!' : 'Defeat'}</p><p>${b.ok} of ${b.qs.length} correct · +${b.end.xp} XP${b.badge ? ` · <b>${esc(b.s.badge)} earned!</b>` : ''}</p><div class="row center"><button class="btn" data-act="btAgain">Battle again</button><button class="btn alt" data-act="btQuit">${b.boss ? 'Back to map' : 'Pick another leader'}</button></div></div>`
    : `<p class="sub">Question ${b.i + 1} of ${b.qs.length} · ${esc(q[4])}</p><h3 class="q">${esc(q[0])}</h3>${optsHTML(q, b.pick, 'btPick')}${b.pick != null ? `<p class="why ${b.pick === q[2] ? 'good' : 'bad'}">${esc(q[3])}</p><div class="row end"><button class="btn" data-act="btNext">Continue ▸</button></div>` : ''}`}</div>`;
  b.hitFoe = b.hitMe = false;
}

function endBattle() {
  const B = S.BT, u = U(), win = B.foe <= .01;
  let xp = B.ok * 8; u.played++;
  if (win) { u.won++; xp += B.boss ? 50 : 30; if (B.boss && !u.bosses[B.s.id]) { u.bosses[B.s.id] = dk(today()); B.badge = true; } }
  save();
  B.end = { win, xp };
  B.msg = win ? `${B.s.boss} is out of moves! You win.` : (B.me <= 0 ? `You fainted… ${B.s.boss} wins this round.` : `Out of questions, and ${B.s.boss} is still standing.`);
  gain(xp, win ? 'battle won' : 'battle');
  if (win) emit('cheer');
  renderBattle();
}

views.battle = renderBattle;

export const actions = {
  bt(b) { startBattle(b.dataset.s, false, +b.dataset.n); },
  btPick(b) {
    const B = S.BT; if (!B || B.pick != null) return;
    const q = B.qs[B.i]; B.pick = +b.dataset.i;
    if (B.pick === q[2]) { B.ok++; B.foe -= B.dmg; B.hitFoe = true; B.msg = `Direct hit! ${B.s.boss} took ${Math.round(B.dmg)} damage.`; emit('nod'); }
    else { B.me -= 25; B.hitMe = true; B.msg = `${B.s.boss} countered! The answer was “${q[1][q[2]]}”. You lose 25 HP.`; }
    renderBattle();
  },
  btNext() { const B = S.BT; if (B.foe <= .01 || B.me <= 0 || B.i >= B.qs.length - 1) return endBattle(); B.i++; B.pick = null; B.msg = 'Your move. Pick an answer.'; renderBattle(); },
  btAgain() { startBattle(S.BT.s.id, S.BT.boss, S.BT.qs.length); },
  btQuit() { const boss = S.BT && S.BT.boss; S.BT = null; if (boss) route('map'); else renderBattle(); },
};
