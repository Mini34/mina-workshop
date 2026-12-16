import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {createHash,randomBytes,createCipheriv} from 'node:crypto';
import {linksFor, optOut, selection, unlock, validSelection} from '../assets/js/selection.js';
import {studyKinds} from '../assets/js/study-models.js';
import {getVisit,briefs} from '../assets/js/visitor-profiles.js';

const read = path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
const catalog=JSON.parse(read('assets/data/work.json'));
const {projects,topics}=catalog;
const demo={version:1,topic:'calibration',level:'priority',employer:'Example',study:'drift',seed:0,picks:['pico','quality','utwind']};
test('all subjects point to complete studies, real notes and public repositories',()=>{
  assert.equal(Object.keys(topics).length,15);
  assert.equal(Object.values(projects).filter(p=>p.repo).length,5);
  for(const [name,item] of Object.entries(topics)){
    assert.ok(studyKinds.includes(item.study));
    assert.equal(new Set(item.picks).size,3);
    assert.ok(item.picks.some(id=>projects[id].repo),name);
    for(const id of item.picks){
      const p=projects[id], urls=linksFor(id,name,catalog);
      assert.ok(existsSync(new URL('../assets/img/'+p.image,import.meta.url)));
      assert.ok(read('projects.html').includes('#bench-'+id));
      const u=new URL(urls.page,'https://minasoliman.ca/');
      if(u.hash&&!u.hash.startsWith('#project-')) assert.ok(read('projects.html').includes('id="'+u.hash.slice(1)+'"'));
      assert.ok(existsSync(new URL('..'+u.pathname,import.meta.url)));
      const visit=getVisit(u.search);
      assert.equal(visit.focus,item.focus);
      if(Object.hasOwn(briefs,name)) assert.equal(visit.brief,name);
      assert.ok(!u.searchParams.has('v'));
      if(p.repo) {
        assert.ok(read('assets/js/projects.js').includes('https://github.com/Mini34/'+p.repo+'"'));
        assert.match(urls.github,/\/tree\/[0-9a-f]{40}#[a-z-]+$/);
        assert.ok(p.tests > 0);
      }
    }
  }
});
test('unlisted page uses a no-referrer policy and avoids tracking parameters and public indexing',()=>{
  assert.match(read('work.html'),/name="robots" content="noindex/);
  assert.match(read('work.html'),/name="referrer" content="no-referrer"/);
  assert.doesNotMatch(read('sitemap.xml'),/work\.html/);
  assert.doesNotMatch(read('work.html')+read('assets/data/work.json'),/[?&]utm_/i);
  assert.match(read('.github/workflows/pages.yml'),/work\.html/);
  assert.match(read('tools/version_styles.py'),/\/selections\//);
});
test('unknown subjects have no effect and previews never request the service',async()=>{
  for(const topic of ['__proto__','constructor','unknown','calibration']){
    const local=await selection(catalog,new URL('http://127.0.0.1/work.html?topic='+topic+'&v=abcd'));
    assert.equal(local.topic,topic==='calibration'?topic:'general');
    assert.ok(!local.ref && !local.employer);
  }
  assert.ok(validSelection(demo,demo.topic,catalog));
  for(const override of [{level:'standard'},{picks:['pico','pico','pico']},{topic:'general'},{study:'other'},{seed:-1},{employer:123}])
    assert.ok(!validSelection({...demo,...override},demo.topic,catalog));
  assert.ok(optOut({doNotTrack:'yes'},{}));
  assert.ok(optOut({globalPrivacyControl:true},{}));
  assert.ok(!optOut({},{}));
});
test('only the exact link opens its packet. The remote lookup receives a one-way reference',async()=>{
  const key=randomBytes(16),token=key.toString('base64url'),iv=randomBytes(12);
  const ref=createHash('sha256').update(key).digest('hex');
  const cipher=createCipheriv('aes-128-gcm',key,iv);
  cipher.setAAD(Buffer.from(ref));
  const blob=Buffer.concat([iv,cipher.update(JSON.stringify(demo)),cipher.final(),cipher.getAuthTag()]);
  const result=await unlock(token,async key=>{assert.equal(key,ref);return blob.toString('base64url');});
  assert.deepEqual(result,{data:demo,ref});
  blob[20]^=1;
  await assert.rejects(unlock(token,async()=>blob.toString('base64url')));
  await assert.rejects(unlock('bad-url',()=>assert.fail()));
});
