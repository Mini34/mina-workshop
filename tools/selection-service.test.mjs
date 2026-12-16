import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const read = name=>readFileSync(new URL('./collector/'+name,import.meta.url),'utf8');
test('published selection schema matches the service and has no broad grants',()=>{
  const sql=read('selections.sql');
  assert.equal(sql.match(/^commit;$/gm)?.length,1);
  assert.ok(sql.includes("char_length(packet) between 40 and 1500 and packet ~ '^[A-Za-z0-9_-]+$'"));
  assert.equal(sql.match(/enable row level security/g)?.length,3);
  assert.equal(sql.match(/language \w+ (?:stable )?security invoker/g)?.length,4);
  assert.doesNotMatch(sql,/grant.+\bto (?:public|anon|authenticated)\b/i);
  for(const route of ['put','get','count','report'])
    assert.ok(sql.includes('function public.portfolio_'+route+'('));
});
test('untrusted clients cannot list, edit or inspect reports. Public events have closed fields',async t=>{
  const original=globalThis.fetch;
  const db=[];
  const vars={SUPABASE_URL:'https://mock.test',SUPABASE_SECRET_KEYS:'{"default":"server"}',
      SUPABASE_PUBLISHABLE_KEYS:'{"default":"public"}'};
  globalThis.Deno={env:{get:name=>vars[name]},serve:()=>{}};
  t.after(()=>{globalThis.fetch=original;delete globalThis.Deno;});
  globalThis.fetch=async(url,opts)=>{
    assert.equal(opts.headers.apikey,'server');
    db.push([url,JSON.parse(opts.body)]);
    return Response.json(url.endsWith('_get')?'example':true);
  };
  const {handle}=await import('./collector/selections.ts');
  const send=(route,body,headers={})=>handle(new Request('https://example.test/selections/'+route,{
    method:'POST',headers:{'content-type':'application/json',origin:'https://minasoliman.ca',apikey:'public',...headers},
    body:JSON.stringify(body)}));
  const p_ref='a'.repeat(64);
  assert.equal((await send('report',{p_refs:[p_ref]})).status,403);
  assert.equal((await send('put',{p_ref,p_packet:'a'.repeat(100)})).status,403);
  assert.equal((await send('get',{p_ref},{origin:'https://other.test'})).status,403);
  assert.equal((await send('get',{p_ref},{apikey:'wrong'})).status,401);
  assert.equal((await send('get',{p_ref,visitor:'private'})).status,400);
  assert.equal((await send('get',{p_ref:'a'.repeat(4000)})).status,413);
  assert.equal((await send('list',{})).status,404);
  assert.equal((await send('count',{p_ref,p_event:'unknown'})).status,400);
  assert.equal((await send('count',{p_ref,p_event:'study',url:'extra'})).status,400);
  assert.equal(db.length,0);
  assert.equal((await send('count',{p_ref,p_event:'study'})).status,204);
  assert.equal(await (await send('get',{p_ref})).json(),'example');
  assert.deepEqual(db.map(row=>row[1]),[{p_ref,p_event:'study'},{p_ref}]);
});
