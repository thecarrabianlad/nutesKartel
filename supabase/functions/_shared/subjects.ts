// Subject and Course passes. Subjects and courses come from the database; prices and length from secrets.
import type { SupabaseClient } from 'npm:@supabase/supabase-js@2';

// Name of a published subject with real notes, or null otherwise. Subjects that only have sample
// notes show as "Coming soon" in the app, so no pass can be sold for them.
export async function subjectName(db: SupabaseClient, id: string): Promise<string | null> {
  if (!/^[a-z0-9]{1,16}$/.test(id)) return null;
  const { data, error } = await db.from('subjects').select('name').eq('id', id).eq('published', true).eq('sample', false).maybeSingle();
  if (error) throw error;
  return data?.name ?? null;
}
// Name of a published course that has at least one subject with real notes, or null otherwise
// (a course whose subjects are all "Coming soon" can't be bought yet).
export async function courseName(db: SupabaseClient, id: string): Promise<string | null> {
  if (!/^[a-z0-9-]{1,24}$/.test(id)) return null;
  const { data, error } = await db.from('courses').select('name').eq('id', id).eq('published', true).maybeSingle();
  if (error) throw error;
  if (!data) return null;
  const { count, error: e2 } = await db.from('subjects').select('id', { count: 'exact', head: true })
    .eq('course_id', id).eq('published', true).eq('sample', false);
  if (e2) throw e2;
  return count ? data.name : null;
}
export const COURSE_PRICE_PAISE = () => Number(Deno.env.get('COURSE_PRICE_PAISE') ?? '9900');   // ₹99
export const SUBJECT_PRICE_PAISE = () => Number(Deno.env.get('SUBJECT_PRICE_PAISE') ?? '1900');   // ₹19
export const SUBJECT_PASS_DAYS = () => Number(Deno.env.get('SUBJECT_PASS_DAYS') ?? '14');
