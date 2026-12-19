// Flashcard decks: every topic's cards, subject by subject.
import { $, esc, shuffle } from '../utils.js';
import { S, U, save, gain, toast } from '../state.js';
import { SUBJECTS, SUB } from '../content/index.js';
import { flipHTML } from '../ui.js';
import { views } from '../router.js';
import { openTopics, hasSubject, PASS_LINE } from '../access.js';

const CD = S.cards;
function deck() {
  const s = SUB[CD.sid];
  let d = openTopics(s).flatMap(t => t.cards.map((c, k) => ({ f: c[0], b: c[1], topic: t.title, key: t.id + ':' + k })));
  if (CD.order) d = CD.order.map(i => d[i]).filter(Boolean);
  if (CD.only) d = d.filter(c => U().cards[c.key] !== 1);
  return d;
}

export function renderCards() {
  const u = U(), d = deck(), s = SUB[CD.sid], all = openTopics(s).flatMap(t => t.cards.map((c, k) => t.id + ':' + k)), known = all.filter(k => u.cards[k] === 1).length;
  if (CD.i >= d.length) CD.i = Math.max(0, d.length - 1);
  const c = d[CD.i];
  $('v-cards').innerHTML = `<div class="vhead"><h2>Flashcard decks</h2><p>Every topic's cards, subject by subject. Flip, then mark how well you knew it.${hasSubject(CD.sid) ? '' : ` Free plan: ${esc(s.name)} cards from the free levels. <button class="btn alt" data-act="upgrade" data-s="${CD.sid}">Unlock ${esc(s.name)} (${PASS_LINE.split(' per')[0]})</button>`}</p></div>
  <div class="chips">${SUBJECTS.map(x => `<button class="chipb${x.id === CD.sid ? ' on' : ''}" data-act="cdSub" data-s="${x.id}" style="--c:${x.color}">${esc(x.name)}</button>`).join('')}</div>
  <div class="box deck" style="--c:${s.color}"><div class="row"><p class="sub" style="margin:0">${known}/${all.length} mastered · ${d.length ? `card ${CD.i + 1} of ${d.length}` : 'no cards left'}</p><span class="grow"></span><label class="tog"><input type="checkbox" data-act="cdOnly" ${CD.only ? 'checked' : ''}>Still learning only</label><button class="btn alt" data-act="cdShuf">Shuffle</button></div>
  ${c ? flipHTML(c.f, c.b, CD.flip, c.topic, s.color) + `<div class="row cardrow"><button class="btn alt sq cardnav" data-act="cdPrev" aria-label="Previous card" ${CD.i ? '' : 'disabled'}>◀︎</button><button class="btn alt sq cardnav" data-act="cdNext" aria-label="Next card" ${CD.i < d.length - 1 ? '' : 'disabled'}>▶︎</button><span class="grow"></span><button class="btn alt" data-act="cdMark" data-v="0">Still learning</button><button class="btn" data-act="cdMark" data-v="1">Got it</button></div><p class="note">Keyboard: Space flips, arrow keys move.</p>` : `<p class="empty">Every card here is mastered. Untick “Still learning only” to review them all.</p>`}</div>`;
}

views.cards = renderCards;

export const actions = {
  cdSub(b) { Object.assign(CD, { sid: b.dataset.s, i: 0, flip: false, order: null }); renderCards(); },
  cdOnly(b) { Object.assign(CD, { only: b.checked, i: 0, flip: false }); renderCards(); },
  cdShuf() { const n = openTopics(SUB[CD.sid]).reduce((a, t) => a + t.cards.length, 0); Object.assign(CD, { order: shuffle([...Array(n).keys()]), i: 0, flip: false }); renderCards(); toast('Deck shuffled'); },
  cdPrev() { if (CD.i > 0) { CD.i--; CD.flip = false; renderCards(); } },
  cdNext() { if (CD.i < deck().length - 1) { CD.i++; CD.flip = false; renderCards(); } },
  cdMark(b) {
    const u = U(), d = deck(), c = d[CD.i]; if (!c) return;
    const v = +b.dataset.v;
    if (v === 1 && u.cards[c.key] !== 1) gain(2, 'card mastered');
    u.cards[c.key] = v; save(); CD.flip = false;
    if (!(CD.only && v === 1) && CD.i < d.length - 1) CD.i++;
    renderCards();
  },
};

// Keyboard shortcuts on the Flashcards tab
addEventListener('keydown', e => {
  if (!S.me || S.route !== 'cards' || /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName || '')) return;
  if (e.key === 'ArrowRight') actions.cdNext();
  else if (e.key === 'ArrowLeft') actions.cdPrev();
  else if (e.key === ' ' && !document.activeElement?.closest?.('button')) { e.preventDefault(); document.querySelector('#v-cards .flip')?.click(); }
});
