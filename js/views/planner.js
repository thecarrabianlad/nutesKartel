// Daily planner: the course planner (week strip, quests, auto-plan, exam countdown, progress).
import { $, esc, dk, pk, today, addD, monday, daysTo, fmtShort, uid } from '../utils.js';
import { S, U, save, gain, toast } from '../state.js';
import { SUBJECTS, subName } from '../content/index.js';
import { inPlan, hasSubject } from '../access.js';
import { views } from '../router.js';

const PL = S.planner;
const qLi = (q, showDate) => `<li class="qi${q.done ? ' done' : ''}"><label><input type="checkbox" data-act="qDone" data-id="${q.id}" ${q.done ? 'checked' : ''}><span><b>${esc(q.title)}</b><small>${esc(subName(q.sid))} · ${esc(q.type[0].toUpperCase() + q.type.slice(1))}${showDate ? ' · ' + esc(fmtShort(q.date)) : ''}</small></span></label><button class="x" data-act="qDel" data-id="${q.id}" aria-label="Delete quest">✕</button></li>`;

export function renderPlanner() {
  const u = U(), keep = { t: $('qTitle')?.value || '', s: $('qSub')?.value, y: $('qType')?.value };
  if (!PL.sel) PL.sel = dk(today());
  if (!PL.week) PL.week = monday(pk(PL.sel));
  const days = [...Array(7)].map((_, k) => addD(PL.week, k)), tk = dk(today()), by = k => u.quests.filter(q => q.date === k);
  const exam = u.quests.filter(q => q.type === 'exam' && !q.done && q.date >= tk).sort((a, b) => a.date < b.date ? -1 : 1)[0];
  const up = u.quests.filter(q => q.date >= tk && q.date !== PL.sel && !q.done).sort((a, b) => a.date < b.date ? -1 : 1).slice(0, 8);
  $('v-planner').innerHTML = `<div class="pgrid"><div class="pcol"><div class="box">
    <div class="row"><h2 style="margin:0">Daily planner</h2><span class="grow"></span><button class="btn alt sq" data-act="wk" data-d="-7" aria-label="Previous week">◂</button><button class="btn alt sq" data-act="wk" data-d="7" aria-label="Next week">▸</button></div>
    <div class="week">${days.map(d => { const k = dk(d), n = by(k).filter(q => !q.done).length; return `<button class="day${k === PL.sel ? ' on' : ''}${k === tk ? ' today' : ''}" data-act="day" data-d="${k}" aria-label="${esc(fmtShort(k))}, ${n} open quests"><small>${d.toLocaleDateString('en-IN', { weekday: 'short' })}</small><b>${d.getDate()}</b><i>${'•'.repeat(Math.min(n, 3))}</i></button>`; }).join('')}</div>
    <h3>${esc(pk(PL.sel).toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' }))}</h3>
    <ul class="qlist">${by(PL.sel).map(q => qLi(q)).join('') || '<li class="empty">No quests on this day. Add one, or let Auto-plan fill your week.</li>'}</ul></div>
    <div class="box"><h3>Coming up</h3><ul class="qlist">${up.map(q => qLi(q, true)).join('') || '<li class="empty">Nothing else scheduled yet.</li>'}</ul></div></div>
    <div class="pcol"><form class="box" id="qForm" novalidate><h3>New quest</h3>
      <label for="qTitle">What do you need to do?</label><input id="qTitle" maxlength="80" placeholder="Revise Gauss's law">
      <div class="two"><div><label for="qSub">Subject</label><select id="qSub">${SUBJECTS.map(s => `<option value="${s.id}">${esc(s.name)}</option>`).join('')}<option value="gen">General</option></select></div><div><label for="qType">Type</label><select id="qType"><option value="study">Study</option><option value="assignment">Assignment</option><option value="exam">Exam</option></select></div></div>
      <label for="qDate">Date</label><input id="qDate" type="date" value="${PL.sel}"><p class="err" id="eQ" role="alert"></p><button class="btn wide">Add quest</button></form>
      <div class="box"><h3>Auto-plan</h3><p class="sub">Fills the next 7 days with your next uncleared levels and gym leaders, two a day, rotating through all your subjects.</p><button class="btn alt wide" data-act="auto">Auto-plan my week</button></div>
      <div class="box"><h3>Next exam</h3>${exam ? `<p class="countdown"><b>${daysTo(exam.date)}</b> ${daysTo(exam.date) === 1 ? 'day' : 'days'} to go</p><p>${esc(exam.title)} · ${esc(subName(exam.sid))} · ${esc(fmtShort(exam.date))}</p>` : '<p class="sub">Add a quest with the type Exam to start a countdown.</p>'}</div>
      <div class="box"><h3>Course progress</h3>${SUBJECTS.map(s => { const n = s.topics.filter(t => u.stars[t.id]).length + (u.bosses[s.id] ? 1 : 0), T = s.topics.length + 1; return `<div class="prog"><span>${esc(s.name)}</span><span class="bar"><i style="width:${n / T * 100}%;background:${s.color}"></i></span><b>${n}/${T}</b></div>`; }).join('')}</div></div></div>`;
  if (keep.t) $('qTitle').value = keep.t;
  if (keep.s) $('qSub').value = keep.s;
  if (keep.y) $('qType').value = keep.y;
  $('qForm').onsubmit = e => {
    e.preventDefault();
    const t = $('qTitle').value.trim(), date = $('qDate').value || PL.sel;
    if (!t) { $('eQ').textContent = 'Give the quest a name.'; return; }
    addQuest({ title: t, sid: $('qSub').value, date, type: $('qType').value });
    $('qTitle').value = ''; PL.sel = date; PL.week = monday(pk(date)); renderPlanner(); toast('Quest added');
  };
}

