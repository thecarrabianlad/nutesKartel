// Trainee tab: profile card, pass + device status, Nuto's look, stats, badges, log out.
import { $, esc, fmt, devName } from '../utils.js';
import { S, U, lvlOf, streakNow, save, toast, emit } from '../state.js';
import { SUBJECTS, COURSES, currentCourse, courseName, courseChip, isLive } from '../content/index.js';
import { switchCourse } from '../course.js';
import { IMG } from '../sprites.js';
import { views } from '../router.js';
import { backend } from '../backend/index.js';
import { FREE_LINE, PASS_LINE, PASS_LEN, subjectUntil, courseUntil } from '../access.js';
import { refreshAccess } from '../auth.js';
import { CONFIG } from '../config.js';
import { LOOK_OPTIONS, STYLE_OPTIONS, DEFAULT_LOOK, currentLook, applyLook, swatch, nutoName, cleanName, NAME_MAX, DEFAULT_NAME } from '../nutoLook.js';
import { renderChat } from '../chat.js';
import { Guide } from '../guide3d.js';

// "Nuto's look" card: a row of colour swatches per part, a glasses switch and a reset button.
function lookCard() {
  const l = currentLook();
  const rows = Object.entries(LOOK_OPTIONS).map(([k, g]) => `<div class="lookrow"><span class="lk">${g.label}</span><div class="swatches" role="radiogroup" aria-label="${g.label}">${Object.entries(g.items).map(([v, o]) => `<button type="button" class="sw${l[k] === v ? ' on' : ''}" role="radio" aria-checked="${l[k] === v}" aria-label="${esc(o.name)}" title="${esc(o.name)}" style="--sw:${swatch(k, v)}" data-act="look" data-k="${k}" data-v="${v}"></button>`).join('')}</div></div>`).join('');
  const styles = Object.entries(STYLE_OPTIONS).map(([k, g]) => `<div class="lookrow"><span class="lk">${g.label}</span><div class="swatches" role="radiogroup" aria-label="${g.label}">${Object.entries(g.items).map(([v, name]) => `<button type="button" class="chipb${l[k] === v ? ' on' : ''}" role="radio" aria-checked="${l[k] === v}" data-act="look" data-k="${k}" data-v="${v}">${esc(name)}</button>`).join('')}</div></div>`).join('');
  const n = nutoName();
  return `<div class="box lookcard"><h3>${esc(n)}'s look</h3><p class="sub">Make your guide yours. Changes show right away and are saved to your account.</p>
    <form class="lookrow namerow"><label class="lk" for="nutoNameIn">Name</label><input id="nutoNameIn" maxlength="${NAME_MAX}" autocomplete="off" spellcheck="false" value="${esc(n)}" placeholder="${DEFAULT_NAME}"><button type="submit" class="btn" data-act="lookName">Rename</button></form>${styles}${rows}
    <div class="lookrow"><span class="lk">Glasses</span><label class="tog"><input type="checkbox" data-act="lookGlasses" ${l.glasses ? 'checked' : ''}>Wear glasses</label></div>
    <div class="row"><button type="button" class="btn alt" data-act="lookReset">Reset to default</button></div></div>`;
}

