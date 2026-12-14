import test from 'node:test';
import assert from 'node:assert/strict';

const site = 'https://minasoliman.ca', mirror = 'https://mini34.github.io';
const config = {SUPABASE_URL:'https://db.example', SUPABASE_SECRET_KEYS:'{"default":"server"}',
  SUPABASE_PUBLISHABLE_KEYS:'{"default":"public"}'};
let handle;
globalThis.Deno = {env:{get:key=>config[key]}, serve(fn){handle=fn;}};
await import('./collector/index.ts');
const writes = [];
globalThis.fetch = async (url,options) => {
  writes.push({url,options});
  return Response.json(true);
};
const post = (route,body,origin=site,headers={}) => handle(new Request('https://db.example/functions/v1/workshop/'+route,{
  method:'POST',headers:{origin,apikey:'public','content-type':'application/json',...headers},
  body: typeof body === 'string' ? body : JSON.stringify(body),
}));
const event = {event:'pageview',value:'research'};
const entry = {first_name:'Ren',entry_id:'124762ad-7817-4862-87af-a47a2b6705fe'};

test('the mirror can send counts only, the canonical site can sign', async () => {
  for (const origin of [site,mirror]) {
    const r = await post('collect',event,origin);
    assert.equal(r.status,204);
    assert.equal(r.headers.get('access-control-allow-origin'),origin);
    assert.equal(r.headers.get('vary'),'Origin');
    assert.ok(writes.at(-1).url.endsWith('/count_portfolio_event'));
    assert.deepEqual(JSON.parse(writes.at(-1).options.body),event);
  }
  assert.equal((await post('sign',entry,mirror)).status,403);
  assert.equal((await post('sign',entry)).status,204);
  assert.ok(writes.at(-1).url.endsWith('/sign_visitor_book'));
  assert.equal(writes.at(-1).options.redirect,'error');
});

test('invalid events and requests larger than the byte budget never reach the database',async()=>{
  const before=writes.length;
  assert.equal((await post('collect',event,'https://unrelated.example')).status,403);
  assert.equal((await post('collect',event,site,{apikey:'bad'})).status,401);
  assert.equal((await post('collect?name=data',event)).status,404);
  assert.equal((await post('collect',{...event,first_name:'Ren'})).status,400);
  assert.equal((await post('collect',{...event,value:'unknown'})).status,400);
  assert.equal((await post('sign',{...entry,first_name:'<img>'})).status,400);
  assert.equal((await post('collect','é'.repeat(257))).status,413);
  assert.equal((await post('collect',event,site,{'content-length':'513'})).status,413);
  assert.equal(writes.length,before);
});

test('a full shared budget produces a 429 with no private response body',async()=>{
  globalThis.fetch = async()=>Response.json(false);
  const r = await post('collect',event);
  assert.equal(r.status,429);
  assert.equal(await r.text(),'');
});
