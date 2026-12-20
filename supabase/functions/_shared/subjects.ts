// Subject passes. Subjects come from the database (table subjects); price and length from secrets.
import type { SupabaseClient } from 'npm:@supabase/supabase-js@2';

// Name of a published subject with real notes, or null otherwise. Subjects that only have sample
// notes show as "Coming soon" in the app, so no pass can be sold for them.
export async function subjectName(db: SupabaseClient, id: string): Promise<string | null> {
  if (!/^[a-z0-9]{1,16}$/.test(id)) return null;
  const { data, error } = await db.from('subjects').select('name').eq('id', id).eq('published', true).eq('sample', false).maybeSingle();
  if (error) throw error;
  return data?.name ?? null;
}
export const SUBJECT_PRICE_PAISE = () => Number(Deno.env.get('SUBJECT_PRICE_PAISE') ?? '1900');   // ₹19
export const SUBJECT_PASS_DAYS = () => Number(Deno.env.get('SUBJECT_PASS_DAYS') ?? '14');
