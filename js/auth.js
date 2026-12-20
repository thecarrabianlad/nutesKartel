// Gate screens: enrollment number → code emailed to <enrollment>@bennett.edu.in (Supabase only)
// → one-device check → app. No pass (or an expired one) means the free plan; the pay screen
// opens from inside the app when the trainee chooses to upgrade.
import { $, esc, cleanEnr, validEnr } from './utils.js';
import { CONFIG, collegeEmail, freePass } from './config.js';
import { S, toast, save, on } from './state.js';
import { FREE_LINE, PASS_LINE, PASS_LEN, subjectUntil, courseUntil } from './access.js';
import { SUBJECTS, SUB, COURSES, setCourses, courseChip, isLive, currentCourse, courseName } from './content/index.js';
import { initCourseMons, monFor, MONS } from './courseMons.js';
import { qrSVG } from './qr.js';
import { setBuddy } from './buddyMon.js';
import { fmt } from './utils.js';
import { backend } from './backend/index.js';

const SCREENS = ['fLogin', 'fOtp', 'fPay', 'sConflict', 'sKicked'];
let P = null;       // { enr, email } being logged in
let PASS = null;    // pass waiting on the "pass in use" screen
let enterApp = null;

export function screen(id) {
  $('gate').hidden = false; $('app').hidden = true; $('dock').hidden = true;
  SCREENS.forEach(s => { $(s).hidden = s !== id; });
  const f = $(id).querySelector('input,button');
  if (f && id !== 'fLogin') f.focus();
}

export function showKicked(deviceName) {
  $('kkText').textContent = deviceName
    ? `Your pass was just opened on ${deviceName}. Only one device can use a pass at a time, so this one was signed out.`
    : 'Your session ended. Log in again to continue.';
  screen('sKicked');
}

function updateEmailPreview() {
  const enr = cleanEnr($('inEnr').value);
  $('emailTo').textContent = validEnr(enr) ? collegeEmail(enr) : `your enrollment number@${CONFIG.COLLEGE_EMAIL_DOMAIN}`;
}

// Microsoft sign-in is used with Supabase when CONFIG.LOGIN_METHOD is 'microsoft'.
const useMicrosoft = () => backend.name !== 'demo' && CONFIG.LOGIN_METHOD === 'microsoft' && !!backend.signInMicrosoft;
const MS_FLAG = 'nk:ms';   // set while the browser is away at Microsoft

// <enrollment>@college domain → ENROLLMENT, anything else → '' (same rule as my_enrollment() in the SQL).
function enrollmentOf(email) {
  const [local, domain] = String(email || '').toLowerCase().split('@');
  const enr = cleanEnr(local);
  return domain === CONFIG.COLLEGE_EMAIL_DOMAIN && validEnr(enr) ? enr : '';
}
const NOT_BENNETT = `Sign in with your Bennett student account (enrollment number@${CONFIG.COLLEGE_EMAIL_DOMAIN}).`;

