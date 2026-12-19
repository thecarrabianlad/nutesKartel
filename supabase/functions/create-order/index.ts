// POST { name, subject } → creates a Razorpay order for one Subject pass (or for extending it).
// The enrollment number comes from the signed-in college email, never from the request.
// Needs secrets: RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET, (optional) SUBJECT_PRICE_PAISE (default 1900 = ₹19)
import { corsHeaders, json } from '../_shared/cors.ts';
import { admin, getUser, enrollmentOf, COLLEGE_DOMAIN } from '../_shared/supabase.ts';
import { subjectName, SUBJECT_PRICE_PAISE } from '../_shared/subjects.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  try {
    const user = await getUser(req);
    if (!user) return json({ error: 'Please log in again.' }, 401);
    const enrollment = enrollmentOf(user);
    if (!enrollment) return json({ error: `Log in with your enrollment number (@${COLLEGE_DOMAIN} email) first.` }, 400);
    const email = user.email!.toLowerCase();

    const body = await req.json().catch(() => ({}));
    const name = String(body.name ?? '').trim().slice(0, 40);
    if (name.length < 2) return json({ error: 'Add your name for the trainee card.' }, 400);
    const subject = String(body.subject ?? '');
    const db = admin();
    const subjectTitle = await subjectName(db, subject);
    if (!subjectTitle) return json({ error: 'Pick a subject to unlock.' }, 400);

    const keyId = Deno.env.get('RAZORPAY_KEY_ID'), secret = Deno.env.get('RAZORPAY_KEY_SECRET');
    if (!keyId || !secret) { console.error('RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET secrets are not set'); return json({ error: 'Payments are not set up yet.' }, 500); }
    const amount = SUBJECT_PRICE_PAISE();
    if (!Number.isInteger(amount) || amount < 100) { console.error('SUBJECT_PRICE_PAISE must be at least 100 paise:', amount); return json({ error: 'Payments are not set up yet.' }, 500); }
    const res = await fetch('https://api.razorpay.com/v1/orders', {
      method: 'POST',
      headers: { Authorization: 'Basic ' + btoa(`${keyId}:${secret}`), 'Content-Type': 'application/json' },
      body: JSON.stringify({ amount, currency: 'INR', receipt: `nk_${enrollment}_${subject}_${Date.now()}`.slice(0, 40), notes: { enrollment, subject, user_id: user.id } }),
    });
    const order = await res.json().catch(() => ({}));
    if (!res.ok) {
      console.error('Razorpay order failed', res.status, order?.error);
      // 401 from Razorpay means the key id/secret pair is wrong.
      if (res.status === 401) return json({ error: 'Payment setup error: the Razorpay keys were rejected.' }, 401);
      return json({ error: order?.error?.description ?? 'Could not start the payment.' }, 500);
    }

    const { error: insErr } = await db.from('payments').insert({ user_id: user.id, enrollment, name, subject_id: subject, amount_paise: amount, razorpay_order_id: order.id });
    if (insErr) throw insErr;

    return json({ order_id: order.id, amount, currency: 'INR', key_id: keyId, email, subject, subject_name: subjectTitle });
  } catch (e) {
    console.error(e);
    return json({ error: 'Something went wrong starting the payment.' }, 500);
  }
});
