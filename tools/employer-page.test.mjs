import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createCipheriv,createHash,randomBytes} from 'node:crypto';
import {limits, matchLinks, openFile, pageProblems, parseLink} from '../assets/js/employer-page.js';
import {forgetPage, greeting, keepVisit, postingAsks, rememberedPage} from '../assets/js/employer-visit.js';
import {getVisit} from '../assets/js/visitor-profiles.js';
import {chalkLines} from '../assets/js/workshop-chalk.js';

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
const northline=(extra={})=>({focus:'power',picks:['pico','microgrid','quality'],back:'/for#northline-AbCdEfGhIjKlMnOpQrS_Ug',
  employer:'Northline Utilities',asks:postingAsks(sample),...extra});
function browser(t) {
  const make=()=>{const map=new Map(); return {map,getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,String(v)),removeItem:k=>map.delete(k)};};
  globalThis.sessionStorage=make(); globalThis.localStorage=make();
  t.after(()=>{delete globalThis.sessionStorage; delete globalThis.localStorage;});
  return {tab:sessionStorage.map, device:localStorage.map};
}
test('the rest of the site keeps the chosen order only for the same interest',t=>{
  const {tab}=browser(t);
  keepVisit({focus:'power',picks:['pico','microgrid','quality'],back:'/for#x'});
  assert.deepEqual(getVisit('?focus=power&brief=backup-power').profile.picks,['pico','microgrid','quality']);
  assert.equal(getVisit('?focus=power').profile.label,'Power systems & energy');
  assert.deepEqual(getVisit('?focus=software').profile.picks,['trailhead','can','microgrid']);
  tab.set('employer-visit','{"focus":"power","picks":"all"}');
  assert.deepEqual(getVisit('?focus=power').profile.picks,['utwind','microgrid','quality']);
  assert.equal(getVisit('').profile,null);
  keepVisit(null);
  assert.equal(tab.size,0);
});
test('an employer visit follows the tab through links that name no interest, and gives way to the visitor',t=>{
  browser(t);
  assert.equal(getVisit('').profile,null);
  keepVisit(northline());
  assert.equal(getVisit('').focus,'power');
  assert.equal(getVisit('').profile.employer,'Northline Utilities');
  assert.deepEqual(getVisit('').profile.picks,['pico','microgrid','quality']);
  assert.equal(getVisit('?focus=robotics').profile.employer,undefined);
  assert.equal(getVisit('?focus=all').profile,null);
});
test('each duty is shown only beside the work that answers it',()=>{
  assert.deepEqual(postingAsks(sample),{
    about:['Inspect equipment and report defects','Keep asset records accurate'],
    pico:['Take and record field measurements'], microgrid:['Support reliability studies']});
});
test('the greeting names the employer and quotes the posting without inventing a claim',t=>{
  browser(t);
  assert.equal(greeting('pico'),null);
  keepVisit(northline());
  assert.deepEqual(greeting('pico'),{hello:'Hey Northline Utilities.',line:'From your posting: “Take and record field measurements”. Here is my evidence.'});
  assert.equal(greeting('about').line,'From your posting: “Inspect equipment and report defects” and “Keep asset records accurate”. My evidence is under Experience.');
  assert.equal(greeting('quality').line,'I picked this one with your posting in mind.');
  assert.equal(greeting('trailhead').line,'');
  keepVisit(northline({employer:'Northline Utilities Inc.',asks:{pico:['Record readings.']}}));
  assert.equal(greeting('pico').hello,'Hey Northline Utilities Inc.');
  assert.equal(greeting('pico').line,'From your posting: “Record readings”. Here is my evidence.');
});
test('damaged or older saved visits never produce a greeting',t=>{
  const {tab}=browser(t);
  for(const change of [{employer:''},{employer:7},{employer:'x'.repeat(81)},{employer:'a\nb'}]) {
    keepVisit(northline(change));
    assert.equal(greeting('pico'),null);
    assert.deepEqual(getVisit('?focus=power').profile.picks,['pico','microgrid','quality']);
  }
  for(const asks of [undefined,null,'text',{pico:'text'},{pico:[7]},{pico:['x'.repeat(111)]}]) {
    keepVisit(northline({asks}));
    assert.equal(greeting('pico').line,'I picked this one with your posting in mind.');
  }
  tab.set('employer-visit','not json');
  assert.equal(greeting('pico'),null);
});
test('this browser remembers only the way back, for 90 days, until it is forgotten',t=>{
  const {tab,device}=browser(t), visit=northline(), day=864e5;
  keepVisit(visit);
  assert.equal(device.size,0);
  keepVisit(visit,true);
  const saved=JSON.parse(device.get('employer-page'));
  assert.deepEqual(Object.keys(saved).sort(),['back','employer','until']);
  assert.ok(Math.abs(saved.until-Date.now()-90*day)<5000);
  tab.clear();
  assert.equal(greeting('pico'),null);
  assert.equal(getVisit('').profile,null);
  assert.deepEqual(rememberedPage(),{back:visit.back,employer:'Northline Utilities'});
  assert.equal(rememberedPage(Date.now()+91*day),null);
  for(const back of ['https://evil.example/for#x','/for','/for?preview#northline-AbCdEfGhIjKlMnOpQrS_Ug','/contact.html']) {
    device.set('employer-page',JSON.stringify({back,employer:'X',until:Date.now()+day}));
    assert.equal(rememberedPage(),null);
  }
  // A page that did not open clears its own memory, and leaves another employer's page alone.
  keepVisit(visit,true);
  forgetPage('/for#other-AbCdEfGhIjKlMnOpQrS_Ug');
  assert.equal(tab.size,0);
  assert.equal(device.size,1);
  forgetPage(visit.back);
  assert.equal(device.size,0);
});
test('blocked storage never stops a page from working',t=>{
  const refuse=()=>{throw new Error('denied');};
  globalThis.sessionStorage=globalThis.localStorage={getItem:refuse,setItem:refuse,removeItem:refuse};
  t.after(()=>{delete globalThis.sessionStorage; delete globalThis.localStorage;});
  keepVisit(northline(),true); forgetPage('/for#x');
  assert.equal(greeting('pico'),null);
  assert.equal(rememberedPage(),null);
  assert.equal(getVisit('?focus=power').profile.employer,undefined);
});
test('every allowed employer name fits on the blackboard',()=>{
  const measure=(text,size)=>text.length*size*.46;
  assert.deepEqual(chalkLines('Northline Utilities',measure,1000,412).lines,['Hey Northline','Utilities']);
  assert.deepEqual(chalkLines('ACME',measure,1000,412).lines,['Hey ACME']);
  for(const name of ['Royal Example Consolidated Power and Transmission Services of Northern Ontario','A'.repeat(80)]) {
    const {size,lines}=chalkLines(name,measure,1000,412);
    assert.equal(lines.join(' '),'Hey '+name);
    assert.ok(lines.length<=2 && size>=30);
  }
});
test('coming back to an employer page in the same tab does not count as another opening',()=>{
  const script=read('assets/js/for.js');
  assert.ok(script.indexOf('employerVisit()?.back === here')<script.indexOf('keepVisit({focus'));
  assert.match(read('assets/js/selection.js'),/new Set\(returning \? \['view'\] : \[\]\)/);
});
test('every public page can offer the way back, and none names an employer in its own files',()=>{
  for(const page of ['workbench','projects','research','about','contact','pico','ut-wind']) assert.match(read(page+'.html'),/class="folio-mark"/);
  assert.match(read('index.html'),/<header class="cover-nav">\s*<a class="signature"/);
  for(const [page,id] of [['about','about'],['contact','contact'],['research','research'],['pico','pico'],['ut-wind','utwind']])
    assert.match(read(page+'.html'),new RegExp('<p class="employer-note" data-greeting="'+id+'" hidden></p>'));
});
test('the Projects heading greets an employer in one style, as other headings are set',()=>{
  const script=read('assets/js/portfolio.js');
  assert.match(script,/heading\.textContent = greeting\(''\)\.hello;/);
  assert.doesNotMatch(script,/\bemphasis\b/);
});
