// POST { message, history } -> one Gemini answer. The API key stays in Edge Function secrets.
// Needs secret: GEMINI_API_KEY. Uses Gemini 3.5 Flash-Lite for quick chat replies.
import { corsHeaders, json } from '../_shared/cors.ts';
import { admin, getUser } from '../_shared/supabase.ts';

const MAX_MESSAGE_CHARS = 2000;
const MAX_HISTORY_TURNS = 12;
const MAX_HISTORY_CHARS = 12000;

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Method not allowed.' }, 405);
  try {
    const user = await getUser(req);
    if (!user) return json({ error: 'Please log in again.' }, 401);

    // Match the app's AI access rule: an active Subject pass or legacy Semester pass.
    const db = admin(), now = new Date();
    const { data: subs, error: subError } = await db.from('subject_passes').select('id')
      .eq('user_id', user.id).gt('expires_at', now.toISOString()).limit(1);
    if (subError) throw subError;
    let allowed = !!subs?.length;
    if (!allowed) {
      const { data: pass, error } = await db.from('passes').select('status, expires_at').eq('user_id', user.id).maybeSingle();
      if (error) throw error;
      allowed = !!pass && pass.status === 'active' && (!pass.expires_at || new Date(pass.expires_at) > now);
    }
    if (!allowed) return json({ error: 'No active pass.' }, 403);

    const body = await req.json().catch(() => ({}));
    const message = typeof body?.message === 'string' ? body.message.trim() : '';
    if (!message || message.length > MAX_MESSAGE_CHARS) return json({ error: 'Bad request.' }, 400);
    const history = Array.isArray(body?.history) ? body.history.slice(-MAX_HISTORY_TURNS) : [];
    if (history.some((turn: any) => !turn || !['user', 'model'].includes(turn.role) || typeof turn.text !== 'string')) {
      return json({ error: 'Bad request.' }, 400);
    }
    const normalized = history.map((turn: any) => ({ role: turn.role, parts: [{ text: turn.text.slice(0, MAX_HISTORY_CHARS) }] }));
    while (normalized.length && normalized[0].role !== 'user') normalized.shift();
    while (normalized.length && normalized[normalized.length - 1].role !== 'model') normalized.pop();

    const apiKey = Deno.env.get('GEMINI_API_KEY');
    if (!apiKey) {
      console.error('GEMINI_API_KEY secret is not configured');
      return json({ error: 'Nuto is not configured yet.' }, 503);
    }
    const model = 'gemini-3.5-flash-lite';
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'x-goog-api-key': apiKey, 'content-type': 'application/json' },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: String(body?.system ?? '').slice(0, 20000) }] },
        contents: [...normalized, { role: 'user', parts: [{ text: message }] }],
        generationConfig: { maxOutputTokens: 700 },
      }),
    });
    const data = await res.json().catch(() => null);
    if (!res.ok) {
      console.error('Gemini API error:', res.status, data?.error?.message ?? 'unknown error');
      if (res.status === 503) {
        return json({ error: 'Gemini is temporarily overloaded. Please wait a minute and try again.' }, 503);
      }
      return json({ error: 'Nuto is unavailable right now.' }, 502);
    }
    const answer = data?.candidates?.[0]?.content?.parts?.map((part: any) => part.text ?? '').join('').trim();
    if (!answer) return json({ error: 'Nuto could not form a reply. Try asking another way.' }, 502);
    return json({ answer });
  } catch (e) {
    console.error(e);
    return json({ error: 'Nuto is unavailable right now.' }, 500);
  }
});
