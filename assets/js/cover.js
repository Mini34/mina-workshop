import * as THREE from '../vendor/three.module.min.js';
import { RoomEnvironment } from '../vendor/RoomEnvironment.js';
import { GLTFLoader } from '../vendor/GLTFLoader.js';

const cover = document.querySelector('.cover');
const frame = cover.querySelector('.kinetic');
const canvas = frame.querySelector('canvas');
const controls = cover.querySelector('.light-settings');
const pause = document.querySelector('#motion-toggle');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
let playing = !reduced.matches;
let running = true;
let raf = 0;
let last = 0;
let time = 0;
let drag;
const target = new THREE.Vector2();
const current = new THREE.Vector2();
const colors = {
  ember: [0xff633e, 0xff9353, 0xffcae4],
  ice: [0x65eaff, 0x59bcff, 0xabecff],
  ultraviolet: [0xbf69ff, 0xc15aff, 0xe2c0ff],
};

function fallback() {
  running = false;
  cancelAnimationFrame(raf);
  controls.hidden = true;
  frame.removeAttribute('data-rendered');
}

async function setup() {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' });
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 1, .1, 40);
  const {scene: model} = await new GLTFLoader().loadAsync('assets/models/kinetic.glb');
  const environment = new RoomEnvironment();
  // Coloured studio reflections continue the mauve sky and warm horizon.
  environment.traverse(mesh => {
    if (!mesh.isMesh) return;
    if (mesh.material.emissiveIntensity > 1) {
      mesh.material.emissive.set(mesh.position.x < -1 ? '#ffc4ae' : '#d8c8ff');
    } else mesh.material.color.set(mesh.isInstancedMesh ? '#604589' : '#b399e9');
  });
  const horizon = new THREE.Mesh(new THREE.CylinderGeometry(9,9,1.65,64,1,true),
    new THREE.MeshBasicMaterial({color:0xff966e,side:THREE.BackSide}));
  horizon.position.y=-1.4;
  environment.add(horizon);
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(environment, .025).texture;
  environment.dispose();
  pmrem.dispose();
  scene.environmentIntensity = .85;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const key = new THREE.DirectionalLight(0xffe2bd, 3.2);
  const rim = new THREE.DirectionalLight(0xb2afff, 4.8);
  rim.position.set(4, 2, -3);
  const fill = new THREE.PointLight(0xff856a, 12, 9);
  fill.position.set(-1,-1.4,2);
  const core = new THREE.PointLight(0xff915a, 1.9, 2.8);
  scene.add(key, rim, fill, core, new THREE.HemisphereLight(0xffe1ea,0x653779,1.55));
  const assembly = new THREE.Group();
  assembly.add(model);
  model.position.sub(new THREE.Box3().setFromObject(model).getCenter(new THREE.Vector3()));
  scene.add(assembly);
  const nucleus = model.getObjectByName('Vermilion_nucleus') || model.children.find(m=>m.name.startsWith('Vermilion'));
  const enamel = nucleus.material;
  enamel.transmission = 0;
  enamel.emissiveIntensity = .22;
  const pearl = new THREE.MeshPhysicalMaterial({color:0xd7caff, metalness:.88, roughness:.12, clearcoat:1, iridescence:1, iridescenceIOR:1.5});
  const satellites = [[-1.56,.78,.25,.145],[1.51,-.55,.47,.188],[1.13,1.35,-.5,.07],[-1.65,-.6,-.31,.054]].map(([x,y,z,r])=>{
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(r,36,24),pearl);
    scene.add(mesh);
    return {mesh,x,y,z};
  });

  // A reduced-resolution pass mirrors the actual rotating geometry on the lake.
  const mirror = new THREE.WebGLRenderTarget(384,384);
  const quadCamera = new THREE.OrthographicCamera(-1,1,1,-1,0,2);
  const water = new THREE.Mesh(new THREE.PlaneGeometry(2,2), new THREE.ShaderMaterial({
    transparent:true, depthTest:false, depthWrite:false,
    uniforms:{source:{value:mirror.texture},clock:{value:0}},
    vertexShader:'varying vec2 v; void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:`
      varying vec2 v;
      uniform sampler2D source;
      uniform float clock;
      void main(){
        float d=.215-v.y;
        if(d<0.) discard;
        float a=sin(320.*v.y+clock+sin(24.*v.x+clock*.3)*1.5);
        float b=sin(873.*v.y-clock*.47+sin(43.*v.x+clock*.38));
        vec2 q=vec2(v.x+(a+b)*(.002+d*.061),.215+d*1.35+.006*a+.003*b);
        vec4 c=texture2D(source,q);
        gl_FragColor=vec4(c.rgb/max(.001,c.a)*vec3(.85,.63,.95), c.a*(.54-1.9*d));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  let visible = true;
  const mobile = matchMedia('(max-width: 740px)');
  function resize() {
    const w = frame.clientWidth, h = frame.clientHeight;
    if (!w || !h) return;
    renderer.setDrawingBufferSize(w,h,Math.min(2,Math.max(devicePixelRatio,1.3),Math.sqrt(1450000/(w*h))));
    camera.aspect = w/h;
    camera.position.set(2.8,2.15,9).normalize().multiplyScalar(Math.max(8.45,7.6/camera.aspect));
    camera.lookAt(0,0,0);
    camera.setViewOffset(w,h,0,mobile.matches ? -h*.045 : h*.047,w,h);
    camera.updateProjectionMatrix();
    request();
  }
  function request() {
    if (running && visible && !raf && !document.hidden) raf = requestAnimationFrame(draw);
  }
  function draw(now) {
    raf = 0;
    if (!running || !visible || document.hidden) return;
    if (playing && !drag && now-last < 1000/36) { request(); return; }
    const dt = Math.min(.06,(now-last)/1000);
    last = now;
    if (playing) time += dt;
    current.lerp(target,playing ? 1-Math.exp(-dt*7) : 1);
    const {x,y}=current;
    const progress = playing ? THREE.MathUtils.clamp(-cover.getBoundingClientRect().top / cover.offsetHeight,0,1) : 0;
    const float = playing ? Math.sin(time*.88)*.052 : 0;
    assembly.position.set(x*.1, float-y*.055-progress*.22, progress*1.15);
    assembly.rotation.set(-y*.32+float, .16+x*.66+(playing ? Math.sin(time*.49)*.17 : 0)+progress*1.25, -.33+x*.085+progress*.29);
    key.position.set(-3+x*4,4-y*2,4);
    satellites.forEach(({mesh,x:cx,y:cy,z},i)=>{
      const phase = time*.69+i*1.75;
      mesh.position.set(cx+x*(z+.12)*.52+Math.cos(phase)*.08,cy-y*.12+Math.sin(phase)*.1,z);
    });
    renderer.autoClear = false;
    if (!mobile.matches) {
      renderer.setRenderTarget(mirror);
      renderer.clear();
      renderer.render(scene,camera);
      renderer.setRenderTarget(null);
      water.material.uniforms.clock.value = time;
    }
    renderer.clear();
    if (!mobile.matches) renderer.render(water,quadCamera);
    renderer.render(scene,camera);
    frame.dataset.rendered='true';
    if (playing) request();
  }
  function illuminate(mode) {
    const [center,light,edge] = colors[mode];
    enamel.color.setHex(center);
    enamel.emissive.setHex(center);
    core.color.setHex(light);
    fill.color.setHex(light);
    rim.color.setHex(edge);
    cover.dataset.mode = mode;
    document.querySelector('#light-label').textContent = mode[0].toUpperCase()+mode.slice(1);
    request();
  }
  function motion(enabled) {
    playing = enabled;
    target.set(0,0);
    pause.title = playing ? 'Pause motion' : 'Play motion';
    pause.setAttribute('aria-label',pause.title);
    pause.querySelector('path').setAttribute('d',playing ? 'M7 4v12M13 4v12' : 'M6 4l9 6-9 6Z');
    document.documentElement.classList.toggle('motion-off', !playing);
    document.dispatchEvent(new CustomEvent('studio-motion',{detail:playing}));
    request();
  }
  controls.addEventListener('change',e=>illuminate(e.target.value));
  pause.addEventListener('click',()=>motion(!playing));
  reduced.addEventListener('change',()=>motion(!reduced.matches));
  cover.addEventListener('pointermove',e=>{
    if (!playing) return;
    if (drag?.id===e.pointerId) {
      target.set(THREE.MathUtils.clamp((e.clientX-drag.x)/145,-1.8,1.8),0);
    } else if(e.pointerType!=='touch') {
      const box=cover.getBoundingClientRect();
      target.set((e.clientX/box.width-.5)*2,((e.clientY-box.top)/box.height-.5)*2);
    }
  });
  frame.addEventListener('pointerdown',e=>{
    if (!playing || !e.isPrimary) return;
    drag={id:e.pointerId,x:e.clientX};
    frame.setPointerCapture(e.pointerId);
  });
  frame.addEventListener('lostpointercapture',()=>{drag=null;target.set(0,0)});
  cover.addEventListener('pointerleave',()=>target.set(0,0));
  new ResizeObserver(resize).observe(frame);
  new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;request()}).observe(cover);
  document.addEventListener('visibilitychange',request);
  resize();
  illuminate(controls.querySelector(':checked').value);
  motion(playing);
  controls.hidden=false;
}
canvas.addEventListener('webglcontextlost', fallback,{once:true});
setup().catch(error=>{console.warn('Using the sculpture still',error);fallback()});
