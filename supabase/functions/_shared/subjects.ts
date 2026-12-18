// Subject passes. Subjects come from the database (table subjects); price and length from secrets.
import type { SupabaseClient } from 'npm:@supabase/supabase-js@2';

// Name of a published subject, or null when there is no such subject.
export async function subjectName(db: SupabaseClient, id: string): Promise<string | null> {
  if (!/^[a-z0-9]{1,16}$/.test(id)) return null;
  const { data, error } = await db.from('subjects').select('name').eq('id', id).eq('published', true).maybeSingle();
  if (error) throw error;
  return data?.name ?? null;
}
export const SUBJECT_PRICE_PAISE = () => Number(Deno.env.get('SUBJECT_PRICE_PAISE') ?? '1900');   // ₹19
export const SUBJECT_PASS_DAYS = () => Number(Deno.env.get('SUBJECT_PASS_DAYS') ?? '14');
