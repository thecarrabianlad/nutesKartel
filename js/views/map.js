// World map (regions + level nodes) and the level screen (notes → flashcards → quiz → result).
import { $, esc } from '../utils.js';
import { S, U, save, gain, emit, toast } from '../state.js';
import { SUBJECTS, SUB, SOON, COURSES, currentCourse } from '../content/index.js';
import { MONS, monFor } from '../courseMons.js';
import { IMG } from '../sprites.js';
import { buildMap } from '../mapgen.js';
import { optsHTML, flipHTML } from '../ui.js';
import { blocksHTML } from '../blocks.js';
import { route, views } from '../router.js';
import { startBattle, bossQs } from './battle.js';
import { inPlan, hasSubject, easyOn, subjectUntil, courseUntil, upgrade, FREE_LINE, PASS_LINE, PASS_LEN } from '../access.js';
import { CONFIG } from '../config.js';
import { fmt } from '../utils.js';

const need = t => Math.ceil(t.quiz.length * 2 / 3);               // correct answers needed to clear a level
const modShort = m => m.name.split(/[,&]/)[0].trim();

// Levels unlock in order inside each module; the first level of every module is always open.
// On the free plan only the first levels of each module (and no boss) can be opened.
// Easy mode opens every level the trainee has access to straight away (paid levels still need the pass).
export function canOpen(s, i) {
  if (!inPlan(s, i)) return false;
  if (easyOn(s) || S.me?.admin) return true;   // admins open every level at once, gym leader included
  const u = U(), N = s.topics.length;
  if (i >= N) return s.topics.every(t => u.stars[t.id]);
  if (i === 0) return true;
  const t = s.topics[i], p = s.topics[i - 1];
  if (t.mod !== p.mod) return true;
  return !!u.stars[p.id];
}

