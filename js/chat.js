// Nuto's brain + the chat dock at the bottom of every tab.
// Answers come from, in order: app commands handled here (plan my week, open a tab, what next, daily
// hint), the doubt-solver edge function (Supabase, Gemini; the key stays on the server), Claude inside a
// claude.ai artifact preview (window.claude "sample"), or built-in offline answers.
import { $, esc, dk, today } from './utils.js';
import { CONFIG } from './config.js';
import { S, U, first, lvlOf, streakNow, toast } from './state.js';
import { SUBJECTS, SUB, SOON, TABS, contentVersion, currentCourse, courseName } from './content/index.js';
import { route } from './router.js';
import { backend } from './backend/index.js';
import { nutoName } from './nutoLook.js';
import { Guide } from './guide3d.js';
import { openLevel } from './views/map.js';
import { startBattle } from './views/battle.js';
import { autoPlan, addQuest, renderPlanner } from './views/planner.js';
import { dailyQs } from './views/daily.js';
import { inPlan, hasSubject, FREE_LINE, PASS_LINE, PASS_LEN } from './access.js';

const CHIPS = ['What should I study next?', "Hint for today's daily questions", 'Plan my week', 'How does the one-device pass work?', 'Explain Gauss’s law simply'];

// ---------- what Nuto knows ----------
const BRIEF = () => `You are ${nutoName()}${nutoName() === 'Nuto' ? '' : ' (the trainee renamed you; you used to be called Nuto)'}, the friendly guide who lives in the chat bar at the bottom of every tab of "Nutes Kartel", a study web app for B.Tech students styled like a retro handheld RPG. The students are called trainees. You know the whole app and every note, flashcard and quiz in it (below).

Reply rules:
- Plain text only: no markdown headings, bold, tables or asterisks. Short paragraphs, or lines starting with "- ".
- Under 110 words, unless the trainee asks you to explain or teach something; then up to 220 words. Teach from the notes first, step by step, with one small example.
- A little game flavour (levels, XP, badges, gym leaders) is welcome, but clarity comes first. Use the trainee's first name now and then.
- For daily questions the trainee hasn't answered, or when they are mid-quiz or mid-battle, give a hint and never the answer.
- If a question goes beyond the notes, answer from general knowledge and say it goes beyond the current notes.
- You can't see or change payments, passes or devices. For pass or payment trouble, tell them to contact the Nutes Kartel team.
- Use your tools when the trainee asks you to take them somewhere, open a level, start a battle, add a quest or plan their week. Only add quests they asked for. Never invent features that aren't listed here.

APP GUIDE
- Access: anyone can sign up free. The free plan opens the ${FREE_LINE.toLowerCase()} (no gym leader matches, no formula vault); battles, daily questions and flashcards use the free levels. A Subject pass (₹${CONFIG.PASS_PRICE_RUPEES} for ${PASS_LEN}) unlocks every level, the gym leader, every flashcard and the formula vault of that one subject; a Course pass (₹${CONFIG.COURSE_PASS_PRICE_RUPEES} for ${PASS_LEN}) does the same for every subject in their course. Buy or extend either from the "Unlock" buttons on a subject's World map page or the Trainee tab. You (Nuto, the AI tutor) are free for every signed-in trainee, with or without a pass. Anyone can switch on Easy mode for free (top of the World map, or the Trainee tab): every level they have access to opens at once instead of unlocking in order. Free subjects open their free levels; the other levels and the gym leader still need that subject's pass. Trainees log in with their college enrollment number; a one-time code is emailed to their college address (enrollment number @bennett.edu.in), so only the owner of that inbox can use the enrollment. Subject passes belong to one enrollment number. One device at a time: logging in on a new device signs the old one out.
- World map tab: each subject is a region and each topic is a level on a path. A level goes: read the notes, then a flashcard checkpoint (that topic's cards), then a 3-question level quiz. Score 2 or 3 to clear; stars = correct answers. Levels unlock in order within each module, and the first level of every module is open from the start. Once every level in a region is cleared, its gym leader unlocks (a 10-question badge match for subjects with full course notes, 6 for the others); beat them to earn the region badge.
${SUBJECTS.map(s => `- ${s.name}${s.sample ? ' has short sample notes for now' : ' has the real course notes'}${s.mods ? ': ' + s.mods.map((m, k) => `Module ${k + 1} ${m.name} (levels ${s.topics.findIndex(t => t.mod === k) + 1}-${s.topics.length - [...s.topics].reverse().findIndex(t => t.mod === k)})`).join(' and ') : ''}${s.hasVault ? `, plus a Formula vault button on the ${s.name} map for last-minute revision` : ''}.`).join('\n')}
- Flashcards tab: a deck per subject with every topic's cards. Tap or Space to flip, arrow keys to move, mark Got it or Still learning, filter to Still learning, shuffle.
- Daily tab: 3 random questions a day from different subjects, the same set all day, new at midnight. +15 XP when right, +3 for trying. Answer all 3 on consecutive days to grow the streak.
- Gym Battle tab: practice battles against each subject's gym leader any time, 5 or 10 questions. Right answers damage the leader, wrong answers cost 25 HP; knock it out (about 60% right) to win. +8 XP per right answer, +30 for a win, +50 for a badge match win.
- Daily planner tab (course planner): add quests (study, assignment or exam) with a subject and date, browse the week strip, tick quests off (+5 XP). Auto-plan fills the next 7 days with the next uncleared levels and gym leaders, 2 a day across subjects. Shows the next exam countdown and progress per subject.
- Trainee tab: name, enrollment, college email, pass and device status, stats, badges, log out.
- XP: notes read +10, flashcard checkpoint +5, first clear +20 plus +10 per star, mastered card +2. Trainee level rises every 120 XP.
- Regions: ${SUBJECTS.map(s => `${s.name} = ${s.region}`).join(', ')}.${SOON.length ? `\n- Coming soon (locked, no notes yet, can't be opened or bought): ${SOON.map(s => s.name).join(', ')}.` : ''}
- You (Nuto) sit at the bottom of every tab; tap your window or "Chat" to open the full chat.`;

// Free-plan trainees only get the free levels' content (Nuto says the rest needs the pass).
const KNOW = {};
const know = () => KNOW[contentVersion() + ':' + SUBJECTS.map(s => +hasSubject(s.id)).join('')] ||= SUBJECTS.map(s =>
  `# ${s.name} (subject id ${s.id}): region ${s.region}, gym leader ${s.boss}, badge ${s.badge}${s.sample ? ' (sample notes)' : ''}\n` +
  s.topics.map((t, i) => !inPlan(s, i) ? `Level ${i + 1}: ${t.title} (needs the ${s.name} pass)` : `Level ${i + 1}${s.mods ? ' (Module ' + (t.mod + 1) + ': ' + s.mods[t.mod].name + ')' : ''}: ${t.title}\nNotes: ${t.intro}\n${t.plain}\nFlashcards: ${t.cards.map(c => c[0] + ' = ' + c[1]).join(' | ')}\nLevel quiz: ${t.quiz.map(q => q[0] + ' Answer: ' + q[1][q[2]]).join(' | ')}`).join('\n')
  + (s.vaultPlain && hasSubject(s.id) ? `\nFormula vault (${s.name}):\n${s.vaultPlain}` : '')).join('\n\n');