export function renderTrainee() {
  const u = U(), p = S.me;
  const cl = SUBJECTS.reduce((a, s) => a + s.topics.filter(t => u.stars[t.id]).length, 0), tot = SUBJECTS.reduce((a, s) => a + s.topics.length, 0);
  const known = Object.values(u.cards).filter(v => v === 1).length;
  const stats = [['Trainee level', lvlOf(u.xp)], ['Total XP', u.xp], ['Levels cleared', `${cl}/${tot}`], ['Badges', `${Object.keys(u.bosses).length}/${SUBJECTS.length}`], ['Day streak', streakNow()], ['Battles won', `${u.won}/${u.played}`], ['Cards mastered', known]];
  $('v-trainee').innerHTML = `<div class="tgrid"><div class="box tcard"><img class="tava" src="${IMG.nuto}" alt=""><div><p class="sub">Trainee card</p><h2>${esc(p.name)}</h2><dl>
    <dt>Course</dt><dd>${esc(courseName(currentCourse()))}</dd><dt>Enrollment</dt><dd>${esc(p.enrollment)}</dd><dt>College email</dt><dd>${esc(p.email)}</dd>
    <dt>Plan</dt><dd>${p.admin ? 'Admin: every subject, level, formula vault and PYQ set is unlocked' : p.all ? `${esc(p.plan)} (every subject), active since ${esc(fmt(p.since))}${p.expires_at ? ', until ' + esc(fmt(p.expires_at)) : ''}` : `Free: ${esc(FREE_LINE.toLowerCase())}. Subject passes: ${esc(PASS_LINE)}.`}</dd>
    <dt>Device</dt><dd>${esc(devName())}, the one device on your account</dd><dt>Data</dt><dd>${backend?.name === 'supabase' ? 'Synced to your account' : 'Demo mode: saved in this browser only'}</dd></dl>
    ${p.all || p.admin ? '' : `<ul class="spass">${(() => { const e = courseUntil(); return `<li class="cpass" style="--c:var(--gold)"><b>${esc(CONFIG.COURSE_PASS_NAME)}: all of ${esc(courseName(currentCourse()))}</b><span>${e ? 'Active until ' + esc(fmt(e)) : `₹${CONFIG.COURSE_PASS_PRICE_RUPEES} for every subject, ${esc(PASS_LEN)}`}</span><button class="btn${e ? ' alt' : ''}" data-act="upgrade" data-plan="course">${e ? `Add ${PASS_LEN}` : 'Unlock all'}</button></li>`; })()}${SUBJECTS.map(s => { const e = subjectUntil(s.id); return `<li style="--c:${s.color}"><b>${esc(s.name)}</b><span>${e ? 'Active until ' + esc(fmt(e)) : 'Free levels only'}</span><button class="btn${e ? ' alt' : ''}" data-act="upgrade" data-s="${s.id}">${e ? `Add ${PASS_LEN}` : 'Unlock'}</button></li>`; }).join('')}</ul>`}
    <label class="tog easy"><input type="checkbox" data-act="easy" ${u.easy ? 'checked' : ''}>Easy mode: open all your levels at once, no clearing in order</label>
    <div class="row"><button class="btn alt" data-act="logout">Log out</button></div></div></div>
  ${lookCard()}
  <div class="box coursecard"><h3>Your course</h3><p class="sub">The World map, gym battles, daily questions and flashcards show this course’s subjects. Your progress in every course is kept.</p>
    <div class="cchips" role="radiogroup" aria-label="Your course">${COURSES.map(c => courseChip(c, currentCourse(), 'data-act="setCourse" ')).join('')}</div></div>
  <div class="box"><h3>Stats</h3><div class="stats">${stats.map(([a, b]) => `<div><b>${esc(b)}</b><small>${a}</small></div>`).join('')}</div></div>
  <div class="box"><h3>Badges</h3><div class="badges">${SUBJECTS.map(s => { const on = u.bosses[s.id]; return `<div class="badge${on ? '' : ' off'}"><img src="${IMG.badge[s.id + (on ? '' : '_off')]}" alt=""><b>${esc(s.badge)}</b><small>${on ? 'Earned ' + esc(fmt(on)) : 'Beat ' + esc(s.boss)}</small></div>`; }).join('')}</div></div></div>`;
  if (CONFIG.PAY_MODE === 'upi' && backend.myUpiRequests) { $('v-trainee').insertAdjacentHTML('beforeend', '<div id="upiArea"></div>'); loadUpi(); }
}