export function renderMap() {
  if (!SUBJECTS.length) {   // the course content could not load (e.g. demo mode without its content file)
    $('regions').innerHTML = '';
    $('lvlist').innerHTML = '<div class="box"><h3>Course content unavailable</h3><p>The notes couldn’t be loaded. Check your internet connection and reload the page.</p></div>';
    return;
  }
  if (!SUB[S.map.sid]) S.map.sid = SUBJECTS[0].id;
  const u = U(), si = SUBJECTS.findIndex(s => s.id === S.map.sid), s = SUBJECTS[si], m = buildMap(si), N = s.topics.length;
  $('regions').innerHTML = SUBJECTS.map(x => {
    const n = x.topics.filter(t => u.stars[t.id]).length;
    return `<button class="reg${x.id === s.id ? ' on' : ''}" data-act="region" data-s="${x.id}" style="--c:${x.color}"><img src="${IMG.badge[x.id + (u.bosses[x.id] ? '' : '_off')]}" alt=""><span><b>${esc(x.name)}</b><small>${esc(x.region)} · ${n}/${x.topics.length}</small></span></button>`;
  }).join('') + SOON.map(x =>
    `<button type="button" class="reg soon" disabled aria-disabled="true" style="--c:${x.color}"><span><b>${esc(x.name)}</b><small>Coming soon</small></span></button>`).join('');

  const tall = m.H > m.W * .8, box = $('mapbox');
  $('mapwrap').classList.toggle('tall', tall);
  box.style.aspectRatio = `${m.W}/${m.H}`;
  $('mapimg').src = m.url;

  let cur = s.topics.findIndex(t => !u.stars[t.id]); if (cur < 0) cur = N;
  const starts = s.mods ? s.topics.map((t, i) => i === 0 || t.mod !== s.topics[i - 1].mod ? i : -1).filter(i => i >= 0) : [];
  $('nodes').innerHTML = m.P.map(([x, y], i) => {
    const boss = i === N, open = canOpen(s, i), paid = !inPlan(s, i), done = boss ? u.bosses[s.id] : u.stars[s.topics[i].id];
    const title = boss ? s.boss : s.topics[i].title, n = boss ? 0 : (u.stars[s.topics[i].id] || 0), q = boss ? 3 : s.topics[i].nQuiz;
    return `<button class="node${boss ? ' boss' : ''}${done ? ' done' : ''}${open ? '' : ' lock'}${paid ? ' paid' : ''}" style="left:${(x + 1) / m.W * 100}%;top:${(y + 1) / m.H * 100}%;--c:${s.color}" data-act="node" data-lv="${i}" title="${esc(title)}" aria-label="${boss ? '' : 'Level ' + (i + 1) + ': '}${esc(title)}${paid ? `, needs the ${esc(s.name)} pass` : open ? '' : ', locked'}${done ? ', cleared' : ''}">${boss ? `<img src="${IMG.leader[s.id]}" alt="">` : open ? i + 1 : `<img src="${IMG.lock}" alt="">`}${n ? `<span class="st">${'★'.repeat(n)}${'☆'.repeat(Math.max(0, q - n))}</span>` : ''}</button>`;
  }).join('') + starts.map(i => {
    const [x, y] = m.P[i], md = s.mods[s.topics[i].mod], up = y >= 2;
    return `<span class="mlabel${up ? '' : ' below'}${x <= 6 ? ' al' : x >= 11 ? ' ar' : ''}" style="left:${(x + 1) / m.W * 100}%;top:${(up ? y + .05 : y + 2.45) / m.H * 100}%">Module ${s.topics[i].mod + 1} · ${esc(modShort(md))}</span>`;
  }).join('');

  const [cx, cy] = m.P[cur], mk = $('mapNuto');
  mk.src = IMG.nuto; mk.style.left = ((cx - .2) / m.W * 100) + '%'; mk.style.top = ((cy + 1.95) / m.H * 100) + '%';
  const mm = $('mapMon'); mm.style.left = ((cx + 2.15) / m.W * 100) + '%'; mm.style.top = ((cy + 1.95) / m.H * 100) + '%';   // the trainee's mon, at Nuto's side
  const cl = s.topics.filter(t => u.stars[t.id]).length;
  $('mapcap').innerHTML = `<b>${esc(s.region)}</b><span>${esc(s.name)} · ${cl}/${N} levels${u.bosses[s.id] ? ' · ' + esc(s.badge) + ' won' : ''}</span>${s.hasVault ? `<button class="btn alt" data-act="vault">${hasSubject(s.id) ? '' : '🔒 '}Formula vault</button>` : ''}${s.hasPyq
    ? `<button class="btn pyqbtn" data-act="pyq">${hasSubject(s.id) ? '' : '<i class="pq-lock">🔒</i>'}<b>PYQs</b><small>past-year questions</small></button>`
    : `<button class="btn pyqbtn soon" disabled aria-disabled="true"><b>PYQs</b><small>coming soon</small></button>`}`;

  const rows = s.topics.map((t, i) => ({ i, mod: t.mod, title: t.title, sub: `${t.tag ? t.tag + ' · ' : ''}${t.nCards} flashcards, ${t.nQuiz}-question quiz`, done: u.stars[t.id] || 0, q: t.nQuiz, open: canOpen(s, i), paid: !inPlan(s, i) }));
  rows.push({ i: N, title: s.boss, sub: `Gym leader · ${bossQs(s)}-question badge match · wins the ${s.badge}`, done: u.bosses[s.id] ? 1 : 0, open: canOpen(s, N), paid: !inPlan(s, N), boss: 1 });
  let lh = `<h3>Levels in ${esc(s.region)}</h3>`, lm = -1;
  rows.forEach(r => {
    if (s.mods && !r.boss && r.mod !== lm) { lm = r.mod; const md = s.mods[lm], cnt = s.topics.filter(t => t.mod === lm).length; lh += `<h4 class="modh">Module ${lm + 1} · ${esc(md.name)}<small>${md.hours ? esc(md.hours) + ' · ' : ''}${cnt} levels</small></h4>`; }
    if (s.mods && r.boss) lh += `<h4 class="modh">Gym leader<small>Clear every level above to unlock</small></h4>`;
    lh += `<button class="lvrow${r.open ? '' : ' lock'}${r.done ? ' done' : ''}" data-act="node" data-lv="${r.i}"><span class="num" style="--c:${s.color}">${r.boss ? 'G' : r.i + 1}</span><span class="tt"><b>${esc(r.title)}</b><small>${esc(r.sub)}</small></span><span class="st">${r.paid ? `<span class="passtag"><img src="${IMG.lock}" alt="">Pass</span>` : !r.open ? `<img src="${IMG.lock}" alt="Locked">` : r.boss ? (r.done ? 'Badge won' : 'Fight ▸') : (r.done ? '★'.repeat(r.done) + '☆'.repeat(Math.max(0, r.q - r.done)) : 'Start ▸')}</span></button>`;
  });
  const until = subjectUntil(s.id);
  const freeNote = S.me.all ? '' : S.me.admin ? `<div class="upsell"><p><b>Admin:</b> every level, the gym leader, the formula vault and the PYQs are unlocked.</p></div>` : until
    ? `<div class="upsell"><p><b>${esc(s.name)} pass</b> active until ${esc(fmt(until))}. Every level, the gym leader, the formula vault and the PYQs are open.</p><button class="btn alt" data-act="upgrade" data-s="${s.id}">Add ${PASS_LEN}</button></div>`
    : `<div class="upsell"><p><b>Free:</b> ${esc(FREE_LINE.toLowerCase())}. Levels marked Pass, the gym leader, the formula vault and the PYQs need the ${esc(s.name)} pass: ${esc(PASS_LINE)}.</p><button class="btn" data-act="upgrade" data-s="${s.id}">Unlock ${esc(s.name)}</button>${SUBJECTS.length > 1 && !courseUntil() ? `<button class="btn alt" data-act="upgrade" data-s="${s.id}" data-plan="course">All ${SUBJECTS.length} subjects · ₹${CONFIG.COURSE_PASS_PRICE_RUPEES}</button>` : ''}</div>`;
  // Easy mode is free on every map: it opens every level the trainee can access, in any order.
  const easyTog = `<label class="tog easy"><input type="checkbox" data-act="easy" ${u.easy ? 'checked' : ''}>Easy mode: open all your levels now, no clearing in order${hasSubject(s.id) ? '' : ' (free levels; the rest need the pass)'}</label>`;
  $('easyBar').innerHTML = easyTog;
  $('lvlist').innerHTML = freeNote + lh + (s.sample ? `<p class="note">Sample notes for now. Your own notes will replace them.</p>` : '');

  if (tall) { const sc = $('mapscroll'); requestAnimationFrame(() => { const [, py] = m.P[Math.min(cur, N)]; sc.scrollTop = Math.max(0, (py + 1) / m.H * box.clientHeight - sc.clientHeight / 2); }); }
}

