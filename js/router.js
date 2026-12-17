// Tab routing (#map, #planner, …). Views register their render functions in `views`.
import { S } from './state.js';
import { TABS } from './content/index.js';

export const views = {};

export function route(t) {
  if (!S.me) return;
  if (!TABS.includes(t)) t = 'map';
  if (t !== S.route && t !== 'map') S.LV = null;
  S.route = t;
  if (location.hash.slice(1) !== t) location.hash = t;
  document.querySelectorAll('.tab').forEach(b => b.setAttribute('aria-current', b.dataset.tab === t ? 'page' : 'false'));
  const v = t === 'map' && S.LV ? 'level' : t;
  document.querySelectorAll('main > .view').forEach(s => { s.hidden = s.id !== 'v-' + v; });
  views[v]?.();
  scrollTo({ top: 0 });
}
