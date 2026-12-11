// Render only the selected assembly to a silhouette. The outline width stays
// constant on screen, independent of the size or number of its components.
export function createHighlight(THREE, renderer, scene, camera, model) {
  const groups = new Map();
  const group = (id, mesh) => {
    if (!groups.has(id)) groups.set(id, []);
    groups.get(id).push(mesh);
  };
  model.traverse(mesh => {
    if (!mesh.isMesh) return;
    const name = (mesh.userData.name || mesh.name).replaceAll('_', ' ');
    if (mesh.parent.userData.name?.startsWith('Aries | Team')) mesh.userData.projectLink = 'aries';
    if (/^(Distribution |Grid tie |Storage |Solar |Microgrid |Grid documentation)/.test(name)) mesh.userData.projectLink = 'microgrid';
    if (/^Aries stand/.test(name)) mesh.userData.projectLink = 'aries';
    const id = mesh.userData.workshopAction || mesh.userData.projectLink || mesh.userData.benchAction?.id;
    if (id) group(id === 'grid' ? 'microgrid' : id, mesh);
  });
  const mask = new THREE.WebGLRenderTarget(1, 1);
  const solid = new THREE.MeshBasicMaterial({side: THREE.DoubleSide});
  const screen = new THREE.OrthographicCamera(-1,1,1,-1,0,2);
  const edge = new THREE.Mesh(new THREE.PlaneGeometry(2,2), new THREE.ShaderMaterial({
    depthTest:false, depthWrite:false, transparent:true,
    uniforms:{mask:{value:mask.texture}, stepUV:{value:new THREE.Vector2()}},
    vertexShader:'varying vec2 p; void main(){ p=uv; gl_Position=vec4(position.xy,0.,1.); }',
    fragmentShader:`varying vec2 p;
      uniform sampler2D mask;
      uniform vec2 stepUV;
      void main() {
        float fill=texture2D(mask,p).r;
        float border=0.;
        for(int i=0;i<12;i++){
          float a=float(i)*.5235988;
          border=max(border,texture2D(mask,p+vec2(cos(a),sin(a))*stepUV).r);
        }
        gl_FragColor=vec4(1.,.67,.47,.95*(border-fill)+.1*fill);
      }`
  }));
  let active;
  function set(id) {
    if (active === id) return false;
    for (const mesh of groups.get(active) || []) mesh.layers.disable(1);
    active = id;
    for (const mesh of groups.get(active) || []) mesh.layers.enable(1);
    return true;
  }
  function draw() {
    if (!groups.has(active)) return;
    const {clientWidth:w, clientHeight:h} = renderer.domElement;
    if (!w || !h) return;
    mask.setSize(w,h);
    edge.material.uniforms.stepUV.value.set(2.25/w,2.25/h);
    const layers = camera.layers.mask;
    const background = scene.background;
    const clear = renderer.getClearColor(new THREE.Color());
    const alpha = renderer.getClearAlpha();
    const auto = renderer.autoClear;
    camera.layers.set(1);
    scene.background = null;
    scene.overrideMaterial = solid;
    renderer.setClearColor(0,0);
    renderer.setRenderTarget(mask);
    renderer.render(scene,camera);
    renderer.setRenderTarget(null);
    camera.layers.mask = layers;
    scene.background = background;
    scene.overrideMaterial = null;
    renderer.setClearColor(clear,alpha);
    renderer.autoClear = false;
    renderer.render(edge,screen);
    renderer.autoClear = auto;
  }
  function dispose() {
    solid.dispose();
    mask.dispose();
    edge.geometry.dispose();
    edge.material.dispose();
  }
  return {set, draw, dispose};
}
