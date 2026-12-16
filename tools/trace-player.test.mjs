import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {acSample} from '../assets/js/demos.js';
import {axes, linePath, modelFor, reading, sampleLabel, tickValue, verticalScale} from '../assets/js/plot-data.js';
import {converterCases} from '../assets/js/quality-ut-wind-data.js';
import {linksFor} from '../assets/js/selection.js';
import {studyKinds, studyModel} from '../assets/js/study-models.js';
import {attachTracePlayer, sampleAt} from '../assets/js/trace-player.js';
import {previewPath, startupPreview, upperPreview} from '../assets/js/trace-previews.js';
import {getVisit} from '../assets/js/visitor-profiles.js';

const file = path=>readFileSync(new URL('../'+path,import.meta.url));
const library = JSON.parse(file('assets/data/work.json'));

test('the first and last samples have the correct physical units and timing',()=>{
  assert.deepEqual(Object.keys(axes),studyKinds);
  assert.equal(sampleLabel('drift',12),'120 min');
  assert.equal(sampleLabel('dispatch',0),'1 h');
  assert.equal(sampleLabel('dispatch',11),'12 h');
  assert.equal(sampleLabel('quality',6),'cycle 6');
  assert.equal(sampleLabel('startup',20),'400 ms');
  assert.equal(sampleLabel('telemetry',0),'sample 0');
  assert.equal(sampleLabel('throughput',15),'16 min');
  assert.equal(sampleLabel('service',19),'20 min');
  assert.equal(sampleLabel('supply',0),'0 h');
  assert.equal(reading('startup',63.213),'63.21%');
  assert.equal(reading('drift',18.257),'18.26 °C');
  assert.equal(linePath([21,11],i=>i,n=>n,true),'M0.00 21.00H1.00V11.00');
});

test('no reading leaves the chart over the entire control range for every model',()=>{
  for (const seed of [0,1,99,6712,1013197,2**32-1]) {
    for (const kind of studyKinds) {
      const base=studyModel(kind,seed);
      const fixed=verticalScale(kind,seed,base);
      assert.ok(axes[kind].focus<base.lines[0].values.length);
      for(let step=0;step<=Math.round((base.max-base.min)/base.step);step++) {
        const model=studyModel(kind,seed,base.min+step*base.step);
        const {low,high,ticks}=verticalScale(kind,seed,model);
        if (!['throughput','service'].includes(kind)) assert.deepEqual(ticks,fixed.ticks);
        assert.ok(ticks.length>=4 && ticks.length<=7 && high>low);
        assert.ok(ticks.every((n,i)=>!i || n>ticks[i-1]));
        for(const line of model.lines){
          assert.ok(line.values.every(v=>v>=low-1e-9 && v<=high+1e-9),kind);
          const path=linePath(line.values,i=>tickValue(kind,i),v=>high-v,axes[kind].stepped);
          assert.doesNotMatch(path,/NaN|Infinity/);
        }
      }
    }
  }
});

test('every issued topic opens its corresponding public model without sending a private selection',()=>{
  for(const [topic,def] of Object.entries(library.topics)){
    for(const id of def.picks) {
      const urls=linksFor(id,topic,library);
      for(const href of [urls.all,urls.page,urls.bench]) {
        const url=new URL(href,'https://minasoliman.ca');
        assert.ok([...url.searchParams.keys()].every(k=>['focus','brief','model'].includes(k)));
        if (url.pathname!=='/projects.html')continue;
        assert.equal(modelFor(getVisit(url.search),url.searchParams.get('model')),def.study,topic);
      }
    }
  }
  assert.equal(modelFor(getVisit('?focus=consulting'),'__proto__'),'supply');
  assert.equal(modelFor(getVisit('?focus=power&brief=backup-power')),'dispatch');
  assert.equal(modelFor(getVisit('?focus=hardware&brief=calibration')),'drift');
  assert.equal(modelFor(getVisit(''),'invalid'),'drift');
});

