// SUPABASE backend
//  • Login: a code emailed to <enrollment>@college domain (Supabase Auth email OTP). Owning that inbox
//    proves the enrollment number. The Magic link + Confirm sign up email templates must contain
//    {{ .Token }} so a code is sent, not a link.
//  • Pass: table `passes` keyed by enrollment, linked to the auth user after the code (rpc my_pass)
//  • One device: table `device_locks` + rpc claim_device / heartbeat; other sessions are revoked
//    with signOut({ scope: 'others' }) and progress writes are refused by RLS unless the request's
//    x-device-id header matches the lock (see supabase/migrations/0001_init.sql)
//  • Content: rpc get_content (tables subjects, modules, topics, note_blocks, flashcards, questions).
//    Levels the trainee can't open come back with their title only.
//  • Progress: one JSON row per trainee in `progress`
//  • Subject passes: table `subject_passes` (rpc my_subjects), ₹19 for 14 days per subject by default
//  • Payment: Razorpay Checkout via edge functions create-order + verify-payment
//  • Nuto AI tutor: nuto-chat Edge Function (the Gemini key stays in its secrets)
import { CONFIG, freePass } from '../config.js';
import { deviceId, devName } from '../utils.js';

// supabase-js is served from this site (vendor/README.md), so the CSP can keep scripts to 'self'.
const SUPABASE_JS = new URL('../../vendor/supabase-js-2.120.1/supabase.js', import.meta.url).href;
const RAZORPAY_JS = 'https://checkout.razorpay.com/v1/checkout.js';

let sb = null, DEV = null, userId = null, channel = null, hb = null, authSub = null;

// Edge-function errors carry the JSON body in error.context
async function fnError(error) {
  try { const j = await error.context.json(); return j.error || error.message; } catch (e) { return error?.message || 'Something went wrong.'; }
}
function loadScript(src, failMsg = 'Could not load the payment window. Check your internet.') {
  return new Promise((ok, fail) => {
    if (document.querySelector(`script[src="${src}"]`)) return ok();
    const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => fail(new Error(failMsg));
    document.head.append(s);
  });
}
async function rpc(name, args) { const { data, error } = await sb.rpc(name, args); if (error) throw error; return data; }

