import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {generateKeyPairSync,sign} from 'node:crypto';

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
test('employer page migration keeps grants closed and leaves stored links alone',()=>{
  const sql=read('employer-pages.sql');
  assert.equal(sql.match(/^commit;$/gm)?.length,1);
  assert.ok(sql.includes("char_length(packet) between 40 and 8000 and packet ~ '^[A-Za-z0-9_-]+$'"));
  assert.ok(sql.includes("char_length(data) between 40 and 400000 and data ~ '^[A-Za-z0-9_-]+$'"));
  assert.ok(sql.includes("kind in ('resume','preview')"));
  assert.ok(sql.includes('closed boolean not null default false'));
  assert.equal(sql.match(/enable row level security/g)?.length,1);
  assert.doesNotMatch(sql,/grant.+\bto (?:public|anon|authenticated)\b/i);
  assert.doesNotMatch(sql,/drop (?:table|function|column)|delete from|truncate/i);
  const revoked=sql.match(/revoke execute on function([^;]+);/)[1];
  for(const name of ['replace','close','putfile','file']) assert.ok(revoked.includes('public.portfolio_'+name+'('),name);
});
test('only the owner can publish, correct, close or attach files to an employer page',async t=>{
  const original=globalThis.fetch;
  const db=[];
  const vars={SUPABASE_URL:'https://mock.test',SUPABASE_SECRET_KEYS:'{"default":"server"}',
      SUPABASE_PUBLISHABLE_KEYS:'{"default":"public"}'};
  let serve;
  globalThis.Deno={env:{get:name=>vars[name]},serve:handler=>{serve=handler;}};
  t.after(()=>{globalThis.fetch=original;delete globalThis.Deno;});
  let answer=true;
  globalThis.fetch=async(url,opts)=>{db.push([url.split('portfolio_')[1],JSON.parse(opts.body)]);return Response.json(answer);};
  const {handle}=await import('./collector/selections.ts?owner');
  const {publicKey,privateKey}=generateKeyPairSync('ed25519');
  const key=publicKey.export({format:'jwk'}).x;
  const p_ref='b'.repeat(64);
  const request=(route,body,headers={})=>new Request('https://example.test/selections/'+route,{
    method:'POST',headers:{'content-type':'application/json',apikey:'public',...headers},body:JSON.stringify(body)});
  const send=(route,body,headers)=>handle(request(route,body,headers),key);
  const owner=(route,body,signedRoute=route)=>{
    const issued=String(Math.floor(Date.now()/1000));
    const proof=sign(null,Buffer.from(signedRoute+'\n'+issued+'\n'+JSON.stringify(body)),privateKey).toString('base64url');
    return send(route,body,{'x-issued':issued,'x-proof':proof});
  };
  const origin={origin:'https://minasoliman.ca'};
  const packet='a'.repeat(8000), file={p_ref,p_kind:'resume',p_data:'a'.repeat(400000)};
  for(const [route,body] of [['replace',{p_ref,p_packet:packet}],['close',{p_ref}],['putfile',file]])
    assert.equal((await send(route,body,origin)).status,403,route+' without a signature');
  assert.equal((await owner('replace',{p_ref,p_packet:packet},'put')).status,403,'signature for another route');
  assert.equal((await owner('put',{p_ref,p_packet:packet+'a'})).status,400);
  assert.equal((await owner('putfile',{...file,p_data:file.p_data+'a'})).status,400);
  assert.equal((await owner('putfile',{...file,p_kind:'notes'})).status,400);
  assert.equal((await owner('close',{p_ref,p_packet:'a'.repeat(100)})).status,400);
  assert.equal((await owner('put',{p_ref,p_packet:'a'.repeat(20000)})).status,413);
  assert.equal((await send('file',{p_ref,p_kind:'resume'},{origin:'https://other.test'})).status,403);
  assert.equal((await send('file',{p_ref,p_kind:'notes'},origin)).status,400);
  assert.equal((await send('file',{p_ref},origin)).status,400);
  assert.equal(db.length,0);
  assert.equal((await owner('put',{p_ref,p_packet:packet})).status,204);
  assert.equal((await owner('replace',{p_ref,p_packet:packet})).status,204);
  assert.equal((await owner('close',{p_ref})).status,204);
  assert.equal((await owner('putfile',file)).status,204);
  assert.deepEqual(db.map(row=>row[0]),['put','replace','close','putfile']);
  answer=false;
  assert.equal((await owner('close',{p_ref})).status,409);
  assert.equal((await owner('replace',{p_ref,p_packet:packet})).status,409);
  answer='sealed';
  assert.equal(await (await send('file',{p_ref,p_kind:'resume'},origin)).json(),'sealed');
  answer=null;
  assert.equal((await send('file',{p_ref,p_kind:'resume'},origin)).status,404);
  // Deno passes connection details as a second argument. They must not replace the key.
  const before=db.length;
  assert.equal((await serve(request('close',{p_ref}),{remoteAddr:{hostname:'127.0.0.1'}})).status,403);
  assert.equal((await serve(request('file',{p_ref,p_kind:'resume'},origin),{remoteAddr:{}})).status,404);
  assert.equal(db.length,before+1);
});
