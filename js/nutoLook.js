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
  } },
};
export const DEFAULT_LOOK = { outfit: 'red', trim: 'gold', skin: 'light', hair: 'brown', glasses: true };

// The trainee's saved look, with unknown values replaced by the defaults.
export function currentLook() {
  const saved = S.user?.nuto || {}, l = { ...DEFAULT_LOOK };
  for (const k of Object.keys(LOOK_OPTIONS)) if (LOOK_OPTIONS[k].items[saved[k]]) l[k] = saved[k];
  if (typeof saved.glasses === 'boolean') l.glasses = saved.glasses;
  return l;
}

// A colour to show on a swatch button.
export const swatch = (k, v) => { const o = LOOK_OPTIONS[k].items[v]; return hex(o.hood ?? o.gold ?? o.skin ?? o.hair); };

// Recolour the 3D guide and redraw the sprite. Call after login and after every change.
export function applyLook(l = currentLook()) {
  const c = Object.assign({}, ...Object.keys(LOOK_OPTIONS).map(k => { const { name, ...cols } = LOOK_OPTIONS[k].items[l[k]]; return cols; }));
  Guide.setLook({ colors: c, glasses: l.glasses });
  // sprite palette letters: B beanie, b cuff, P/p hoodie, w/Y trim, S skin, H hair, F glasses
  IMG.nuto = nutoImg({ B: hex(c.bean), b: hex(c.bean2), P: hex(c.hood), p: hex(c.hood2), w: hex(c.gold), Y: hex(c.gold), S: hex(c.skin), H: hex(c.hair), ...(l.glasses ? {} : { F: hex(c.skin) }) });
  const im = document.getElementById('guide2d'); if (im && !im.hidden) im.src = IMG.nuto;
}
