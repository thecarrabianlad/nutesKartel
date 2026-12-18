// POST { system, messages, tools } → one Claude reply for Nuto (Anthropic Messages API).
// The browser runs any tool calls itself and sends the results back in a follow-up request.
// Needs secret: ANTHROPIC_API_KEY. Optional: NUTO_MODEL (default claude-haiku-5-5).
import { corsHeaders, json } from '../_shared/cors.ts';
import { admin, getUser } from '../_shared/supabase.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  try {
    const user = await getUser(req);
    if (!user) return json({ error: 'Please log in again.' }, 401);

    // Only trainees with an active Subject pass (or an old Semester pass) can use the AI Nuto.
    const db = admin(), nowIso = new Date().toISOString();
    const { data: subs } = await db.from('subject_passes').select('id').eq('user_id', user.id).gt('expires_at', nowIso).limit(1);
    let ok = !!subs?.length;
    if (!ok) {
      const { data: pass } = await db.from('passes').select('status, expires_at').eq('user_id', user.id).maybeSingle();
      ok = !!pass && pass.status === 'active' && (!pass.expires_at || new Date(pass.expires_at) > new Date());
    }
    if (!ok) return json({ error: 'No active pass.' }, 403);

    const { system, messages, tools } = await req.json().catch(() => ({}));
    if (!Array.isArray(messages) || !messages.length || messages.length > 40) return json({ error: 'Bad request.' }, 400);

    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'x-api-key': Deno.env.get('ANTHROPIC_API_KEY')!, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
      body: JSON.stringify({
        model: Deno.env.get('NUTO_MODEL') ?? 'claude-haiku-5-5',
        max_tokens: 700,
        system: String(system ?? '').slice(0, 200000),
        messages,
        tools: Array.isArray(tools) ? tools.slice(0, 8) : undefined,
      }),
    });
    const data = await res.json();
    if (!res.ok) return json({ error: data?.error?.message ?? 'Nuto is unavailable right now.' }, 502);
    return json({ content: data.content, stop_reason: data.stop_reason });
  } catch (e) {
    console.error(e);
    return json({ error: 'Nuto is unavailable right now.' }, 500);
  }
});
