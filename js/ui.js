// Shared UI pieces: answer buttons, flashcard, HP bar, header chip.
import { $, esc } from './utils.js';
import { S, U, first, lvlOf, streakNow } from './state.js';
import { IMG } from './sprites.js';

// q = [question, options, answerIndex, why]
export function optsHTML(q, picked, act, extra = '') {
  return `<div class="opts">${q[1].map((o, i) => {
    let c = ''; if (picked != null) { if (i === q[2]) c = 'ok'; else if (i === picked) c = 'no'; }
    return `<button class="opt ${c}" data-act="${act}" data-i="${i}" ${extra} ${picked != null ? 'disabled' : ''}><span class="k">${'ABCD'[i]}</span><span>${esc(o)}</span></button>`;
  }).join('')}</div>`;
}

// A flashcard. color tints the card frame (the subject's colour). Opening it drops a capture ball
// that wobbles and bursts before the card turns over (main.js, action "flip").
// The card sits in a handheld scanner: a body in the subject's colour, a lens, status lights and a speaker.
const DEVICE = `<span class="dev" aria-hidden="true"><span class="dev-lens"></span><span class="dev-leds"><i></i><i></i></span><span class="dev-name">Trainer Scanner</span><span class="dev-pwr"></span><span class="dev-pills"><i></i><i></i></span><span class="dev-pad"></span><span class="dev-grille"></span><span class="dev-dpad"><i></i></span></span>`;
const BALL = `<span class="cball" aria-hidden="true"><span class="cb-top"></span><span class="cb-band"></span><span class="cb-btn"></span></span><span class="cburst" aria-hidden="true"></span>`;
export function flipHTML(front, back, on, label, color = '') {
  return `<button class="flip${on ? ' on' : ''}" data-act="flip" aria-label="Flashcard. Tap to flip."${color ? ` style="--c:${esc(color)}"` : ''}><span class="c"><span class="face front"><span class="fhead"><small>${esc(label)}</small><span class="fstar">★</span></span><b>${esc(front)}</b><em>Tap to open</em></span><span class="face back"><span class="fhead"><small>Answer</small><span class="fstar">✦</span></span><b>${esc(back)}</b><em>Tap to flip back</em></span></span>${DEVICE}${BALL}</button>`;
}

// Fit each flashcard's text inside its card: if a face's text is taller than the card (long answers on
// a phone), shrink that face's font step by step until it fits, so nothing is cut off or needs scrolling.
// Runs whenever a card appears or the window size changes.
export function fitCards(root = document) {
  root.querySelectorAll('.flip .face').forEach(face => {
    const b = face.querySelector(':scope > b'); if (!b) return;
    b.style.fontSize = '';
    let fs = parseFloat(getComputedStyle(b).fontSize) || 20;
    while (face.scrollHeight > face.clientHeight + 1 && fs > 11) { fs -= 1; b.style.fontSize = fs + 'px'; }
  });
}
let fitQueued = false;
const queueFit = () => { if (fitQueued) return; fitQueued = true; requestAnimationFrame(() => { fitQueued = false; fitCards(); }); };
new MutationObserver(muts => { if (muts.some(m => [...m.addedNodes].some(n => n.nodeType === 1 && (n.matches?.('.flip') || n.querySelector?.('.flip'))))) queueFit(); })
  .observe(document.documentElement, { childList: true, subtree: true });
addEventListener('resize', queueFit);
document.fonts?.ready.then(queueFit);

export const hp = v => `<span class="hp"><i style="width:${Math.max(0, v)}%;background:${v > 50 ? 'var(--good)' : v > 20 ? 'var(--gold)' : 'var(--bad)'}"></i></span>`;

export function renderMe() {
  if (!S.me) return;
  const u = U(), x = u.xp % 120;
  $('meChip').innerHTML = `<span class="nm">${esc(first())}</span>${S.me.free ? '<span class="lv free">FREE</span>' : ''}<span class="lv">Lv ${lvlOf(u.xp)}</span><span class="xp" title="${x} of 120 XP to the next level"><i style="width:${x / 120 * 100}%"></i></span><span class="stk" title="Day streak"><img src="${IMG.flame}" alt="Streak">${streakNow()}</span>`;
}
