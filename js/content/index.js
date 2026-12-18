// Course content store. Nothing is hardcoded here any more: the active backend loads the course
// (Supabase: rpc get_content, tables subjects/modules/topics/note_blocks/flashcards/questions;
// demo: assets/demo-content.json) and main.js hands it to setContent() after login.
// SUBJECTS and SUB are filled in place, so modules that imported them see the new content.
import { blocksPlain } from '../blocks.js';

export const SUBJECTS = [];
export const SUB = {};
export const TABS = ['map', 'planner', 'daily', 'battle', 'cards', 'trainee'];
export const subName = id => SUB[id]?.name || 'General';

let version = 0;
export const contentVersion = () => version;   // bumps on every load (lets caches reset)

// Topic shape after setContent:
//   { id, title, tag, mod, intro, blocks, cards:[[front,back]], quiz:[[q,[options],answer,why]],
//     nCards, nQuiz, locked? (from the server: notes/cards/quiz withheld), plain }
export function setContent(list) {
  (list || []).forEach(s => {
    s.topics ||= [];
    s.mods = s.mods && s.mods.length ? s.mods : null;
    s.vaultPlain = s.vault ? blocksPlain(s.vault) : '';
    s.topics.forEach(t => {
      t.mod = t.mod || 0; t.blocks ||= []; t.cards ||= []; t.quiz ||= [];
      t.nCards ??= t.cards.length; t.nQuiz ??= t.quiz.length;
      t.plain = blocksPlain(t.blocks);
    });
  });
  SUBJECTS.splice(0, SUBJECTS.length, ...(list || []));
  for (const k of Object.keys(SUB)) delete SUB[k];
  SUBJECTS.forEach(s => { SUB[s.id] = s; });
  version++;
}
