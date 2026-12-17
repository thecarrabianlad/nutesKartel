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
export function enrollmentOf(u: User): string | null {
  const [local, domain] = (u.email ?? '').trim().toLowerCase().split('@');
  const enr = (local ?? '').toUpperCase();
  return domain === COLLEGE_DOMAIN && /^[A-Z0-9]{6,16}$/.test(enr) ? enr : null;
}