function stateNow() {
  const u = U(), p = S.me, dq = dailyQs();
  if (u.daily.date !== dq.key) u.daily = { date: dq.key, ans: {} };
  const prog = SUBJECTS.map(s => {
    const c = s.topics.map((t, i) => u.stars[t.id] ? `Lv${i + 1} (${u.stars[t.id]} stars)` : null).filter(Boolean);
    const nx = s.topics.findIndex(t => !u.stars[t.id]);
    return `${s.name}: cleared ${c.length ? c.join(', ') : 'none'}; next: ${nx < 0 ? (u.bosses[s.id] ? 'everything done, badge earned' : 'badge match vs ' + s.boss) : 'Lv' + (nx + 1) + ' ' + s.topics[nx].title}`;
  }).join('\n');
  const daily = dq.qs.map((x, k) => { const a = u.daily.ans[x.id]; return `${k + 1}. [${x.sub}] ${x.q[0]} Options: ${x.q[1].join(' / ')}. ${a == null ? 'UNANSWERED: hints only, never reveal the answer.' : `Answered ${a === x.q[2] ? 'correctly' : 'incorrectly (picked ' + x.q[1][a] + ')'}; answer: ${x.q[1][x.q[2]]}.`}`; }).join('\n');
  const tk = dk(today()), qs = u.quests.filter(q => !q.done && q.date >= tk).sort((a, b) => a.date < b.date ? -1 : 1).slice(0, 10).map(q => `${q.date} ${q.type}: ${q.title}`).join('\n') || 'none';
  const LV = S.LV, BT = S.BT;
  const where = S.route === 'map' && LV && LV.vault ? `reading the ${LV.s.name} ${LV.pyq ? 'PYQs (past-year questions)' : 'Formula vault'}`
    : S.route === 'map' && LV ? `inside ${LV.s.name} Level ${LV.i + 1} (${LV.t.title}), on the ${['notes', 'flashcard checkpoint', 'level quiz', 'result'][LV.step]} step${LV.step === 2 ? ' (mid-quiz: hints only)' : ''}`
      : S.route === 'battle' && BT && !BT.end ? `in a ${BT.boss ? 'badge match' : 'gym battle'} vs ${BT.s.boss}; current question: ${BT.qs[BT.i][0]} (mid-battle: hints only)` : `on the ${S.route} tab`;
  return `Name: ${p.name}. Course: ${courseName(currentCourse())} (the map shows this course's subjects; switch on the Trainee tab). Enrollment: ${p.enrollment}. Plan: ${p.all ? p.plan + ' (every subject)' : 'free plan (' + FREE_LINE.toLowerCase() + ') plus Subject passes for: ' + (SUBJECTS.filter(s => hasSubject(s.id)).map(s => s.name + ' until ' + String(p.subjects[s.id]).slice(0, 10)).join(', ') || 'none')}. Today: ${tk}. Trainee Lv ${lvlOf(u.xp)}, ${u.xp} XP, ${streakNow()}-day streak, badges: ${Object.keys(u.bosses).map(k => SUB[k].badge).join(', ') || 'none'}. Currently ${where}.\nProgress:\n${prog}\nToday's daily questions:\n${daily}\nUpcoming planner quests:\n${qs}`;
}
const systemPrompt = () => `${BRIEF()}\n\nTRAINEE RIGHT NOW\n${stateNow()}\n\nCOURSE CONTENT\n${know()}`;