// Course picker on the login screen. The choice is remembered in this browser, and main.js saves it
// to the trainee's account when they enter (pickedCourse).
const COURSE_KEY = 'nk:course';
let picked = false;
const storedCourse = () => { try { const c = localStorage.getItem(COURSE_KEY); return c && isLive(c) ? c : null; } catch (e) { return null; } };
export const pickedCourse = () => (picked ? storedCourse() : null);
export const rememberedCourse = () => storedCourse();
let mons = null;   // the 3D mon above the chips (js/courseMons.js)
let peek = null;   // a "Coming soon" course tapped to see its mon; login stays blocked while it is shown
function renderCourses(pick = false) {
  const cur = storedCourse() || CONFIG.DEFAULT_COURSE, show = peek || cur;
  $('courseChips').innerHTML = COURSES.map(c => courseChip(c, peek ? null : cur, '', peek || '')).join('');
  const i = Math.max(0, COURSES.findIndex(c => c.id === show)), key = monFor(show, i), info = MONS[key];
  $('monName').innerHTML = `<b>${esc(info.name)}</b> · ${esc(info.type)} · ${esc(COURSES[i]?.name || '')}${peek ? ' · <i class="soontag">Coming soon</i>' : ''}`;
  $('fLogin').classList.toggle('peeking', !!peek);
  const was = $('eLogin').dataset.peek === '1';
  if (peek) { $('eLogin').textContent = `${COURSES[i]?.name || 'This course'} is coming soon. Pick an open course to continue.`; $('eLogin').dataset.peek = '1'; }
  else if (was) { $('eLogin').textContent = ''; delete $('eLogin').dataset.peek; }
  $('msBtn').disabled = !!peek;
  drawOtpWait();   // Continue stays disabled while peeking or during the code cooldown
  if (mons) mons.show(key, pick);
  if (!peek) setBuddy(cur, pick);   // and the buddy beside Nuto (only for courses that can be picked)
}
async function initCourses() {
  mons = initCourseMons($('courseMon'));
  if (!mons) $('courseMon').hidden = true;   // no WebGL: just the name
  renderCourses();
  $('courseChips').onclick = e => {
    const b = e.target.closest('[data-course]'); if (!b) return;
    if (!isLive(b.dataset.course)) { peek = b.dataset.course; renderCourses(true); return; }   // preview only
    peek = null;
    try { localStorage.setItem(COURSE_KEY, b.dataset.course); } catch (x) { }
    picked = true; renderCourses(true);
  };
  try { setCourses(await backend.loadCourses()); renderCourses(); } catch (e) { console.warn('Could not load courses', e); }
}

// onEnter(pass) is called once the trainee holds the device lock.
export function initGate(onEnter) {
  enterApp = onEnter;
  const demo = backend.name === 'demo';
  const ms = useMicrosoft();
  $('msLogin').hidden = !ms; $('emailLogin').hidden = ms; $('loginGo').hidden = ms;
  $('msBtn').onclick = onMicrosoft;
  initCourses();
  $('demoHint').hidden = !demo;
  $('mailFrom').textContent = CONFIG.LOGIN_EMAIL_FROM;
  $('codeNote').textContent = demo ? 'Demo mode: no email is sent.' : 'We’ll email a login code to';
  $('planName').textContent = CONFIG.PASS_NAME;
  $('priceTag').textContent = '₹' + CONFIG.PASS_PRICE_RUPEES;
  $('planLen').textContent = `for ${PASS_LEN}`;
  $('tierName').textContent = CONFIG.PASS_NAME;
  $('tierPrice').textContent = '₹' + CONFIG.PASS_PRICE_RUPEES;
  $('tierLen').textContent = `/ subject · ${PASS_LEN}`;
  $('freeLine').textContent = FREE_LINE + ' in every subject';
  $('payFreeLine').textContent = FREE_LINE.toLowerCase();
  $('ctierName').textContent = CONFIG.COURSE_PASS_NAME;
  $('ctierPrice').textContent = '₹' + CONFIG.COURSE_PASS_PRICE_RUPEES;
  $('ctierLen').textContent = `/ course · ${PASS_LEN}`;
  $('ppSubPrice').textContent = '₹' + CONFIG.PASS_PRICE_RUPEES;
  $('ppCoursePrice').textContent = '₹' + CONFIG.COURSE_PASS_PRICE_RUPEES;
  $('inSub').addEventListener('change', paySubjectChanged);
  $('fPay').querySelector('.planpick').addEventListener('click', e => { const b = e.target.closest('[data-plan]'); if (b) { PLAN = b.dataset.plan; paySubjectChanged(); } });
  $('upiChange').onclick = () => upiStep(false);
  const copy = async (t, what) => { try { await navigator.clipboard.writeText(t); toast(`${what} copied.`); } catch (x) { toast(t); } };
  $('upiNoteCopy').onclick = () => copy($('upiNote').textContent, 'Payment note');
  $('payNote').textContent = UPI ? 'Pay by UPI. Your pass unlocks within about an hour, once we confirm the payment.'
    : demo ? 'Demo mode: no real payment is taken; tapping Pay activates a demo pass.' : 'Secure payment by Razorpay: UPI, cards or netbanking.';
  $('emailTo').hidden = demo;
  updateEmailPreview();

  $('inEnr').addEventListener('input', updateEmailPreview);
  $('fLogin').addEventListener('submit', onLogin);
  $('fOtp').addEventListener('submit', onOtp);
  $('fPay').addEventListener('submit', onPay);
  $('otpResend').onclick = resend;
  $('otpBack').onclick = () => screen('fLogin');
  $('payBack').onclick = backToApp;
  on('upgrade', showUpgrade);
  $('cfBack').onclick = async () => { await backend.forget(); screen('fLogin'); };
  $('cfGo').onclick = async () => { try { await begin(PASS); } catch (x) { $('eConflict').textContent = niceError(x); } };
  $('kkBack').onclick = () => screen('fLogin');
}

