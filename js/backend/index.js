// Picks the backend: Supabase when js/config.js has a URL + key, otherwise the in-browser demo.
//
// Every backend implements the same interface:
//   name, needsOtp
//   init()
//   sendOtp(email), verifyOtp(email, code)  → login code to <enrollment>@college domain (Supabase only)
//   signInMicrosoft()?, sessionEmail()?     → Microsoft sign-in (Supabase only; leaves the page and comes back)
//   myPass(enrollment)            → { status:'ok', enrollment, name, plan, email, since, expires_at } | { status:'no_pass'|'expired'|'wrong_email' }
//                                   (no_pass / expired → the app uses freePass() from config.js: the free plan)
//   deviceStatus()                → { state:'free'|'mine'|'other', device_name?, seconds_ago? }
//   claimDevice()                 → makes this device the only one holding the pass
//   mySubjects()                  → { name, subjects: { sid: expires_at }, courses: { courseId: expires_at } } active passes
//   buyPass({ enr, name, subject | course }) → resolves once that Subject (or Course) pass is active (or extended)
//   UPI payments (CONFIG.PAY_MODE 'upi'):
//   submitUpi({ name, plan, target, utr }) → records a pending request; myUpiRequests() → [{ plan, subject, course, amount, utr, status, created_at }]
//   isApprover() → boolean; upiQueue() → pending + recent requests (approvers); upiDecide(id, approve) → approve adds the pass
//   resume()                      → pass (still signed in on this device) | { kicked:true, device_name } | null
//   watchDevice(onKicked), stopWatch()
//   loadCourses()                 → [{ id, name }] courses for the login screen (works signed out)
//   loadContent()                 → the course: [{ id, name, …, topics:[{ id, title, blocks, cards, quiz, … }] }]
//   loadProgress() → object, saveProgress(object)
//   logout()  (release the device + sign out), forget() (sign out locally only)
//   doubtSolver({ system, message, history })? → AI answer text (Supabase nuto-chat Edge Function)
import { useSupabase } from '../config.js';

export let backend = null;

export async function initBackend() {
  if (useSupabase()) {
    const { supabaseBackend } = await import('./supabase.js');
    await supabaseBackend.init();
    backend = supabaseBackend;
  } else {
    const { localBackend } = await import('./local.js');
    await localBackend.init();
    backend = localBackend;
  }
  return backend;
}
