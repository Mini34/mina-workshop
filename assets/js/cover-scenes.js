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
  const core=surface(billet(1.44,1.79,1.44,.07),new T.MeshBasicMaterial({color:0x071335}),root);
  for(let i=-3;i<=3;i++){
    const slab=surface(plate,shader,root);
    layers.push({slab,i});
  }
  return {root,update(time,{x,y},s,spin) {
    shader.uniforms.cursor.value.set(x,y);
    root.rotation.set(.49+.09*Math.cos(time*.41)+y*.2+s*.83,.67+Math.sin(time*.43)*.18+x*.38+spin+s*1.32,.02*Math.sin(time*.4)-s*.23);
    root.position.y=.04*Math.sin(time*.8);
    core.visible=s<.15;
    core.scale.setScalar(Math.max(.01,1-s*6));
    for(const {slab,i} of layers) {
      slab.position.y=i*(.286+s*.42+.005*Math.sin(time*1.4+i*.36));
      slab.rotation.y=i*(.022*Math.sin(time*.82)+.55*s);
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
    orb.scale.setScalar(1-.93*s);
    coil.rotation.set(y*.21+.18+.4*s,x*.25+.26+spin+s*1.35,t*.09+s*1.8);
    fins.forEach((m,i)=>{
      const a=i*tau/fins.length;
      const radius=1.14+.06*Math.sin(a*3+t*1.3)+.49*s;
      m.position.set(radius*Math.sin(a),radius*Math.cos(a),Math.sin(a*2+t)*.13);
      m.rotation.set(0,.36*Math.cos(a+t)+s,-a);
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

export function bloom() {
  const root=new T.Group();
  const pearl=new T.MeshStandardMaterial({color:0xadc7ed,metalness:.05,roughness:.63});
  const petal=new T.SphereGeometry(1,64,44);
  const petals=Array.from({length:6},()=>surface(petal,pearl,root));
  return {root,update(t,{x,y},s,spin){
    root.rotation.set(y*.28+.1*Math.sin(t),x*.46+spin+s*1.3,t*.072-Math.PI*.13+.17*x+s*1.22);
    petals.forEach((m,i)=>{
      const a=i*tau/6, d=.83+.045*Math.sin(t*1.2+i*2)+s*.16;
      m.position.set(d*Math.sin(a),d*Math.cos(a),.18*Math.cos(2*a+t));
      m.scale.set(.47-s*.35,.85+s*.13,.5-s*.29);
      m.rotation.set(.25*Math.cos(t*.77+i),.31,-a);
    });
  }};
}
