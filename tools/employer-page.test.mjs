import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createCipheriv,createHash,randomBytes} from 'node:crypto';
import {limits, matchLinks, openFile, pageProblems, parseLink} from '../assets/js/employer-page.js';
import {getVisit, keepVisit} from '../assets/js/visitor-profiles.js';

const read = path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
const catalog=JSON.parse(read('assets/data/work.json'));
const sample=JSON.parse(read('tools/fixtures/employer-page.json'));
const withMatch=change=>({...sample,matches:[{...sample.matches[0],...change},...sample.matches.slice(1)]});
const refused=(page,label)=>assert.ok(pageProblems(page,catalog).length,label);

test('the key is always the last 22 characters of the address',()=>{
  const key='-bCdEfGhIjKlMnOpQrS_Ug';           // Keys can begin with a hyphen.
  assert.deepEqual(parseLink('#northline-'+key),{slug:'northline',token:key});
  assert.deepEqual(parseLink('#north-line-2-'+key),{slug:'north-line-2',token:key});
  for(const bad of ['','#','#'+key,'#northline','#Northline-'+key,'#northline-short','#northline-'+key+'x','#a--'+'b'.repeat(22),
    '#'+'a'.repeat(41)+'-'+key,'#fit'])
    assert.equal(parseLink(bad),null,bad);
});
test('the example page passes, and any other field is refused',()=>{
  assert.deepEqual(pageProblems(sample,catalog),[]);
  for(const extra of ['requisition','contact','pay','score','gap','notes','url']) refused({...sample,[extra]:'x'},extra);
  for(const name of Object.keys(sample)) {
    const page={...sample};
    delete page[name];
    refused(page,'missing '+name);
  }
  refused(withMatch({source:'profile'}),'extra match field');
  for(const page of [null,[],'text',{}]) refused(page,JSON.stringify(page));
});
test('private application details are caught inside the text',()=>{
  for(const words of ['Requisition 12345','Req # 12345','Job ID: 12345','posting no. 20417','write to person@example.com',
    'See https://example.com','call 416-555-0100','at $27.50 per hour'])
    refused({...sample,intro:words},words);
  for(const words of ['In Summer 2025 I required 1000 samples.','A job in 2027 suits me.','I compared a $120 million proposal.'])
    assert.deepEqual(pageProblems({...sample,intro:words},catalog),[],words);
});
test('text limits, labels and catalogue keys are enforced',()=>{
  for(const change of [{employer:'a'.repeat(81)},{employer:''},{employer:' Northline'},{employer:7},{slug:'North Line'},
    {slug:'a'.repeat(41)},{headline:['One']},{headline:['a'.repeat(41),'b']},{intro:'a'.repeat(limits.intro+1)},
    {topic:'constructor'},{picks:['pico','pico','can']},{picks:['pico','can']},{picks:['pico','can','__proto__']},{study:'other'},
    {seed:-1},{seed:1.5},{seed:4294967296},{version:1},{matches:sample.matches.slice(0,2)},{matches:[...sample.matches,sample.matches[0]]}])
    refused({...sample,...change},JSON.stringify(change).slice(0,70));
  for(const change of [{label:'Certified'},{duty:''},{evidence:'a'.repeat(limits.evidence+1)},{figure:'a'.repeat(21)},{links:[]},
    {links:['about','research','page:pico']},{links:['about','about']}])
    refused(withMatch(change),JSON.stringify(change).slice(0,70));
});
test('evidence links reach only known pages of the site and reviewed repositories',()=>{
  for(const link of ['https://example.com','page:other','page:constructor','code:utwind','bench:','contact'])
    refused(withMatch({links:[link]}),link);
  const urls=matchLinks({links:['about','code:pico']},sample,catalog);
  assert.deepEqual(urls.map(x=>x.event),['case','github']);
  assert.equal(urls[0].url,'about.html');
  assert.match(urls[1].url,/^https:\/\/github\.com\/Mini34\/pico-2w-power-transient-analyzer\/tree\/[0-9a-f]{40}#/);
  assert.match(matchLinks({links:['bench:microgrid']},sample,catalog)[0].url,/^workbench\.html\?focus=power.*#bench-microgrid$/);
});
test('a résumé opens only with its own link, kind and exact bytes',async()=>{
  const raw=randomBytes(16), token=raw.toString('base64url');
  const ref=createHash('sha256').update(raw).digest('hex');
  const seal=(bytes,label)=>{
    const iv=randomBytes(12), cipher=createCipheriv('aes-128-gcm',raw,iv);
    cipher.setAAD(Buffer.from(label));
    return Buffer.concat([iv,cipher.update(bytes),cipher.final(),cipher.getAuthTag()]).toString('base64url');
  };
  const pdf=Buffer.concat([Buffer.from('%PDF-1.7\n'),randomBytes(200000)]);
  const asked=[];
  const read=value=>async(...args)=>{asked.push(args);return value;};
  const stored=seal(pdf,ref+':resume');
  assert.deepEqual(Buffer.from(await openFile(token,'resume',read(stored))),pdf);
  assert.deepEqual(asked,[[ref,'resume']]);
  await assert.rejects(openFile(token,'preview',read(stored)));
  await assert.rejects(openFile(randomBytes(16).toString('base64url'),'resume',read(stored)));
  await assert.rejects(openFile(token,'resume',read(stored.slice(0,90)+(stored[90]==='A'?'B':'A')+stored.slice(91))));
  await assert.rejects(openFile(token,'resume',read(null)));
  await assert.rejects(openFile(token,'notes',read(stored)));
});
test('the employer page is unlisted, published with the site and never replaces the key',()=>{
  const html=read('for.html'), script=read('assets/js/for.js');
  assert.match(html,/name="robots" content="noindex,nofollow,noarchive"/);
  assert.match(html,/name="referrer" content="no-referrer"/);
  assert.doesNotMatch(read('sitemap.xml')+read('robots.txt')+read('index.html')+read('projects.html'),/\bfor\.html/);
  assert.match(read('.github/workflows/pages.yml'),/ for\.html /);
  assert.doesNotMatch(html,/href="#/);
  assert.doesNotMatch(script,/location\.hash\s*=|innerHTML|console\./);
  assert.equal(html.match(/href="assets\/documents\/mina-soliman-resume\.pdf" download="Mina Soliman Resume\.pdf"/g)?.length,3);
});
test('only a link to an employer page can be offered as the way back',()=>{
  const rule=new RegExp(read('assets/js/site.js').match(/if \(!\/(\^.*?\$)\/\.test\(back/)[1]);
  for(const good of ['/for#northline-AbCdEfGhIjKlMnOpQrS_Ug','/for.html?draft','/for?preview#a-b']) assert.match(good,rule);
  for(const bad of ['//evil.example/for#x','https://evil.example/for','javascript:alert(1)','/for/../x','/contact.html','/for"><b>','']) assert.doesNotMatch(bad,rule);
});
test('the rest of the site keeps the chosen order only for the same interest',t=>{
  const store=new Map();
  globalThis.sessionStorage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)};
  t.after(()=>{delete globalThis.sessionStorage;});
  keepVisit({focus:'power',picks:['pico','microgrid','quality'],back:'/for#x'});
  assert.deepEqual(getVisit('?focus=power&brief=backup-power').profile.picks,['pico','microgrid','quality']);
  assert.equal(getVisit('?focus=power').profile.label,'Power systems & energy');
  assert.deepEqual(getVisit('?focus=software').profile.picks,['trailhead','can','microgrid']);
  assert.equal(getVisit('').profile,null);
  store.set('employer-visit','{"focus":"power","picks":"all"}');
  assert.deepEqual(getVisit('?focus=power').profile.picks,['utwind','microgrid','quality']);
  keepVisit(null);
  assert.equal(store.size,0);
});
