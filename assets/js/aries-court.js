import * as T from '../vendor/three.module.min.js';
import { ballRadius, goal, feedPosition } from './aries-play.js';

const tau=2*Math.PI;
const V=(x,y,z)=>new T.Vector3(x,y,z);
const paint=(color,metalness=.14,roughness=.44)=>new T.MeshStandardMaterial({color,metalness,roughness});
const ink=color=>new T.MeshBasicMaterial({color,toneMapped:false});
function mesh(parent,geometry,material,x=0,y=0,z=0){
  const part=new T.Mesh(geometry,material);
  part.position.set(x,y,z);
  parent.add(part);
  return part;
}

// Pivot the wheel clusters and both sets of flex rollers about their axles.
// The copy shares its geometry with the inspection view and never moves it.
function drives(robot) {
  const wheels=[],rollers=[];
  const parts=[...robot.children];
  const pivot=(y,z,list)=>{
    const group=new T.Group();
    group.position.set(0,y,z);
    robot.add(group);
    list.push(group);
    return group;
  };
  for (const z of [.158,-.158]) pivot(.098,z,wheels);
  pivot(.456,.204,rollers);
  pivot(.651,.058,rollers);
  for(const child of parts){
    const name=child.userData.name || child.name;
    let group;
    if(name.startsWith('Mecanum wheel')) group=wheels[name.includes('front')?0:1];
    if(name.startsWith('green intake roller') || name.startsWith('printed roller radial rib')) {
      group=rollers[child.position.y<.555?0:1];
    }
    if(group) {
      group.add(child);
      child.position.sub(group.position);
    }
  }
  return state=>{
    robot.position.z=state.robot;
    for(const group of wheels) group.rotation.x=state.wheel;
    for(const group of rollers) group.rotation.x=state.roller;
  };
}

// A perforated purple shell, like the balls in the team's capacity study.
function gameBall(parent) {
  const mat=paint(0x9b43fb,.17,.24);
  mat.emissive.set(0x46139b);
  mat.emissiveIntensity=.42;
  mat.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 localPoint;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\nlocalPoint=position;');
    shader.fragmentShader='varying vec3 localPoint;\n'+shader.fragmentShader.replace(
      '#include <color_fragment>',`#include <color_fragment>
        vec3 d=abs(normalize(localPoint));
        float hi=max(d.x,max(d.y,d.z));
        float lo=min(d.x,min(d.y,d.z));
        float sum=d.x+d.y+d.z;
        float hole=max(hi,max((sum-lo)*.707107,sum*.57735));
        if(hole>.987) discard;
        diffuseColor.rgb*=1.+.55*smoothstep(.980,.985,hole);`);
  };
  const ball=mesh(parent,new T.SphereGeometry(ballRadius,64,40),mat);
  mesh(ball,new T.SphereGeometry(ballRadius*.945,32,24),ink(0x240949));
  return ball;
}

function floor(parent) {
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=2048;
  const c=canvas.getContext('2d');
  c.fillStyle='#18273f';
  c.fillRect(0,0,2048,2048);
  c.translate(1024,1024);
  c.scale(384,384);
  // Horizontal canvas distance runs toward the hoop (-Z).
  c.lineWidth=.002;
  c.strokeStyle='#2e415e';
  c.beginPath();
  for(let i=-9;i<=9;i++){
    c.moveTo(i*.3,-3);c.lineTo(i*.3,3);
    c.moveTo(-3,i*.3);c.lineTo(3,i*.3);
  }
  c.stroke();
  c.fillStyle='#273e5d';
  c.fillRect(.4,-.40,.91,.8);
  c.strokeStyle='#7795b9';
  c.lineWidth=.008;
  c.strokeRect(-1.47,-.94,2.78,1.88);
  c.strokeRect(.4,-.40,.91,.8);
  c.beginPath();c.arc(.4,0,.4,Math.PI/2,Math.PI*1.5);c.stroke();
  c.beginPath();c.arc(.81,0,.90,Math.PI*.58,Math.PI*1.42);c.stroke();
  c.lineWidth=.021;
  c.strokeStyle='#478aff';
  c.strokeRect(-1.52,-.99,2.88,1.98);
  c.fillStyle='#7893b5';
  for(let i=0;i<55;i++){
    c.fillRect(-1.44+i*.05,.867,.004,i%5===0?.07:.025);
  }
  c.fillStyle='#95adca';
  c.font='bold 55px monospace';
  c.scale(1/384,1/384);
  c.fillText('18444',-500,315);
  const map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;
  map.anisotropy=8;
  const ground=mesh(parent,new T.PlaneGeometry(5.333,5.333),new T.MeshStandardMaterial({map,roughness:.83}));
  ground.rotation.set(-Math.PI/2,Math.PI/2,0,'YXZ');
  mesh(parent,new T.PlaneGeometry(18,18),paint(0x18273f,.02,.83),0,-.005,0).rotation.x=-Math.PI/2;
  const shade=document.createElement('canvas');
  shade.width=shade.height=128;
  const context=shade.getContext('2d');
  const gradient=context.createRadialGradient(64,64,0,64,64,64);
  gradient.addColorStop(0,'rgba(0,0,12,.98)');
  gradient.addColorStop(.52,'rgba(0,0,12,.68)');
  gradient.addColorStop(1,'rgba(0,0,12,0)');
  context.fillStyle=gradient;context.fillRect(0,0,128,128);
  const texture=new T.CanvasTexture(shade);
  return (w,d,z)=>{
    const spot=mesh(parent,new T.PlaneGeometry(w,d),new T.MeshBasicMaterial({
      map:texture,transparent:true,depthWrite:false,toneMapped:false}),0,.002,z);
    spot.rotation.x=-Math.PI/2;
    return spot;
  };
}

