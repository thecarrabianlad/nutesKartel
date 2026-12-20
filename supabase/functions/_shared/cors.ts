// CORS for browser calls to edge functions, from an allow-list.
// Secret ALLOWED_ORIGINS: comma-separated origins, exactly as the browser sends them (scheme + host
// [+ port], no path or trailing slash), e.g.
//   supabase secrets set ALLOWED_ORIGINS="https://www.nuteskartel.site,https://thecarrabianlad.github.io"
// The request's Origin is echoed back only when it is on the list; with the secret unset no browser
// origin is allowed (fail closed). CORS only limits browsers: every function still checks the
// signed-in user itself.
const ALLOWED = (Deno.env.get('ALLOWED_ORIGINS') ?? '')
  .split(',').map((o) => o.trim().replace(/\/+$/, '')).filter(Boolean);
if (!ALLOWED.length) console.warn('ALLOWED_ORIGINS secret is not set: browser calls will be refused by CORS');

const BASE: Record<string, string> = {
  // x-device-id: the app sends it on every functions.invoke call (device lock), so it must be allowed here.
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-device-id',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Vary': 'Origin',
};

export function corsFor(req: Request): Record<string, string> {
  const origin = req.headers.get('Origin');
  return origin && ALLOWED.includes(origin) ? { ...BASE, 'Access-Control-Allow-Origin': origin } : { ...BASE };
}

// Wrap a function's handler: answers preflight requests and adds the CORS headers to every response.
export const withCors = (handler: (req: Request) => Promise<Response>) => async (req: Request): Promise<Response> => {
  const cors = corsFor(req);
  if (req.method === 'OPTIONS') return new Response(null, { status: cors['Access-Control-Allow-Origin'] ? 204 : 403, headers: cors });
  const res = await handler(req);
  for (const [k, v] of Object.entries(cors)) res.headers.set(k, v);
  return res;
};

export const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
