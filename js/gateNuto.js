// The Nuto on the login screen is a little mini game: tap him to knock his HP down. At 0 HP his
// beanie flies off and he powers up (golden spiky hair + aura). Original pixel art, built from the
// same 16×20 sprite as the rest of the app (js/sprites.js).
import { $, RM } from './utils.js';
import { spr, NUTO, NPAL } from './sprites.js';

const CAP_ROWS = 6;   // rows 0–5 of the sprite are the beanie
const blank = r => '.'.repeat(r.length);
// what is under the beanie: the top of his hair
const HAIR = ['................', '................', '................', '...oHHHHHHHHo...', '..oHHHHHHHHHHo..', '..oHHHHHHHHHHo..'];
// powered-up hair: tall golden spikes (G gold, g highlight)
const SPIKES = ['..o..o.oo.o..o..', '.oGooGoGGoGooGo.', '.oGGGGGGGGGGGGo.', 'oGGGgGGGGGGgGGGo', '.oGGGGGGGGGGGGo.', '..oGGGGGGGGGGo..'];
const POWER_PAL = { G: '#ffd23f', g: '#fff6c2', H: '#ffd23f', E: '#169c8f' };

const img = (rows, pal = {}) => spr(rows, { ...NPAL, ...pal }).toDataURL();
const MAX = 100;
const OUCH = ['Ow!', 'Hey!', 'Ouch!', 'Rude!', 'Go study instead!', 'My beanie!', 'Not the glasses!', 'I bruise easily!', 'That tickles… a bit.'];

export function initGateNuto() {
  const btn = $('gateHit'), wrap = $('gateGuide'), body = $('gateNuto'), cap = $('gateCap'), bar = $('gateHpBar'), msg = $('gateMsg');
  if (!btn) return;
  body.src = img(NUTO.map((r, i) => i < CAP_ROWS ? HAIR[i] : r));
  cap.src = img(NUTO.map((r, i) => i < CAP_ROWS ? r : blank(r)));
  const powered = img(NUTO.map((r, i) => i < CAP_ROWS ? SPIKES[i] : r), POWER_PAL);

  let hp = MAX, state = 'normal', last = '';
  const say = t => { msg.textContent = t; };
  const setHp = v => {
    hp = Math.max(0, v);
    bar.style.width = (hp / MAX * 100) + '%';
    wrap.dataset.hp = hp > 50 ? 'hi' : hp > 20 ? 'mid' : 'low';
    btn.setAttribute('aria-label', `Poke Nuto (HP ${hp} of ${MAX})`);
  };
  const restart = (el, cls) => { el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); };
  const popup = (text, kind = '') => {
    const p = document.createElement('span');
    p.className = 'dmg ' + kind; p.textContent = text;
    p.style.setProperty('--dx', (Math.random() * 50 - 25).toFixed(0) + 'px');
    wrap.append(p); setTimeout(() => p.remove(), 900);
  };
  const wait = ms => new Promise(r => setTimeout(r, RM ? 0 : ms));

  async function powerUp() {
    state = 'busy'; say('…okay. Now you’ve done it.');
    wrap.classList.add('ko'); await wait(650);
    cap.classList.add('fall'); say('');                       // beanie flies off
    await wait(700);
    wrap.classList.remove('ko'); wrap.classList.add('charge'); say('Hnnnngh…');
    await wait(1300);
    const flash = document.createElement('div'); flash.className = 'pflash'; document.body.append(flash); setTimeout(() => flash.remove(), 800);
    body.src = powered; cap.hidden = true;
    wrap.classList.remove('charge'); wrap.classList.add('power');
    setHp(MAX); wrap.dataset.hp = 'max';
    say('POWER UP! Nuto is fired up. Log in and let’s study!');
    btn.setAttribute('aria-label', 'Nuto, powered up');
    state = 'power';
  }

  btn.addEventListener('click', () => {
    if (state === 'busy') return;
    if (state === 'power') { popup('BLOCKED', 'blk'); restart(wrap, 'pulse'); return; }
    const crit = Math.random() < .15, dmg = Math.round((9 + Math.random() * 7) * (crit ? 2 : 1));
    popup('-' + dmg, crit ? 'crit' : '');
    restart(wrap, 'hit');
    setHp(hp - dmg);
    if (hp <= 0) { powerUp(); return; }
    let line; do line = OUCH[Math.floor(Math.random() * OUCH.length)]; while (line === last); last = line;
    say(crit ? 'CRITICAL HIT! ' + line : line);
  });
  setHp(MAX);
}
