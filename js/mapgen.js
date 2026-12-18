// Procedural pixel overworld: grass, sand path joining the level nodes, ponds, trees, flowers.
import { rng } from './utils.js';
import { spr, TREE, TREE_PAL, FLOWER, FLOWER_PAL } from './sprites.js';
import { SUBJECTS } from './content/index.js';

const TS = 16; // tile size in pixels
// Hand-made layouts for 5-node regions (4 levels + boss), one per subject slot.
export const PAT = [[[1, 8], [5, 3], [9, 7], [13, 2], [16, 7]], [[1, 2], [5, 7], [9, 2], [13, 7], [16, 3]], [[2, 8], [4, 3], [9, 5], [13, 8], [16, 2]], [[1, 5], [5, 1], [9, 8], [12, 3], [16, 7]], [[2, 2], [6, 8], [9, 3], [14, 6], [16, 1]], [[1, 7], [6, 7], [8, 2], [13, 4], [16, 8]]];
const hx = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const G1 = hx('#63c08f'), G2 = hx('#4fae7d'), G3 = hx('#7fd3a3'), S1 = hx('#ebd690'), S2 = hx('#d6bd6c'), S3 = hx('#f6e7ae'), SE = hx('#c7ab62'), W1 = hx('#5aa9e6'), W2 = hx('#8fcaf3'), WE = hx('#33404f'), WS = hx('#a8dcf8');

// Node positions for n nodes: hand layout for 5, a winding "snake" (4 per row) for more.
function layout(n, si) {
  if (n === 5) return { P: PAT[si % PAT.length], W: 20, H: 12 };
  const r = rng(si * 131 + 7), xs = [1, 6, 11, 16], P = [];
  for (let k = 0; k < n; k++) { const row = k >> 2, c = row % 2 ? 3 - (k & 3) : (k & 3); P.push([xs[c] + (r() < .5 ? 0 : 1), 1 + row * 4 + (r() < .5 ? 0 : 1)]); }
  return { P, W: 20, H: Math.ceil(n / 4) * 4 + 2 };
}

const MAPS = {};
export const clearMaps = () => { for (const k of Object.keys(MAPS)) delete MAPS[k]; };
export function buildMap(si) {
  if (MAPS[si]) return MAPS[si];
  const L = layout(SUBJECTS[si].topics.length + 1, si);
  return MAPS[si] = genMap(L.P, L.W, L.H, si * 977 + 31);
}

export function genMap(P, MW, MH, seed) {
  const g = Array.from({ length: MH }, () => Array(MW).fill(0)); // 0 grass 1 path 2 water 3 tree 4 flower
  const sp = (x, y) => { if (x >= 0 && y >= 0 && x < MW && y < MH) g[y][x] = 1; };
  P.forEach(([x, y], i) => {
    sp(x, y); sp(x + 1, y); sp(x, y + 1); sp(x + 1, y + 1);
    const n = P[i + 1]; if (!n) return; const [x2, y2] = n;
    for (let a = Math.min(x, x2); a <= Math.max(x, x2) + 1; a++) { sp(a, y); sp(a, y + 1); }
    for (let b = Math.min(y, y2); b <= Math.max(y, y2) + 1; b++) { sp(x2, b); sp(x2 + 1, b); }
  });
  const r = rng(seed);
  const clear = (x, y) => { for (let j = y - 1; j <= y + 1; j++) for (let i = x - 1; i <= x + 1; i++) { if (i < 0 || j < 0 || i >= MW || j >= MH) continue; if (g[j][i]) return false; } return true; };
  for (let k = 0, n = 0, want = Math.max(2, Math.round(MH / 6)); k < 120 && n < want; k++) {
    const w = 3 + (r() * 3 | 0), h = 2 + (r() * 2 | 0), x = r() * (MW - w) | 0, y = r() * (MH - h) | 0; let ok = true;
    for (let j = y; j < y + h && ok; j++) for (let i = x; i < x + w && ok; i++) if (!clear(i, j)) ok = false;
    if (ok) { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) g[j][i] = 2; n++; }
  }
  const near = (x, y) => P.some(([a, b]) => x >= a - 1 && x <= a + 2 && y >= b - 1 && y <= b + 2);
  for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) {
    if (g[y][x] || near(x, y)) continue;
    const e = x === 0 || y === 0 || x === MW - 1 || y === MH - 1, v = r();
    if ((e && v < .6) || v < .1) g[y][x] = 3; else if (v < .19) g[y][x] = 4;
  }
  const W = MW * TS, H = MH * TS, c = document.createElement('canvas'); c.width = W; c.height = H;
  const ctx = c.getContext('2d'), im = ctx.createImageData(W, H), d = im.data;
  const at = (x, y) => (x < 0 || y < 0 || x >= MW || y >= MH) ? -1 : g[y][x];
  const isW = (x, y) => at(x, y) === 2, isP = (x, y) => at(x, y) === 1;
  for (let ty = 0; ty < MH; ty++) for (let tx = 0; tx < MW; tx++) {
    const t = g[ty][tx], T = !isW(tx, ty - 1), B = !isW(tx, ty + 1), L = !isW(tx - 1, ty), R = !isW(tx + 1, ty);
    for (let j = 0; j < TS; j++) for (let i = 0; i < TS; i++) {
      const X = tx * TS + i, Y = ty * TS + j;
      let col = ((X + Y * 2) % 9 === 0 && Y % 4 < 2) ? G2 : ((X * 7 + Y * 3) % 29 === 0 ? G3 : G1);
      if (t === 1) {
        col = (X * 7 + Y * 13) % 11 === 0 ? S2 : (X * 5 + Y * 3) % 17 === 0 ? S3 : S1;
        if ((j === 0 && !isP(tx, ty - 1) && ty > 0) || (j === 15 && !isP(tx, ty + 1) && ty < MH - 1) || (i === 0 && !isP(tx - 1, ty) && tx > 0) || (i === 15 && !isP(tx + 1, ty) && tx < MW - 1)) col = SE;
      } else if (t === 2) {
        col = (Y % 6 === 2 && (X + Y) % 10 < 4) ? W2 : W1;
        if ((T && j === 1) || (B && j === 14) || (L && i === 1) || (R && i === 14)) col = WS;
        if ((T && j === 0) || (B && j === 15) || (L && i === 0) || (R && i === 15)) col = WE;
        const cr = (a, b, p, q) => { if (a && b) { if (p + q < 2) col = G1; else if (p + q === 2) col = WE; } };
        cr(T, L, i, j); cr(T, R, 15 - i, j); cr(B, L, i, 15 - j); cr(B, R, 15 - i, 15 - j);
      }
      const o = (Y * W + X) * 4; d[o] = col[0]; d[o + 1] = col[1]; d[o + 2] = col[2]; d[o + 3] = 255;
    }
  }
  ctx.putImageData(im, 0, 0);
  const tree = spr(TREE, TREE_PAL), fl = spr(FLOWER, FLOWER_PAL);
  for (let ty = 0; ty < MH; ty++) for (let tx = 0; tx < MW; tx++) {
    if (g[ty][tx] === 3) ctx.drawImage(tree, tx * TS, ty * TS); else if (g[ty][tx] === 4) ctx.drawImage(fl, tx * TS, ty * TS);
  }
  return { url: c.toDataURL(), P, W: MW, H: MH };
}