const busy = (el, on) => el.querySelectorAll('button').forEach(b => { b.disabled = on; });

async function onMicrosoft() {
  if (peek) { $('eLogin').textContent = `${courseName(peek)} is coming soon. Pick an open course to continue.`; return; }
  $('eLogin').textContent = ''; busy($('fLogin'), true);
  try { sessionStorage.setItem(MS_FLAG, '1'); await backend.signInMicrosoft(); }   // leaves the page
  catch (x) { sessionStorage.removeItem(MS_FLAG); $('eLogin').textContent = niceError(x); busy($('fLogin'), false); }
}

// Microsoft sends errors back in the address (?error=…&error_description=…, or after #).
function oauthError() {
  const q = new URLSearchParams(location.search), h = new URLSearchParams(location.hash.slice(1));
  const code = q.get('error') || h.get('error'), desc = q.get('error_description') || h.get('error_description') || '';
  if (!code) return null;
  if (/bennett|enrollment|already has/i.test(desc)) return desc;   // from the Before User Created hook
  if (/consent|admin|approval|AADSTS65|AADSTS90094/i.test(desc)) return 'Bennett’s Microsoft settings need an admin to approve Nutes Kartel before students can sign in. Ask the college IT team, or try again later.';
  if (/access_denied|cancel/i.test(code + desc)) return 'Sign-in was cancelled. Tap Sign in with Microsoft to try again.';
  return 'Microsoft sign-in didn’t work: ' + (desc || code);
}
const cleanAddress = () => history.replaceState(null, '', location.pathname);

// Called once at startup. Returns true when it handled a return from Microsoft (signed in or not).
export async function finishMicrosoftLogin() {
  if (!backend.sessionEmail) return false;
  const err = oauthError();
  const back = sessionStorage.getItem(MS_FLAG); sessionStorage.removeItem(MS_FLAG);
  if (err) { cleanAddress(); await backend.forget(); screen('fLogin'); $('eLogin').textContent = err; return true; }
  if (!back) return false;
  const email = await backend.sessionEmail(); cleanAddress();
  if (!email) return false;
  const enr = enrollmentOf(email);
  if (!enr) { await backend.forget(); screen('fLogin'); $('eLogin').textContent = NOT_BENNETT; return true; }
  P = { enr, email };
  try { await afterVerified(); }
  catch (x) { await backend.forget(); screen('fLogin'); $('eLogin').textContent = niceError(x); }
  return true;
}

async function onLogin(e) {
  e.preventDefault();
  const err = m => { $('eLogin').textContent = m; };
  if (peek) return err(`${courseName(peek)} is coming soon. Pick an open course to continue.`);
  if (useMicrosoft()) return onMicrosoft();
  const enr = cleanEnr($('inEnr').value);
  if (!validEnr(enr)) return err('Enter your enrollment number, for example E23CSEU0001.');
  if (backend.needsOtp && otpWait()) return err(`Please wait ${otpWait()} s before asking for another code.`);
  err(''); busy($('fLogin'), true);
  P = { enr, email: collegeEmail(enr) };
  try {
    if (backend.needsOtp) {
      await backend.sendOtp(P.email);
      markOtpSent();
      $('otpTo').textContent = `We sent a login code to ${P.email}.`;
      $('inOtp').value = ''; $('eOtp').textContent = '';
      screen('fOtp');
    } else {
      await afterVerified();
    }
  } catch (x) { err(niceError(x)); }
  finally { busy($('fLogin'), false); drawOtpWait(); }
}