export function openLevel(sid, i) {
  const s = SUB[sid]; if (!s) return false;
  S.map.sid = sid;
  if (!inPlan(s, i)) {
    upgrade(i < s.topics.length ? `${s.name} Level ${i + 1} needs the ${s.name} pass.` : `The badge match with ${s.boss} needs the ${s.name} pass.`, s.id);
    return false;
  }
  if (!canOpen(s, i)) {
    toast(i < s.topics.length ? 'Locked. Clear the level before it first.' : 'Clear every level in this region to challenge its gym leader.');
    if (S.route === 'map' && !S.LV) renderMap();
    return false;
  }
  if (i >= s.topics.length) { startBattle(sid, true); return true; }
  S.LV = { s, i, t: s.topics[i], step: 0, card: 0, flip: false, qi: 0, score: 0, pick: null, gain: 0 };
  route('map');
  return true;
}

// The course's partner mon, used to dress the notes page like a field guide.
const partner = () => MONS[monFor(currentCourse(), Math.max(0, COURSES.findIndex(c => c.id === currentCourse())))];
const monBadge = m => `<span class="dmon" style="--t:${m.color}" aria-hidden="true">${m.icon}</span>`;
function fieldHead(s, i, t, m) {
  const done = !!U().stars[t.id];
  return `<header class="fieldhead" style="--c:${s.color};--t:${m.color}">${monBadge(m)}`
    + `<div><p class="fh-lab">Field guide · entry #${String(i + 1).padStart(3, '0')} · ${esc(s.region)}</p>`
    + `<p class="fh-say">${done ? `<b>${esc(m.name)}</b> remembers this one. A quick re-read keeps it sharp.` : `A wild topic appeared! Read with <b>${esc(m.name)}</b> to catch it.`}</p></div>`
    + `<span class="fh-tag"><i class="ftype">${esc(m.type)}</i><i class="fxp">+10 XP</i></span></header>`;
}

