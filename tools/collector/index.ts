// Public write-only edge endpoint. The published project key is NOT an owner credential.
const origin = 'https://minasoliman.ca';
const headers = {
  'Access-Control-Allow-Origin': origin,
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'content-type, apikey',
  'Access-Control-Max-Age': '3600', 'Cache-Control': 'no-store',
};
const result = (status: number) => new Response(null, { status, headers });
const serverKey = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') || '{}').default;
const clientKey = JSON.parse(Deno.env.get('SUPABASE_PUBLISHABLE_KEYS') || '{}').default;
const events = new Map<string, string[]>([
  ['pageview', ['home','workbench','projects','about','contact','pico','ut-wind','other']],
  ['resume_download',['']], ['contact_click',['']],
  ['entry_open',['entry-pico','entry-aries','utwind-study','utek','safespool','power-quality','work-microgrid','work-can','work-trailhead']],
  ['project_dialog_open',['aries','pico','microgrid','quality','can','trailhead','other']],
  ['bench_visit',['pico','aries','utwind','utek','safespool','quality','microgrid','can','trailhead']],
  ['cover_scene',['stack','flux','bloom']], ['scroll_milestone',['25','50','75','100']],
]);

Deno.serve(async request => {
  if (request.headers.get('origin') !== origin) return result(403);
  if (request.method === 'OPTIONS') return result(204);
  if (request.method !== 'POST') return result(405);
  if (!clientKey || request.headers.get('apikey') !== clientKey) return result(401);
  if (!serverKey) return result(503);
  const url = new URL(request.url);
  if (url.search || !/^\/(?:functions\/v1\/)?workshop\/(collect|sign)$/.test(url.pathname)) return result(404);
  if (request.headers.get('content-type')?.split(';')[0] !== 'application/json') return result(415);
  const size = Number(request.headers.get('content-length'));
  if (!size || size > 512) return result(413);
  let body;
  try { body = await request.json(); } catch { return result(400); }
  if (!body || typeof body !== 'object' || Object.keys(body).length !== 2) return result(400);
  let rpc: string;
  if (url.pathname.endsWith('/sign')) {
    if (typeof body.first_name !== 'string' || typeof body.entry_id !== 'string' ||
      !/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(body.entry_id)) return result(400);
    body.first_name = body.first_name.normalize('NFC').trim();
    if (!/^\p{L}[\p{L}\p{M} .’'\-]{0,31}$/u.test(body.first_name)) return result(400);
    rpc = 'sign_visitor_book';
  } else {
    if (!events.get(body.event)?.includes(body.value)) return result(400);
    rpc = 'count_portfolio_event';
  }
  try {
    const saved = await fetch(Deno.env.get('SUPABASE_URL') + '/rest/v1/rpc/' + rpc, {
      method: 'POST', headers: {apikey:serverKey, 'Content-Type':'application/json'},
      body: JSON.stringify(body), signal: AbortSignal.timeout(5000),
    });
    if (!saved.ok) return result(503);
    return result((await saved.json()) === true ? 204 : 429);
  } catch { return result(503); }
});
