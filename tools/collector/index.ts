// Public write-only edge endpoint. The published project key is NOT an owner credential.
const site = 'https://minasoliman.ca';
const mirror = 'https://mini34.github.io';
const headers = {
  'Vary': 'Origin', 'X-Content-Type-Options': 'nosniff',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'content-type, apikey',
  'Access-Control-Max-Age': '3600', 'Cache-Control': 'no-store',
};
const serverKey = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') || '{}').default;
const clientKey = JSON.parse(Deno.env.get('SUPABASE_PUBLISHABLE_KEYS') || '{}').default;
const events = new Map<string, string[]>([
  ['pageview', ['home','workbench','projects','research','about','contact','pico','ut-wind','other']],
  ['resume_download',['']], ['contact_click',['']],
  ['entry_open',['entry-pico','entry-aries','utwind-study','utek','safespool','power-quality','work-microgrid','work-can','work-trailhead']],
  ['project_dialog_open',['aries','pico','microgrid','quality','can','trailhead','other']],
  ['bench_visit',['pico','aries','utwind','utek','safespool','quality','microgrid','can','trailhead']],
  ['cover_scene',['stack','flux','bloom']], ['scroll_milestone',['25','50','75','100']],
]);

// Enforce a byte limit even on streamed requests without Content-Length.
const limit = 512;
async function readBody(request: Request) {
  const reader = request.body?.getReader();
  if (!reader) throw new Error('Empty body');
  const bytes = new Uint8Array(limit);
  let size = 0;
  try {
    while (true) {
      const chunk = await reader.read();
      if (chunk.done) break;
      if (size + chunk.value.length > limit) {
        await reader.cancel();
        throw new RangeError('Request too large');
      }
      bytes.set(chunk.value, size);
      size += chunk.value.length;
    }
    return JSON.parse(new TextDecoder('utf-8', {fatal:true}).decode(bytes.subarray(0,size)));
  } finally {
    reader.releaseLock();
  }
}

Deno.serve(async request => {
  const url = new URL(request.url);
  const origin = request.headers.get('origin');
  const route = /^\/(?:functions\/v1\/)?workshop\/(collect|sign)$/.exec(url.pathname)?.[1];
  if (!route || url.search) return new Response(null, {status:404, headers});
  if (origin !== site && !(origin === mirror && route === 'collect')) {
    return new Response(null, {status:403, headers});
  }
  const result = (status: number) => new Response(null, {
    status, headers: {...headers, 'Access-Control-Allow-Origin': origin},
  });
  if (request.method === 'OPTIONS') return result(204);
  if (request.method !== 'POST') return result(405);
  if (!clientKey || request.headers.get('apikey') !== clientKey) return result(401);
  if (!serverKey) return result(503);
  if (request.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json') return result(415);
  if (Number(request.headers.get('content-length')) > limit) return result(413);
  let body;
  try { body = await readBody(request); }
  catch (error) { return result(error instanceof RangeError ? 413 : 400); }
  if (!body || typeof body !== 'object' || Array.isArray(body) || Object.keys(body).length !== 2) return result(400);
  let rpc: string;
  if (route === 'sign') {
    if (!Object.hasOwn(body,'first_name') || !Object.hasOwn(body,'entry_id')) return result(400);
    if (typeof body.first_name !== 'string' || typeof body.entry_id !== 'string' ||
      !/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(body.entry_id)) return result(400);
    body.first_name = body.first_name.normalize('NFC').trim();
    if (!/^\p{L}[\p{L}\p{M} .’'\-]{0,31}$/u.test(body.first_name)) return result(400);
    rpc = 'sign_visitor_book';
  } else {
    if (!Object.hasOwn(body,'event') || !Object.hasOwn(body,'value') ||
        !events.get(body.event)?.includes(body.value)) return result(400);
    rpc = 'count_portfolio_event';
  }
  try {
    const saved = await fetch(Deno.env.get('SUPABASE_URL') + '/rest/v1/rpc/' + rpc, {
      method: 'POST', headers: {apikey:serverKey, 'Content-Type':'application/json'},
      body: JSON.stringify(body), redirect: 'error', signal: AbortSignal.timeout(5000),
    });
    if (!saved.ok) return result(503);
    return result((await saved.json()) === true ? 204 : 429);
  } catch { return result(503); }
});