export function addQuest({ title, sid = 'gen', date, type = 'study' }) {
  U().quests.push({ id: uid(), title: String(title).slice(0, 80), sid, date, type, done: false });
  save();
}

// Next uncleared levels (and bosses), round-robin across subjects, 2 per day for 7 days.
export function autoPlan() {
  const u = U();
  const qs = SUBJECTS.map(s => {
    const q = [];
    s.topics.forEach((t, i) => { if (inPlan(s, i) && !u.stars[t.id]) q.push({ sid: s.id, title: `Study ${s.name} Lv ${i + 1}: ${t.title}` }); });
    if (hasSubject(s.id) && !u.bosses[s.id]) q.push({ sid: s.id, title: `Beat ${s.boss} (${s.name} gym)` });
    return q;
  });
  const list = [];
  while (qs.some(q => q.length) && list.length < 14) qs.forEach(q => { if (q.length && list.length < 14) list.push(q.shift()); });
  let added = 0;
  list.forEach((x, k) => {
    if (u.quests.some(q => q.title === x.title && !q.done)) return;
    u.quests.push({ id: uid(), title: x.title, sid: x.sid, date: dk(addD(today(), Math.floor(k / 2))), type: 'study', done: false });
    added++;
  });
  save(); PL.sel = dk(today()); PL.week = monday(today());
  if (S.route === 'planner') renderPlanner();
  toast(added ? `${added} quests added across the next 7 days` : 'Your week is already planned');
  return added;
}

views.planner = renderPlanner;

export const actions = {
  wk(b) { PL.week = addD(PL.week, +b.dataset.d); PL.sel = dk(PL.week); renderPlanner(); },
  day(b) { PL.sel = b.dataset.d; renderPlanner(); },
  auto() { autoPlan(); },
  qDone(b) { const q = U().quests.find(x => x.id === b.dataset.id); if (!q) return; q.done = b.checked; if (q.done && !q.xp) { q.xp = 1; gain(5, 'quest complete'); } save(); renderPlanner(); },
  qDel(b) { const u = U(); u.quests = u.quests.filter(x => x.id !== b.dataset.id); save(); renderPlanner(); },
};