// A diamond weave with a fixed mouth and a deformable pocket. Instance each
// cord between two knots so the openings stay connected as the net stretches.
function weave(parent) {
  const rows=9, around=16;
  const cords=new T.InstancedMesh(new T.CylinderGeometry(.003,.003,1,6),
    paint(0xfaffff,.03,.63),rows*around*2+around);
  parent.add(cords);
  cords.frustumCulled=false;
  const stamp=new T.Object3D(), up=V(0,1,0), delta=new T.Vector3();
  const knots=Array.from({length:rows+1},()=>Array.from({length:around},()=>new T.Vector3()));
  let count=0;
  function strand(a,b){
    delta.subVectors(b,a);
    stamp.position.lerpVectors(a,b,.5);
    stamp.scale.y=delta.length();
    stamp.quaternion.setFromUnitVectors(up,delta.normalize());
    stamp.updateMatrix();
    cords.setMatrixAt(count++,stamp.matrix);
  }
  return ({stretch,sway})=>{
    count=0;
    for(let j=0;j<=rows;j++){
      const u=j/rows, radius=goal.radius*(1-.48*u-.45*Math.pow(u,7));
      for(let i=0;i<around;i++){
        const a=tau*(i+.5*(j%2))/around;
        const point=knots[j][i];
        point.set(radius*Math.cos(a), goal.y-u*(goal.depth+stretch),
          goal.z+radius*Math.sin(a)+sway*u*(2-u));
        if(!j) continue;
        const other=(i+(j%2?1:around-1))%around;
        strand(knots[j-1][i],point);
        strand(knots[j-1][other],point);
      }
    }
    for(let i=0;i<around;i++) strand(knots[rows][i],knots[rows][(i+1)%around]);
    cords.instanceMatrix.needsUpdate=true;
  };
}