// ---------- tools Nuto can use (run here in the browser) ----------
// Built on use: the subject ids come from the course, which loads after login.
export const TOOLS = () => makeTools(SUBJECTS.map(s => s.id));
const makeTools = SIDS => [
  { name: 'open_tab', description: 'Switch the app to a tab: map (World map of levels), planner (Daily planner), daily (Daily Quest: daily questions), battle (quiz battles), cards (flashcard decks), trainee (profile). Optional subject id selects that subject on the map or flashcards.',
    inputSchema: { type: 'object', properties: { tab: { type: 'string', enum: TABS }, subject: { type: 'string', enum: SIDS } }, required: ['tab'] },
    execute(i) { if (!TABS.includes(i.tab)) throw new Error('unknown tab'); if (i.subject && SUB[i.subject]) { S.map.sid = i.subject; Object.assign(S.cards, { sid: i.subject, order: null, i: 0, flip: false }); } S.LV = null; route(i.tab); return { ok: true }; } },
  { name: 'open_level', description: 'Open a level on the World map by its number in that subject (1 = first topic). The number after the last topic is the gym leader’s badge match. Returns ok:false if it is locked.',
    inputSchema: { type: 'object', properties: { subject: { type: 'string', enum: SIDS }, level: { type: 'integer', minimum: 1 } }, required: ['subject', 'level'] },
    execute(i) { return openLevel(i.subject, (i.level | 0) - 1) ? { ok: true } : { ok: false, reason: 'locked or unknown' }; } },
  { name: 'start_battle', description: 'Start a practice quiz battle for a subject with 5 or 10 questions.',
    inputSchema: { type: 'object', properties: { subject: { type: 'string', enum: SIDS }, questions: { type: 'integer', enum: [5, 10] } }, required: ['subject'] },
    execute(i) { if (!SUB[i.subject]) throw new Error('unknown subject'); startBattle(i.subject, false, i.questions === 10 ? 10 : 5); return { ok: true }; } },
  { name: 'add_quest', description: "Add one quest to the trainee's planner. Only when the trainee asks for it.",
    inputSchema: { type: 'object', properties: { title: { type: 'string' }, subject: { type: 'string', enum: [...SIDS, 'gen'] }, date: { type: 'string', description: 'YYYY-MM-DD' }, type: { type: 'string', enum: ['study', 'assignment', 'exam'] } }, required: ['title', 'date'] },
    execute(i) { if (!/^\d{4}-\d{2}-\d{2}$/.test(i.date || '')) throw new Error('date must be YYYY-MM-DD'); addQuest({ title: i.title || 'Quest', sid: SUB[i.subject] ? i.subject : 'gen', date: i.date, type: ['study', 'assignment', 'exam'].includes(i.type) ? i.type : 'study' }); if (S.route === 'planner') renderPlanner(); toast('Nuto added a quest'); return { ok: true }; } },
  { name: 'auto_plan', description: 'Fill the next 7 days of the planner with the next uncleared levels and gym leaders (2 a day). Only when the trainee asks to plan.',
    inputSchema: { type: 'object', properties: {} },
    execute() { return { added: autoPlan() }; } },
];