export function renderLevel() {
  const LV = S.LV, { s, i, t } = LV;
  if (LV.vault) {   // the formula vault, or (LV.pyq) the PYQ section: both are subject-wide pages of blocks
    $('lvHead').innerHTML = `<button class="btn alt" data-act="back">◂ Map</button><div><p class="sub">${esc(s.region)} · ${esc(s.name)} · ${LV.pyq ? 'exam practice' : 'quick reference'}</p><h2>${LV.pyq ? 'PYQs: past-year questions' : 'Formula vault'}</h2></div>`;
    $('lvSteps').innerHTML = '';
    $('lvBody').innerHTML = `<article class="box notes rich field${LV.pyq ? ' pyq' : ''}" style="--c:${s.color}">${blocksHTML((LV.pyq ? s.pyq : s.vault) || [])}</article><div class="row end"><button class="btn alt" data-act="back">Back to map</button></div>`;
    return;
  }
  const md = s.mods ? s.mods[t.mod] : null;
  $('lvHead').innerHTML = `<button class="btn alt" data-act="back">◂ Map</button><div><p class="sub">${esc(s.region)} · ${md ? 'Module ' + (t.mod + 1) + ' · ' : esc(s.name) + ' · '}Level ${i + 1}${t.tag ? ' · ' + esc(t.tag) : ''}</p><h2>${esc(t.title)}</h2></div>`;
  // Notes, Flashcards and Quiz are buttons that jump to that step. Clear is only the result, except in
  // easy mode, where it skips ahead to the next level (if the trainee has access to it).
  const skip = easyOn(s) && i + 1 < s.topics.length && inPlan(s, i + 1);
  $('lvSteps').innerHTML = ['Notes', 'Flashcards', 'Quiz', 'Clear'].map((n, k) => {
    const cls = k < LV.step ? 'done' : k === LV.step ? 'now' : '';
    const inner = k < 3
      ? `<button type="button" class="stepb" data-act="lvStep" data-n="${k}"${k === LV.step ? ' aria-current="step" disabled' : ''}>${n}</button>`
      : skip ? `<button type="button" class="stepb" data-act="nextLv" title="Easy mode: go to Level ${i + 2}" aria-label="Clear: go to the next level, Level ${i + 2}">${n} ▸</button>`
      : `<span>${n}</span>`;
    return `<li class="${cls}">${inner}</li>`;
  }).join('');
  const Q = t.quiz.length; let h = '';
  if (LV.step === 0) {
    const m = partner();
    h = `<article class="box notes rich field" style="--c:${s.color}">${fieldHead(s, i, t, m)}<p class="lead">${esc(t.intro)}</p>${blocksHTML(t.blocks)}${s.sample ? '<p class="sub">Sample notes. Your own notes will replace these.</p>' : ''}</article>`
      + `<div class="row end fieldnext"><p class="fn-say">${monBadge(m)}<span><b>${esc(m.name)}</b> is ready for the flashcard checkpoint.</span></p><button class="btn" data-act="toCards">Flashcard checkpoint ▸</button></div>`;
  } else if (LV.step === 1) {
    const c = t.cards[LV.card];
    h = `<div class="box cardbox"><p class="sub">Checkpoint card ${LV.card + 1} of ${t.cards.length}</p>${flipHTML(c[0], c[1], LV.flip, t.title, s.color)}<div class="row"><button class="btn alt sq cardnav" data-act="lcPrev" aria-label="Previous card" ${LV.card ? '' : 'disabled'}>◀︎</button><button class="btn alt sq cardnav" data-act="lcNext" aria-label="Next card" ${LV.card < t.cards.length - 1 ? '' : 'disabled'}>▶︎</button><span class="grow"></span><button class="btn alt" data-act="reread">Notes</button><button class="btn" data-act="toQuiz">Start level quiz ▸</button></div></div>`;
  } else if (LV.step === 2) {
    const q = t.quiz[LV.qi], ok = LV.pick === q[2];
    h = `<div class="box qbox"><p class="sub">Question ${LV.qi + 1} of ${Q} · score ${LV.score}</p><h3 class="q">${esc(q[0])}</h3>${optsHTML(q, LV.pick, 'lvPick')}${LV.pick != null ? `<p class="why ${ok ? 'good' : 'bad'}"><b>${ok ? 'Correct!' : 'Not quite.'}</b> ${esc(q[3])}</p><div class="row end"><button class="btn" data-act="lvNext">${LV.qi < Q - 1 ? 'Next question ▸' : 'See result ▸'}</button></div>` : ''}</div>`;
  } else {
    const ok = LV.score >= need(t), last = i >= s.topics.length - 1;
    h = `<div class="box clear"><h2>${ok ? 'Level cleared!' : 'Not cleared yet'}</h2><p class="big" aria-label="${LV.score} of ${Q} stars">${'★'.repeat(LV.score)}${'☆'.repeat(Q - LV.score)}</p><p>You got ${LV.score} of ${Q}.${ok ? (LV.gain ? ` +${LV.gain} XP.` : ' Best score already saved.') : ` Score ${need(t)} or more to clear this level.`}</p><div class="row center">${ok ? `<button class="btn" data-act="nextLv">${last ? 'Challenge the gym leader ▸' : 'Next level ▸'}</button>` : `<button class="btn" data-act="retry">Try the quiz again</button><button class="btn alt" data-act="reread">Re-read notes</button>`}<button class="btn alt" data-act="back">Back to map</button></div></div>`;
  }
  $('lvBody').innerHTML = h;
}

