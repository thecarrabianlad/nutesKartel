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

export function flipHTML(front, back, on, label) {
  return `<button class="flip${on ? ' on' : ''}" data-act="flip" aria-label="Flashcard. Tap to flip."><span class="c"><span class="face front"><small>${esc(label)}</small><b>${esc(front)}</b><em>Tap to flip</em></span><span class="face back"><small>Answer</small><b>${esc(back)}</b></span></span></button>`;
}

export const hp = v => `<span class="hp"><i style="width:${Math.max(0, v)}%;background:${v > 50 ? 'var(--good)' : v > 20 ? 'var(--gold)' : 'var(--bad)'}"></i></span>`;

export function renderMe() {
  if (!S.me) return;
  const u = U(), x = u.xp % 120;
  $('meChip').innerHTML = `<span class="nm">${esc(first())}</span>${S.me.free ? '<span class="lv free">FREE</span>' : ''}<span class="lv">Lv ${lvlOf(u.xp)}</span><span class="xp" title="${x} of 120 XP to the next level"><i style="width:${x / 120 * 100}%"></i></span><span class="stk" title="Day streak"><img src="${IMG.flame}" alt="Streak">${streakNow()}</span>`;
}
