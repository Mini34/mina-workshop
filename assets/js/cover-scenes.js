import { tauSeconds, chargeFraction } from './pico-model.js';
import * as T from '../vendor/three.module.min.js';

const tau = Math.PI * 2;
const surface = (geometry, material, parent) => {
  const mesh = new T.Mesh(geometry, material);
  parent.add(mesh);
  return mesh;
};

// Subdivide only the bevels, leaving each broad face planar and smooth.
function billet(w,h,d,r) {
  const g = new T.BoxGeometry(w,h,d,9,9,9);
  const p = g.attributes.position, n = g.attributes.normal;
  const point = new T.Vector3(), delta = new T.Vector3();
  const half = new T.Vector3(w,h,d).multiplyScalar(.5);
  const inner = half.clone().subScalar(r);
  const minimum = inner.clone().negate();
  for (let i=0; i<p.count; i++) {
    point.fromBufferAttribute(p,i);
    for (const axis of ['x','y','z']) {
      const step = Math.round((1-Math.abs(point[axis])/half[axis])*4.5);
      point[axis] = Math.sign(point[axis]) * (half[axis]-step*r/4);
    }
    delta.copy(point).sub(point.clamp(minimum,inner)).normalize();
    point.addScaledVector(delta,r);
    p.setXYZ(i,point.x,point.y,point.z);
    n.setXYZ(i,delta.x,delta.y,delta.z);
  }
  return g;
}

export function field() {
  // Only draw the halftone ink. The DOM heading sits between the paper and the sculpture.
  const material = new T.ShaderMaterial({
    depthTest:true, depthWrite:false, transparent:true,
    uniforms:{res:{value:new T.Vector2()},phase:{value:0},pointer:{value:new T.Vector2()},travel:{value:0}},
    vertexShader:`varying vec2 v; void main(){ v=uv; gl_Position=vec4(position.xy,.99999,1.); }`,
    fragmentShader:`
      varying vec2 v;
      uniform vec2 res, pointer;
      uniform float phase,travel;
      void main() {
        vec2 p=v-.5;
        float t=phase*.34;
        vec2 coords=p*res/clamp(res.y*.018,9.,19.);
        vec2 cell=floor(coords)+.5;
        float a=cell.x*.068+pointer.x*.43;
        float b=cell.y*.084+pointer.y*.23;
        float wave=sin(a+b*.78+sin(b*1.24+t)*1.24+t*.64);
        float strength=smoothstep(.07,.55,abs(p.x))*(.12+.88*pow(.5+.5*wave,2.));
        float f=length(fract(coords)-.5);
        float dotSize=.064+strength*.139;
        float dots=1.-smoothstep(dotSize-.049,dotSize+.049,f);
        float safety=smoothstep(.06,.31,v.y)*(1.-smoothstep(.65,.93,v.y));
        float alpha=strength*(dots+exp(-9.*f)*.6)*(.96-travel*.55);
        gl_FragColor=vec4(.08,.31,1.,alpha*mix(.09,1.,safety));
      }`
  });
  const mesh=new T.Mesh(new T.PlaneGeometry(2,2),material);
  mesh.frustumCulled=false;
  mesh.renderOrder=-10;
  return {mesh,update(w,h,time,point,mode,progress){
    mesh.visible=mode===0;
    const u=material.uniforms;
    u.res.value.set(w,h); u.phase.value=time; u.pointer.value.copy(point);
    u.travel.value=progress;
  }};
}

// Small repeated details share geometry and a single draw call per material.
function repeat(parent, geometry, material, positions) {
  const group=new T.InstancedMesh(geometry,material,positions.length);
  const stamp=new T.Object3D();
  positions.forEach(([x,y,z,angle=0],i)=>{
    stamp.position.set(x,y,z);
    stamp.rotation.y=angle;
    stamp.updateMatrix();
    group.setMatrixAt(i,stamp.matrix);
  });
  parent.add(group);
  return group;
}

function part(parent,geometry,material,x,y,z) {
  const mesh=surface(geometry,material,parent);
  mesh.position.set(x,y,z);
  return mesh;
}

