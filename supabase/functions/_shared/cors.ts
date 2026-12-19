// CORS headers for browser calls to edge functions.
// For production, replace '*' with your site's origin (e.g. 'https://nuteskartel.in').
export const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  // x-device-id: the app sends it on every functions.invoke call (device lock), so it must be allowed here.
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-device-id',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

export const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