function finishLevel() {
  const LV = S.LV, u = U(), id = LV.t.id, prev = u.stars[id] || 0;
  LV.gain = 0;
  if (LV.score >= need(LV.t)) {
    if (LV.score > prev) { u.stars[id] = LV.score; LV.gain = (prev ? 0 : 20) + 10 * (LV.score - prev); }
    save();
    if (LV.gain) gain(LV.gain, 'level cleared');
    emit('cheer');
  }
  LV.step = 3; renderLevel();
}

views.map = renderMap;
views.level = renderLevel;

// Click handlers (data-act="…")
export const actions = {
  region(b) { S.map.sid = b.dataset.s; renderMap(); },
  node(b) { openLevel(S.map.sid, +b.dataset.lv); },
  pyq() {
    const s = SUB[S.map.sid];
    if (!s.hasPyq) return toast(`${s.name} PYQs are coming soon.`);
    if (!hasSubject(s.id)) return upgrade(`The ${s.name} PYQs need the ${s.name} pass.`, s.id);
    S.LV = { vault: true, pyq: true, s }; route('map'); scrollTo({ top: 0 });
  },
  vault() { const s = SUB[S.map.sid]; if (!hasSubject(s.id)) return upgrade(`The ${s.name} formula vault needs the ${s.name} pass.`, s.id); S.LV = { vault: true, s: SUB[S.map.sid] }; route('map'); },
  back() { S.LV = null; route('map'); },
  easy(b) { U().easy = b.checked; save(); toast(b.checked ? 'Easy mode on: every level you have access to is open.' : 'Easy mode off: levels unlock in order again.'); if (S.route === 'map' && !S.LV) renderMap(); else route(S.route); },
  toCards() { const u = U(); if (!u.read[S.LV.t.id]) { u.read[S.LV.t.id] = 1; gain(10, 'notes read'); } S.LV.step = 1; S.LV.card = 0; S.LV.flip = false; renderLevel(); scrollTo({ top: 0 }); },
  reread() { S.LV.step = 0; renderLevel(); scrollTo({ top: 0 }); },
  // Step buttons only move between steps; XP stays with the continue buttons (notes read, checkpoint done).
  lvStep(b) {
    const LV = S.LV, n = +b.dataset.n;
    if (!LV || LV.vault || n === LV.step) return;
    Object.assign(LV, n === 1 ? { step: 1, card: 0, flip: false } : n === 2 ? { step: 2, qi: 0, score: 0, pick: null } : { step: 0 });
    renderLevel(); scrollTo({ top: 0 });
  },
  lcPrev() { if (S.LV.card > 0) { S.LV.card--; S.LV.flip = false; renderLevel(); } },
  lcNext() { if (S.LV.card < S.LV.t.cards.length - 1) { S.LV.card++; S.LV.flip = false; renderLevel(); } },
  toQuiz() { const u = U(); if (!u.cp[S.LV.t.id]) { u.cp[S.LV.t.id] = 1; gain(5, 'flashcard checkpoint'); } Object.assign(S.LV, { step: 2, qi: 0, score: 0, pick: null }); renderLevel(); scrollTo({ top: 0 }); },
  lvPick(b) { const LV = S.LV; if (LV.pick != null) return; const q = LV.t.quiz[LV.qi]; LV.pick = +b.dataset.i; if (LV.pick === q[2]) { LV.score++; emit('nod'); } renderLevel(); },
  lvNext() { const LV = S.LV; if (LV.qi < LV.t.quiz.length - 1) { LV.qi++; LV.pick = null; renderLevel(); } else finishLevel(); },
  retry() { Object.assign(S.LV, { step: 2, qi: 0, score: 0, pick: null }); renderLevel(); },
  nextLv() { const s = S.LV.s, n = S.LV.i + 1; S.LV = null; openLevel(s.id, n); },
};