const metal=(color,metalness=.64,roughness=.28)=>
  new T.MeshStandardMaterial({color,metalness,roughness});
const enamel=color=>new T.MeshBasicMaterial({color});

// A single baked OLED texture, with a moving sample point in front of it.
// Five time constants span the plot, matching the project page's ideal curve.
function plotY(u) {
  return 515-350*chargeFraction(5*tauSeconds*u);
}

function displayFace(scan) {
  if (typeof document==='undefined') return enamel(0x051543);
  const screen=document.createElement('canvas');
  screen.width=768;
  screen.height=576;
  const c=screen.getContext('2d');
  const glass=c.createLinearGradient(0,0,550,580);
  glass.addColorStop(0,'#0d2f8b');
  glass.addColorStop(.55,'#020e38');
  glass.addColorStop(1,'#00103e');
  c.fillStyle=glass;
  c.fillRect(0,0,768,576);
  c.font='bold 78px monospace';
  c.fillStyle='#f2fcff';
  c.fillText('PICO 2 W',44,108);
  c.fillStyle='#78deff';
  c.beginPath(); c.arc(695,78,18,0,tau); c.fill();
  c.strokeStyle='#2854a5';
  c.lineWidth=3;
  c.beginPath();
  for(let i=0;i<=10;i++){
    const x=54+66*i;
    c.moveTo(x,165); c.lineTo(x,515);
  }
  for(let i=0;i<=5;i++){
    const y=165+70*i;
    c.moveTo(54,y); c.lineTo(714,y);
  }
  c.stroke();
  const curve=new Path2D();
  for(let i=0;i<=160;i++){
    curve.lineTo(54+660*i/160,plotY(i/160));
  }
  const area=new Path2D(curve);
  area.lineTo(714,515); area.closePath();
  const light=c.createLinearGradient(0,165,0,515);
  light.addColorStop(0,'#00bfff97');
  light.addColorStop(1,'#1655fc10');
  c.fillStyle=light;
  c.fill(area);
  c.shadowColor='#1abdff';
  c.shadowBlur=22;
  c.lineWidth=13;
  c.strokeStyle='#79eeff';
  c.stroke(curve);
  const map=new T.CanvasTexture(screen);
  map.colorSpace=T.SRGBColorSpace;
  map.anisotropy=4;
  // Lift a narrow band of the baked trace without redrawing its texture.
  const glassFace=new T.MeshBasicMaterial({map});
  glassFace.onBeforeCompile=program=>{
    program.uniforms.scan=scan;
    program.fragmentShader='uniform vec2 scan;\n'+program.fragmentShader.replace(
      '#include <map_fragment>', `#include <map_fragment>
      vec2 plot=(vMapUv*vec2(768.,576.)-vec2(54.,61.))/vec2(660.,350.);
      float windowY=smoothstep(0.,.04,plot.y)*(1.-smoothstep(1.,1.04,plot.y));
      float dx=abs(plot.x-scan.x);
      float beam=.58*exp(-dx*230.)+.19*exp(-dx*21.);
      diffuseColor.rgb+=vec3(.12,.9,1.3)*windowY*beam*scan.y;`);
  };
  return glassFace;
}

