import * as THREE from '../vendor/three.module.min.js';

// Window light, lamp light and every bounce between the walls are computed once
// in Blender and stored in three image atlases for day and three for night. The
// browser only adds what depends on the viewer: reflections and highlights.
const atlases = ['room', 'furniture', 'exhibits'];
const range = 4; // A white texel stands for this much light.

// The room as a box, so a reflection in the floor lines up with the window.
const box = { min: new THREE.Vector3(-4.38, 0, -2.76), max: new THREE.Vector3(4.52, 3.84, 7.75) };
const probe = new THREE.Vector3(-.1, 1.62, .55);
const glsl = v => `vec3(${v.toArray().map(n => n.toFixed(3)).join(',')})`;

THREE.ShaderChunk.lights_fragment_maps = `
#if defined(USE_LIGHTMAP) && defined(USE_ENVMAP) && defined(STANDARD) && defined(ENVMAP_TYPE_CUBE_UV)
  vec3 bakedLight = texture2D(lightMap, vLightMapUv).rgb * lightMapIntensity;
  const vec3 weights = vec3(.2126, .7152, .0722);
  float around = max(dot(getIBLIrradiance(geometryNormal), weights), .001);
  #ifdef USE_NORMALMAP
    // Let fine relief catch the light that the atlas is too coarse to hold.
    float flatLight = max(dot(getIBLIrradiance(nonPerturbedNormal), weights), .001);
    bakedLight *= clamp(around / flatLight, .55, 1.6);
  #endif
  irradiance += bakedLight;
  // Dark corners must not mirror a bright room.
  float openness = clamp(dot(bakedLight, weights) / around * 1.25, .04, 1.);
  vec3 bounced = reflect(-geometryViewDir, geometryNormal);
  bounced = normalize(mix(bounced, geometryNormal, material.roughness * material.roughness));
  bounced = inverseTransformDirection(bounced, viewMatrix);
  vec3 place = cameraPosition + (vec4(-vViewPosition, 0.) * viewMatrix).xyz;
  vec3 wall = max((${glsl(box.max)} - place) / bounced, (${glsl(box.min)} - place) / bounced);
  vec3 toward = place + bounced * max(min(min(wall.x, wall.y), wall.z), 0.) - ${glsl(probe)};
  radiance += textureCubeUV(envMap, envMapRotation * normalize(toward), material.roughness).rgb * envMapIntensity * openness;
#else
${THREE.ShaderChunk.lights_fragment_maps}
#endif`;

export function createLightmaps(root) {
  const loader = new THREE.ImageLoader();
  const pending = {};
  const textures = Object.fromEntries(atlases.map(name => {
    const texture = new THREE.Texture();
    texture.name = 'Baked light · ' + name;
    texture.channel = 1;
    texture.flipY = false;
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.generateMipmaps = false;
    texture.minFilter = THREE.LinearFilter;
    return [name, texture];
  }));
  const load = mode => pending[mode] ??= Promise.all(atlases.map(async name => {
    const image = await loader.loadAsync(new URL(`../img/workshop-light/${name}-${mode}.webp`, import.meta.url).href);
    await image.decode?.();
    return [name, image];
  })).catch(error => { delete pending[mode]; throw error; });

  // One material can appear in several atlases. Give each pairing its own copy.
  const copies = new Map();
  root.traverse(object => {
    const texture = textures[object.userData.atlas];
    if (!object.isMesh || !texture || !object.geometry.hasAttribute('uv1')) return;
    const key = object.material.uuid + object.userData.atlas;
    if (!copies.has(key)) {
      const material = object.material.clone();
      material.lightMap = texture;
      material.lightMapIntensity = range * Math.PI;
      copies.set(key, material);
    }
    object.material = copies.get(key);
  });

  let current;
  return {
    load,
    get mode() { return current; },
    async show(mode) {
      for (const [name, image] of await load(mode)) {
        textures[name].image = image;
        textures[name].needsUpdate = true;
      }
      current = mode;
    },
    dispose() { for (const texture of Object.values(textures)) texture.dispose(); },
  };
}

// Photograph the lit room from its centre. Metal, glass and polished concrete
// then reflect this window and these lamps, at no download cost.
export function createReflections(renderer, scene) {
  const generator = new THREE.PMREMGenerator(renderer);
  const kept = {};
  return {
    capture(mode, prepare) {
      if (!kept[mode]) {
        const restore = prepare?.();
        const fog = scene.environmentIntensity;
        scene.environmentIntensity = .6;
        kept[mode] = generator.fromScene(scene, 0, .05, 40, { size: 256, position: probe });
        scene.environmentIntensity = fog;
        restore?.();
      }
      return kept[mode].texture;
    },
    dispose() {
      for (const target of Object.values(kept)) target.dispose();
      generator.dispose();
    },
  };
}