test('the miniature startup traces reproduce equally spaced archived sample means',()=>{
  for(const [id,preview] of [['low',startupPreview],['high',upperPreview]]) {
    const samples=converterCases[id].view.signals.out;
    assert.equal(preview.length,61);
    assert.deepEqual(preview, Array.from({length:61},(_,i)=>
      Number(samples[Math.round(i*(samples.length-1)/60)][0].toFixed(1))));
    assert.equal(previewPath(id).split('L').length,61);
  }
  assert.equal((100*converterCases.low.events[5]/18).toFixed(2),'51.49');
  assert.equal(converterCases.high.events[5],null);
  assert.match(previewPath('pico'),/^M2 27\.00/);
  assert.doesNotMatch(file('assets/js/case-studies.js').toString(), /from ['"].*quality-ut-wind/);
});

test('the AC marker matches the RMS value, frequency and phase of the plotted waveform',()=>{
  for(const rms of [90,120,135]) {
    const values=Array.from({length:400},(_,i)=>acSample(rms,i).volts);
    assert.ok(Math.abs(Math.sqrt(values.reduce((s,n)=>s+n*n,0)/400)-rms)<1e-10);
    assert.ok(Math.abs(values[50]-Math.SQRT2*rms)<1e-10);
    assert.ok(Math.abs(values[350]+Math.SQRT2*rms)<1e-10);
    assert.equal(acSample(rms,200).ms,1000/60);
  }
});

test('certificate is shared across the portfolio and workshop without camera metadata',()=>{
  const project=library.projects.utek;
  assert.equal(project.image,'utek-consulting-2026.webp');
  assert.match(project.alt,/Mina Soliman.*third place.*November 22, 2026/);
  for(const path of ['projects.html','assets/js/portfolio.js','assets/js/quality-workshop.js']){
    assert.ok(file(path).toString().includes('assets/img/'+project.image));
  }
  const data=file('assets/img/'+project.image);
  assert.equal(data.subarray(8,12).toString(),'WEBP');
  assert.equal(data.readUInt32LE(4)+8,data.length);
  for(let p=12;p<data.length;){
    const tag=data.subarray(p,p+4).toString();
    assert.ok(!['EXIF','XMP '].includes(tag));
    const n=data.readUInt32LE(p+4);
    if(tag==='VP8 ') assert.deepEqual([data.readUInt16LE(p+14),data.readUInt16LE(p+16)],[1452,1122]);
    p+=8+n+(n%2);
  }
});

test('sample inspection clamps to the first and last reading and rounds to the nearest step',()=>{
  assert.equal(sampleAt(-1,10,60,5),10);
  assert.equal(sampleAt(.32,10,60,5),25);
  assert.equal(sampleAt(.5,0,5380,1),2690);
  assert.equal(sampleAt(3,0,18000,10),18000);
});

test('one player at a time, with manual resume, visibility pauses and complete teardown',t=>{
  const frames=new Map(), observers=[];
  let frame=0;
  const media=Object.assign(new EventTarget(),{matches:true});
  const doc=Object.assign(new EventTarget(),{
    hidden:false,documentElement:{classList:{contains:()=>false}}
  });
  const env={document:doc,window:new EventTarget(),location:{search:''},matchMedia:()=>media,
    requestAnimationFrame(callback){frames.set(++frame,callback);return frame;},
    cancelAnimationFrame(id){frames.delete(id);},
    IntersectionObserver:class {
      constructor(callback){this.notify=callback;observers.push(this);}
      observe(target){this.target=target;}
      disconnect(){this.target=null;}
    }
  };
  for (const [key,value] of Object.entries(env)) {
    const original=Object.getOwnPropertyDescriptor(globalThis,key);
    Object.defineProperty(globalThis,key,{value,configurable:true});
    t.after(()=>{if(original)Object.defineProperty(globalThis,key,original);else delete globalThis[key];});
  }
  function advance(now) {
    const callbacks=[...frames.values()];
    frames.clear();
    for(const callback of callbacks) callback(now);
  }
  function setup(){
    const input=Object.assign(new EventTarget(),{min:'0',max:'10',step:'1',valueAsNumber:10});
    const label={};
    const button=Object.assign(new EventTarget(),{dataset:{subject:'test'},
      querySelector:()=>label,setAttribute(name,value){this[name]=value;}});
    const classes=new Set();
    const surface=Object.assign(new EventTarget(),{isConnected:true,classList:{
      add:key=>classes.add(key),remove:key=>classes.delete(key)},
      getBoundingClientRect:()=>({left:10,width:200}),setPointerCapture(){},querySelector:()=>true});
    const samples=[];
    const player=attachTracePlayer({input,button,surface,duration:1000,render:(n,moving)=>samples.push([n,moving])});
    const click=()=>button.dispatchEvent(new Event('click'));
    const pointer=(type,clientX)=>surface.dispatchEvent(Object.assign(new Event(type),{clientX,button:0,isPrimary:true,pointerId:1}));
    return {player,input,button,label,click,pointer,samples,classes,surface};
  }
  const a=setup(),b=setup();
  assert.equal(a.label.textContent,'Play');
  assert.equal(frames.size,0);
  assert.equal(observers.length,2,'no motion introductions when reduced motion is requested');
  a.click();advance(50);advance(450);
  assert.deepEqual(a.samples.at(-1),[4,true]);
  a.click();advance(510);
  assert.deepEqual(a.samples.at(-1),[4,false]);
  assert.equal(a.label.textContent,'Resume');
  a.click();advance(550);advance(850);
  assert.equal(a.input.valueAsNumber,7);
  b.click();
  assert.equal(a.label.textContent,'Resume');
  assert.equal(frames.size,1);
  advance(900);advance(1900);
  assert.equal(b.input.valueAsNumber,10);
  assert.equal(b.label.textContent,'Replay');
  assert.equal(frames.size,0);
  b.click();
  assert.equal(b.input.valueAsNumber,0);
  b.pointer('pointerdown',35);b.pointer('pointermove',175);b.pointer('pointerup',175);
  assert.deepEqual(b.samples.at(-1),[8,false]);
  b.pointer('pointermove',0);
  assert.equal(b.input.valueAsNumber,8);
  b.click();
  doc.hidden=true;doc.dispatchEvent(new Event('visibilitychange'));
  assert.equal(frames.size,0);
  doc.hidden=false;
  a.click();
  observers[0].notify([{isIntersecting:false}]);
  assert.equal(frames.size,0);
  a.click();
  media.dispatchEvent(new Event('change'));
  assert.equal(frames.size,0);
  a.input.valueAsNumber=0;
  a.input.dispatchEvent(new Event('input'));
  assert.equal(a.label.textContent,'Play');
  a.click();a.player.destroy();b.player.destroy();
  a.click();b.click();
  assert.equal(frames.size,0);
  assert.equal(a.classes.size,0);
  assert.ok(observers.every(o=>!o.target));
});