// The same deep-blue edge lighting on the plates and the two carrier boards.
function cobalt(scan) {
  const shader = new T.ShaderMaterial({
    uniforms:{cursor:{value:new T.Vector2()},scan},
    vertexShader:`
      varying vec3 P,N,V,F;
      void main(){
        vec4 mv=modelViewMatrix*vec4(position,1.);
        P=position; F=normal; N=normalMatrix*normal; V=-mv.xyz;
        gl_Position=projectionMatrix*mv;
      }`,
    fragmentShader:`
      varying vec3 P,N,V,F;
      uniform vec2 cursor;
      uniform vec2 scan;
      void main(){
        vec3 n=normalize(N), view=normalize(V), r=reflect(-view,n);
        float rim=pow(1.-max(dot(n,view),0.),3.);
        float top=smoothstep(.55,1.,F.y);
        float side=smoothstep(.7,1.,abs(F.x));
        float y=P.y/.1225;
        float u=mix(P.x,-P.z,side);
        float highlight=exp(-pow(abs(u*.95+.38+.24*cursor.x+.35*r.x),2.)*3.5);
        float lamp=smoothstep(-.84,.91,y);
        float sky=clamp(.58+.36*P.x-.32*P.z+.12*cursor.x,0.,1.);
        vec3 ink=vec3(.003,.014,.079);
        vec3 color=mix(ink,vec3(.012,.14,.67),lamp*(.25+.63*highlight));
        color+=vec3(.086,.22,.45)*highlight*lamp*lamp;
        color+=vec3(.018,.042,.14)*side;
        color=mix(color,mix(vec3(.012,.094,.46),vec3(.195,.44,1.),sky),top);
        float edge=1.-pow(max(max(abs(F.x),abs(F.y)),abs(F.z)),8.);
        float spec=pow(abs(dot(r,normalize(vec3(.24+cursor.x*.18,.84,.52)))),12.);
        color+=vec3(.49,.73,1.)*(rim*.39+spec*.6+edge*(.058+.58*spec+.32*max(n.y,0.)));
        float band=exp(-abs(P.x-1.42*(scan.x-.5))*6.);
        color+=vec3(.045,.31,.62)*band*scan.y*(.38+.62*lamp);
        gl_FragColor=vec4(color,1.);
      }`
  });
  return shader;
}

