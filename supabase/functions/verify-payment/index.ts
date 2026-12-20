// POST { razorpay_order_id, razorpay_payment_id, razorpay_signature } (what Razorpay Checkout returns)
// Verifies the signature with the key secret, marks the payment paid and adds a Subject pass period
// (or a Course pass period when the order was for a whole course).
// Optional secret: SUBJECT_PASS_DAYS (default 14). Paying while the subject is still active adds the
// days after its current end (likewise for a course).
import { withCors, json } from '../_shared/cors.ts';
import { admin, getUser } from '../_shared/supabase.ts';
import { SUBJECT_PASS_DAYS } from '../_shared/subjects.ts';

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

Deno.serve(withCors(async (req) => {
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

    const secret = Deno.env.get('RAZORPAY_KEY_SECRET');
    if (!secret) { console.error('RAZORPAY_KEY_SECRET secret is not set'); return json({ error: 'Payments are not set up yet.' }, 500); }
    const expected = await hmacHex(secret, `${pay.razorpay_order_id}|${razorpay_payment_id}`);
    if (!safeEqual(expected, String(razorpay_signature))) {
      // Never downgrade: only an order that isn't paid yet can be marked failed (a forged retry must not
      // turn a paid payment into a failed one).
      await db.from('payments').update({ status: 'failed' }).eq('id', pay.id).in('status', ['created', 'pending']);
      return json({ error: 'Payment could not be verified. If money was deducted, contact the Nutes Kartel team.' }, 400);
    }

    // Mark paid once; a retry of an already-paid order leaves the row as it is (its pass is credited below
    // at most once). 'failed' may still become 'paid', so a bad attempt can't block the real payment.
    await db.from('payments').update({ status: 'paid', razorpay_payment_id: String(razorpay_payment_id), paid_at: new Date().toISOString() })
      .eq('id', pay.id).in('status', ['created', 'pending', 'failed']);
    // A Course pass (course_id) or a Subject pass (subject_id): same rows, different table and key.
    const [table, key, value] = pay.course_id ? ['course_passes', 'course_id', pay.course_id] : ['subject_passes', 'subject_id', pay.subject_id];
    if (!value) return json({ error: 'This order has no subject. Contact the Nutes Kartel team.' }, 400);

    // Already credited (the browser retried after a successful call)?
    const { data: done } = await db.from(table).select('id').eq('payment_id', pay.id).maybeSingle();
    if (done) return json({ ok: true });

    // Start from now, or from the end of the current pass if it is still running.
    const { data: cur } = await db.from(table).select('expires_at').eq('user_id', user.id).eq(key, value)
      .order('expires_at', { ascending: false }).limit(1).maybeSingle();
    const now = new Date();
    const starts = cur && new Date(cur.expires_at) > now ? new Date(cur.expires_at) : now;
    const expires = new Date(starts.getTime() + SUBJECT_PASS_DAYS() * 86400000);
    const { error: passErr } = await db.from(table).insert({
      user_id: user.id, enrollment: pay.enrollment, name: pay.name, [key]: value,
      payment_id: pay.id, starts_at: starts.toISOString(), expires_at: expires.toISOString(),
    });
    // 23505 = payment_id already credited by a parallel retry
    if (passErr && passErr.code !== '23505') throw passErr;

    return json({ ok: true });
  } catch (e) {
    console.error(e);
    return json({ error: 'Something went wrong confirming the payment. If money was deducted, contact the Nutes Kartel team.' }, 500);
  }
}));
