// ─────────────────────────────────────────────────────────────
//  Nutes Kartel configuration
//  Leave SUPABASE_URL empty to run in DEMO mode (everything is
//  stored in this browser, no email code, no real payment).
// ─────────────────────────────────────────────────────────────
export const CONFIG = {
  // Supabase → Project Settings → API
  SUPABASE_URL: '',          // e.g. 'https://abcdefgh.supabase.co'
  SUPABASE_ANON_KEY: '',     // the anon / publishable key (safe to ship in the browser)

  // Login codes go to <enrollment number>@<this domain>.
  // If you change it, also change college_domain() in the SQL and the
  // COLLEGE_EMAIL_DOMAIN secret of the edge functions.
  COLLEGE_EMAIL_DOMAIN: 'bennett.edu.in',

  // Shown on the pay screen. The amount actually charged is set on the
  // server (PASS_PRICE_PAISE secret of the create-order function).
  PASS_PRICE_RUPEES: 149,
  PASS_NAME: 'Semester pass',
  PASS_MONTHS: 6,            // shown only; the server's PASS_MONTHS secret sets the real length

  // Free plan: every signed-in student can play the first N levels of every
  // module (subjects without modules count as one module). Bosses, the rest
  // of the levels and the formula vault need the pass.
  FREE_LEVELS_PER_MODULE: 3,
};

export const useSupabase = () => Boolean(CONFIG.SUPABASE_URL && CONFIG.SUPABASE_ANON_KEY);

// E23CSEU0001 → e23cseu0001@bennett.edu.in
export const collegeEmail = enr => String(enr).toLowerCase() + '@' + CONFIG.COLLEGE_EMAIL_DOMAIN;

// A signed-in student with no active pass plays on the free plan.
export const freePass = enr => ({ status: 'ok', free: true, enrollment: enr, name: enr, plan: 'Free plan', email: collegeEmail(enr), since: null, expires_at: null });