// A stylized instrument stack. The two circuit boards lift away from their
// base before the display turns to show the capacitor's one-tau sample.
export function signal() {
  const root=new T.Group();
  const plates=[0,1,2,3].map(()=>{
    const group=new T.Group();
    root.add(group);
    return group;
  });
  const [base,controller,sensor,display]=plates;
  base.name='USB base';
  display.name='Pico display';
  const scan={value:new T.Vector2()};
  const blue=cobalt(scan), nickel=metal(0xc7dcff,.67,.21), gold=metal(0xffca73,.6);
  const midnight=metal(0x061440,.18), chip=metal(0x102351,.28);
  const cold=enamel(0x69dfff), shadow=enamel(0x010926);
  const corners=(y,d=.922)=>[-d,d].flatMap(x=>[-d,d].map(z=>[x,y,z]));
  const edges=(n,step,y,d)=>Array.from({length:n},(_,i)=>{
    const u=(i-(n-1)/2)*step;
    return [[u,y,d],[u,y,-d],[d,y,u,Math.PI/2],[-d,y,u,Math.PI/2]];
  }).flat();
  const bolt=new T.CylinderGeometry(.053,.053,.02,24);
  const standoff=new T.CylinderGeometry(.062,.062,.304,8);
  const socket=billet(.084,.093,.087,.009);
  const pad=new T.BoxGeometry(.059,.082,.019);
  const panel=billet(2.12,.14,2.12,.037), shell=billet(2.12,.228,2.12,.042);
  const edge=billet(2.058,.016,2.058,.007);
  for(const layer of plates){
    const end=layer===base || layer===display;
    surface(end ? shell : panel,blue,layer);
    if(layer!==display) {
      part(layer,edge,cold,0,end ? .119:.074,0);
      part(layer,billet(2.02,.032,2.02,.014),midnight,0,end ? .136:.091,0);
      repeat(layer,standoff,nickel,corners(end ? .277:.24));
      repeat(layer,socket,midnight,edges(14,.109,end ? .18:.146,.966));
      repeat(layer,new T.BoxGeometry(.035,.174,.038),gold,edges(14,.109,end ? .283:.244,.966));
    }
    if(!end) repeat(layer,pad,nickel,edges(14,.109,0,1.058));
  }
  // Recessed USB connector, matching the hardware's front edge.
  part(base,billet(.455,.137,.134,.04),nickel,0,0,1.076);
  part(base,billet(.387,.084,.021,.01),shadow,0,0,1.142);
  part(base,new T.BoxGeometry(.28,.016,.01),nickel,0,0,1.153);
  // The regulator and its contact rows become visible as the boards lift.
  part(base,billet(.68,.11,.68,.027),chip,0,.203,0);
  repeat(base,new T.BoxGeometry(.075,.053,.178),nickel,edges(6,.103,.184,.399));
  repeat(base,new T.BoxGeometry(.019,.009,.32),enamel(0x3385d9),edges(6,.103,.158,.631));
  for(const pcb of [controller,sensor]){
    const processor=pcb===controller;
    const core=part(pcb,billet(.83,.134,.83,.03),processor?chip:nickel,0,.179,0);
    core.rotation.y=Math.PI/4;
    const rows=edges(10,.069,.158,.447);
    repeat(pcb,new T.BoxGeometry(.034,.034,.092),nickel,rows).rotation.y=Math.PI/4;
    repeat(pcb,new T.BoxGeometry(.018,.007,.28),enamel(0x285ab6),edges(12,.108,.111,.695));
    repeat(pcb,bolt,gold,corners(.12,.72));
    repeat(pcb,new T.CylinderGeometry(.03,.03,.005,16),shadow,corners(.132,.72));
    part(pcb,billet(.38,.083,.184,.013),chip,.3,.153,.732);
    part(pcb,billet(.26,.087,.146,.01),nickel,-.4,.153,-.752);
  }
  // OLED bezel, retaining screws, pins and a live marker on the charge curve.
  part(display,billet(1.804,.069,1.457,.032),nickel,0,.13,0);
  part(display,billet(1.78,.078,1.433,.035),midnight,0,.144,0);
  const face=part(display,new T.PlaneGeometry(1.64,1.23),displayFace(scan),0,.184,0);
  face.rotation.x=-Math.PI/2;
  repeat(display,bolt,nickel,corners(.117));
  repeat(display,new T.BoxGeometry(.06,.006,.013),midnight,corners(.129));
  for(const z of [-.88,.88]){
    const pads=Array.from({length:16},(_,i)=>[(i-7.5)*.096,.119,z]);
    repeat(display,new T.BoxGeometry(.054,.012,.125),gold,pads);
    repeat(display,new T.CylinderGeometry(.017,.017,.008,12),midnight,pads.map(([x,y,z])=>[x,y+.009,z]));
  }
  const sample=surface(new T.SphereGeometry(.048,18,12),enamel(0xffffff),display);
  sample.name='RC sample';
  const reticle=surface(new T.TorusGeometry(.079,.008,8,48),cold,display);
  reticle.rotation.x=-Math.PI/2;
  return {root,update(time,{x,y},s,spin,motion) {
    blue.uniforms.cursor.value.set(x,y);
    const open=T.MathUtils.smoothstep(s,0,.31);
    const readout=T.MathUtils.smoothstep(s,.37,.67);
    const gap=open*(1-.81*readout);
    root.rotation.set(.625+.062*Math.cos(time*.52)+y*.145-.28*open+.9*readout,
      .61+.105*Math.sin(time*.43)+x*.3+spin+.24*open-.82*readout,.024*Math.sin(time*.4)-.10*gap);
    root.position.y=.033*Math.sin(time*.8)-.14*readout;
    plates.forEach((layer,i)=>{
      layer.position.y=(i-1.5)*(.423+.344*gap);
      layer.rotation.y=(i-1.5)*.245*gap;
    });
    const sweep=.43+.38*Math.sin(motion?.sweep ?? time*1.46);
    scan.value.set(sweep,motion?.boost ?? 0);
    // The sweep can continue behind the fixed one-tau measurement.
    const u=T.MathUtils.lerp(sweep,.2,readout);
    sample.position.set((54+660*u-384)*1.64/768,.198,(plotY(u)-288)*1.23/576);
    reticle.position.copy(sample.position);
    reticle.scale.setScalar(1+.12*Math.sin(4*time));
  }};
}