// ---------- answer sources ----------
// 1) doubt-solver edge function. history = earlier turns as { role: 'user' | 'model', text },
//    oldest first, starting with the trainee and alternating (failed or app-only replies left out).
function doubtHistory() {
  const turns = [];
  let prevUser = false;                             // was the last turn pushed the question just before?
  for (const m of S.chat.slice(0, -2)) {           // the last two are this question and its pending reply
    if (m.greet || !m.text) continue;
    if (m.err || m.local) { if (prevUser) { const t = turns.pop(); if (t.merged) turns.push(t.merged); } prevUser = false; continue; }   // drop the question it answered
    const role = m.who === 'me' ? 'user' : 'model', text = String(m.text).slice(0, CONFIG.AI_MAX_QUESTION_CHARS);
    const last = turns[turns.length - 1];
    if (last && last.role === role) turns[turns.length - 1] = { role, text: last.text + '\n' + text, merged: last };
    else turns.push({ role, text });
    prevUser = role === 'user';
  }
  while (turns.length && turns[0].role !== 'user') turns.shift();
  if (turns.length && turns[turns.length - 1].role === 'user') turns.pop();   // an unanswered question
  return turns.slice(-12).map(({ role, text }) => ({ role, text }));
}

// Friendly text for a failed doubt-solver call (details go to the console).
function doubtError(e) {
  console.warn('doubt-solver failed:', e);
  if (e?.code === 'network') return 'I can’t reach my AI brain right now. Check your internet and ask again.';
  if (e?.code === 'timeout') return 'That took too long to answer. Try asking again, maybe a little shorter.';
  if (e?.status === 429) return 'Phew, too many questions at once. Give me a minute, then ask again.';
  if (e?.status === 503) return 'Gemini is temporarily overloaded. Please wait a minute and try again.';
  if (e?.status === 401 || e?.status === 403) return 'Your session has expired. Log out and back in, then ask again.';
  if (e?.status === 400 || e?.status === 413) return 'I couldn’t read that question. Try rephrasing it, a bit shorter.';
  return 'My AI brain is having trouble right now. Try again in a little while.';
}

