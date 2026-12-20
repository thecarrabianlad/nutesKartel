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

  // The address login codes come from (Supabase → Authentication → Emails → SMTP sender).
  // Shown on the code screen so students can find the email in Junk.
  LOGIN_EMAIL_FROM: 'nuteskartel@gmail.com',

  // How students log in with Supabase: 'microsoft' = "Sign in with Microsoft" using their Bennett
  // account (Supabase Azure provider, locked to Bennett's tenant); 'email' = a code emailed to
  // <enrollment>@COLLEGE_EMAIL_DOMAIN. Demo mode always uses the enrollment-number form.
  LOGIN_METHOD: 'email',

  // Subject pass: unlocks one subject for a fixed number of days.
  // Shown on the pay screen only. The amount actually charged and the real length are set
  // on the server (SUBJECT_PRICE_PAISE and SUBJECT_PASS_DAYS secrets of the edge functions).
  PASS_PRICE_RUPEES: 19,
  PASS_NAME: 'Subject pass',
  PASS_DAYS: 14,
  // Course pass: unlocks every subject of one course for the same PASS_DAYS (server secret COURSE_PRICE_PAISE).
  COURSE_PASS_PRICE_RUPEES: 99,
  COURSE_PASS_NAME: 'Course pass',
  // How passes are paid for. 'razorpay': Razorpay Checkout, unlocks at once (create-order / verify-payment).
  // 'upi' (temporary, while Razorpay KYC is pending): the student scans a UPI QR drawn for them
  // (js/qr.js) whose payment note is "NK <enrollment> <subject id>" or "NK <enrollment> ALL <course id>".
  // The owner sees the note in their UPI history and grants the pass with
  // select public.admin_grant_pass('<enrollment>', '<subject id | ALL course id>');
  // (supabase/migrations/0011_grant_pass.sql). Switch back to 'razorpay' once KYC is done.
  PAY_MODE: 'upi',
  UPI_ID: 'samaan.abbas@okicici',
  UPI_NAME: 'NutesKartel',
  // Demo mode only: who sees the approvals list (with Supabase the approvers table decides).
  DEMO_APPROVERS: ['S26CSEU2614', 'S26CSEU2142'],
  // Demo mode only: admins (every subject and level unlocked). With Supabase the admins table decides.
  DEMO_ADMINS: ['S26CSEU2614'],

  // Free plan: every signed-in student can play the first N levels of every
  // module (subjects without modules count as one module). Bosses, the rest
  // of the levels and the formula vault need that subject's pass.
  FREE_LEVELS_PER_MODULE: 3,

  // Courses shown on the login screen. With Supabase the list comes from the courses table;
  // this is the fallback (and the demo list). Each subject belongs to one course.
  COURSES: [
    { id: 'btech-cse', name: 'B.Tech CSE' },
    { id: 'btech-ai', name: 'B.Tech AI' },
    { id: 'bba', name: 'BBA' },
    { id: 'llb', name: 'LLB' },
    { id: 'bca', name: 'BCA' },
    { id: 'mass-comm', name: 'Mass Communication' },
  ],
  DEFAULT_COURSE: 'btech-cse',
  // Courses students can pick. The others show as “Coming soon”. Inside a live course, subjects that
  // only have sample notes (sample = true) stay locked as “Coming soon” on the World map.
  LIVE_COURSES: ['btech-cse', 'btech-ai', 'bba'],

  // AI tutor (nuto-chat Edge Function) is free: every signed-in trainee can use it, with or without a pass.
  AI_TUTOR_NEEDS_PASS: false,
  AI_MAX_QUESTION_CHARS: 2000,
};

export const useSupabase = () => Boolean(CONFIG.SUPABASE_URL && CONFIG.SUPABASE_ANON_KEY);

// E23CSEU0001 → e23cseu0001@bennett.edu.in
export const collegeEmail = enr => String(enr).toLowerCase() + '@' + CONFIG.COLLEGE_EMAIL_DOMAIN;

// A signed-in student with no active pass plays on the free plan.
export const freePass = enr => ({ status: 'ok', free: true, enrollment: enr, name: enr, plan: 'Free plan', email: collegeEmail(enr), since: null, expires_at: null, subjects: {} });