// Rounded windows cut through the reel. A smaller fillet on the inside edge
// leaves a little more material at the hub than at the perimeter.
function flange() {
  const plate=new T.Shape(new T.EllipseCurve(0,0,1.245,1.245).getPoints(144));
  const bore=new T.Path();
  bore.absarc(0,0,.197,0,tau,true);
  plate.holes.push(bore);
  for(let i=0;i<6;i++){
    const window=new T.Path();
    const a=tau*i/6;
    const xy=(r,t)=>[r*Math.cos(a+t),r*Math.sin(a+t)];
    window.moveTo(...xy(.515,-.17));
    window.absarc(0,0,.515,a-.17,a+.17,false);
    window.quadraticCurveTo(...xy(.515,.29),...xy(.621,.31));
    window.lineTo(...xy(.934,.346));
    window.quadraticCurveTo(...xy(1.055,.355),...xy(1.055,.236));
    window.absarc(0,0,1.055,a+.236,a-.236,true);
    window.quadraticCurveTo(...xy(1.055,-.355),...xy(.934,-.346));
    window.lineTo(...xy(.621,-.31));
    window.quadraticCurveTo(...xy(.515,-.29),...xy(.515,-.17));
    plate.holes.push(window);
  }
  const g=new T.ExtrudeGeometry(plate,{
    depth:.076,steps:1,curveSegments:9,bevelSegments:4,bevelThickness:.022,bevelSize:.022
  });
  g.translate(0,0,-.038);
  return g;
}