export const supabaseBackend = {
  name: 'supabase',
  needsOtp: true,

  async init() {
    await loadScript(SUPABASE_JS, 'Could not load the app. Check your internet and reload.');
    const { createClient } = window.supabase;   // the vendored build defines this global
    DEV = deviceId();
    sb = createClient(CONFIG.SUPABASE_URL, CONFIG.SUPABASE_ANON_KEY, {
      global: { headers: { 'x-device-id': DEV } },
      auth: { persistSession: true, autoRefreshToken: true },
    });
  },

  async sendOtp(email) {
    const { error } = await sb.auth.signInWithOtp({ email, options: { shouldCreateUser: true } });
    if (error) throw error;
  },
  async verifyOtp(email, code) {
    const { data, error } = await sb.auth.verifyOtp({ email, token: code, type: 'email' });
    if (error) throw error;
    userId = data.user?.id || data.session?.user?.id;
  },

  // "Sign in with Microsoft" (Supabase Azure provider). The browser leaves for Microsoft and comes back
  // to this page with the session, which supabase-js picks up on load (see auth.js finishMicrosoftLogin).
  async signInMicrosoft() {
    // Check first that the Azure provider is switched on, so students don't land on a raw error page.
    const st = await fetch(`${CONFIG.SUPABASE_URL}/auth/v1/settings`, { headers: { apikey: CONFIG.SUPABASE_ANON_KEY } }).then(r => r.json()).catch(() => null);
    if (st && st.external && !st.external.azure) throw new Error('Microsoft sign-in isn’t switched on yet. Ask the Nutes Kartel team.');
    const { error } = await sb.auth.signInWithOAuth({
      provider: 'azure',
      options: {
        scopes: 'openid email profile',
        redirectTo: location.origin + location.pathname,
        queryParams: { prompt: 'select_account', domain_hint: CONFIG.COLLEGE_EMAIL_DOMAIN },
      },
    });
    if (error) throw error;
  },
  // Email of the signed-in account (null when signed out).
  async sessionEmail() {
    const { data: { session } } = await sb.auth.getSession();
    if (session) userId = session.user.id;
    return session?.user?.email?.toLowerCase() || null;
  },

  myPass: () => rpc('my_pass'),  // the enrollment comes from the signed-in college email
  deviceStatus: () => rpc('device_status', { p_device_id: DEV }),

  async claimDevice() {
    await rpc('claim_device', { p_device_id: DEV, p_device_name: devName() });
    // Revoke this trainee's sessions everywhere else (their access tokens die at expiry;
    // until then RLS already blocks them because their device id no longer matches).
    try { await sb.auth.signOut({ scope: 'others' }); } catch (e) { }
  },

  // Manual UPI payments (0010_upi_requests.sql)
  submitUpi: ({ name, plan, target, utr }) => rpc('submit_upi', { p_name: name, p_plan: plan, p_target: target, p_utr: utr }),
  myUpiRequests: () => rpc('my_upi_requests'),
  isApprover: () => rpc('is_approver'),
  upiQueue: () => rpc('upi_queue'),
  upiDecide: (id, approve) => rpc('upi_decide', { p_id: id, p_approve: approve }),

  mySubjects: () => rpc('my_subjects'),   // { name, subjects: { sid: expires_at }, courses: { courseId: expires_at } } (active only)

  async buyPass({ enr, name, subject, course }) {
    const { data, error } = await sb.functions.invoke('create-order', { body: course ? { name, course } : { name, subject } });
    if (error) throw new Error(await fnError(error));
    await loadScript(RAZORPAY_JS);
    await new Promise((resolve, reject) => {
      let failed = '';   // last payment.failed reason; Checkout stays open so the trainee can retry
      const rz = new window.Razorpay({
        key: data.key_id, amount: data.amount, currency: data.currency, order_id: data.order_id,
        name: 'Nutes Kartel', description: `${course ? CONFIG.COURSE_PASS_NAME : CONFIG.PASS_NAME}: ${data.subject_name || course || subject}`,
        prefill: { email: data.email, name }, notes: course ? { enrollment: enr, course } : { enrollment: enr, subject }, theme: { color: '#f26a1f' },
        handler: async resp => {
          const { error: e2 } = await sb.functions.invoke('verify-payment', { body: resp });
          if (e2) reject(new Error(await fnError(e2))); else resolve();
        },
        modal: { ondismiss: () => { const what = course ? 'That course' : 'That subject'; reject(new Error(failed ? `Payment failed: ${failed}. ${what} is not unlocked yet.` : `Payment cancelled. ${what} is not unlocked yet.`)); } },
      });
      rz.on('payment.failed', r => { failed = r?.error?.description || 'the bank declined it'; });
      rz.open();
    });
  },

  async resume() {
    const { data: { session } } = await sb.auth.getSession();
    if (!session) return null;
    userId = session.user.id;
    let pass = await supabaseBackend.myPass();
    if (pass.status === 'no_pass' || pass.status === 'expired') pass = freePass(session.user.email.split('@')[0].toUpperCase());   // free plan
    if (pass.status !== 'ok') return null;
    const st = await supabaseBackend.deviceStatus();
    if (st.state === 'other') { await sb.auth.signOut({ scope: 'local' }); userId = null; return { kicked: true, device_name: st.device_name }; }
    if (st.state === 'free') await supabaseBackend.claimDevice();
    return pass;
  },

  watchDevice(onKicked) {
    supabaseBackend.stopWatch();
    let done = false;
    const kicked = async name => {
      if (done) return; done = true;
      supabaseBackend.stopWatch();
      try { await sb.auth.signOut({ scope: 'local' }); } catch (e) { }
      userId = null; onKicked(name);
    };
    // Instant: realtime update when another device claims the pass
    channel = sb.channel('device-' + userId)
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'device_locks', filter: `user_id=eq.${userId}` }, p => {
        if (p.new && p.new.device_id && p.new.device_id !== DEV) kicked(p.new.device_name);
      })
      .subscribe();
    // Revoked refresh token (another device took over) → supabase-js signs this tab out
    authSub = sb.auth.onAuthStateChange(ev => { if (ev === 'SIGNED_OUT') kicked(); }).data.subscription;
    // Fallback: heartbeat every 25 s (also keeps last_seen fresh for the "pass in use" screen)
    hb = setInterval(async () => {
      const { data, error } = await sb.rpc('heartbeat', { p_device_id: DEV });
      if (!error && data === false) { const st = await supabaseBackend.deviceStatus().catch(() => null); kicked(st?.device_name); }
    }, 25000);
  },
  stopWatch() {
    clearInterval(hb); hb = null;
    if (authSub) { authSub.unsubscribe(); authSub = null; }
    if (channel) { sb.removeChannel(channel); channel = null; }
  },

  loadContent: () => rpc('get_content'),
  // Courses for the login screen (readable while signed out); falls back to CONFIG.COURSES.
  async loadCourses() {
    const { data, error } = await sb.from('courses').select('id, name').eq('published', true).order('position');
    return !error && data && data.length ? data : CONFIG.COURSES;
  },

  async loadProgress() {
    const { data, error } = await sb.from('progress').select('data').eq('user_id', userId).maybeSingle();
    if (error) throw error;
    return data?.data || {};
  },
  async saveProgress(d) {
    if (!userId) return;
    const { error } = await sb.from('progress').upsert({ user_id: userId, data: d, updated_at: new Date().toISOString() });
    if (error) throw error;
  },

  async logout() {
    supabaseBackend.stopWatch();
    try { await sb.rpc('release_device', { p_device_id: DEV }); } catch (e) { }
    await sb.auth.signOut({ scope: 'local' });
    userId = null;
  },
  async forget() {
    supabaseBackend.stopWatch();
    try { await sb.auth.signOut({ scope: 'local' }); } catch (e) { }
    userId = null;
  },

  // AI tutor: nuto-chat Edge Function.
  //   request  { system, message, history: [{ role: 'user' | 'model', text }] }
  //   response { answer }   (errors: { error } with a non-2xx status)
  // Called with fetch rather than sb.functions.invoke: invoke would also send the client's global
  // x-device-id is intentionally omitted. The trainee's own access token is sent, never a service key.
  async doubtSolver({ system, message, history }, timeoutMs = 45000) {
    const { data: { session } } = await sb.auth.getSession();
    const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), timeoutMs);
    try {
      const res = await fetch(`${CONFIG.SUPABASE_URL}/functions/v1/nuto-chat`, {
        method: 'POST', signal: ctl.signal,
        headers: { apikey: CONFIG.SUPABASE_ANON_KEY, Authorization: `Bearer ${session?.access_token || CONFIG.SUPABASE_ANON_KEY}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ system, message, history }),
      });
      let body = null; try { body = await res.json(); } catch (e) { }
      if (!res.ok) throw Object.assign(new Error(body?.error || body?.message || `doubt-solver HTTP ${res.status}`), { status: res.status });
      if (typeof body?.answer !== 'string' || !body.answer.trim()) throw Object.assign(new Error('nuto-chat sent no answer'), { status: 502 });
      return body.answer.trim();
    } catch (e) {
      if (e.name === 'AbortError') throw Object.assign(new Error('doubt-solver timed out'), { code: 'timeout' });
      if (e instanceof TypeError) throw Object.assign(new Error(e.message), { code: 'network' });
      throw e;
    } finally { clearTimeout(timer); }
  },
};