export function createCourt(renderer,source,environment) {
  const scene=new T.Scene();
  scene.background=new T.Color('#0c1527');
  scene.fog=new T.FogExp2(0x0c1527,.088);
  scene.environment=environment;
  scene.environmentIntensity=.53;
  const camera=new T.PerspectiveCamera(30,1,.04,20);
  const light=new T.DirectionalLight(0xffedd8,2.8);
  light.position.set(3,6,3);
  const blue=new T.DirectionalLight(0x87bfff,3.2);
  blue.position.set(-3,3,-2);
  scene.add(light,blue,new T.HemisphereLight(0xe4edff,0x8994bb,1.15));
  const robot=source.clone(true);
  robot.position.set(0,0,0);
  // The baked workshop light belongs to the bench, not to the court.
  const bare=new Map();
  robot.traverse(part=>{
    if(!part.material?.lightMap) return;
    if(!bare.has(part.material)) {
      const material=part.material.clone();
      material.lightMap=null;
      bare.set(part.material,material);
    }
    part.material=bare.get(part.material);
  });
  scene.add(robot);
  const roll=drives(robot);
  const shadow=floor(scene), bodyShadow=shadow(.81,.86,0), ballShadow=shadow(.22,.22,0);
  const contacts=[-.214,.214].flatMap(x=>[-.158,.158].map(offset=>{
    const pad=shadow(.193,.32,0);
    pad.position.x=x;
    return {pad,offset};
  }));
  shadow(.49,.49,feedPosition.z);
  shadow(.81,.65,-1.055);
  const ball=gameBall(scene);
  const net=weave(scene);
  const steel=paint(0x647997,.62), navy=paint(0x13233e), white=paint(0xeaf6ff);
  const glow=ink(0x65adff), orange=paint(0xff5913,.24,.22);
  orange.emissive.set(0xff3000);
  orange.emissiveIntensity=.39;
  const box=(w,h,d,m,x,y,z)=>mesh(scene,new T.BoxGeometry(w,h,d),m,x,y,z);
  const disc=(r,h,m,y,z)=>mesh(scene,new T.CylinderGeometry(r,r,h,56),m,0,y,z);
  const ring=(r,d,m,y,z)=>{
    const rim=mesh(scene,new T.TorusGeometry(r,d,12,80),m,0,y,z);
    rim.rotation.x=Math.PI/2;
    return rim;
  };
  // Raised feed stand puts the underside of the ball at the lower roller.
  const standZ=feedPosition.z, standY=feedPosition.y-ballRadius;
  disc(.129,.025,navy,.013,standZ);
  disc(.098,.013,steel,.03,standZ);
  disc(.042,standY-.04,steel,standY/2,standZ);
  disc(.077,.032,navy,standY-.016,standZ);
  ring(.063,.004,glow,standY-.030,standZ);
  // Practice basket. The pole and braces are behind the plane of the glass.
  box(.50,.065,.35,navy,0,.034,-1.067);
  box(.42,.03,.225,steel,0,.077,-1.067);
  box(.082,.995,.084,steel,0,.55,-1.067);
  box(.097,.45,.105,navy,0,.31,-1.067);
  box(.004,.336,.015,glow,.05,.32,-1.067);
  box(.083,.07,.17,steel,0,1.035,-1.003);
  const glass=paint(0x729bd2,.32,.28);
  glass.transparent=true; glass.opacity=.38; glass.depthWrite=false;
  box(.74,.484,.017,glass,0,1.069,-.944);
  for(const side of [-1,1]){
    box(.75,.019,.029,white,0,1.069+.242*side,-.944);
    box(.019,.484,.029,white,.365*side,1.069,-.944);
    box(.32,.012,.006,white,0,1.03+side*.105,-.929);
    box(.012,.22,.006,white,side*.158,1.03,-.929);
  }
  box(.75,.018,.034,glow,0,1.332,-.944);
  box(.128,.049,.075,orange,0,goal.y,-.91);
  ring(goal.radius,.014,orange,goal.y,goal.z);
  ring(.34,.006,glow,.007,goal.z);
  // Court boundary and a soft strip of arena lights behind the play.
  for(const x of [-1.58,1.58]){
    box(.11,.162,10,navy,x,.081,0);
    box(.11,.008,10,glow,x,.164,0);
  }
  box(.04,5,10,paint(0x111e39),-2.55,2.25,0);
  box(9,5,.035,paint(0x111e39),0,2.25,-3.62);
  for(let i=-10;i<=10;i++){
    box(.09,1.15,.30,navy,-2.48,.615,i*.38);
    box(.011,.022,.27,glow,-2.425,.20,i*.38);
  }
  const aim=new T.Vector3();
  const success=new T.Color(0x65ffbd);
  function draw(state,aspect) {
    roll(state);
    ball.position.set(0,state.y,state.z);
    ball.rotation.set(state.spin,.32,.21);
    bodyShadow.position.z=state.robot;
    for(const {pad,offset} of contacts) pad.position.z=state.robot+offset;
    ballShadow.position.z=state.z;
    ballShadow.material.opacity=Math.max(.06,.52-.38*state.y);
    glow.color.set(0x65adff).lerp(success,state.light);
    net(state);
    // Start close to the intake. Widen before release to keep the entire
    // flight, backboard and bot visible, including on narrow displays.
    const pull=state.pullBack;
    const focusZ=.62-.63*pull;
    const yaw=.70-.42*pull;
    const targetY=.395+.25*pull;
    const range=Math.max(1.092+.64*pull,(1.44+1.10*pull)/aspect);
    camera.aspect=aspect;
    const distance=range/(2*Math.tan(Math.PI/12));
    const elevation=.20+.10*pull;
    camera.position.set(distance*Math.cos(yaw)*Math.cos(elevation),
      targetY+distance*Math.sin(elevation),focusZ+distance*Math.sin(yaw)*Math.cos(elevation));
    aim.set(0,targetY,focusZ);
    camera.lookAt(aim);
    camera.updateProjectionMatrix();
    renderer.render(scene,camera);
  }
  return {draw,dispose(){
    robot.removeFromParent();
    for(const material of bare.values()) material.dispose();
    const resources=new Set();
    scene.traverse(item=>{
      if(item.geometry) resources.add(item.geometry);
      if(item.material) resources.add(item.material);
      if(item.material?.map) resources.add(item.material.map);
      if(item.isInstancedMesh) resources.add(item);
    });
    for(const item of resources) item.dispose();
  }};
}