// 2) Claude inside a claude.ai artifact preview (only when the server AI is unavailable)
let SAMPLEQ = null, SAMPLE_OFF = false;
function artifactSample() {
  if (SAMPLE_OFF || !window.claude?.use) return Promise.resolve(null);
  if (!SAMPLEQ) SAMPLEQ = (async () => { try { return (await window.claude.use('sample')) || null; } catch (e) { return null; } })();
  return Promise.race([SAMPLEQ, new Promise(r => setTimeout(() => r(null), 5000))]);
}
async function askArtifact(s, text, onText) {
  const hist = S.chat.slice(-14, -2).map(m => (m.who === 'me' ? 'Trainee: ' : nutoName() + ': ') + m.text).join('\n');
  const prompt = `${systemPrompt()}\n\nCONVERSATION SO FAR\n${hist || '(new chat)'}\n\nTrainee: ${text}\n\nReply as ${nutoName()}.`;
  const r = await s(prompt, { onText: ({ text: t }) => { if (t) onText(t); }, tools: TOOLS(), cache: false });
  return r?.text || '';
}

// 3) Offline answers
const STOP = new Set('what when where which how does the this that with from have your about explain tell give simply please into level topic notes nuto'.split(' '));
function nextUp() {
  const u = U();
  for (const s of SUBJECTS) { const i = s.topics.findIndex((t, k) => inPlan(s, k) && !u.stars[t.id]); if (i >= 0) return { s, i }; if (!hasSubject(s.id)) continue; if (!u.bosses[s.id]) return { s, i: s.topics.length }; }
  return null;
}
// App commands that act on the app itself, so they never go to the AI.
function appAnswer(q) {
  const s = q.toLowerCase(), u = U();
  if (/plan (my|the)? ?week|auto.?plan/.test(s)) { const n = autoPlan(); return n ? `Done! I added ${n} quests to your Daily planner for the next 7 days, two a day. Tick them off for +5 XP each.` : 'Your week already has those levels planned. Open the Daily planner to see them.'; }
  const nav = [['flash', 'cards'], ['card', 'cards'], ['planner', 'planner'], ['quest log', 'planner'], ['daily quest', 'daily'], ['daily', 'daily'], ['battle', 'battle'], ['trainee', 'trainee'], ['profile', 'trainee'], ['map', 'map']];
  if (/\b(open|go to|take me|show me)\b/.test(s)) { const hit = nav.find(([k]) => s.includes(k)); if (hit) { S.LV = null; route(hit[1]); return `Opening the ${({ cards: 'Flashcards', planner: 'Daily planner', daily: 'Daily Quest', battle: 'Gym Battle', trainee: 'Trainee', map: 'World map' })[hit[1]]} tab for you.`; } }
  if (/next|study now|what should i (study|do)/.test(s)) { const n = nextUp(); if (!n) return 'You have cleared every level and beaten every gym leader. Keep your streak alive with the daily questions!'; return n.i < n.s.topics.length ? `Next up: ${n.s.name} Lv ${n.i + 1}, ${n.s.topics[n.i].title}, in ${n.s.region}. Open it from the World map.` : `All ${n.s.name} levels are cleared, so ${n.s.boss} is waiting. Beat them on the World map for the ${n.s.badge}.`; }
  if (/hint/.test(s) && /daily/.test(s)) { const dq = dailyQs(); if (u.daily.date !== dq.key) u.daily = { date: dq.key, ans: {} }; const x = dq.qs.find(y => !(y.id in u.daily.ans)); return x ? `Hint for "${x.q[0]}": it comes from ${x.sub}, ${x.topic}. Re-read that level's key points and you'll spot it.` : 'You have already answered all three daily questions today. Nice work!'; }
  return null;
}
function localAnswer(q) {
  const s = q.toLowerCase();
  const words = s.split(/[^a-z0-9]+/).filter(w => w.length > 3 && !STOP.has(w)); let best = null, bs = 0;
  SUBJECTS.forEach(sb => sb.topics.forEach((t, i) => { if (!inPlan(sb, i)) return; const ti = t.title.toLowerCase(), body = (t.intro + ' ' + t.plain).toLowerCase(); let sc = 0; words.forEach(w => { if (ti.includes(w)) sc += 3; else if (body.includes(w)) sc += 1; }); if (sc > bs) { bs = sc; best = { sb, t, i }; } }));
  const FAQ = [
    [/pass|pay|price|buy|subscri|fee|₹/, `The free plan opens the ${FREE_LINE.toLowerCase()}. A Subject pass (₹${CONFIG.PASS_PRICE_RUPEES} for ${PASS_LEN}) unlocks every level, the gym leader, every flashcard and the formula vault of that subject, and a Course pass (₹${CONFIG.COURSE_PASS_PRICE_RUPEES}) unlocks every subject in your course: tap “Unlock” on a subject’s World map page or on the Trainee tab. Chatting with me is free for everyone. For payment trouble, contact the Nutes Kartel team; I can’t see payments.`],
    [/device|log ?in|login|sign|log ?out|email|code|otp|enrol/, 'You log in with your enrollment number, then type the code we send to your Bennett email (enrollment number @bennett.edu.in). A pass works on one device at a time: logging in somewhere new signs the old device out. Log out from the Trainee tab.'],
    [/boss|badge|golem|gym|leader/, 'Clear every level in a region and its gym leader unlocks a badge match (10 questions for regions with more than 4 levels, 6 for the others). Beat them to win that region’s badge.'],
    [/unlock|level|star|locked/, 'Each topic is a level: read the notes, flip the flashcard checkpoint, then take the 3-question quiz. Score 2 or more to clear it and unlock the next. The first level of each module is always open. Clear them all to challenge the region’s gym leader.'],
    [/daily|streak/, 'Daily gives you 3 random questions from different subjects, the same set all day and new at midnight. Answer all 3 each day to grow your streak.'],
    [/battle|hp/, 'On the Gym Battle tab, pick a gym leader and a 5 or 10 question battle. Right answers hit the leader; wrong ones cost you 25 HP.'],
    [/flash|card|revise/, 'The Flashcards tab has a deck per subject. Tap to flip, mark Got it or Still learning, and filter to the cards you’re still learning.'],
    [/plan|quest|schedule|exam/, 'The Daily planner is your course planner. Add study, assignment or exam quests, or tap Auto-plan to fill the next 7 days with your next levels.'],
    [/xp|level up/, 'You earn XP for reading notes, checkpoints, clearing levels, daily questions, battles, quests and mastered cards. Every 120 XP raises your trainee level.'],
  ];
  if (best && bs >= 3) return `${best.t.title} (${best.sb.name}, Lv ${best.i + 1}): ${best.t.intro}\n- ${best.t.cards[0][0]}: ${best.t.cards[0][1]}\n- ${best.t.cards[1][0]}: ${best.t.cards[1][1]}\nOpen that level on the World map for the full notes and flashcards.`;
  const f = FAQ.find(([r]) => r.test(s)); if (f) return f[1];
  if (best && bs >= 1) return `That sounds like ${best.t.title} in ${best.sb.name}. ${best.t.intro}`;
  return 'I can help with your notes, levels, daily questions, battles, flashcards and planner. Try “How do levels unlock?” or name a topic, like “Gauss’s law”.';
}

