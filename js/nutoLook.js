// Nuto's look, chosen on the Trainee tab and saved with the trainee's progress (U().nuto),
// so it follows them to any device. Applies to the 3D guide and to the pixel sprite.
import { S } from './state.js';
import { IMG, nutoImg } from './sprites.js';
import { Guide } from './guide3d.js';

const hex = n => '#' + n.toString(16).padStart(6, '0');

// Each option: a label and its colours (3D palette keys). Order = order shown.
export const LOOK_OPTIONS = {
  outfit: { label: 'Outfit', items: {
    red:     { name: 'Red',     bean: 0xe23b3b, bean2: 0xa81f2c, hood: 0xd0343c, hood2: 0x8e1c27 },
    crimson: { name: 'Crimson', bean: 0xb0213a, bean2: 0x6e1022, hood: 0x9c1d33, hood2: 0x5e0d1d },
    orange:  { name: 'Orange',  bean: 0xf07a2a, bean2: 0xb8531a, hood: 0xe4692a, hood2: 0xa3461a },
    green:   { name: 'Green',   bean: 0x3fae6a, bean2: 0x24774a, hood: 0x34985c, hood2: 0x1f6440 },
    blue:    { name: 'Blue',    bean: 0x3c7be0, bean2: 0x2450a6, hood: 0x3468c8, hood2: 0x1f428c },
    purple:  { name: 'Purple',  bean: 0x8a5ad6, bean2: 0x5c3aa0, hood: 0x7a4cc4, hood2: 0x4f2f8c },
    pink:    { name: 'Pink',    bean: 0xf06a9a, bean2: 0xb83f6c, hood: 0xe25b8c, hood2: 0xa63a62 },
    black:   { name: 'Black',   bean: 0x3a3a46, bean2: 0x1e1e26, hood: 0x2e2e38, hood2: 0x18181f },
  } },
  trim: { label: 'Trim', items: {
    gold:   { name: 'Gold',   gold: 0xf2b544 },
    silver: { name: 'Silver', gold: 0xc9d1dc },
    mint:   { name: 'Mint',   gold: 0x6fdcb8 },
    sky:    { name: 'Sky',    gold: 0x7cc8f5 },
    cream:  { name: 'Cream',  gold: 0xfff1d6 },
  } },
  skin: { label: 'Skin', items: {
    fair:   { name: 'Fair',   skin: 0xfbe0c8, nose: 0xf0bf98 },
    light:  { name: 'Light',  skin: 0xf7d2ad, nose: 0xe9b384 },
    medium: { name: 'Medium', skin: 0xe0a878, nose: 0xc98c5c },
    tan:    { name: 'Tan',    skin: 0xc58a5c, nose: 0xa96f45 },
    deep:   { name: 'Deep',   skin: 0x8d5a3b, nose: 0x74462c },
  } },
  hair: { label: 'Hair', items: {
    brown:  { name: 'Brown',  hair: 0x3b2420 },
    black:  { name: 'Black',  hair: 0x17141c },
    auburn: { name: 'Auburn', hair: 0x8a3a1e },
    blonde: { name: 'Blonde', hair: 0xd8a645 },
    blue:   { name: 'Blue',   hair: 0x2f4fb8 },
    pink:   { name: 'Pink',   hair: 0xd9578f },
    silver: { name: 'Silver', hair: 0xc9cdd6 },
  } },
  pant: { label: 'Pants', items: {
    charcoal: { name: 'Charcoal', pant: 0x2c2f3d },
    denim:    { name: 'Denim',    pant: 0x3b5b8c },
    khaki:    { name: 'Khaki',    pant: 0xb8a06a },
    black:    { name: 'Black',    pant: 0x18181f },
    cream:    { name: 'Cream',    pant: 0xe8dcc0 },
  } },
  shoe: { label: 'Shoes', items: {
    white:  { name: 'White',  shoe: 0xfaf7f2 },
    black:  { name: 'Black',  shoe: 0x2a2a33 },
    red:    { name: 'Red',    shoe: 0xe23b3b },
    yellow: { name: 'Yellow', shoe: 0xf2c744 },
    blue:   { name: 'Blue',   shoe: 0x3c7be0 },
  } },
  frame: { label: 'Glasses frame', items: {
    dark:  { name: 'Dark',  frame: 0x231d2e },
    red:   { name: 'Red',   frame: 0xc8283a },
    gold:  { name: 'Gold',  frame: 0xd9a03a },
    blue:  { name: 'Blue',  frame: 0x2f6fd0 },
    white: { name: 'White', frame: 0xf4f1ea },
  } },
};

