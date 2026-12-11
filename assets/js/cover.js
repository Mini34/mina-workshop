import * as T from '../vendor/three.module.min.js';
import { RoomEnvironment } from '../vendor/RoomEnvironment.js';
import { signal, flux, bloom, field } from './cover-scenes.js';

const cover=document.querySelector('.cover');
const stage=cover.querySelector('.cover-stage');
const canvas=stage.querySelector('canvas');
const picker=stage.querySelector('.cover-picker');
const pause=stage.querySelector('#motion-toggle');
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const small=matchMedia('(max-width:740px)');
const modes=[
  {key:'stack',name:'Signal',make:signal},
  {key:'flux',name:'Flux',make:flux},
  {key:'bloom',name:'Bloom',make:bloom},
];
let frame=0, stopped=false;

function fallback() {
  stopped=true;
  cancelAnimationFrame(frame);
  picker.hidden=pause.hidden=true;
  cover.removeAttribute('data-live');
  cover.removeAttribute('data-animated');
  cover.dataset.mode='stack';
  document.documentElement.dataset.theme='stack';
  cover.style.removeProperty('--lift');
  cover.style.removeProperty('--title');
}

function setup() {
  const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true,powerPreference:'low-power'});
  const scene=new T.Scene();
  const camera=new T.PerspectiveCamera(31,1,.1,80);
  const bg=field();
  scene.add(bg.mesh);
  const key=new T.DirectionalLight(0xfff9f5,2.35);
  const fill=new T.HemisphereLight(0xeef6ff,0xffebe2,1.12);
  const rim=new T.DirectionalLight(0xe7f4ff,1.3);
  rim.position.set(3,3,-4);
  scene.add(key,fill,rim);
  const cursor=new T.Vector2(), target=new T.Vector2();
  let active, index=0, visible=true, playing=!reduced.matches;
  let previousTravel, w,h,last=0,time=0,spin=0,angle=0,drag,entrance=0;

  function request(){
    if (!frame && visible && !stopped && !document.hidden) frame=requestAnimationFrame(draw);
  }
  function resize(){
    w=stage.clientWidth; h=stage.clientHeight;
    if (!w || !h) return;
    const density=Math.min(2,Math.max(devicePixelRatio,1.25),Math.sqrt(2150000/(w*h)));
    renderer.setDrawingBufferSize(w,h,density);
    camera.aspect=w/h;
    camera.setViewOffset(w,h,0,h*(small.matches ? .03 : -.038),w,h);
    camera.updateProjectionMatrix();
    request();
  }
  function draw(now) {
    frame=0;
    if (stopped || !visible || document.hidden || !h) return;
    if (playing && !drag && now-last<1000/48) {request();return;}
    const dt=Math.min(.065,(now-last)/1000);
    last=now;
    if(playing) time+=dt;
    const easing=playing ? 1-Math.exp(-dt*7) : 1;
    cursor.lerp(target,easing);
    spin+=(angle-spin)*easing;
    const depth=cover.offsetHeight-h;
    const fraction=playing && depth>0 ? T.MathUtils.clamp(-cover.getBoundingClientRect().top/depth,0,1) : 0;
    const travel=T.MathUtils.smoothstep(fraction,0,1);
    if (travel!==previousTravel) {
      cover.style.setProperty('--title',1-T.MathUtils.smoothstep(fraction,.02,.54));
      cover.style.setProperty('--lift',(-.12*h*travel)+'px');
      previousTravel=travel;
    }
    const size=small.matches ? Math.min(.84*w,.41*h) : Math.min(.60*w,.53*h);
    const extent=[3.33,3.16,3.54][index];
    camera.position.z=(extent*h/size)/(2*Math.tan(T.MathUtils.degToRad(camera.fov/2)))*(1-.49*travel);
    if (scene.fog) {
      // Keep the copper assembly clear when the camera backs up on narrow displays.
      scene.fog.near=camera.position.z+1.55;
      scene.fog.far=camera.position.z+10;
    }
    key.position.set(-4+cursor.x*3,5-cursor.y,3);
    bg.update(w,h,time,cursor,index,travel);
    active.update(time,cursor,travel,spin);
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
    if(index && !scene.environment) {
      const studio=new RoomEnvironment(), env=new T.PMREMGenerator(renderer);
      scene.environment=env.fromScene(studio,.04).texture;
      scene.environmentIntensity=.37;
      studio.dispose(); env.dispose();
    }
    active=mode.scene ??= mode.make();
    scene.fog=index===1 ? new T.Fog(0xf7f1ec,10,17) : null;
    key.intensity=[2.35,1.48,1.25][index];
    fill.intensity=index===1 ? .83 : 1.12;
    rim.intensity=[1.3,.65,.58][index];
    scene.add(active.root);
    cover.dataset.mode=mode.key;
    document.documentElement.dataset.theme=mode.key;
    document.querySelector('#scene-number').textContent=String(index+1).padStart(2,'0');
    picker.querySelector('.scene-name').textContent=mode.name;
    entrance=performance.now();
    angle=spin=0;
    request();
  }
  function motion(enabled) {
    playing=enabled;
    target.set(0,0);
    pause.title=playing?'Pause motion':'Play motion';
    pause.setAttribute('aria-label',pause.title);
    pause.querySelector('path').setAttribute('d',playing?'M7 4v12M13 4v12':'M6 4l9 6-9 6Z');
    cover.toggleAttribute('data-animated',playing);
    document.documentElement.classList.toggle('motion-off',!playing);
    document.dispatchEvent(new CustomEvent('studio-motion',{detail:playing}));
    request();
  }
  picker.querySelectorAll('button').forEach((button,i)=>button.addEventListener('click',()=>{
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
  document.addEventListener('visibilitychange',request);
  canvas.addEventListener('webglcontextlost',fallback,{once:true});
  motion(playing);
  resize();
  const initial=new URLSearchParams(location.search).get('cover');
  show(Math.max(0,modes.findIndex(mode=>mode.key===initial)));
  picker.hidden=pause.hidden=false;
}
try {setup();} catch(error) { console.warn('Using cover poster',error); fallback(); }