async function onOtp(e) {
  e.preventDefault();
  const code = $('inOtp').value.replace(/\D/g, '');
  if (!/^\d{6,10}$/.test(code)) { $('eOtp').textContent = 'Enter the code from the email.'; return; }
  busy($('fOtp'), true);
  // Two steps with their own messages: a wrong or old code, versus a problem after the code was accepted
  // (pass, device or loading the app). The code is used up once accepted, so don't blame it then.
  let step = 'code';
  try { await backend.verifyOtp(P.email, code); step = 'after'; await afterVerified(); }
  catch (x) {
    console.error(step === 'code' ? 'Login code rejected:' : 'Login failed after the code was accepted:', x);
    $('eOtp').textContent = step === 'code'
      ? (/expired|invalid/i.test(String(x?.message)) ? 'That code is wrong or has expired. Use the newest email, or send a new code.' : niceError(x, 'That code didn’t work. Check it, or send a new one.'))
      : `Your code was accepted, but logging in stopped: ${niceError(x)}`;
  }
  finally { busy($('fOtp'), false); drawOtpWait(); }
}

// The college email is verified (or demo): check the pass, then the device lock.
// Re-enter the app for the signed-in trainee (reloads passes and the levels they now unlock).
export async function refreshAccess() {
  if (!S.me) return;
  P = { enr: S.me.enrollment, email: S.me.email };
  await afterVerified();
}

async function afterVerified() {
  let p = await backend.myPass(P.enr);
  if (p.status === 'no_pass' || p.status === 'expired') {
    if (p.status === 'expired') toast('Your Semester pass has expired. You can still unlock subjects one at a time.');
    p = freePass(P.enr);
  }
  if (p.status !== 'ok') {
    await backend.forget(); screen('fLogin');
    $('eLogin').textContent = useMicrosoft() ? NOT_BENNETT : `Log in with your enrollment number; the code goes to your @${CONFIG.COLLEGE_EMAIL_DOMAIN} email.`;
    return;
  }
  const st = await backend.deviceStatus();
  if (st.state === 'other' && st.seconds_ago < 60) {
    PASS = p; $('eConflict').textContent = '';
    $('cfText').textContent = `This pass is open on ${st.device_name || 'another device'}, active ${Math.max(1, st.seconds_ago)} seconds ago. Your account works on one device at a time.`;
    screen('sConflict'); return;
  }
  await begin(p);
}

async function onPay(e) {
  e.preventDefault();
  const name = $('inName').value.trim(), sid = $('inSub').value, course = PLAN === 'course' ? currentCourse() : '';
  if (!course && !SUB[sid]) { $('ePay').textContent = 'Pick a subject to unlock.'; return; }
  if (UPI) return onUpi();   // UPI needs no name: the payment note identifies the trainee
  if (name.length < 2) { $('ePay').textContent = 'Add your name for the trainee card.'; return; }
  $('ePay').textContent = ''; busy($('fPay'), true);
  try {
    await backend.buyPass(course ? { enr: P.enr, name, course } : { enr: P.enr, name, subject: sid });
    const what = course ? `Every subject in ${courseName(course)} is` : `${SUB[sid].name} is`;
    toast(`Payment confirmed${backend.name === 'demo' ? ' (demo)' : ''}. ${what} unlocked for ${PASS_LEN}!`, 'gold');
    await afterVerified();
  } catch (x) { $('ePay').textContent = niceError(x); }
  finally { busy($('fPay'), false); }
}

