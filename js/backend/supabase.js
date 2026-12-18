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
//  • Nuto chat: edge function nuto-chat (keeps the AI key on the server)
import { CONFIG, freePass } from '../config.js';
import { deviceId, devName } from '../utils.js';

const SUPABASE_JS = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';
const RAZORPAY_JS = 'https://checkout.razorpay.com/v1/checkout.js';

let sb = null, DEV = null, userId = null, channel = null, hb = null, authSub = null;

// Edge-function errors carry the JSON body in error.context
async function fnError(error) {
  try { const j = await error.context.json(); return j.error || error.message; } catch (e) { return error?.message || 'Something went wrong.'; }
}
function loadScript(src) {
  return new Promise((ok, fail) => {
    if (document.querySelector(`script[src="${src}"]`)) return ok();
    const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => fail(new Error('Could not load the payment window. Check your internet.'));
    document.head.append(s);
  });
}
async function rpc(name, args) { const { data, error } = await sb.rpc(name, args); if (error) throw error; return data; }

export const supabaseBackend = {
  name: 'supabase',
  needsOtp: true,

  async init() {
    const { createClient } = await import(SUPABASE_JS);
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

  myPass: () => rpc('my_pass'),  // the enrollment comes from the signed-in college email
  deviceStatus: () => rpc('device_status', { p_device_id: DEV }),

  async claimDevice() {
    await rpc('claim_device', { p_device_id: DEV, p_device_name: devName() });
    // Revoke this trainee's sessions everywhere else (their access tokens die at expiry;
    // until then RLS already blocks them because their device id no longer matches).
    try { await sb.auth.signOut({ scope: 'others' }); } catch (e) { }
  },

  mySubjects: () => rpc('my_subjects'),   // { name, subjects: { sid: expires_at } } (active passes only)

  async buyPass({ enr, name, subject }) {
    const { data, error } = await sb.functions.invoke('create-order', { body: { name, subject } });
    if (error) throw new Error(await fnError(error));
    await loadScript(RAZORPAY_JS);
    await new Promise((resolve, reject) => {
      const rz = new window.Razorpay({
        key: data.key_id, amount: data.amount, currency: data.currency, order_id: data.order_id,
        name: 'Nutes Kartel', description: `${CONFIG.PASS_NAME}: ${data.subject_name || subject}`,
        prefill: { email: data.email, name }, notes: { enrollment: enr, subject }, theme: { color: '#f26a1f' },
        handler: async resp => {
          const { error: e2 } = await sb.functions.invoke('verify-payment', { body: resp });
          if (e2) reject(new Error(await fnError(e2))); else resolve();
        },
        modal: { ondismiss: () => reject(new Error('Payment cancelled. That subject is not unlocked yet.')) },
      });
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

  // Nuto via edge function. payload = { system, messages, tools } (Anthropic Messages format)
  async chat(payload) {
    const { data, error } = await sb.functions.invoke('nuto-chat', { body: payload });
    if (error) throw new Error(await fnError(error));
    return data;
  },
};
