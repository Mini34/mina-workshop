import { picoBenchStates, picoLevel } from './quality-bench-controls.js';

const reportModes = {
  grid: { label: 'Grid supply', subhead: 'Normal operation', source: 'UTILITY GRID', note: 'Connection, cost and emissions', accent: '#276c87' },
  onsite: { label: 'On-site generation', subhead: 'Local production', source: 'LOCAL GENERATION', note: 'Imports and local emissions', accent: '#347b71' },
  backup: { label: 'Emergency backup', subhead: 'During an outage', source: 'STANDBY SUPPLY', note: 'Continuity for critical loads', accent: '#ad6a35' },
};
const supplyCriteria = {
  grid: ['Connection and energy', 'Import capacity', 'Utility generation mix'],
  onsite: ['Equipment and fuel', 'Plant availability', 'On-site fuel use'],
  backup: ['Standby plant and testing', 'Critical load coverage', 'Test and outage run time'],
};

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
  const ariesPieceGroup = new THREE.Group();
  ariesPieceGroup.name = 'Aries · illustrative game-piece path';
  const ariesPieces = [];
  const ariesPath = [];
  if (aries) {
    const boundsFor = pattern => {
      const bounds = new THREE.Box3();
      let found = false;
      aries.traverse(object => {
        if (!object.isMesh || !pattern.test(originalName(object))) return;
        bounds.expandByObject(object);
        found = true;
      });
      return found ? bounds : null;
    };
    const intakeBounds = boundsFor(ariesFeatures.intake);
    const storageBounds = boundsFor(ariesFeatures.capacity);
    const chassisBounds = boundsFor(ariesFeatures.chassis);
    const intakeCenter = intakeBounds?.getCenter(new THREE.Vector3());
    const storageCenter = storageBounds?.getCenter(new THREE.Vector3());
    if (intakeCenter && storageCenter) {
      const local = point => aries.worldToLocal(point.clone());
      const middle = intakeCenter.clone().lerp(storageCenter, .52);
      if (chassisBounds) middle.y = chassisBounds.max.y + Math.max(.012, chassisBounds.getSize(new THREE.Vector3()).y * .08);
      const pathPoints = [intakeCenter, middle, storageCenter].map(local);
      const curve = new THREE.CatmullRomCurve3(pathPoints);
      const robotSize = new THREE.Box3().setFromObject(aries).getSize(new THREE.Vector3());
      const radius = Math.max(.011, Math.max(robotSize.x, robotSize.y, robotSize.z) * .034);
      for (let i = 0; i < 3; i++) {
        const material = new THREE.MeshStandardMaterial({ color: '#f8bd58', emissive: '#754414', emissiveIntensity: .22, roughness: .42 });
        const piece = new THREE.Mesh(new THREE.SphereGeometry(radius, 12, 10), material);
        piece.name = `Aries · illustrative game piece ${i + 1}`;
        piece.visible = false;
        ariesPieceGroup.add(piece);
        ariesPieces.push(piece);
      }
      ariesPath.push(curve);
      aries.add(ariesPieceGroup);
    }
  }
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
    const geometry = new THREE.PlaneGeometry(face === 'left' ? size.z : size.x, face === 'top' ? size.z : size.y);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = name + ' · interactive display';
    mesh.position.copy(bounds.getCenter(new THREE.Vector3()));
    mesh.visible = false;
    if (face === 'top') {
      mesh.position.y = bounds.max.y + margin;
      mesh.rotation.x = -Math.PI / 2;
    } else if (face === 'left') {
      mesh.position.x = bounds.min.x - margin;
      mesh.rotation.y = -Math.PI / 2;
    } else {
      mesh.position.z = bounds.max.z + margin;
    }
    const id = picoMode ? 'pico' : 'utek';
    mesh.userData.projectLink = id;
    mesh.userData.benchAction = { id, state: picoMode ? 'pico:' + picoMode : undefined };
    model.add(mesh);
    const result = { mesh, canvas, ctx, map };
    surfaces.push(result);
    return result;
  }

  const scope = screen('Oscilloscope phosphor screen', 720, 392, 'front', .009, 'discharge');
  const oled = screen('OLED face-up glass', 360, 216, 'top', .005, 'discharge');
  const report = screen('UTEK presentation paper', 820, 692, 'left', .021);
  const paper = nodes.get('UTEK presentation paper');
  if (paper) paper.userData.benchAction = { id: 'utek' };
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
    for (const piece of ariesPieces) piece.visible = false;
  }

  function resetAries() {
    for (const [mesh, materials] of accentMaterials) {
      mesh.material = materials.base;
      for (const copy of materials.active) copy.dispose();
    }
    accentMaterials.clear();
    settleAries();
  }

  function setAries(mode, substate) {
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
        result.color?.lerp(color, .52);
        result.emissive?.copy(color);
        if ('emissiveIntensity' in result) result.emissiveIntensity = .43;
        return result;
      });
      mesh.material = Array.isArray(base) ? active : active[0];
      accentMaterials.set(mesh, { base, active });
    });
    if (substate === 'flow=replay' && ariesPath.length && ariesPieces.length) {
      animate(progress => {
        ariesPieces.forEach((piece, index) => {
          const travel = progress * 1.45 - index * .22;
          piece.visible = travel >= 0 && travel <= 1;
          if (piece.visible) piece.position.copy(ariesPath[0].getPoint(travel));
        });
        for (const { object, home } of rollers) {
          object.quaternion.copy(home);
          object.rotateY((originalName(object).includes('roller 2') ? -1 : 1) * progress * Math.PI * 4);
        }
      }, 2600, settleAries);
    } else if (mode === 'intake' && rollers.length) {
      animate(progress => {
        for (const { object, home } of rollers) {
          object.quaternion.copy(home);
          object.rotateY((originalName(object).includes('roller 2') ? -1 : 1) * progress * Math.PI * 4);
        }
      }, 1400);
    }
    return true;
  }

  function setUtek(mode, lens = 'overview') {
    const data = reportModes[mode];
    if (!report || !data) return false;
    const { ctx, canvas, mesh, map } = report;
    ctx.fillStyle = '#f6f0e4';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = data.accent;
    ctx.fillRect(0, 0, 18, canvas.height);
    ctx.font = '700 35px system-ui, sans-serif';
    ctx.fillText('UTEK CONSULTING · 3RD PLACE', 57, 87);
    ctx.fillStyle = '#1f3944';
    ctx.font = '700 66px Georgia, serif';
    ctx.fillText(data.label, 54, 211);
    ctx.font = '32px system-ui, sans-serif';
    ctx.fillText(data.subhead, 58, 272);
    ctx.fillStyle = data.accent;
    ctx.fillRect(55, 340, 710, 119);
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 34px system-ui, sans-serif';
    ctx.fillText(data.source + '  →  FACILITY', 80, 413);
    const comparison = lens === 'compare';
    ctx.fillStyle = '#36515b';
    ctx.font = '700 24px system-ui, sans-serif';
    if (comparison) {
      ctx.fillText('WHAT TO COMPARE', 58, 524);
      for (const [index, heading] of ['COST', 'RELIABILITY', 'EMISSIONS'].entries()) {
        const x = 58 + index * 235;
        ctx.fillStyle = '#e7eee9';
        ctx.fillRect(x, 548, 218, 92);
        ctx.fillStyle = data.accent;
        ctx.font = '700 20px system-ui, sans-serif';
        ctx.fillText(heading, x + 12, 576);
        ctx.fillStyle = '#36515b';
        ctx.font = '17px system-ui, sans-serif';
        ctx.fillText(supplyCriteria[mode][index], x + 12, 606, 194);
      }
    } else {
      ctx.font = '34px system-ui, sans-serif';
      ctx.fillText(data.note, 58, 532);
    }
    ctx.font = '19px system-ui, sans-serif';
    ctx.fillStyle = '#52676b';
    ctx.fillText('100 MW data-centre case · Sault Ste. Marie', 58, 671);
    mesh.visible = true;
    map.needsUpdate = true;
    return true;
  }

  const handlers = { pico: setPico, aries: setAries, utek: setUtek };
  return {
    anchors,
    set(id, state) {
      const [project, mode, ...parts] = state?.split(':') ?? [];
      if (project !== id) return false;
      if (id === 'pico') {
        const time = parts.find(part => part.startsWith('t='));
        const seconds = time ? Number(time.slice(2)) : undefined;
        return Boolean(picoBenchStates[mode] && (seconds === undefined || (Number.isFinite(seconds) && seconds >= 0 && seconds <= 4)) && setPico(mode, seconds));
      }
      if (id === 'aries') return Boolean(handlers[id]?.(mode, parts[0]));
      if (id === 'utek') {
        const lens = parts.find(part => part.startsWith('lens='))?.slice(5) ?? 'overview';
        return Boolean(['overview', 'compare'].includes(lens) && handlers[id]?.(mode, lens));
      }
      return Boolean(handlers[id]?.(mode));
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
      ariesPieceGroup.removeFromParent();
      for (const piece of ariesPieces) {
        piece.geometry.dispose();
        piece.material.dispose();
      }
    },
  };
}