// Manual UPI payments (CONFIG.PAY_MODE 'upi'): show a QR for the chosen pass whose payment note carries
// the trainee's enrollment number and what they bought ("NK <enrollment> <subject id>" or
// "NK <enrollment> ALL <course id>"). There is nothing to submit: an approver matches the note in
// their UPI history and grants the pass (supabase/migrations/0011_grant_pass.sql), usually within an hour.
const UPI = CONFIG.PAY_MODE === 'upi';
let UPI_ON = false;
const upiNote = (enr, course, sid) => `NK ${enr} ${course ? 'ALL ' + course : sid}`;
function upiStep(on) {
  UPI_ON = on;
  $('upiBox').hidden = !on;
  for (const el of [$('fPay').querySelector('.planpick'), $('fPay').querySelector('.plan')]) el.hidden = on;
  $('inName').hidden = $('fPay').querySelector('label[for="inName"]').hidden = true;   // not needed for UPI
  $('inSub').hidden = $('inSubLab').hidden = on || PLAN === 'course';
  $('subNote').hidden = on;
  $('ePay').textContent = '';
  if (!on) { paySubjectChanged(); return; }
  const course = PLAN === 'course' ? currentCourse() : '', sid = $('inSub').value, amt = course ? CONFIG.COURSE_PASS_PRICE_RUPEES : CONFIG.PASS_PRICE_RUPEES;
  const what = course ? `${CONFIG.COURSE_PASS_NAME}: all of ${courseName(course)}` : `${CONFIG.PASS_NAME}: ${SUB[sid]?.name || ''}`;
  const note = upiNote(P?.enr || S.me?.enrollment || '', course, sid);
  const url = `upi://pay?pa=${encodeURIComponent(CONFIG.UPI_ID)}&pn=${encodeURIComponent(CONFIG.UPI_NAME)}&am=${amt}.00&cu=INR&tn=${encodeURIComponent(note)}`;
  $('upiSum').textContent = `${what} · ₹${amt} for ${PASS_LEN}`;
  try { $('upiQr').innerHTML = qrSVG(url); } catch (x) { $('upiQr').textContent = 'Could not draw the QR. Tap Open UPI app instead, or ask the Nutes Kartel team.'; }
  $('upiAmt').textContent = '₹' + amt; $('upiTo').textContent = CONFIG.UPI_NAME; $('upiNote').textContent = note;
  $('upiLink').href = url;
  $('payBtn').textContent = 'Done: I’ve paid';
}
function onUpi() {
  if (!UPI_ON) { upiStep(true); return; }
  toast('Thanks! Approving your pass takes some time, up to 1 hour. It unlocks on its own once approved.', 'gold');
  upiStep(false);
  backToApp();
}

// From inside the app: show the pay screen (a Subject pass for one subject, or a Course pass for the
// trainee's course); "Keep free plan" goes back to the app.
let UPG = false, PLAN = 'subject';
const li = t => `<li>${esc(t)}</li>`;
function paySubjectChanged() {
  const course = PLAN === 'course', cname = courseName(currentCourse());
  $('fPay').querySelectorAll('[data-plan]').forEach(b => b.setAttribute('aria-checked', String(b.dataset.plan === PLAN)));
  const full = SUBJECTS.length * CONFIG.PASS_PRICE_RUPEES - CONFIG.COURSE_PASS_PRICE_RUPEES;
  $('ppCourseSub').textContent = `all ${SUBJECTS.length} ${SUBJECTS.length === 1 ? 'subject' : 'subjects'} in ${cname}`;
  $('ppSave').textContent = full > 0 ? `Save ₹${full}` : '';
  $('inSub').hidden = $('inSubLab').hidden = course;
  $('payTitle').textContent = course ? `Unlock all of ${cname}` : 'Unlock a subject';
  $('planName').textContent = course ? CONFIG.COURSE_PASS_NAME : CONFIG.PASS_NAME;
  $('priceTag').textContent = '₹' + (course ? CONFIG.COURSE_PASS_PRICE_RUPEES : CONFIG.PASS_PRICE_RUPEES);
  if (course) {
    const until = courseUntil();
    $('planList').innerHTML = li(`Every level of ${SUBJECTS.map(s => s.name).join(', ')}`) + li('All their gym leader badge matches')
      + li('Every flashcard deck, formula vault and PYQ set') + li('Subjects that open during the pass are included') + li('One student, one device at a time');
    $('subNote').textContent = until ? `Your ${cname} course pass runs until ${fmt(until)}. Paying now adds ${PASS_LEN} more on top.` : '';
    $('payBtn').textContent = UPI ? `Pay ₹${CONFIG.COURSE_PASS_PRICE_RUPEES} by UPI ▸` : `Pay ₹${CONFIG.COURSE_PASS_PRICE_RUPEES} and ${until ? 'extend' : 'unlock'} all of ${cname}`;
    return;
  }
  const s = SUB[$('inSub').value], until = subjectUntil(s.id);
  $('planList').innerHTML = `<li>Every level of this subject (free: ${esc(FREE_LINE.toLowerCase())})</li>` + li('Its gym leader badge match')
    + li('Its full flashcard deck, formula vault and PYQs') + li('One student, one device at a time');
  $('subNote').textContent = until
    ? `Your ${s.name} pass runs until ${fmt(until)}. Paying now adds ${PASS_LEN} more on top.`
    : `Unlocks all of ${s.name} for ${PASS_LEN} from today.`;
  $('payBtn').textContent = UPI ? `Pay ₹${CONFIG.PASS_PRICE_RUPEES} by UPI ▸` : `Pay ₹${CONFIG.PASS_PRICE_RUPEES} and ${until ? 'extend' : 'unlock'} ${s.name}`;
}
function showUpgrade({ why, sid, plan } = {}) {
  PLAN = plan === 'course' ? 'course' : 'subject';
  if (UPI_ON) upiStep(false);
  $('inName').hidden = $('fPay').querySelector('label[for="inName"]').hidden = UPI;   // the UPI note identifies the trainee
  if (!S.me || S.me.all) return;
  save(true);
  UPG = true; P = { enr: S.me.enrollment, email: S.me.email };
  $('inSub').innerHTML = SUBJECTS.map(s => `<option value="${s.id}">${esc(s.name)}</option>`).join('');   // course loads after login
  if (!SUB[sid]) sid = SUB[S.map.sid] ? S.map.sid : SUBJECTS[0]?.id;
  if (!sid) return;
  $('inSub').value = sid; paySubjectChanged();
  if (!$('inName').value && S.me.name && S.me.name !== S.me.enrollment) $('inName').value = S.me.name;
  $('payFor').textContent = (why ? why + ' ' : '') + `${PASS_LINE}, for ${S.me.enrollment}.`;
  $('ePay').textContent = '';
  screen('fPay');
}
function backToApp() {
  UPG = false;
  $('gate').hidden = true; $('app').hidden = false; $('dock').hidden = false;
}

