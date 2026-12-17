// POST { name } → creates a Razorpay order for a new Trainee Pass.
// The enrollment number comes from the signed-in college email, never from the request.
// Needs secrets: RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET, (optional) PASS_PRICE_PAISE (default 14900 = ₹149)
import { corsHeaders, json } from '../_shared/cors.ts';
import { admin, getUser, enrollmentOf, COLLEGE_DOMAIN } from '../_shared/supabase.ts';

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

    const db = admin();
    const { data: taken, error: takenErr } = await db.from('passes').select('enrollment').eq('enrollment', enrollment).limit(1);
    if (takenErr) throw takenErr;
    if (taken?.length) return json({ error: 'This enrollment number already has a pass. Log in again to use it.' }, 409);

    const keyId = Deno.env.get('RAZORPAY_KEY_ID')!, secret = Deno.env.get('RAZORPAY_KEY_SECRET')!;
    const amount = Number(Deno.env.get('PASS_PRICE_PAISE') ?? '14900');
    const res = await fetch('https://api.razorpay.com/v1/orders', {
      method: 'POST',
      headers: { Authorization: 'Basic ' + btoa(`${keyId}:${secret}`), 'Content-Type': 'application/json' },
      body: JSON.stringify({ amount, currency: 'INR', receipt: `nk_${enrollment}_${Date.now()}`.slice(0, 40), notes: { enrollment, user_id: user.id } }),
    });
    const order = await res.json();
    if (!res.ok) return json({ error: order?.error?.description ?? 'Could not start the payment.' }, 502);

    const { error: insErr } = await db.from('payments').insert({ user_id: user.id, enrollment, name, amount_paise: amount, razorpay_order_id: order.id });
    if (insErr) throw insErr;

    return json({ order_id: order.id, amount, currency: 'INR', key_id: keyId, email });
  } catch (e) {
    console.error(e);
    return json({ error: 'Something went wrong starting the payment.' }, 500);
  }
});
