import { picoBenchStates, picoLevel } from './quality-bench-controls.js';

const ariesFeatures = {
  intake: /green intake (?:roller|cheek)|intake roller shaft/,
  chassis: /6061 lower longitudinal rail|lower chassis center tray|vertical chassis spacer/,
  capacity: /upper ball cage|upper elastic ball-retention/,
};
const inputObjects = {
  charge: 'Switch slider',
  discharge: 'OLED face-up glass',
  dc: 'Supply digital display',
};
const tint = { intake: '#87e198', chassis: '#6cc4e3', capacity: '#ffc782' };

export function createBenchVisuals({ THREE, model, render, canAnimate }) {
  const originalName = object => object.userData.name ?? object.name;
  const nodes = new Map();
  model.traverse(object => nodes.set(originalName(object), object));
  const anchors = Object.fromEntries(Object.entries(inputObjects).map(([mode, name]) => [mode, nodes.get(name)]));
  for (const [mode, mesh] of Object.entries(anchors)) {
    if (mesh) mesh.userData.benchAction = { id: 'pico', state: 'pico:' + mode };
  }
  const switchBody = nodes.get('Switch mechanism');
  if (switchBody) switchBody.userData.benchAction = { id: 'pico', state: 'pico:charge' };
  const nativeSwitch = anchors.charge;
  const neutralSwitchX = nativeSwitch?.position.x;
  const surfaces = [];
  const accentMaterials = new Map();
  const aries = nodes.get('Aries | Team 18444 | reconstructed');
  const rollers = [];
  aries?.traverse(object => {
    const name = originalName(object);
    const feature = Object.keys(ariesFeatures).find(mode => ariesFeatures[mode].test(name));
    if (object.isMesh && feature) {
      object.userData.projectLink = 'aries';
      object.userData.benchAction = { id: 'aries', state: 'aries:' + feature };
    }
    if (/^green intake roller \d (?:core|flex wheel)/.test(name)) {
      rollers.push({ object, home: object.quaternion.clone() });
    }
  });

  function screen(name, width, height, face, margin, picoMode) {
    const base = nodes.get(name);
    if (!base?.isMesh) return null;
    const bounds = new THREE.Box3().setFromObject(base);
    const size = bounds.getSize(new THREE.Vector3());
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return null;
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 6;
    const material = new THREE.MeshBasicMaterial({ map, toneMapped: false });
    const geometry = new THREE.PlaneGeometry(size.x, face === 'top' ? size.z : size.y);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = name + ' · interactive display';
    mesh.position.copy(bounds.getCenter(new THREE.Vector3()));
    mesh.visible = false;
    if (face === 'top') {
      mesh.position.y = bounds.max.y + margin;
      mesh.rotation.x = -Math.PI / 2;
    } else {
      mesh.position.z = bounds.max.z + margin;
    }
    mesh.userData.projectLink = 'pico';
    mesh.userData.benchAction = { id: 'pico', state: 'pico:' + picoMode };
    model.add(mesh);
    const result = { mesh, canvas, ctx, map };
    surfaces.push(result);
    return result;
  }

  const scope = screen('Oscilloscope phosphor screen', 720, 392, 'front', .009, 'discharge');
  const oled = screen('OLED face-up glass', 360, 216, 'top', .005, 'discharge');
  let effectFrame = 0;
  let settleEffect;

  function cancelEffect(settle = false) {
    cancelAnimationFrame(effectFrame);
    effectFrame = 0;
    const completion = settleEffect;
    settleEffect = undefined;
    if (settle) completion?.();
  }

  function animate(draw, duration, finish = () => {}) {
    cancelEffect();
    if (!canAnimate()) {
      draw(1);
      finish();
      return;
    }
    const start = performance.now();
    let lastPaint = -Infinity;
    settleEffect = () => {
      draw(1);
      finish();
    };
    function tick(now) {
      const progress = canAnimate() ? Math.min(1, (now - start) / duration) : 1;
      if (now - lastPaint >= 32 || progress === 1) {
        lastPaint = now;
        draw(progress);
        if (progress === 1) {
          effectFrame = 0;
          settleEffect = undefined;
          finish();
        }
        render();
      }
      if (progress < 1) effectFrame = requestAnimationFrame(tick);
    }
    draw(0);
    effectFrame = requestAnimationFrame(tick);
  }

  function drawPico(surface, mode, progress, sampleSeconds) {
    if (!surface) return;
    const { ctx, canvas, map, mesh } = surface;
    const { width, height } = canvas;
    const compact = surface === oled;
    const margin = width * .065;
    const top = height * .31;
    const bottom = height * .82;
    const right = width - margin;
    const range = right - margin;
    const title = { charge: 'CHARGE', discharge: 'DISCHARGE', dc: 'DC CHECK' }[mode];
    const color = { charge: '#71ebda', discharge: '#ffcb8e', dc: '#bbef9d' }[mode];
    ctx.fillStyle = '#071e25';
    ctx.fillRect(0, 0, width, height);
    ctx.strokeStyle = '#224e55';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let col = 0; col <= 5; col++) {
      const x = margin + range * col / 5;
      ctx.moveTo(x, top);
      ctx.lineTo(x, bottom);
    }
    for (let row = 0; row <= 4; row++) {
      const y = top + (bottom - top) * row / 4;
      ctx.moveTo(margin, y);
      ctx.lineTo(right, y);
    }
    ctx.stroke();
    ctx.fillStyle = color;
    ctx.font = '700 ' + (compact ? 28 : 37) + 'px ui-monospace, monospace';
    ctx.fillText(title, margin, height * .21);
    ctx.font = (compact ? 16 : 22) + 'px ui-monospace, monospace';
    ctx.fillStyle = '#bedfdf';
    ctx.fillText(sampleSeconds != null
      ? `${sampleSeconds.toFixed(3)} s · ${(picoLevel(mode, sampleSeconds) * 5).toFixed(2)} V MODEL`
      : mode === 'dc' ? '5.00 V NOMINAL' : 'MODEL · τ ' + picoBenchStates[mode].tauSeconds + ' s', margin, height * .947);
    ctx.strokeStyle = color;
    ctx.lineWidth = compact ? 4 : 5;
    ctx.beginPath();
    const levelY = fraction => bottom - (bottom - top) * (.08 + .82 * fraction);
    const end = Math.max(2, Math.round(progress * 100));
    for (let i = 0; i <= end; i++) {
      const x = margin + range * i / 100;
      const y = levelY(mode === 'dc' ? .7 : picoLevel(mode, 4 * i / 100));
      if (!i) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
    if (sampleSeconds != null && mode !== 'dc') {
      const fraction = sampleSeconds / 4;
      const x = margin + range * fraction;
      const y = levelY(picoLevel(mode, sampleSeconds));
      ctx.strokeStyle = '#f4f1cc';
      ctx.lineWidth = compact ? 2 : 3;
      ctx.setLineDash([6, 6]);
      ctx.beginPath(); ctx.moveTo(x, top); ctx.lineTo(x, bottom); ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = '#fff4b3';
      ctx.beginPath(); ctx.arc(x, y, compact ? 7 : 10, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#102a30'; ctx.lineWidth = 2; ctx.stroke();
    }
    mesh.visible = true;
    map.needsUpdate = true;
  }

  function setPico(mode, sampleSeconds) {
    if (!picoBenchStates[mode]) return false;
    if (nativeSwitch) nativeSwitch.position.x = neutralSwitchX + (mode === 'discharge' ? -.016 : mode === 'charge' ? .015 : 0);
    const draw = t => {
      drawPico(scope, mode, t, sampleSeconds);
      drawPico(oled, mode, t, sampleSeconds);
    };
    if (mode === 'dc' || sampleSeconds != null) {
      cancelEffect();
      draw(1);
    } else animate(draw, 850);
    return true;
  }

  function settleAries() {
    for (const { object, home } of rollers) object.quaternion.copy(home);
  }

  function resetAries() {
    for (const [mesh, materials] of accentMaterials) {
      mesh.material = materials.base;
      for (const copy of materials.active) copy.dispose();
    }
    accentMaterials.clear();
    settleAries();
  }

  function setAries(mode) {
    const feature = ariesFeatures[mode];
    if (!aries || !feature) return false;
    cancelEffect();
    resetAries();
    const color = new THREE.Color(tint[mode]);
    aries.traverse(mesh => {
      if (!mesh.isMesh || !feature.test(originalName(mesh))) return;
      const base = mesh.material;
      const active = (Array.isArray(base) ? base : [base]).map(material => {
        const result = material.clone();
        result.color?.lerp(color, .34);
        result.emissive?.copy(color);
        if ('emissiveIntensity' in result) result.emissiveIntensity = .12;
        return result;
      });
      mesh.material = Array.isArray(base) ? active : active[0];
      accentMaterials.set(mesh, { base, active });
    });
    if (mode === 'intake' && rollers.length) {
      animate(progress => {
        for (const { object, home } of rollers) {
          object.quaternion.copy(home);
          object.rotateY((originalName(object).includes('roller 2') ? -1 : 1) * progress * Math.PI * 4);
        }
      }, 1400);
    }
    return true;
  }

  return {
    anchors, aries,
    set(id, state) {
      if (typeof state !== 'string') return false;
      const [project, mode, ...parts] = state.split(':');
      if (project !== id) return false;
      if (id === 'pico') {
        const time = parts.find(part => part.startsWith('t='));
        const seconds = time ? Number(time.slice(2)) : undefined;
        return Boolean(picoBenchStates[mode] && (seconds === undefined || (Number.isFinite(seconds) && seconds >= 0 && seconds <= 4)) && setPico(mode, seconds));
      }
      return id === 'aries' && Boolean(setAries(mode, parts[0]));
    },
    leave() {
      cancelEffect(true);
      settleAries();
    },
    dispose() {
      cancelEffect();
      resetAries();
      for (const { mesh, map } of surfaces) {
        mesh.removeFromParent();
        mesh.geometry.dispose();
        mesh.material.dispose();
        map.dispose();
      }
    },
  };
}
