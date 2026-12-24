import * as T from '../vendor/three.module.min.js';

const ink = '#172439';
const blue = '#244e8c';
const paper = '#f3f0e7';
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');

function roundedShape(w, h, r) {
  const s = new T.Shape();
  const x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
  return s;
}

function makePlate(w, h, r, depth, bevel) {
  return new T.ExtrudeGeometry(roundedShape(w, h, r), {
    depth, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel,
    bevelSegments: 4, curveSegments: 10, steps: 1
  });
}

function makeArtwork(name) {
  const canvas = document.createElement('canvas');
  canvas.width = 1400; canvas.height = 890;
  const ctx = canvas.getContext('2d');
  const round = (x, y, w, h, r) => {
    ctx.beginPath(); ctx.roundRect(x, y, w, h, r);
  };
  const draw = (name) => {
    const w = canvas.width, h = canvas.height;
    ctx.clearRect(0, 0, w, h);
    ctx.save();
    round(0, 0, w, h, 58); ctx.clip();
    ctx.fillStyle = paper; ctx.fillRect(0, 0, w, h);

    // Quiet, hairline registration marks and a warm paper grain made only from vector detail.
    ctx.strokeStyle = 'rgba(33,52,74,.075)'; ctx.lineWidth = 2;
    for (let x = 86; x < w; x += 42) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke(); }
    ctx.fillStyle = '#e7e3d9'; ctx.fillRect(0, 0, w, 13);
    ctx.fillStyle = blue; ctx.fillRect(0, 0, 19, h);

    // Header lockup.
    ctx.fillStyle = '#e3e9ed'; round(76, 66, 104, 104, 26); ctx.fill();
    ctx.strokeStyle = '#c5cfd4'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = blue; ctx.font = '700 46px "National Park", Arial, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('MS', 128, 120);
    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = ink; ctx.font = '700 40px "National Park", Arial, sans-serif'; ctx.fillText('MINA SOLIMAN', 208, 110);
    ctx.fillStyle = '#687481'; ctx.font = '500 26px "National Park", Arial, sans-serif'; ctx.fillText('WORKSHOP  /  TORONTO', 210, 145);
    ctx.fillStyle = '#d5d9d6'; round(1112, 75, 212, 56, 28); ctx.fill();
    ctx.fillStyle = blue; ctx.beginPath(); ctx.arc(1142, 103, 7, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#465363'; ctx.font = '700 27px "National Park", Arial, sans-serif'; ctx.textBaseline = 'middle';
    ctx.fillText('VISITOR', 1162, 103);

    ctx.strokeStyle = '#cbd0ce'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(78, 201); ctx.lineTo(1320, 201); ctx.stroke();
    ctx.textBaseline = 'alphabetic'; ctx.fillStyle = blue;
    ctx.font = '700 24px "National Park", Arial, sans-serif'; ctx.fillText('VISITOR PASS', 83, 261);

    const first = String(name || '').trim().slice(0, 36) || 'FIRST NAME';
    ctx.fillStyle = ink;
    let size = 146;
    ctx.font = `700 ${size}px "National Park", Arial, sans-serif`;
    while (ctx.measureText(first).width > 1230 && size > 58) { size -= 3; ctx.font = `700 ${size}px "National Park", Arial, sans-serif`; }
    ctx.fillText(first, 82, 430, 1220);
    ctx.fillStyle = '#65717a'; ctx.font = '600 46px "National Park", Arial, sans-serif';
    ctx.fillText('Workshop visitor', 86, 493);

    ctx.strokeStyle = '#cbd0ce'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(82, 560); ctx.lineTo(1320, 560); ctx.stroke();
    ctx.fillStyle = '#687481'; ctx.font = '500 30px "National Park", Arial, sans-serif'; ctx.fillText('Mina Soliman, Toronto', 84, 620);
    ctx.fillStyle = '#8d9698'; ctx.font = '500 23px "National Park", Arial, sans-serif'; ctx.fillText('MAKE  /  TEST  /  REFINE', 84, 684);

    // Fine instrument-like corner marks and a restrained blue footer tab.
    ctx.strokeStyle = '#83909a'; ctx.lineWidth = 2;
    [[1290, 663], [1290, 705]].forEach(([x, y]) => { ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 26, y); ctx.stroke(); });
    ctx.fillStyle = blue; round(1110, 640, 208, 68, 17); ctx.fill();
    ctx.fillStyle = '#f4f2ec'; ctx.font = '700 24px "National Park", Arial, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('WELCOME IN', 1214, 674);
    ctx.restore();
  };
  draw(name);
  return { canvas, draw };
}

