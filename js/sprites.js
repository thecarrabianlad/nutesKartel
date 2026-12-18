// Original pixel sprites, drawn from character maps. One letter = one pixel colour.
import { SUBJECTS } from './content/index.js';

export const NUTO = ["......oooo......", ".....oWWWWo.....", "....ooBBBBoo....", "...oWWWWWWWWo...", "..oBBBBBBBBBBo..", "..obbbbbbbbbbo..", "..oHHSSSSSSHHo..", "..oHSSSSSSSSHo..", "..oSFEFSSFEFSo..", "..oSSSSSSSSSSo..", "...oSSSmmSSSo...", "....ooSSSSoo....", "...oPPPwwPPPo...", "..oPYPPwwPPPPo..", "..oSoYYYYYYYYo..", "..ooopppppoYYo..", "....oLLLLLLoo...", "....oLLooLLo....", "....oKKooKKo....", "....ooo..ooo...."];
export const NPAL = { o: '#2b2235', W: '#fff5e6', B: '#e23b3b', b: '#a81f2c', H: '#3b2420', S: '#f7d2ad', F: '#6c7bb5', E: '#1b1830', m: '#b0485a', P: '#d0343c', p: '#8e1c27', w: '#f2b544', Y: '#f2b544', L: '#2c2f3d', K: '#faf7f2' };
const GOLEM = ["....oooooooo....", "...oCCCCCCCCo...", "..oCCcCCCCcCCo..", "..oCWWoCCoWWCo..", "..oCWeoCCoeWCo..", "..oCCCCCCCCCCo..", "..oCCooooooCCo..", "..oCCCCCCCCCCo..", "oooCCCCCCCCCCooo", "oCCoCCCCCCCCoCCo", "oCCoCcCCCCcCoCCo", "ooooCCCCCCCCoooo", "...oCCCooCCCo...", "...oCCo..oCCo...", "...oooo..oooo...", "................"];
export const TREE = ["......gggg......", "....gGGGGGGg....", "...gGGHHGGGGg...", "..gGGHHHGGGGGg..", "..gGGHHGGGGGGg..", ".gGGGGGGGGHGGGg.", ".gGGGGGGGHHHGGg.", ".gGHGGGGGGHGGGg.", ".gGHHGGGGGGGGGg.", "..gGGGGGGGGGGg..", "..ggGGGGGGGGgg..", "...gggGGGGggg...", ".....gggggg.....", "......tTTt......", "......tTTt......", ".....ttTTtt....."];
export const TREE_PAL = { g: '#1f5a3a', G: '#3d9a5a', H: '#7fd07a', t: '#5a3a22', T: '#8a5a32' };
export const FLOWER = ["................", "................", "...rr...........", "..rOOr..........", "..rOyr....rr....", "...rr....rOOr...", "...g.....rOyr...", "..g.g.....rr....", "..........g.....", ".........g.g....", "................", "................", "................", "................", "................", "................"];
export const FLOWER_PAL = { r: '#c2412f', O: '#ff7b54', y: '#ffd84a', g: '#2f7a4a' };
const FLAME = ["...o....", "..ooo...", "..oyo.o.", ".ooyooo.", ".oyyyoo.", ".oyyyyo.", "..oyyo..", "........"];
const LOCK = ["..oooo..", ".o....o.", ".o....o.", "oooooooo", "oyyyyyyo", "oyyooyyo", "oyyyyyyo", "oooooooo"];
const BADGE = ["..oooooo..", ".oCCCCCCo.", "oCCwCCCCCo", "oCwCCCCCCo", "oCCCCCCCCo", "oCCCCCCCCo", ".oCCCCCCo.", "..oCCCCo..", "...oCCo...", "....oo...."];

export function spr(rows, pal) {
  const c = document.createElement('canvas'); c.width = rows[0].length; c.height = rows.length;
  const x = c.getContext('2d');
  rows.forEach((r, j) => { for (let i = 0; i < r.length; i++) { const col = pal[r[i]]; if (col) { x.fillStyle = col; x.fillRect(i, j, 1, 1); } } });
  return c;
}
function shade(hex, f) { const n = parseInt(hex.slice(1), 16); const ch = v => Math.min(255, Math.round(v * f)); return '#' + ((1 << 24) | (ch(n >> 16) << 16) | (ch(n >> 8 & 255) << 8) | ch(n & 255)).toString(16).slice(1); }

// Image data-URLs used across the app (filled by makeImgs at boot)
export const IMG = { golem: {}, badge: {} };
// Nuto's pixel sprite; over = palette colours to change (from the trainee's chosen look).
export const nutoImg = (over = {}) => spr(NUTO, { ...NPAL, ...over }).toDataURL();

export function makeImgs() {
  IMG.nuto = nutoImg();
  IMG.flame = spr(FLAME, { o: '#ff6a2b', y: '#ffd84a' }).toDataURL();
  IMG.lock = spr(LOCK, { o: '#231d2e', y: '#d5dbe3' }).toDataURL();
  makeSubjectImgs();
}
// Golems and badges are coloured per subject, so they are drawn again whenever the content loads.
export function makeSubjectImgs() {
  SUBJECTS.forEach(s => {
    IMG.golem[s.id] = spr(GOLEM, { o: '#231d2e', C: s.color, c: shade(s.color, .72), W: '#ffffff', e: '#231d2e' }).toDataURL();
    IMG.badge[s.id] = spr(BADGE, { o: '#231d2e', C: s.color, w: '#ffffff' }).toDataURL();
    IMG.badge[s.id + '_off'] = spr(BADGE, { o: '#5b6270', C: '#a7afbd', w: '#ccd2db' }).toDataURL();
  });
}
