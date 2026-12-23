import { coverMotion } from './cover-motion.js';
import { stories, composition, duration } from './cover-story.js';
import * as T from '../vendor/three.module.min.js';
import { RoomEnvironment } from '../vendor/RoomEnvironment.js';
import { signal, flux, bloom, field } from './cover-scenes.js';
import { mountWelcome } from './visitor.js';
import { endInvitation } from './visit-memory.js';

const cover=document.querySelector('.cover');
const stage=cover.querySelector('.cover-stage');
const canvas=stage.querySelector('canvas');
const picker=stage.querySelector('.cover-picker');
const pause=stage.querySelector('#motion-toggle');
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const small=matchMedia('(max-width:740px)');
const modes=[
  {key:'stack',name:'Pico 2 W',make:signal},
  {key:'flux',name:'SafeSpool',make:flux},
  {key:'bloom',name:'Rotor',make:bloom},
];
cover.dataset.mode=document.documentElement.dataset.theme;
const chapters=[...stage.querySelectorAll('.chapter')];
const enter=stage.querySelector('.enter');
const goalText=stage.querySelector('.cover-intro');
const endScreen=stage.querySelector('.story-end');
const resume= document.querySelector('#resume-dialog');
const visitButton = stage.querySelector('#visit-button');
const welcome = mountWelcome(() => location.assign(window.portfolioURL('workbench.html')));
const scrollRange = () => document.documentElement.scrollHeight - innerHeight;
const reachedEnd = () => scrollY > 0 && scrollRange() - scrollY <= 1;
const atBottom = () => cover.hasAttribute('data-animated') &&
  stage.hasAttribute('data-ending') && reachedEnd();
const scheduleWelcome = endInvitation(() => {
  if (atBottom() && !stage.querySelector('#page-links.is-open')) welcome();
});
function updateInvitation() {
  const complete = atBottom();
  visitButton.disabled = !complete;
  scheduleWelcome(complete && !document.hidden);
}
const motionAllowed=()=>!reduced.matches && !document.documentElement.classList.contains('motion-off');
let frame=0, stopped=false;

function labelEnter(label,accessible=label) {
  enter.querySelector('span').textContent=label;
  enter.setAttribute('aria-label',accessible);
}

function setStory(mode) {
  const story=stories[mode];
  [story.project,story.result].forEach(([category,name,unit,copy],i)=>{
    const chapter=chapters[i];
    chapter.querySelector('.eyeline').textContent=category;
    chapter.querySelector('h2 span').textContent=name;
    chapter.querySelector('em').textContent=unit;
    chapter.querySelector('.story-copy').textContent=copy;
    const note = {pico:'pico.html',utwind:'ut-wind.html'}[story.key] ?? 'projects.html#'+story.note;
    const target=i ? 'workbench.html?demo=story#bench-'+story.key : note;
    chapter.querySelector('a').href=window.portfolioURL(target);
  });
}

function setChapter(chapter,opacity) {
  chapter.style.setProperty('--reveal',opacity);
  const hidden=opacity<.38;
  if(chapter.inert!==hidden) {
    chapter.inert=hidden;
    chapter.setAttribute('aria-hidden',String(hidden));
  }
}

function fallback() {
  stopped=true;
  cancelAnimationFrame(frame);
  picker.hidden=pause.hidden=true;
  cover.removeAttribute('data-live');
  cover.removeAttribute('data-animated');
  stage.style.removeProperty('--framed');
  enter.classList.remove('back-up');
  chapters.forEach(c=>setChapter(c,0));
  stage.removeAttribute('data-ending');
  updateInvitation();
  stage.style.removeProperty('--progress');
  labelEnter('Open workbench');
  cover.style.removeProperty('--lift');
  cover.style.removeProperty('--title');
  goalText.inert=false;
}

