// Server-side Supabase helpers (service role: never expose this key to browsers).
import { createClient, type User } from 'npm:@supabase/supabase-js@2';

export const admin = () =>
  createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

// The signed-in trainee making this request (from the Authorization: Bearer <jwt> header).
export async function getUser(req: Request): Promise<User | null> {
  const jwt = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
  if (!jwt) return null;
  const { data, error } = await admin().auth.getUser(jwt);
  return error ? null : data.user;
}

// Logins are <enrollment>@college domain, so the verified email gives the enrollment number.
export const COLLEGE_DOMAIN = Deno.env.get('COLLEGE_EMAIL_DOMAIN') ?? 'bennett.edu.in';
// The lower-case local part must be plain ASCII BEFORE upper-casing: some letters upper-case to
// ASCII ('ſ' → 'S', 'ı' → 'I'), so a look-alike address must not map to a real enrollment.
export function enrollmentOf(u: User): string | null {
  const [local, domain] = (u.email ?? '').trim().toLowerCase().split('@');
  return domain === COLLEGE_DOMAIN && /^[a-z0-9]{6,16}$/.test(local ?? '') ? local.toUpperCase() : null;
}

// User-typed names: drop control, format and bidi-override characters, collapse spaces, cap length.
export const cleanName = (s: unknown, max = 40) =>
  String(s ?? '').replace(/[\p{C}\u202A-\u202E\u2066-\u2069]/gu, '').replace(/\s+/g, ' ').trim().slice(0, max);
