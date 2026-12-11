import { drawWindScope, initialWindState, windSample } from './quality-ut-wind-study.js';

const keys = {
  Wind_Key_Low: 'case:low',
  Wind_Key_Nominal: 'case:nominal',
  Wind_Key_High: 'case:high',
  Wind_Key_Bypass: 'step:bypass',
  Wind_Key_Load: 'step:load',
};

export async function loadWindBench({ THREE, loader, model, renderer }) {
  const { scene: station } = await loader.loadAsync('assets/models/ut-wind-converter-wide.glb');
  station.name = 'UT Wind converter station';
  station.position.set(1.48, 0, 1.18);
  station.rotation.y = .10;
  const screen = station.getObjectByName('Wind_Scope');
  const anchor = station.getObjectByName('Wind_Anchor');
  if (!screen?.isMesh || !anchor) throw new Error('Missing UT Wind scope or exhibit anchor.');
  station.traverse(object => {
    if (!object.isMesh) return;
    const name = (object.userData.name ?? object.name).replaceAll('_', ' ');
    if (/^(?:Wind )?Scope (graticule|waveform)/i.test(name)) object.visible = false;
    object.receiveShadow = true;
    object.userData.projectLink = 'utwind';
  });
  for (const [name, state] of Object.entries(keys)) {
    for (const suffix of ['', '_cap', '_label', '_socket']) {
      station.getObjectByName(name + suffix)?.traverse(object => {
        if (object.isMesh) object.userData.benchAction = { id: 'utwind', state };
      });
    }
  }
  screen.userData.benchAction = { id: 'utwind', state: 'scope' };
  const canvas = document.createElement('canvas');
  canvas.width = 1152;
  canvas.height = 576;
  const ctx = canvas.getContext('2d', { alpha: false });
  ctx.scale(1.5, 1.5);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.flipY = false;
  texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  screen.material = new THREE.MeshBasicMaterial({ map: texture, toneMapped: false });

  function light(name, color) {
    const parts = [];
    const accent = new THREE.Color(color);
    station.getObjectByName(name)?.traverse(object => {
      if (!object.isMesh) return;
      const originals = Array.isArray(object.material) ? object.material : [object.material];
      const clones = originals.map(material => material.clone());
      object.material = Array.isArray(object.material) ? clones : clones[0];
      for (const material of clones) {
        if (material.color && material.emissive) parts.push({ material, base: material.color.clone() });
      }
    });
    let previous;
    return strength => {
      if (strength === previous) return;
      for (const { material, base } of parts) {
        material.color.copy(base).lerp(accent, strength * .74);
        material.emissive.copy(accent);
        material.emissiveIntensity = strength * .76;
      }
      previous = strength;
    };
  }

  const input = light('Wind_Path_Input', '#5cc6bd');
  const precharge = light('Wind_Path_Precharge', '#ffaf58');
  const bypass = light('Wind_Path_Bypass', '#74e5c2');
  const conversion = light('Wind_Path_Conversion', '#63cbc2');
  const load = light('Wind_Path_Load', '#67ebad');
  const statusK1 = light('Wind_K1_Indicator', '#74e5c2');
  const statusK2 = light('Wind_K2_Indicator', '#67ebad');
  const gates = [1, 2, 3, 4].map(id => light('Wind_Gate_Q' + id, '#7ae5bf'));
  const cases = [light('Wind_Key_Low', '#75d9ce'), light('Wind_Key_Nominal', '#75d9ce'), light('Wind_Key_High', '#75d9ce')];
  const rotor = station.getObjectByName('Wind_Turbine_Rotor');
  const contacts = ['Wind_K1_Blade', 'Wind_K2_Blade'].map(name => {
    const blade = station.getObjectByName(name);
    const closedAngle = blade?.rotation.y ?? 0;
    return closed => {
      if (blade) blade.rotation.y = closedAngle + (closed ? 0 : .66);
    };
  });
  let previousState = '';

  function set(state) {
    const key = state.caseId + '|' + state.signal + '|' + state.time;
    if (key === previousState) return false;
    previousState = key;
    const { data, phase, k1, k2, gates: gateStates } = windSample(state);
    input(state.time > .01 ? .72 : 0);
    precharge(phase > 0 && !k1 ? 1 : 0);
    bypass(k1 ? .92 : 0);
    conversion(phase >= 2 ? .70 : 0);
    load(k2 ? 1 : 0);
    statusK1(k1 ? 1 : 0);
    statusK2(k2 ? 1 : 0);
    contacts[0](k1);
    contacts[1](k2);
    gates.forEach((paint, index) => paint([0, 1, .55][gateStates[index]] ?? 0));
    cases.forEach((paint, index) => paint(['low', 'nominal', 'high'][index] === state.caseId ? .55 : 0));
    if (rotor) rotor.rotation.z = state.time * (.23 + data.vin * .008);
    drawWindScope(ctx, state);
    texture.needsUpdate = true;
    return true;
  }

  set(initialWindState);
  model.add(station);
  return { anchor, set };
}