// ---------- dock UI ----------
let BUSY = false;
const greetText = () => `Hi ${first()}! I'm ${nutoName()}, your guide. Ask me any study doubt, about your next level, or how something in Nutes Kartel works.`;
export function greet() { if (!S.chat.length) S.chat.push({ who: 'bot', greet: true, text: greetText() }); }

// ---------- message formatting: light Markdown + maths (KaTeX) ----------
// Text is escaped first; maths ($…$, $$…$$, \(…\), \[…\]) is left untouched for KaTeX.
const MATH = /(\$\$[\s\S]+?\$\$|\\\[[\s\S]+?\\\]|\\\([\s\S]+?\\\)|\$(?=[^\s$])[^$\n]*?[^\s$\\]\$|\$[^\s$]\$)/g;
function md(h) {
  const code = [];
  h = h.replace(/```[a-z0-9]*\n?([\s\S]*?)```/gi, (_, c) => `\u0000${code.push(`<code class="blk">${c.replace(/\n$/, '')}</code>`) - 1}\u0000`)
       .replace(/`([^`\n]+)`/g, (_, c) => `\u0000${code.push(`<code>${c}</code>`) - 1}\u0000`);
  h = h.replace(/^#{1,6}\s+(.+)$/gm, '<b>$1</b>')
       .replace(/\*\*([^*\n]+)\*\*/g, '<b>$1</b>').replace(/__([^_\n]+)__/g, '<b>$1</b>')
       .replace(/^(\s*)[*-]\s+/gm, '$1• ')
       .replace(/(^|[^*\w])\*([^*\n]+)\*(?!\w)/g, '$1<i>$2</i>');
  return h.replace(/\u0000(\d+)\u0000/g, (_, i) => code[i]);
}
export const formatMsg = text => String(text).split(MATH).map((part, i) => i % 2 ? esc(part) : md(esc(part))).join('');

// KaTeX is served from this site (vendor/README.md), so the CSP can keep scripts to 'self'.
const KATEX = new URL('../vendor/katex-0.16.11/', import.meta.url).href;
let katexLoad = null;
function loadKatex() {
  if (!katexLoad) {
    const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = KATEX + 'katex.min.css'; document.head.append(l);
    katexLoad = import(KATEX + 'contrib/auto-render.mjs').then(m => m.default).catch(e => { katexLoad = null; throw e; });
  }
  return katexLoad;
}
async function typeset(el) {
  if (!/\$|\\\(|\\\[/.test(el.textContent)) return;
  try {
    const render = await loadKatex();
    render(el, { throwOnError: false, delimiters: [{ left: '$$', right: '$$', display: true }, { left: '\\[', right: '\\]', display: true }, { left: '\\(', right: '\\)', display: false }, { left: '$', right: '$', display: false }] });
  } catch (e) { console.warn('Maths renderer unavailable:', e); }   // the raw maths stays readable
}
function paint(el, m) {
  el.className = `msg ${m.who}${m.err ? ' fail' : ''}`;
  if (m.who === 'bot' && !m.greet) { el.innerHTML = formatMsg(m.text); typeset(el); } else el.textContent = m.greet ? greetText() : m.text;   // the greeting follows a rename
}

export function renderChat() {
  const log = $('chatLog');
  log.innerHTML = S.chat.map(() => '<p></p>').join('');
  [...log.children].forEach((el, i) => paint(el, S.chat[i]));
  log.scrollTop = log.scrollHeight;
  if (!$('chatChips').childElementCount) $('chatChips').innerHTML = CHIPS.map(c => `<button type="button" class="chipb" data-chip="${esc(c)}">${esc(c)}</button>`).join('');
}

// Minimise: shrink the dock to just the guide's window (remembered on this device).
const MINI_KEY = 'nk:dockMini';
export function minDock(v) {
  const d = $('dock'); d.classList.toggle('mini', v); document.body.classList.toggle('dockmini', v);
  if (v) openDock(false);
  $('gwin').setAttribute('aria-label', v ? `Show ${nutoName()} chat` : `${nutoName()}, your 3D guide. Open chat`);
  try { localStorage.setItem(MINI_KEY, v ? '1' : ''); } catch (e) { }
}

export function openDock(v) {
  const d = $('dock'), was = d.classList.contains('open');
  d.classList.toggle('open', v);
  $('chatToggle').setAttribute('aria-expanded', String(v));
  $('chatToggle').textContent = v ? 'Close ▼' : 'Chat ▲';
  if (v && !was) Guide.wave();
  $('chatLog').scrollTop = $('chatLog').scrollHeight;
}

function setBusy(on) {
  BUSY = on;
  $('chatSend').disabled = on;
  $('chatForm').setAttribute('aria-busy', String(on));
}

export async function askNuto(raw) {
  let text = String(raw || '').trim();
  if (BUSY || !S.me) return false;
  if (!text) { $('chatIn').focus(); return false; }
  if (text.length > CONFIG.AI_MAX_QUESTION_CHARS) { toast(`That’s a long one! Keep questions under ${CONFIG.AI_MAX_QUESTION_CHARS} characters.`); return false; }
  setBusy(true);
  S.chat.push({ who: 'me', text });
  const bot = { who: 'bot', text: 'Thinking' }; S.chat.push(bot);
  renderChat(); openDock(true);
  const el = $('chatLog').lastElementChild; el.classList.add('wait'); Guide.talk(true);
  const stream = t => { bot.text = t; el.textContent = t; $('chatLog').scrollTop = 1e9; };
  let answer = '';
  try {
    answer = appAnswer(text) || '';
    if (answer) bot.local = true;
    else if (backend.doubtSolver) {
      try { answer = await backend.doubtSolver({ system: systemPrompt(), message: text, history: doubtHistory() }); }
      catch (e) { answer = doubtError(e); bot.err = true; }
    } else {
      try { const s = await artifactSample(); if (s) answer = await askArtifact(s, text, stream); }
      catch (e) { if (e?.code === 'not_granted') SAMPLE_OFF = true; else console.warn('Nuto fell back to offline answers:', e); }
    }
    if (!answer) {
      answer = localAnswer(text); bot.local = true;
    }
  } catch (e) { console.error(e); answer = 'Something went wrong on my side. Try again.'; bot.err = true; }
  bot.text = answer; el.classList.remove('wait'); paint(el, bot); $('chatLog').scrollTop = 1e9;
  Guide.talk(false); setBusy(false);
  if (S.chat.length > 60) S.chat.splice(0, S.chat.length - 60);
  return true;
}

export function initDock() {
  $('chatToggle').onclick = () => openDock(!$('dock').classList.contains('open'));
  $('gwin').onclick = () => { const mini = $('dock').classList.contains('mini'); Guide.wave(); if (mini) { minDock(false); return; } openDock(true); $('chatIn').focus(); };
  $('chatMin').onclick = () => minDock(true);
  try { if (localStorage.getItem(MINI_KEY)) minDock(true); } catch (e) { }
  const box = $('chatIn');
  const grow = () => { box.style.height = 'auto'; box.style.height = Math.min(box.scrollHeight + 6, 132) + 'px'; };
  box.maxLength = CONFIG.AI_MAX_QUESTION_CHARS;
  box.addEventListener('input', grow);
  // Enter sends, Shift+Enter adds a new line (not while an IME is composing).
  box.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); $('chatForm').requestSubmit(); } });
  $('chatForm').onsubmit = async e => {
    e.preventDefault();
    if (BUSY) return;
    const t = box.value;
    if (!t.trim()) { box.value = ''; grow(); box.focus(); return; }
    box.value = ''; grow();
    const sent = await askNuto(t);
    if (!sent && !box.value) { box.value = t; grow(); }   // too long: give the text back
  };
  $('chatChips').onclick = e => { const b = e.target.closest('[data-chip]'); if (b) askNuto(b.dataset.chip); };
  addEventListener('keydown', e => { if (e.key === 'Escape' && $('dock').classList.contains('open')) openDock(false); });
}
