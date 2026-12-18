// Subjects that can be bought (ids must match js/content). Price and length come from secrets.
export const SUBJECTS: Record<string, string> = {
  phy: 'Physics', mat: 'Maths', web: 'Web Development', py: 'Python', evs: 'Environmental Studies', dd: 'Digital Design',
};
export const SUBJECT_PRICE_PAISE = () => Number(Deno.env.get('SUBJECT_PRICE_PAISE') ?? '1900');   // ₹19
export const SUBJECT_PASS_DAYS = () => Number(Deno.env.get('SUBJECT_PASS_DAYS') ?? '14');
