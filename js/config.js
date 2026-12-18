// ─────────────────────────────────────────────────────────────
//  Nutes Kartel configuration
//  Leave SUPABASE_URL empty to run in DEMO mode (everything is
//  stored in this browser, no email code, no real payment).
// ─────────────────────────────────────────────────────────────
export const CONFIG = {
  // Supabase → Project Settings → API
  SUPABASE_URL: 'https://xlcksepjppfbamorfavh.supabase.co',
  SUPABASE_ANON_KEY: 'sb_publishable_U0BmDqDK16BRMgyiRPKHNA_45T9OaOY',

  // Login codes go to <enrollment number>@<this domain>.
  // If you change it, also change college_domain() in the SQL and the
  // COLLEGE_EMAIL_DOMAIN secret of the edge functions.
  COLLEGE_EMAIL_DOMAIN: 'bennett.edu.in',

  // Subject pass: unlocks one subject for a fixed number of days.
  // Shown on the pay screen only. The amount actually charged and the real length are set
  // on the server (SUBJECT_PRICE_PAISE and SUBJECT_PASS_DAYS secrets of the edge functions).
  PASS_PRICE_RUPEES: 19,
  PASS_NAME: 'Subject pass',
  PASS_DAYS: 14,

  // Free plan: every signed-in student can play the first N levels of every
  // module (subjects without modules count as one module). Bosses, the rest
  // of the levels and the formula vault need that subject's pass.
  FREE_LEVELS_PER_MODULE: 3,
};

export const useSupabase = () => Boolean(CONFIG.SUPABASE_URL && CONFIG.SUPABASE_ANON_KEY);

// E23CSEU0001 → e23cseu0001@bennett.edu.in
export const collegeEmail = enr => String(enr).toLowerCase() + '@' + CONFIG.COLLEGE_EMAIL_DOMAIN;

// A signed-in student with no active pass plays on the free plan.
export const freePass = enr => ({ status: 'ok', free: true, enrollment: enr, name: enr, plan: 'Free plan', email: collegeEmail(enr), since: null, expires_at: null, subjects: {} });