function paintFallback(canvas, artCanvas, pose) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const rect = canvas.getBoundingClientRect();
  const w = Math.max(1, Math.round(rect.width * dpr));
  const h = Math.max(1, Math.round(rect.height * dpr));
  if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
  const c = canvas.getContext('2d');
  if (!c) return;
  c.clearRect(0, 0, w, h); c.save(); c.scale(dpr, dpr);
  c.translate(rect.width / 2, rect.height / 2);
  c.rotate(pose.z);
  c.transform(1, pose.y * .12, pose.x * -.12, 1, 0, 0);
  const scale = Math.min((rect.width * .92) / 380, (rect.height * .90) / 300);
  c.scale(scale, scale); c.translate(-190, -150);
  c.shadowColor = 'rgba(0,0,0,.42)'; c.shadowBlur = 25; c.shadowOffsetY = 18;
  c.fillStyle = '#aab1b5'; c.beginPath(); c.roundRect(7, 80, 376, 228, 22); c.fill();
  c.shadowColor = 'transparent';
  c.fillStyle = '#244e8c'; c.beginPath(); c.roundRect(165, 0, 62, 110, 12); c.fill();
  c.fillStyle = '#163968'; c.beginPath(); c.moveTo(165, 91); c.lineTo(196, 112); c.lineTo(227, 91); c.lineTo(216, 91); c.lineTo(216, 8); c.lineTo(176, 8); c.lineTo(176, 91); c.closePath(); c.fill();
  c.drawImage(artCanvas, 10, 80, 370, 225);
  c.strokeStyle = '#bcc4c8'; c.lineWidth = 4; c.beginPath(); c.arc(196, 90, 22, Math.PI, 0); c.stroke();
  c.restore();
}

