// What the signed-in trainee can open: everything with a Trainee Pass, otherwise the free plan
// (the first CONFIG.FREE_LEVELS_PER_MODULE levels of every module, no bosses, no formula vault).
// Note: the notes ship with the page, so this is a product gate, not a security boundary.
import { CONFIG } from './config.js';
import { S, emit } from './state.js';

export const FREE_N = CONFIG.FREE_LEVELS_PER_MODULE;
export const hasPass = () => !!S.me && !S.me.free;

// Topic i is free when it is among the first FREE_N levels of its module. The boss (i = N) never is.
export function freeTopic(s, i) {
  const t = s.topics[i]; if (!t) return false;
  let k = 0; for (let j = i - 1; j >= 0 && s.topics[j].mod === t.mod; j--) k++;
  return k < FREE_N;
}
export const inPlan = (s, i) => hasPass() || freeTopic(s, i);
export const openTopics = s => s.topics.filter((t, i) => inPlan(s, i));

export const FREE_LINE = `First ${FREE_N} levels of every module`;
export const PASS_LINE = `₹${CONFIG.PASS_PRICE_RUPEES} for ${CONFIG.PASS_MONTHS} months`;

// Ask to upgrade (auth.js shows the pay screen).
export const upgrade = why => emit('upgrade', why);