// Shape options (shown as text buttons): what Nuto wears on his head, extras, and what he holds.
export const STYLE_OPTIONS = {
  hat:   { label: 'Hat',    items: { beanie: 'Beanie', cap: 'Cap', none: 'No hat' } },
  extra: { label: 'Extra',  items: { none: 'None', scarf: 'Scarf', headphones: 'Headphones' } },
  hold:  { label: 'Holding', items: { book: 'Notebook', mug: 'Coffee mug', none: 'Nothing' } },
};
export const DEFAULT_LOOK = { outfit: 'red', trim: 'gold', skin: 'light', hair: 'brown', pant: 'charcoal', shoe: 'white', frame: 'dark', hat: 'beanie', extra: 'none', hold: 'book', glasses: true };

// Nuto's name: the trainee can rename their guide. Letters, numbers, spaces, . ' - only; 16 characters at most.
export const DEFAULT_NAME = 'Nuto', NAME_MAX = 16;
export const cleanName = s => String(s || '').replace(/[\p{C}\u202A-\u202E\u2066-\u2069]/gu, '').replace(/[^\p{L}\p{N} .'\-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, NAME_MAX);
export const nutoName = () => cleanName(S.user?.nuto?.name) || DEFAULT_NAME;

// The trainee's saved look, with unknown values replaced by the defaults.
export function currentLook() {
  const saved = S.user?.nuto || {}, l = { ...DEFAULT_LOOK };
  for (const k of Object.keys(LOOK_OPTIONS)) if (LOOK_OPTIONS[k].items[saved[k]]) l[k] = saved[k];
  for (const k of Object.keys(STYLE_OPTIONS)) if (STYLE_OPTIONS[k].items[saved[k]]) l[k] = saved[k];
  if (typeof saved.glasses === 'boolean') l.glasses = saved.glasses;
  if (cleanName(saved.name)) l.name = cleanName(saved.name);
  return l;
}

// A colour to show on a swatch button.
export const swatch = (k, v) => { const { name, ...cols } = LOOK_OPTIONS[k].items[v]; return hex(cols.hood ?? Object.values(cols)[0]); };

// Recolour the 3D guide and redraw the sprite. Call after login and after every change.
export function applyLook(l = currentLook()) {
  const c = Object.assign({}, ...Object.keys(LOOK_OPTIONS).map(k => { const { name, ...cols } = LOOK_OPTIONS[k].items[l[k]]; return cols; }));
  Guide.setLook({ colors: c, glasses: l.glasses, style: { hat: l.hat, extra: l.extra, hold: l.hold } });
  // sprite palette letters: W/B/b beanie, P/p hoodie, w/Y trim, S skin, H hair, F glasses, L pants, K shoes
  const hat = l.hat === 'none' ? { W: hex(c.hair), B: hex(c.hair), b: hex(c.hair) } : l.hat === 'cap' ? { W: hex(c.bean) } : {};
  IMG.nuto = nutoImg({ B: hex(c.bean), b: hex(c.bean2), P: hex(c.hood), p: hex(c.hood2), w: hex(c.gold), Y: hex(c.gold), S: hex(c.skin), H: hex(c.hair), L: hex(c.pant), K: hex(c.shoe), F: hex(c.frame), ...hat, ...(l.glasses ? {} : { F: hex(c.skin) }) });
  const im = document.getElementById('guide2d'); if (im && !im.hidden) im.src = IMG.nuto;
  applyName();
}

// Show the guide's name in the chat dock (name tag, chat header, message box).
export function applyName() {
  const n = nutoName(), set = (id, f) => { const el = document.getElementById(id); if (el) f(el); };
  set('gwin', el => { el.setAttribute('aria-label', `${n}, your 3D guide. Open chat`); const t = el.querySelector('.nm'); if (t) t.textContent = n.toUpperCase(); });
  set('dock', el => el.setAttribute('aria-label', `${n} chat guide`));
  set('talkName', el => { el.textContent = n; });
  set('chatIn', el => { el.placeholder = `Ask ${n} anything…`; el.setAttribute('aria-label', `Message ${n}`); });
}