export function mountPass(host, firstName) {
  if (!host) throw new TypeError('mountPass needs a host element');
  const art = makeArtwork(firstName);
  let canvas = document.createElement('canvas');
  canvas.className = 'visitor-pass-canvas';
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', 'Workshop visitor pass for ' + (String(firstName || '').trim() || 'FIRST NAME'));
  canvas.tabIndex = 0;
  canvas.style.cssText = 'display:block;width:100%;height:100%;outline:none;touch-action:none;cursor:grab;';
  host.replaceChildren(canvas);

  let renderer, scene, camera, root, artworkTexture, disposed = false, frame = 0, fallback = false;
  let targetX = -.035, targetY = .105, targetZ = .025;
  let currentX = targetX, currentY = targetY, currentZ = targetZ;
  let pointer = null, dragging = false, lastX = 0, lastY = 0;
  const listeners = [];
  const listen = (target, type, fn, options) => { target.addEventListener(type, fn, options); listeners.push(() => target.removeEventListener(type, fn, options)); };
  const motionAllowed = () => !reduced.matches && !document.documentElement.classList.contains('motion-off');

  try {
    renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'low-power' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = T.SRGBColorSpace;
    renderer.toneMapping = T.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    scene = new T.Scene();
    camera = new T.PerspectiveCamera(31, 1, .1, 40); camera.position.set(0, 0, 6.7);

    const ambient = new T.HemisphereLight(0xf4f7ff, 0x423a34, 1.6);
    const key = new T.DirectionalLight(0xfff8eb, 2.7); key.position.set(-3.5, 4.4, 5);
    const fill = new T.DirectionalLight(0xa8c9f5, 1.35); fill.position.set(4, 1.5, 3.5);
    const rim = new T.DirectionalLight(0x8bb5f1, 2); rim.position.set(1.6, 2.5, -3.8);
    scene.add(ambient, key, fill, rim);
    root = new T.Group(); scene.add(root);

    const back = new T.Mesh(makePlate(3.72, 2.34, .19, .10, .055), new T.MeshStandardMaterial({ color: 0x8c999f, metalness: .8, roughness: .28 }));
    back.position.set(0, -.31, 0); root.add(back);
    const body = new T.Mesh(makePlate(3.63, 2.26, .17, .095, .06), new T.MeshStandardMaterial({ color: 0xe9e5dc, metalness: .22, roughness: .38 }));
    body.position.set(0, -.31, .095); root.add(body);

    artworkTexture = new T.CanvasTexture(art.canvas); artworkTexture.colorSpace = T.SRGBColorSpace; artworkTexture.anisotropy = 8;
    const face = new T.Mesh(new T.PlaneGeometry(3.52, 2.24), new T.MeshBasicMaterial({ map: artworkTexture, transparent: true, toneMapped: false }));
    face.position.set(0, -.31, .254); root.add(face);

    const metal = new T.MeshStandardMaterial({ color: 0xc4ccd0, metalness: .94, roughness: .2 });
    const darkMetal = new T.MeshStandardMaterial({ color: 0x56636b, metalness: .82, roughness: .27 });
    // A machined top clip with a visible curved spring and a folded satin ribbon.
    const loop = new T.Mesh(new T.TorusGeometry(.27, .035, 10, 36, Math.PI), metal);
    loop.rotation.z = Math.PI; loop.position.set(0, .965, .12); root.add(loop);
    const clasp = new T.Mesh(makePlate(.58, .24, .06, .09, .025), metal);
    clasp.position.set(0, .86, .15); root.add(clasp);
    const slot = new T.Mesh(new T.CapsuleGeometry(.112, .22, 4, 10), darkMetal);
    slot.rotation.z = Math.PI / 2; slot.position.set(0, .858, .246); root.add(slot);

    const ribbonMat = new T.MeshStandardMaterial({ color: 0x28538f, roughness: .56, metalness: .04, side: T.DoubleSide });
    const ribbon = new T.Shape();
    ribbon.moveTo(-.30, 1.57); ribbon.lineTo(.28, 1.57); ribbon.lineTo(.27, 1.08);
    ribbon.lineTo(.34, .98); ribbon.lineTo(.20, .88); ribbon.lineTo(0, 1.00);
    ribbon.lineTo(-.18, .89); ribbon.lineTo(-.31, .99); ribbon.lineTo(-.24, 1.08); ribbon.closePath();
    const ribbonMesh = new T.Mesh(new T.ExtrudeGeometry(ribbon, { depth: .055, bevelEnabled: true, bevelThickness: .018, bevelSize: .025, bevelSegments: 2 }), ribbonMat);
    ribbonMesh.position.z = .10; root.add(ribbonMesh);
    const fold = new T.Mesh(new T.PlaneGeometry(.075, .58), new T.MeshStandardMaterial({ color: 0x6385b2, roughness: .67, side: T.DoubleSide }));
    fold.position.set(-.13, 1.31, .164); fold.rotation.z = -.04; root.add(fold);
    const fold2 = new T.Mesh(new T.PlaneGeometry(.04, .5), new T.MeshStandardMaterial({ color: 0x193e70, roughness: .7, side: T.DoubleSide }));
    fold2.position.set(.205, 1.31, .165); root.add(fold2);

    // Small flush hardware catches the key light without competing with the name.
    const screwGeo = new T.CylinderGeometry(.035, .035, .012, 20);
    [[-1.67, -.31], [1.67, -.31]].forEach(([x, y]) => {
      const screw = new T.Mesh(screwGeo, metal); screw.rotation.x = Math.PI / 2; screw.position.set(x, y, .258); root.add(screw);
      const notch = new T.Mesh(new T.BoxGeometry(.034, .006, .007), darkMetal); notch.position.set(x, y, .267); root.add(notch);
    });

    const resize = () => {
      if (disposed) return;
      const rect = host.getBoundingClientRect();
      const w = Math.max(1, rect.width), h = Math.max(1, rect.height);
      renderer.setSize(w, h, false); camera.aspect = w / h;
      const viewFactor = 2 * Math.tan(T.MathUtils.degToRad(camera.fov / 2));
      const wantedHeight = 3.06, wantedWidth = 3.72;
      camera.position.z = Math.max(4.8, wantedHeight / (.88 * viewFactor), wantedWidth / (.92 * viewFactor * camera.aspect));
      camera.updateProjectionMatrix(); requestRender();
    };
    const render = () => {
      frame = 0; if (disposed) return;
      const ease = motionAllowed() ? .16 : 1;
      currentX += (targetX - currentX) * ease; currentY += (targetY - currentY) * ease; currentZ += (targetZ - currentZ) * ease;
      root.rotation.set(currentX, currentY, currentZ);
      renderer.render(scene, camera);
      const moving = Math.abs(targetX - currentX) + Math.abs(targetY - currentY) + Math.abs(targetZ - currentZ) > .001;
      if (moving) requestRender();
    };
    var requestRender = () => { if (!frame && !disposed) frame = requestAnimationFrame(render); };
    const observer = new ResizeObserver(resize); observer.observe(host); listeners.push(() => observer.disconnect());
    const motionObserver = new MutationObserver(() => { if (!motionAllowed()) { targetX = currentX; targetY = currentY; targetZ = currentZ; } requestRender(); });
    motionObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] }); listeners.push(() => motionObserver.disconnect());
    listen(reduced, 'change', () => { if (!motionAllowed()) { targetX = currentX; targetY = currentY; targetZ = currentZ; } requestRender(); });
    listen(document.documentElement, 'transitionend', requestRender);
    resize();
  } catch (_) {
    fallback = true;
    renderer?.dispose(); renderer = null;
    if (!canvas.getContext('2d')) {
      const replacement = document.createElement('canvas');
      replacement.className = canvas.className; replacement.tabIndex = canvas.tabIndex;
      replacement.setAttribute('role', 'img'); replacement.setAttribute('aria-label', canvas.getAttribute('aria-label') || 'Workshop visitor pass');
      replacement.style.cssText = canvas.style.cssText;
      if (canvas.parentNode === host) host.replaceChild(replacement, canvas);
      canvas = replacement;
    }
    canvas.setAttribute('role', 'img');
    const resize = () => paintFallback(canvas, art.canvas, { x: targetX, y: targetY, z: targetZ });
    const observer = new ResizeObserver(resize); observer.observe(host); listeners.push(() => observer.disconnect());
    resize();
  }

  function poseFromPointer(event) {
    if (!motionAllowed() || fallback) return;
    const r = canvas.getBoundingClientRect();
    const px = T.MathUtils.clamp((event.clientX - r.left) / r.width * 2 - 1, -1, 1);
    const py = T.MathUtils.clamp((event.clientY - r.top) / r.height * 2 - 1, -1, 1);
    targetY = .105 + px * .18;
    targetX = -.035 + py * -.13;
    if (!dragging) targetZ = .025 + px * .02;
    if (fallback) paintFallback(canvas, art.canvas, { x: targetX, y: targetY, z: targetZ });
    else requestRender();
  }
  listen(canvas, 'pointermove', event => {
    if (dragging && pointer === event.pointerId) {
      targetY += (event.clientX - lastX) * .006;
      targetX += (event.clientY - lastY) * -.005;
      targetY = T.MathUtils.clamp(targetY, -.42, .42); targetX = T.MathUtils.clamp(targetX, -.3, .3);
      lastX = event.clientX; lastY = event.clientY;
      if (!fallback) requestRender(); else paintFallback(canvas, art.canvas, { x: targetX, y: targetY, z: targetZ });
    } else poseFromPointer(event);
  });
  listen(canvas, 'pointerdown', event => {
    if (event.button !== 0 || !motionAllowed()) return;
    pointer = event.pointerId; dragging = true; lastX = event.clientX; lastY = event.clientY;
    canvas.style.cursor = 'grabbing'; canvas.setPointerCapture?.(event.pointerId);
  });
  const finishDrag = event => {
    if (pointer !== event.pointerId) return;
    dragging = false; pointer = null; canvas.style.cursor = 'grab';
    if (!fallback) requestRender();
  };
  listen(canvas, 'pointerup', finishDrag); listen(canvas, 'pointercancel', finishDrag);
  listen(canvas, 'pointerleave', () => {
    if (dragging || !motionAllowed()) return;
    targetX = -.035; targetY = .105; targetZ = .025;
    if (!fallback) requestRender(); else paintFallback(canvas, art.canvas, { x: targetX, y: targetY, z: targetZ });
  });
  listen(canvas, 'focus', () => { canvas.style.outline = '2px solid #85aef1'; canvas.style.outlineOffset = '4px'; });
  listen(canvas, 'blur', () => { canvas.style.outline = 'none'; canvas.style.outlineOffset = '0'; });
  listen(canvas, 'keydown', event => {
    if (!['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.key) || !motionAllowed()) return;
    event.preventDefault(); const d = .06;
    if (event.key === 'ArrowLeft') targetY -= d;
    if (event.key === 'ArrowRight') targetY += d;
    if (event.key === 'ArrowUp') targetX -= d;
    if (event.key === 'ArrowDown') targetX += d;
    targetX = T.MathUtils.clamp(targetX, -.36, .3); targetY = T.MathUtils.clamp(targetY, -.4, .4);
    if (!fallback) requestRender(); else paintFallback(canvas, art.canvas, { x: targetX, y: targetY, z: targetZ });
  });

  return {
    setName(nextName) {
      if (disposed) return;
      const cleanName = String(nextName || '').trim().slice(0, 36) || 'FIRST NAME';
      canvas.setAttribute('aria-label', 'Workshop visitor pass for ' + cleanName);
      // Rebuild with the supplied local string only; nothing is persisted or sent.
      art.draw(cleanName);
      if (artworkTexture) { artworkTexture.needsUpdate = true; requestRender(); }
      if (fallback) paintFallback(canvas, art.canvas, { x: targetX, y: targetY, z: targetZ });
    },
    dispose() {
      if (disposed) return;
      disposed = true; cancelAnimationFrame(frame); listeners.splice(0).forEach(remove => remove());
      if (scene) scene.traverse(object => {
        if (object.geometry) object.geometry.dispose();
        if (object.material) (Array.isArray(object.material) ? object.material : [object.material]).forEach(material => material.dispose());
      });
      artworkTexture?.dispose(); renderer?.dispose();
      if (canvas.parentNode === host) host.replaceChildren();
    }
  };
}
