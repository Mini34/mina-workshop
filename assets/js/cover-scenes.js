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

// An anodized lamination stack with moving softbox reflections and polished edges.
export function signal() {
  const root = new T.Group();
  const plate = billet(2.04,.245,2.04,.048);
  const shader = new T.ShaderMaterial({
    uniforms:{cursor:{value:new T.Vector2()}},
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
        gl_FragColor=vec4(color,1.);
      }`
  });
  const layers=[];
  const seam=billet(1.96,.016,1.96,.007);
  const edgeLight=new T.MeshBasicMaterial({color:0x529bff});
  const seams=[];
  const core=surface(billet(1.44,1.79,1.44,.07),new T.MeshBasicMaterial({color:0x071335}),root);
  for(let i=-3;i<=3;i++){
    const slab=surface(plate,shader,root);
    layers.push({slab,i});
    if (i<3) {
      const glow=surface(seam,edgeLight,slab);
      glow.position.y=.13;
      seams.push(glow);
    }
  }
  return {root,update(time,{x,y},s,spin) {
    shader.uniforms.cursor.value.set(x,y);
    root.rotation.set(.49+.075*Math.cos(time*.41)+y*.17+s*.62-.48*Math.sin(s*3.6),.67+Math.sin(time*.43)*.18+x*.38+spin+s*1.32,.02*Math.sin(time*.4)-s*.23);
    root.position.y=.04*Math.sin(time*.8);
    seams.forEach((m,i) => {
      const light=.5+.5*Math.cos(i*.84-time*1.5+s*7);
      m.scale.y=.22+light*light*.8;
    });
    core.visible=s<.15;
    core.scale.setScalar(Math.max(.01,1-s*6));
    for(const {slab,i} of layers) {
      slab.position.y=i*(.286+s*.31+.005*Math.sin(time*1.4+i*.36));
      slab.rotation.y=i*(.022*Math.sin(time*.82)+.62*s);
    }
  }};
}

export function flux() {
  const root=new T.Group();
  const white=new T.MeshStandardMaterial({color:0xd8d4cf,roughness:.44});
  const amber=new T.MeshStandardMaterial({color:0xff7827,roughness:.26,metalness:.29});
  const wire=new T.MeshStandardMaterial({color:0xe5783b,roughness:.24,metalness:.63});
  const orb=surface(new T.SphereGeometry(.81,80,48),amber,root);
  const coil=new T.Group();
  root.add(coil);
  const vane=billet(.082,.55,.28,.039);
  const fins=Array.from({length:52},()=>surface(vane,wire,coil));
  // Twin polished conductors run through the copper vanes.
  const bands = [-1,1].map(side => {
    const band = surface(new T.TorusGeometry(1.12,.026,12,160),
      new T.MeshStandardMaterial({color:0xffad58,roughness:.2,metalness:.52}),coil);
    band.position.z=side*.115;
    return band;
  });
  const tile=billet(.94,.48,.94,.039);
  const grid=new T.InstancedMesh(tile,white,24*15);
  const matrix=new T.Object3D();
  grid.frustumCulled=false;
  root.add(grid);
  const pad=surface(new T.PlaneGeometry(26,22),new T.MeshStandardMaterial({color:0xe2d8cc,roughness:.31}),root);
  pad.rotation.x=-Math.PI/2; pad.position.set(0,-2.04,-6);
  // A soft moving contact shadow across the individual tiles anchors the floating coil.
  white.onBeforeCompile=program=>{
    program.vertexShader='varying vec3 tilePosition;\n'+program.vertexShader.replace(
      '#include <project_vertex>', '#include <project_vertex>\ntilePosition=(instanceMatrix*vec4(transformed,1.)).xyz;');
    program.fragmentShader='varying vec3 tilePosition;\n'+program.fragmentShader.replace(
      '#include <opaque_fragment>', 'outgoingLight *= 1.-.38*exp(-.64*dot(tilePosition.xz,tilePosition.xz));\n#include <opaque_fragment>');
  };
  return {root,update(t,{x,y},s,spin){
    root.rotation.set(.11+y*.04,.035*x,0);
    orb.position.set(x*.12,.1*Math.sin(t*1.4),.09);
    orb.scale.setScalar(1-.59*s);
    orb.position.z+=.39*Math.sin(s*Math.PI);
    bands.forEach((band,i) => {
      band.scale.setScalar(1+.42*s);
      band.rotation.x=(i?1:-1)*s*.58;
      band.rotation.y=(i?1:-1)*s*.32;
    });
    coil.rotation.set(y*.21+.18+.56*s,x*.25+.26+spin+.9*Math.sin(s*5),t*.09+s*1.8);
    fins.forEach((m,i)=>{
      const a=i*tau/fins.length;
      const radius=1.14+.06*Math.sin(a*3+t*1.3)+.49*s;
      m.position.set(radius*Math.sin(a),radius*Math.cos(a),Math.sin(a*2+t)*(.10+.6*s));
      m.rotation.set(.36*s*Math.sin(3*a+t),.36*Math.cos(a+t)+s,-a);
    });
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
  const cap=surface(new T.SphereGeometry(.29,64,32),blue,hub);
  cap.position.z=.252;
  cap.scale.z=.54;
  ring(hub,silver,.274,.009,.296);
  cylinder(hub,silver,.088,.029,.411);
  cylinder(hub,dark,.057,.03,.417);
  const shaft=cylinder(root,silver,.144,.92,-.28);
  return {root,update(t,{x,y},s,spin) {
    const open=T.MathUtils.smoothstep(s,.06,.78);
    root.rotation.set(-.24+.12*Math.sin(t*.52)+y*.23+.35*s,
      -.4+x*.35+spin-.66*Math.sin(s*3.75),.14+.04*Math.sin(.4*t));
    wheel.rotation.z=-t*.42-4.4*s;
    bezel.rotation.z=t*.055+.8*s;
    bezel.position.z=.77*open;
    housing.position.z=-1.04*open;
    hub.position.z=.88*open;
    shaft.scale.y=1+2.1*open;
    shaft.position.z=-.25;
  }};
}
