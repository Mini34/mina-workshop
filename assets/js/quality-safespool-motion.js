const cablePath = [
  [-3.88, 1.25, .47], [-3.69, 1.208, .47], [-3.61, 1.042, .47],
  [-3.53, 1.208, .47], [-3.34, 1.25, .47],
];

export function createSpoolMotion({ THREE, model, render, canAnimate, onProgress }) {
  const curve = new THREE.CurvePath();
  const points = cablePath.map(point => new THREE.Vector3(...point));
  for (let index = 1; index < points.length; index++) {
    curve.add(new THREE.LineCurve3(points[index - 1], points[index]));
  }
  const guide = model.getObjectByName('Study_traverse_carriage') ??
    model.children.find(object => object.userData.name === 'Study traverse carriage');
  const home = guide?.position.x;
  const geometry = new THREE.SphereGeometry(.016, 12, 8);
  const material = new THREE.MeshBasicMaterial({ color: '#ffd46b' });
  const tracer = new THREE.Mesh(geometry, material);
  tracer.name = 'SafeSpool cable feed indicator';
  tracer.visible = false;
  tracer.userData.projectLink = 'safespool';
  model.add(tracer);
  let frame = 0;
  let position = 0;

  function stop() {
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
  }

  function set(progress, active = true) {
    position = Math.max(0, Math.min(1, progress));
    tracer.visible = active;
    if (active) tracer.position.copy(curve.getPoint(position));
    if (guide) guide.position.x = home + (active ? (position - .5) * .12 : 0);
    onProgress(position);
    render();
  }

  return {
    scrub(percent) {
      stop();
      set(percent / 100);
    },
    jog() {
      stop();
      if (!canAnimate()) {
        set(position >= 1 ? 0 : 1);
        return;
      }
      const startedAt = performance.now();
      let lastPaint = -Infinity;
      function step(now) {
        const t = canAnimate() ? Math.min(1, (now - startedAt) / 2600) : 1;
        if (t === 1 || now - lastPaint > 32) {
          lastPaint = now;
          set(t * t * (3 - 2 * t));
        }
        frame = t < 1 ? requestAnimationFrame(step) : 0;
      }
      set(0);
      frame = requestAnimationFrame(step);
    },
    leave() {
      stop();
      set(0, false);
    },
    dispose() {
      stop();
      tracer.removeFromParent();
      if (guide) guide.position.x = home;
      geometry.dispose();
      material.dispose();
    },
  };
}

export function drawSpoolDisplay(ctx, part, percent) {
  const names = { payoff: 'Payoff reel', guidance: 'Dancer and traverse', takeup: 'Take-up reel' };
  ctx.fillStyle = '#0d2027';
  ctx.fillRect(0, 0, 768, 432);
  ctx.fillStyle = '#9ed4cc';
  ctx.font = '700 27px system-ui';
  ctx.fillText('SAFESPOOL · CONCEPT MODEL', 34, 59);
  ctx.fillStyle = '#e4eeee';
  ctx.font = '700 45px system-ui';
  ctx.fillText(names[part] ?? names.payoff, 33, 134);
  const rail = 657;
  const start = 54;
  ctx.strokeStyle = '#5c7d80';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(start, 249);
  ctx.lineTo(start + rail, 249);
  ctx.stroke();
  for (const [index, label] of ['PAYOFF', 'GUIDE', 'TAKE-UP'].entries()) {
    const x = start + index * rail / 2;
    ctx.fillStyle = '#63868a';
    ctx.beginPath();
    ctx.arc(x, 249, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#c8dddd';
    ctx.font = '600 22px system-ui';
    ctx.textAlign = index === 0 ? 'left' : index === 1 ? 'center' : 'right';
    ctx.fillText(label, x, 292);
  }
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffd46b';
  ctx.beginPath();
  ctx.arc(start + rail * percent / 100, 249, 14, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillText('FEED POSITION   ' + percent + '%', 44, 375);
}
