// Standalone Supabase function. No names, job text, reviewer IDs, or decryption keys.
const origin = 'https://minasoliman.ca';
const verifyKey = '8rc2xNerUiLk4rUFIrEuQuxCm9uhuv4nUae8hstVVKI';
const client = JSON.parse(Deno.env.get('SUPABASE_PUBLISHABLE_KEYS') || '{}').default;
const service = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') || '{}').default;
const ref = (v: unknown) => typeof v === 'string' && /^[0-9a-f]{64}$/.test(v);
const decode = (s: string) => Uint8Array.from(atob(s.replaceAll('-', '+').replaceAll('_', '/')), c => c.charCodeAt(0));
const events = new Set(['view','case','study','workbench','github','resume','contact']);
const headers = {
  'Cache-Control':'no-store', 'X-Content-Type-Options':'nosniff', 'Vary':'Origin',
  'Access-Control-Allow-Origin':origin, 'Access-Control-Allow-Headers':'content-type, apikey',
  'Access-Control-Allow-Methods':'POST, OPTIONS','Access-Control-Max-Age':'3600',
};
const empty = (status: number) => new Response(null, {status, headers});

async function owner(request: Request, route: string, msg: string) {
  const issued = request.headers.get('x-issued') || '';
  const sig = request.headers.get('x-proof') || '';
  if (!/^\d{10}$/.test(issued) || Math.abs(Date.now()/1000 - Number(issued)) > 180 ||
      !/^[\w-]{86}$/.test(sig)) return false;
  const key = await crypto.subtle.importKey('raw', decode(verifyKey), 'Ed25519', false, ['verify']);
  const bytes = new TextEncoder().encode(route + '\n' + issued + '\n' + msg);
  return crypto.subtle.verify('Ed25519', key, decode(sig), bytes);
}

async function read(request:Request) {
  const reader = request.body?.getReader();
  if (!reader) throw new Error('Missing body');
  const bytes = new Uint8Array(3072);
  let offset = 0;
  try {
    while (true) {
      const {value,done} = await reader.read();
      if (done) break;
      if (value.length + offset > bytes.length) {
        await reader.cancel();
        throw new RangeError();
      }
      bytes.set(value,offset);
      offset += value.length;
    }
  } finally { reader.releaseLock(); }
  return new TextDecoder('utf-8',{fatal:true}).decode(bytes.subarray(0,offset));
}

export async function handle(req: Request) {
  const url = new URL(req.url);
  const route = /^\/(?:functions\/v1\/)?selections\/(get|count|put|report)$/.exec(url.pathname)?.[1];
  if (!route || url.search) return empty(404);
  const admin = route === 'put' || route === 'report';
  if (!admin && req.headers.get('origin') !== origin) return empty(403);
  if (!admin && req.method === 'OPTIONS') return empty(204);
  if (req.method !== 'POST') return empty(405);
  if (!client || req.headers.get('apikey') !== client) return empty(401);
  if (!service) return empty(503);
  if (req.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json') return empty(415);
  let data;
  try {
    const msg = await read(req);
    if (admin && !await owner(req, route, msg)) return empty(403);
    data = JSON.parse(msg);
  } catch (e) { return empty(e instanceof RangeError ? 413 : 400); }
  if (!data || typeof data !== 'object' || Array.isArray(data)) return empty(400);
  if (route !== 'report' && !ref(data.p_ref)) return empty(400);
  if (Object.keys(data).length !== (route === 'put' || route === 'count' ? 2 : 1)) return empty(400);
  if (route === 'put' && (typeof data.p_packet !== 'string' || !/^[\w-]{40,1500}$/.test(data.p_packet))) return empty(400);
  if (route === 'count' && !events.has(data.p_event)) return empty(400);
  if (route === 'report' && (!Array.isArray(data.p_refs) || !data.p_refs.length ||
      data.p_refs.length > 40 || !data.p_refs.every(ref))) return empty(400);
  try {
    const res = await fetch(Deno.env.get('SUPABASE_URL') + '/rest/v1/rpc/portfolio_' + route, {
      method:'POST', headers:{'Content-Type':'application/json', apikey: service},
      body:JSON.stringify(data), redirect:'error', signal:AbortSignal.timeout(5000),
    });
    if (!res.ok) return empty(503);
    const value = await res.json();
    if (route === 'put') return empty(value === true ? 204 : 409);
    if (route === 'count') return empty(value === true ? 204 : 429);
    if (value == null) return empty(404);
    return Response.json(value, {headers});
  } catch { return empty(503); }
}

Deno.serve(handle);