function setup() {
  const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true,powerPreference:'low-power'});
  const scene=new T.Scene();
  const camera=new T.PerspectiveCamera(31,1,.1,80);
  const bg=field();
  const drive=coverMotion();
  scene.add(bg.mesh);
  const key=new T.DirectionalLight(0xfff9f5,2.35);
  const fill=new T.HemisphereLight(0xeef6ff,0xffebe2,1.12);
  const rim=new T.DirectionalLight(0xe7f4ff,1.3);
  rim.position.set(3,3,-4);
  scene.add(key,fill,rim);
  const cursor=new T.Vector2(), target=new T.Vector2();
  let active, index=0, visible=true, playing=motionAllowed();
  let previousProgress, w,h,last=0,time=0,spin=0,angle=0,drag,entrance=0;
  let tour=null, lastLabel='';
  function cancelTour(){ tour=null; }
  function setTourLabel(p) {
    const label = !playing || cover.offsetHeight<=h ? 'Open workbench' :
      reachedEnd() ? 'Back to top' : tour ? 'Stop scroll' : p>.01 ? 'Continue' : 'Scroll to explore';
    if (label===lastLabel) return;
    lastLabel=label;
    labelEnter(label,label==='Scroll to explore'?'Scroll to explore, or play the six-second cover tour':label);
    enter.classList.toggle('back-up',label==='Back to top');
  }
  enter.addEventListener('click',event=>{
    if(stopped || !playing || cover.offsetHeight<=h || event.ctrlKey || event.shiftKey || event.metaKey || event.altKey) return;
    event.preventDefault();
    if(tour && !reachedEnd()) { cancelTour(); return; }
    const p=T.MathUtils.clamp(-cover.getBoundingClientRect().top/scrollRange(),0,1);
    if (reachedEnd()) { cancelTour(); cover.scrollIntoView(); return; }
    tour={time:performance.now(),from:p};
    request();
  });
  // Native scrolling always wins. No wheel or touch events are consumed.
  for(const type of ['wheel','touchstart','pointerdown','keydown']) {
    window.addEventListener(type,event=>{
      const activating=enter.contains(event.target) &&
        (type==='pointerdown' || type==='touchstart' || (type==='keydown' && event.key==='Enter'));
      if (!activating) cancelTour();
    },{passive:true});
  }
  document.querySelector('#resume-link').addEventListener('click',cancelTour);

  function request(){
    if (!frame && visible && !stopped && !document.hidden) frame=requestAnimationFrame(draw);
  }
  function resize(){
    w=stage.clientWidth; h=stage.clientHeight;
    if (!w || !h) return;
    const density=Math.min(2,Math.max(devicePixelRatio,1.25),Math.sqrt(2150000/(w*h)));
    renderer.setDrawingBufferSize(w,h,density);
    camera.aspect=w/h;
    previousProgress=undefined;
    drive.reset();
    camera.updateProjectionMatrix();
    request();
  }
  const visitor = document.getElementById('visitor');
  visitor?.addEventListener('close', () => { drive.reset(); request(); });
  function draw(now) {
    frame=0;
    if (stopped || !visible || document.hidden || resume.open || visitor?.open || !h) return;
    // Allow a full 60 Hz while the visitor spins an assembly.
    const interval=drive.state.boost>.015 ? 1000/60-1 : 1000/48;
    if (playing && !drag && now-last<interval) {request();return;}
    const dt=Math.min(.065,(now-last)/1000);
    last=now;
    if(playing) time+=dt;
    const easing=playing ? 1-Math.exp(-dt*7) : 1;
    cursor.lerp(target,easing);
    spin+=(angle-spin)*easing;
    const depth=cover.offsetHeight-h;
    if (tour && playing) {
      const next=Math.min(1,tour.from+Math.max(0,now-tour.time)/duration);
      window.scrollTo({top:next*scrollRange(),behavior:'instant'});
      if(next>=1) cancelTour();
    }
    const range = scrollRange();
    const fraction=playing && depth>0 && range>0 ? T.MathUtils.clamp(-cover.getBoundingClientRect().top/range,0,1) : 0;
    const response=drive.advance(fraction,depth/h,playing ? dt : 0);
    setTourLabel(fraction);
    const {title:visibility,travel,side,framed,project,result,finish,zoom}=composition(fraction);
    const narrow=small.matches || w/h<1.06;
    if (fraction!==previousProgress) {
      cover.style.setProperty('--title',visibility);
      goalText.inert=visibility<.38;
      cover.style.setProperty('--lift',(-.085*h*(1-visibility))+'px');
      stage.style.setProperty('--progress',fraction);
      stage.style.setProperty('--framed',framed);
      stage.style.setProperty('--object-x',(50+side*22.8)+'%');
      stage.toggleAttribute('data-ending',finish>.52);
      updateInvitation();
      stage.toggleAttribute('data-narrow',narrow);
      setChapter(chapters[0],project);
      setChapter(chapters[1],result);
      setChapter(endScreen,finish);
      camera.setViewOffset(w,h,narrow?0:-.228*w*side,
        h*(narrow ? .03+.167*framed : -.058+.052*framed),w,h);
      previousProgress=fraction;
    }
    const initialSize=narrow?Math.min(.84*w,.41*h):Math.min(.6*w,.52*h);
    const featureSize=narrow?Math.min(.65*w,.287*h):Math.min(.405*w,.574*h);
    const size=T.MathUtils.lerp(initialSize,featureSize,framed);
    const extent=[3.30,3.33,3.08][index];
    camera.position.z=(extent*h/size)/(2*Math.tan(T.MathUtils.degToRad(camera.fov/2)))*(1-.53*zoom);
    if (scene.fog) {
      // Keep the copper assembly clear when the camera backs up on narrow displays.
      scene.fog.near=camera.position.z+1.55;
      scene.fog.far=camera.position.z+10;
    }
    key.position.set(-4+cursor.x*3,5-cursor.y,3);
    // Once the workshop fills the frame we can suspend the GPU entirely.
    if (finish>=1 && cover.hasAttribute('data-live')) {
      // Keep the end position as the starting point for a reverse scroll.
      drive.reset(fraction);
      if (tour) request();
      return;
    }
    bg.update(w,h,time,cursor,index,travel);
    active.update(time,cursor,travel,spin,response);
    const intro=playing ? 1-T.MathUtils.smoothstep(now-entrance,0,640) : 0;
    active.root.scale.setScalar(1-.18*intro);
    active.root.rotation.y-=.48*intro;
    renderer.render(scene,camera);
    if (!cover.hasAttribute('data-live')) cover.setAttribute('data-live','');
    if(playing) request();
  }
  function show(next) {
    if(active) scene.remove(active.root);
    index=(next+modes.length)%modes.length;
    const mode=modes[index];
    if(!scene.environment) {
      const studio=new RoomEnvironment(), env=new T.PMREMGenerator(renderer);
      scene.environment=env.fromScene(studio,.04).texture;
      scene.environmentIntensity=.37;
      studio.dispose(); env.dispose();
    }
    active=mode.scene ??= mode.make();
    scene.fog=index===1 ? new T.Fog(0xf7f1ec,10,17) : null;
    key.intensity=[2.35,2.1,1.25][index];
    fill.intensity=index===1 ? 1.19 : 1.12;
    rim.intensity=[1.3,.65,.58][index];
    scene.add(active.root);
    cover.dataset.mode=mode.key;
    document.documentElement.dataset.theme=mode.key;
    setStory(mode.key);
    const address=new URL(location.href);
    if(mode.key==='stack') address.searchParams.delete('cover');
    else address.searchParams.set('cover', mode.key);
    history.replaceState(history.state,'',address);
    document.querySelector('#scene-number').textContent=String(index+1).padStart(2,'0');
    picker.querySelector('.scene-name').textContent=mode.name;
    entrance=performance.now();
    angle=spin=0;
    drive.reset();
    request();
  }
  function motion(enabled) {
    cancelTour();
    playing=enabled;
    previousProgress=undefined;
    drive.reset();
    target.set(0,0);
    pause.title=playing?'Pause motion':'Play motion';
    pause.setAttribute('aria-label',pause.title);
    pause.querySelector('path').setAttribute('d',playing?'M7 4v12M13 4v12':'M6 4l9 6-9 6Z');
    cover.toggleAttribute('data-animated',playing);
    if(playing && new URLSearchParams(location.search).has('motion')) {
      const url=new URL(location.href);
      url.searchParams.delete('motion');
      history.replaceState(history.state,'',url);
    }
    document.documentElement.classList.toggle('motion-off',!playing);
    document.dispatchEvent(new CustomEvent('studio-motion',{detail:playing}));
    request();
  }
  picker.querySelectorAll('button').forEach((button,i)=>button.addEventListener('click',()=>{
    scheduleWelcome(false);
    // A new scene always starts with its fully assembled form.
    if (cover.getBoundingClientRect().top < -1) cover.scrollIntoView({behavior:'instant'});
    show(index+(i?1:-1));
  }));
  pause.addEventListener('click',()=>{
    if (cover.getBoundingClientRect().top < -1) cover.scrollIntoView({behavior:'instant'});
    motion(!playing);
  });
  reduced.addEventListener('change',()=>motion(!reduced.matches));
  stage.addEventListener('pointermove',event=>{
    if (drag?.id===event.pointerId) {
      angle=drag.start+(event.clientX-drag.x)*Math.PI/Math.min(w,660);
      request();
    } else if(playing && event.pointerType!=='touch') {
      const box=stage.getBoundingClientRect();
      target.set(2*(event.clientX-box.left)/w-1,2*(event.clientY-box.top)/h-1);
    }
  });
  canvas.addEventListener('pointerdown',event=>{
    if(!event.isPrimary || event.button!==0) return;
    drag={id:event.pointerId,x:event.clientX,start:angle};
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener('lostpointercapture',()=>{drag=null;target.set(0,0);});
  stage.addEventListener('pointerleave',()=>target.set(0,0));
  new ResizeObserver(resize).observe(stage);
  new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;request();}).observe(stage);
  window.addEventListener('scroll',request,{passive:true});
  document.addEventListener('visibilitychange',()=>{cancelTour();drive.reset();updateInvitation();request();});
  window.addEventListener('pagehide',()=>scheduleWelcome(false));
  resume.addEventListener('close',()=>{drive.reset();request();});
  canvas.addEventListener('webglcontextlost',fallback,{once:true});
  motion(playing);
  resize();
  const initial=new URLSearchParams(location.search).get('cover');
  show(Math.max(0,modes.findIndex(mode=>mode.key===initial)));
  picker.hidden=pause.hidden=false;
}
if (new URLSearchParams(location.search).get('still')==='1') fallback();
else {
  try { setup(); }
  catch(error) { console.warn('Using cover poster',error); fallback(); }
}