function takeUp() {
  const assembly=new T.Group(), drum=new T.Group(), carriage=new T.Group();
  assembly.add(drum,carriage);
  const orange=metal(0xff6814,.25,.25), lip=metal(0xff983e,.38,.2);
  const brass=metal(0xe56620,.64,.26), silver=metal(0xdedfdc,.76,.22);
  const dark=metal(0x23232c,.52,.31), rubber=metal(0x32180f,.12,.34);
  const cable=metal(0xff721c,.34,.25);
  const edge=flange();
  const ridge=billet(.58,.085,.054,.024);
  const trim=metal(0xff7c24,.32,.22);
  // Darken the hub seats and the inner faces of the spokes.
  const tint=[];
  const position=edge.getAttribute('position');
  for(let i=0;i<position.count;i++){
    const r=Math.hypot(position.getX(i),position.getY(i));
    const g=(.47+.53*T.MathUtils.smoothstep(r,.37,.65))*
      (.54+.46*T.MathUtils.smoothstep(position.getZ(i),-.055,.04));
    tint.push(g,g,g);
  }
  edge.setAttribute('color',new T.Float32BufferAttribute(tint,3));
  const painted=orange.clone();
  painted.vertexColors=true;
  function shaft(parent,finish,r,length,x,y,z,sides=72) {
    const mesh=part(parent,new T.CylinderGeometry(r,r,length,sides),finish,x,y,z);
    mesh.rotation.x=Math.PI/2;
    return mesh;
  }
  function ring(parent,finish,r,tube,z){
    return part(parent,new T.TorusGeometry(r,tube,12,128),finish,0,0,z);
  }
  shaft(drum,dark,.685,1.53,0,0,0);
  const rib=new T.TorusGeometry(.712,.051,10,96);
  repeat(drum,rib,rubber,Array.from({length:14},(_,i)=>[0,0,(i-6.5)*.102]));
  for(const sign of [-1,1]){
    const face=new T.Group();
    face.position.z=sign*.786;
    face.rotation.y=sign<0 ? Math.PI : 0;
    drum.add(face);
    surface(edge,painted,face);
    for(let i=0;i<6;i++){
      const angle=(i+.5)*tau/6;
      part(face,ridge,trim,.786*Math.cos(angle),.786*Math.sin(angle),.062).rotation.z=angle;
    }
    // Rolled edges, the bearing race and its socket-head fixings.
    ring(face,lip,1.24,.031,.037);
    ring(face,brass,1.115,.012,.06);
    ring(face,lip,.451,.014,.061);
    shaft(face,brass,.391,.073,0,0,.09);
    shaft(face,dark,.302,.09,0,0,.115);
    ring(face,silver,.276,.028,.156);
    shaft(face,silver,.214,.126,0,0,.161);
    shaft(face,dark,.152,.04,0,0,.209);
    ring(face,brass,.129,.01,.229);
    const points=Array.from({length:6},(_,i)=>{
      const angle=(i+.5)*tau/6;
      return [.351*Math.cos(angle),.351*Math.sin(angle),.134];
    });
    repeat(face,new T.CylinderGeometry(.026,.026,.026,18).rotateX(Math.PI/2),silver,points);
    repeat(face,new T.CylinderGeometry(.013,.013,.007,6).rotateX(Math.PI/2),dark,
      points.map(([x,y])=>[x,y,.148]));
    // Short index marks around the machined lip.
    const graduations=Array.from({length:72},(_,i)=>{
      const a=tau*i/72;
      return [1.168*Math.cos(a),1.168*Math.sin(a),.062];
    });
    repeat(face,new T.CylinderGeometry(.009,.009,.008,8).rotateX(Math.PI/2),lip,graduations);
  }

  // The tangent point stays at +X while the reel winds. The helix advances
  // by exactly one cable pitch per turn. No vertex buffers change per frame.
  const pitch=.103,radius=.815,maxTurns=13;
  const segments=80, sides=12;
  class Winding extends T.Curve {
    getPoint(u,v=new T.Vector3()) {
      const a=u*maxTurns*tau;
      return v.set(radius*Math.cos(a),radius*Math.sin(a),-pitch*u*maxTurns);
    }
  }
  const helix=surface(new T.TubeGeometry(new Winding(),maxTurns*segments,.05,sides),cable,assembly);
  helix.name='Cable winding';
  drum.name='Take-up reel';
  carriage.name='Traverse carriage';
  const track=new T.Group();
  assembly.add(track);
  shaft(track,silver,.042,1.91,1.078,-1.028,0);
  shaft(track,dark,.052,1.88,1.078,-.875,0);
  for(const z of [-.96,.96]){
    part(track,billet(.18,.34,.129,.028),orange,1.078,-.95,z);
    shaft(track,dark,.043,.024,1.078,-1.028,z*1.072);
  }
  part(carriage,billet(.253,.334,.289,.04),dark,1.062,-.95,0);
  part(carriage,billet(.157,.31,.204,.026),orange,1.147,-.95,0);
  for(const y of [-1.036,-.866]){
    part(carriage,new T.CylinderGeometry(.032,.032,.013,12),silver,1.23,y,0).rotation.z=Math.PI/2;
  }
  // Pair of guide rollers and the bright lead entering the receiving reel.
  part(carriage,billet(.458,.18,.058,.016),silver,.855,-.92,-.105);
  for(const x of [radius-.117,radius+.117]){
    shaft(carriage,dark,.071,.17,x,-.92,0);
    shaft(carriage,silver,.058,.028,x,-.92,.09);
    shaft(carriage,dark,.025,.032,x,-.92,.098,6);
  }
  const lead=new T.CubicBezierCurve3(
    new T.Vector3(radius,-1.39,.025),new T.Vector3(radius,-1.05,.003),
    new T.Vector3(radius,-.49,.01),new T.Vector3(radius,0,0));
  surface(new T.TubeGeometry(lead,16,.05,sides),cable,carriage);
  return {assembly,update(t,x,y,s,spin,motion){
    const inspect=T.MathUtils.smoothstep(s,.015,.32);
    const feed=T.MathUtils.smoothstep(s,.32,.68);
    const winding=motion?.reelTurns ?? (.85*inspect+4.85*feed);
    const turns=5.2+.15*Math.sin(t*.38)+winding;
    const z=(turns-maxTurns/2)*pitch;
    helix.geometry.setDrawRange(0,Math.round(turns*segments)*6*sides);
    helix.position.z=carriage.position.z=z;
    drum.rotation.z=turns*tau;
    assembly.rotation.set(.09+y*.24+.09*Math.sin(t*.44),
      -.88+.095*Math.sin(t*.37)+.27*x+spin+.35*inspect-.88*feed,
      -.32+.07*Math.sin(t*.63)+.2*inspect+.09*feed,'ZYX');
    assembly.position.y=-.045+.033*Math.cos(t*.74)+.10*inspect+.055*feed;
  }};
}