async function begin(pass) {
  UPG = false;
  await backend.claimDevice();
  await enterApp(pass);
}

// Login-code cooldown: after a code is sent, "Continue" (send code) and "Resend code" both wait 60 s,
// with a visible countdown, and a reload doesn't reset it (the time is kept in localStorage).
// This is only a courtesy limit in the browser, which an attacker can skip: the real limits are
// Supabase Auth's (Dashboard → Authentication → Rate Limits, plus its own 60 s per-email rule).
const OTP_GAP = 60, OTP_KEY = 'nk:otpAt';
let cd = null;
function otpWait() {
  let t = 0; try { t = Number(localStorage.getItem(OTP_KEY)) || 0; } catch (e) { }
  return Math.max(0, Math.ceil(OTP_GAP - (Date.now() - t) / 1000));
}
function markOtpSent() { try { localStorage.setItem(OTP_KEY, String(Date.now())); } catch (e) { } drawOtpWait(); }
function drawOtpWait() {
  const paint = () => {
    const n = backend?.needsOtp ? otpWait() : 0, go = $('loginGo'), rs = $('otpResend');
    if (rs) { rs.disabled = n > 0; rs.textContent = n > 0 ? `Resend code (${n}s)` : 'Resend code'; }
    if (go) { go.disabled = n > 0 || !!peek; go.textContent = n > 0 ? `Send a new code in ${n}s` : 'Continue ▸'; }
    if (!n) { clearInterval(cd); cd = null; }
  };
  paint();
  if (!cd && backend?.needsOtp && otpWait()) cd = setInterval(paint, 1000);
}
async function resend() {
  if (otpWait()) { $('eOtp').textContent = `Please wait ${otpWait()} s before asking for another code.`; return; }
  try { await backend.sendOtp(P.email); markOtpSent(); toast('New code sent'); }
  catch (x) { $('eOtp').textContent = niceError(x); }
}

export function niceError(x, fallback) {
  const m = String(x?.message || x || '');
  if (/rate limit|too many|security purposes|after \d+ seconds/i.test(m)) return 'Too many attempts. Wait a minute and try again.';
  if (/failed to fetch|network|load failed/i.test(m)) return 'Can’t reach the server. Check your internet and try again.';
  return fallback || m || 'Something went wrong. Try again.';
}
