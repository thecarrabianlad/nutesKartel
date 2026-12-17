// All course content. To add a subject's real notes, create a file like physics.js and swap it in here.
import { PHYSICS } from './physics.js';
import { SAMPLE_SUBJECTS } from './samples.js';

export const SUBJECTS = [PHYSICS, ...SAMPLE_SUBJECTS];

// Normalise: every topic gets a module index and a plain-text version (used by search and Nuto).
SUBJECTS.forEach(s => s.topics.forEach(t => {
  t.mod = t.mod || 0;
  if (!t.plain) t.plain = [t.intro, ...(t.pts || []), t.ex || ''].join(' ');
}));

export const SUB = Object.fromEntries(SUBJECTS.map(s => [s.id, s]));
export const TABS = ['map', 'planner', 'daily', 'battle', 'cards', 'trainee'];
export const subName = id => SUB[id]?.name || 'General';