export function flux() {
  const root=new T.Group();
  const white=new T.MeshStandardMaterial({color:0xd8d4cf,roughness:.44});
  const reel=takeUp();
  root.add(reel.assembly);
  const tile=billet(.94,.48,.94,.039);
  const grid=new T.InstancedMesh(tile,white,24*15);
  const matrix=new T.Object3D();
  grid.frustumCulled=false;
  root.add(grid);
  const pad=surface(new T.PlaneGeometry(26,22),new T.MeshStandardMaterial({color:0xe2d8cc,roughness:.31}),root);
  pad.rotation.x=-Math.PI/2; pad.position.set(0,-2.04,-6);
  // A soft moving contact shadow across the individual tiles anchors the floating reel.
  white.onBeforeCompile=program=>{
    program.vertexShader='varying vec3 tilePosition;\n'+program.vertexShader.replace(
      '#include <project_vertex>', '#include <project_vertex>\ntilePosition=(instanceMatrix*vec4(transformed,1.)).xyz;');
    program.fragmentShader='varying vec3 tilePosition;\n'+program.fragmentShader.replace(
      '#include <opaque_fragment>', 'outgoingLight *= 1.-.38*exp(-.64*dot(tilePosition.xz,tilePosition.xz));\n#include <opaque_fragment>');
  };
  return {root,update(t,{x,y},s,spin,motion){
    root.rotation.set(.11+y*.04,.035*x,0);
    reel.update(t,x,y,s,spin,motion);
    let k=0;
    for(let i=-12;i<12;i++) for(let j=0;j<15;j++) {
      const d=Math.abs(i+.5);
      matrix.position.set(i+.5+Math.sign(i+.5)*s*1.7,
        -1.98+.09*Math.sin(j*.92+t+i*.42)+.17*Math.sin(i*1.94+j*.42+t*.6)-.28*Math.max(0,2-d),2.5-j);
      matrix.updateMatrix();
      grid.setMatrixAt(k++,matrix.matrix);
    }
    grid.instanceMatrix.needsUpdate=true;
  }};
}

// A swept impeller. Sections twist around each blade's radial axis from
// root to tip. The inner and outer lips separate along the shaft on scroll.
function sweptBlade() {
  const geo=new T.PlaneGeometry(1,1,14,36);
  const pos=geo.attributes.position, uv=geo.attributes.uv;
  for(let i=0;i<pos.count;i++){
    const u=uv.getX(i), v=uv.getY(i);
    const r=.316+v*1.045-.055*Math.pow(Math.abs(2*u-1),6)*v;
    const a=.57*v*v-.08*v+(u-.5)*(.46-.075*v);
    const z=(.5-u)*(.29+.10*v)+.10*Math.sin(Math.PI*u)-.08*v+.04*Math.cos(v*5);
    pos.setXYZ(i,r*Math.cos(a),r*Math.sin(a),z);
  }
  geo.computeVertexNormals();
  return geo;
}