// ── Manual UPI payments (CONFIG.PAY_MODE 'upi'): the trainee's own requests, and the approvals list ──
const STATUS = { pending: 'Waiting for confirmation', approved: 'Approved: pass unlocked', rejected: 'Not confirmed' };
const whatOf = r => r.plan === 'course' ? `${CONFIG.COURSE_PASS_NAME} · ${courseName(r.course || r.course_id)}` : `${CONFIG.PASS_NAME} · ${r.target_name || SUBJECTS.find(s => s.id === (r.subject || r.subject_id))?.name || r.subject || r.subject_id}`;
const when = t => new Date(t).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
let upiBusy = false;
async function loadUpi() {
  const el = $('upiArea'); if (!el || upiBusy || !S.me) return;
  upiBusy = true;
  try {
    // A request approved since login: reload passes and the levels they unlock.
    const fresh = await backend.mySubjects();
    const later = (a, b) => Object.entries(a || {}).some(([k, e]) => new Date(e) > new Date() && (!b?.[k] || new Date(e) > new Date(b[k])));
    if (!S.me.all && (later(fresh.subjects, S.me.subjects) || later(fresh.courses, S.me.courses))) {
      toast('Payment confirmed. Your pass is unlocked!', 'gold');
      upiBusy = false; await refreshAccess(); return;
    }
    const mine = S.me.all ? [] : await backend.myUpiRequests();
    let h = mine.length ? `<div class="box upimine"><h3>Your UPI payments</h3><ul class="upilist">${mine.map(r => `<li class="${r.status}"><b>${esc(whatOf(r))} · ₹${r.amount}</b><span>UTR ${esc(r.utr)} · ${esc(when(r.created_at))}</span><i>${STATUS[r.status] || r.status}</i></li>`).join('')}</ul><div class="row"><button class="btn alt sm" data-act="upiRefresh">Check status</button></div></div>` : '';
    const q = S.me.approver ? await backend.upiQueue() : [];
    if (q.length) {   // requests from the earlier UTR flow, if any are left
      const pend = q.filter(r => r.status === 'pending');
      h += `<div class="box upiadmin"><h3>Payment approvals <small>${pend.length} waiting</small></h3>
        <div class="upiwarn"><b>Before you approve, open your UPI app (${esc(CONFIG.UPI_ID)}) and match all three:</b>
          <ol><li>the <b>UTR</b> (transaction ID) shown here,</li><li>the <b>amount actually received</b>: ₹${CONFIG.PASS_PRICE_RUPEES} for a Subject pass, ₹${CONFIG.COURSE_PASS_PRICE_RUPEES} for a Course pass,</li><li>the <b>payment note</b>: <code>NK &lt;enrollment&gt; …</code> with this student's enrollment number.</li></ol>
          <p>If any of them doesn't match, reject it. You can't approve your own payment.</p></div>
        ${q.length ? `<ul class="upilist">${q.map(r => `<li class="${r.status}"><b>${esc(r.name)} · ${esc(r.enrollment)}</b><span>${esc(whatOf(r))} · <b>₹${r.amount}</b> · UTR <code>${esc(r.utr)}</code> · ${esc(when(r.created_at))}</span>${r.status === 'pending'
          ? `<span class="upiact"><button class="btn sm" data-act="upiOk" data-id="${esc(r.id)}">Approve</button><button class="btn alt sm" data-act="upiNo" data-id="${esc(r.id)}">Reject</button></span>`
          : `<i>${r.status === 'approved' ? 'Approved' : 'Rejected'}${r.decided_by ? ' by ' + esc(r.decided_by) : ''}</i>`}</li>`).join('')}</ul>` : '<p>No payments yet.</p>'}
        <div class="row"><button class="btn alt sm" data-act="upiRefresh">Refresh</button></div></div>`;
    }
    el.innerHTML = h;
  } catch (e) { console.warn('Could not load UPI payments', e); el.innerHTML = ''; }
  finally { upiBusy = false; }
}
async function decide(b, approve) {
  const li = b.closest('li'), txt = li?.querySelector('span')?.textContent || '';
  if (!confirm(approve ? `Approve this payment and unlock the pass?\n\n${txt}\n\nOnly approve once the money shows in your UPI app.` : `Reject this payment? No pass will be unlocked.\n\n${txt}`)) return;
  b.disabled = true;
  try { await backend.upiDecide(b.dataset.id, approve); toast(approve ? 'Approved: the pass is unlocked for that student.' : 'Payment rejected.'); }
  catch (e) { toast(e?.message || 'Could not update that payment.'); }
  loadUpi();
}

views.trainee = renderTrainee;

// Save a new look, recolour Nuto, and redraw this tab (the trainee card shows the new sprite).
function setLook(next) {
  U().nuto = next; save(); applyLook(next); renderTrainee(); Guide.wave();
}
export const actions = {
  upiRefresh() { loadUpi(); },
  upiOk(b) { decide(b, true); },
  upiNo(b) { decide(b, false); },
  look(b) { const l = currentLook(); if (l[b.dataset.k] === b.dataset.v) return; setLook({ ...l, [b.dataset.k]: b.dataset.v }); },
  lookGlasses(b) { setLook({ ...currentLook(), glasses: b.checked }); },
  lookReset() { const { name } = currentLook(); setLook({ ...DEFAULT_LOOK, ...(name ? { name } : {}) }); toast(`${nutoName()} is back to the classic look`); },
  lookName(b, e) {
    e?.preventDefault();   // the form's Enter key clicks this button; don't reload the page
    const raw = $('nutoNameIn').value, n = cleanName(raw), l = currentLook();
    if (raw.trim() && !n) { toast('Use letters or numbers for the name'); return; }
    if ((n || DEFAULT_NAME) === nutoName()) return;
    const next = { ...l }; if (n && n !== DEFAULT_NAME) next.name = n; else delete next.name;
    setLook(next); renderChat(); toast(`Your guide is now called ${nutoName()}`);
  },
  setCourse(b) {
    const id = b.dataset.course; if (id === currentCourse() || !isLive(id)) return;
    try { localStorage.setItem('nk:course', id); } catch (e) { }
    if (switchCourse(id)) toast(`Switched to ${courseName(id)}`);
    renderTrainee(); emit('me');
  },
};
