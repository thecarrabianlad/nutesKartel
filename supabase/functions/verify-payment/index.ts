// POST { razorpay_order_id, razorpay_payment_id, razorpay_signature } (what Razorpay Checkout returns)
// Verifies the signature with the key secret, marks the payment paid and creates the Trainee Pass.
// Optional secret: PASS_MONTHS (default 6) = how long a pass lasts.
import { corsHeaders, json } from '../_shared/cors.ts';
import { admin, getUser } from '../_shared/supabase.ts';

async function hmacHex(secret: string, message: string) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(message));
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
function safeEqual(a: string, b: string) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  try {
    const user = await getUser(req);
    if (!user) return json({ error: 'Please log in again.' }, 401);
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = await req.json().catch(() => ({}));
    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) return json({ error: 'Payment details missing.' }, 400);

    const db = admin();
    // Use the order id saved by create-order, not the one sent by the browser.
    const { data: pay, error } = await db.from('payments').select('*').eq('razorpay_order_id', String(razorpay_order_id)).eq('user_id', user.id).maybeSingle();
    if (error) throw error;
    if (!pay) return json({ error: 'Order not found.' }, 404);

    const expected = await hmacHex(Deno.env.get('RAZORPAY_KEY_SECRET')!, `${pay.razorpay_order_id}|${razorpay_payment_id}`);
    if (!safeEqual(expected, String(razorpay_signature))) {
      await db.from('payments').update({ status: 'failed' }).eq('id', pay.id);
      return json({ error: 'Payment could not be verified. If money was deducted, contact the Nutes Kartel team.' }, 400);
    }

    await db.from('payments').update({ status: 'paid', razorpay_payment_id: String(razorpay_payment_id), paid_at: new Date().toISOString() }).eq('id', pay.id);

    const expires = new Date();
    expires.setMonth(expires.getMonth() + Number(Deno.env.get('PASS_MONTHS') ?? '6'));
    const { error: passErr } = await db.from('passes').insert({
      enrollment: pay.enrollment, name: pay.name, user_id: user.id,
      plan: 'Semester pass', status: 'active', paid_at: new Date().toISOString(), expires_at: expires.toISOString(),
    });
    // 23505 = already exists (e.g. the browser retried after a successful call)
    if (passErr && passErr.code !== '23505') throw passErr;

    return json({ ok: true });
  } catch (e) {
    console.error(e);
    return json({ error: 'Something went wrong confirming the payment. If money was deducted, contact the Nutes Kartel team.' }, 500);
  }
});