// Keep the previous export and URL for saved links to the light cover.
export function bloom() {
  const root=new T.Group(), wheel=new T.Group(), housing=new T.Group(), hub=new T.Group();
  root.add(wheel,housing,hub);
  wheel.name='Turbine rotor';
  const silver=new T.MeshStandardMaterial({color:0xe1ebf9,metalness:.8,roughness:.24});
  const blue=new T.MeshStandardMaterial({color:0x185bef,metalness:.42,roughness:.2});
  const dark=new T.MeshStandardMaterial({color:0x102450,metalness:.63,roughness:.26});
  const white=new T.MeshStandardMaterial({color:0xf6faff,roughness:.3,metalness:.12});
  const blade=new T.ShaderMaterial({
    side:T.DoubleSide,
    vertexShader:`
      varying vec3 N,P;
      varying vec2 U;
      void main(){
        U=uv;
        vec4 p=modelViewMatrix*vec4(position,1.);
        P=p.xyz; N=normalMatrix*normal;
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`
      varying vec3 N,P;
      varying vec2 U;
      void main(){
        vec3 n=normalize(N), v=normalize(-P);
        vec3 r=reflect(-v,n);
        float shine=.5+.5*cos(r.x*6.8-r.y*4.1+.7);
        float bevel=1.-smoothstep(.0,.038,min(U.x,1.-U.x));
        float light=clamp(.75*U.x+.39*shine+.19*n.y,.0,1.);
        vec3 steel=mix(vec3(.055,.128,.295),vec3(.91,.96,1.),light);
        steel+=.46*pow(shine,12.)+.33*bevel;
        steel*=.56+.44*smoothstep(.0,.24,U.y);
        steel+=.18*smoothstep(.95,1.,U.y);
        gl_FragColor=vec4(steel,1.);
      }`
  });
  const blades=sweptBlade();
  for(let i=0;i<21;i++){
    const vane=surface(blades,blade,wheel);
    vane.rotation.z=tau*i/21;
  }
  function ring(parent,material,r,tube,z) {
    const mesh=surface(new T.TorusGeometry(r,tube,16,144),material,parent);
    mesh.position.z=z;
    return mesh;
  }
  function cylinder(parent,material,r,depth,z) {
    const mesh=surface(new T.CylinderGeometry(r,r,depth,96),material,parent);
    mesh.rotation.x=Math.PI/2;
    mesh.position.z=z;
    return mesh;
  }
  // Indigo shadow behind the blades and two machined bands around the rim.
  cylinder(housing,dark,1.375,.135,-.31);
  ring(housing,dark,1.36,.105,-.14);
  ring(housing,silver,1.41,.062,-.03);
  ring(housing,blue,1.456,.024,-.17);
  ring(housing,white,1.422,.054,-.26);
  ring(housing,silver,1.365,.018,.003);
  const bezel=new T.Group();
  root.add(bezel);
  ring(bezel,blue,1.44,.012,.031);
  ring(bezel,silver,1.485,.015,.014);
  const ticks=new T.InstancedMesh(new T.BoxGeometry(.008,.046,.016),dark,120);
  const stamp=new T.Object3D();
  for(let i=0;i<120;i++){
    const a=tau*i/120;
    stamp.position.set(-1.463*Math.sin(a),1.463*Math.cos(a),.027);
    stamp.rotation.z=a;
    stamp.scale.y=i%10===0?1:.42;
    stamp.updateMatrix();
    ticks.setMatrixAt(i,stamp.matrix);
  }
  bezel.add(ticks);
  cylinder(hub,dark,.385,.37,.018);
  cylinder(hub,silver,.371,.066,.219);
  ring(hub,white,.353,.018,.245);
  ring(hub,dark,.30,.034,.256);
  // A short index mark makes the rotating hub readable against identical blades.
  part(hub, new T.TorusGeometry(.30,.035,12,16,.38), white,0,0,.257);
  const cap=surface(new T.SphereGeometry(.29,64,32),blue,hub);
  cap.position.z=.252;
  cap.scale.z=.54;
  ring(hub,silver,.274,.009,.296);
  cylinder(hub,silver,.088,.029,.411);
  cylinder(hub,dark,.057,.03,.417);
  const shaft=cylinder(root,silver,.144,.92,-.28);
  return {root,update(t,{x,y},s,spin,motion) {
    const open=T.MathUtils.smoothstep(s,.06,.78);
    root.rotation.set(-.24+.12*Math.sin(t*.52)+y*.23+.35*s,
      -.4+x*.35+spin-.66*Math.sin(s*3.75),.14+.04*Math.sin(.4*t));
    hub.rotation.z=wheel.rotation.z=-(motion?.rotor ?? t*.42+4.4*s);
    bezel.rotation.z=t*.055+.8*s;
    bezel.position.z=.77*open;
    housing.position.z=-1.04*open;
    hub.position.z=.88*open;
    shaft.scale.y=1+2.1*open;
    shaft.position.z=-.25;
  }};
}
