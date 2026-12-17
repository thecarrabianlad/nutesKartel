// Picks the backend: Supabase when js/config.js has a URL + key, otherwise the in-browser demo.
//
// Every backend implements the same interface:
//   name, needsOtp
//   init()
//   sendOtp(email), verifyOtp(email, code)  → login code to <enrollment>@college domain (Supabase only)
//   myPass(enrollment)            → { status:'ok', enrollment, name, plan, email, since, expires_at } | { status:'no_pass'|'expired'|'wrong_email' }
//                                   (no_pass / expired → the app uses freePass() from config.js: the free plan)
//   deviceStatus()                → { state:'free'|'mine'|'other', device_name?, seconds_ago? }
//   claimDevice()                 → makes this device the only one holding the pass
//   buyPass({ enr, name }) → resolves once the pass is active
//   resume()                      → pass (still signed in on this device) | { kicked:true, device_name } | null
//   watchDevice(onKicked), stopWatch()
//   loadProgress() → object, saveProgress(object)
//   logout()  (release the device + sign out), forget() (sign out locally only)
//   chat(payload)?                → optional server-side Nuto (Supabase edge function)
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
