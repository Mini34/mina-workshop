// Pixel landmarks in the original Toronto photograph. Keep the seven lighting
// circuits interleaved so each dispatch step is visible in the portrait crop.
const towers = [
  [306, 535, 3, 4], [368, 531, 5, 6], [412, 503, 3, 8], [434, 478, 5, 11],
  [461, 491, 4, 9], [485, 519, 4, 7], [513, 503, 4, 9], [565, 535, 5, 6],
  [613, 504, 3, 10], [636, 535, 6, 6], [679, 521, 6, 8], [730, 544, 4, 4],
  [801, 543, 5, 4], [817, 530, 3, 5], [845, 529, 4, 6], [870, 507, 3, 9],
  [888, 514, 3, 7], [909, 519, 4, 7], [942, 534, 5, 5], [983, 535, 3, 4],
  [1019, 545, 4, 6], [1063, 526, 4, 8], [1088, 522, 5, 9], [1131, 534, 4, 7],
  [1150, 528, 4, 8], [1174, 518, 6, 10], [1226, 528, 3, 8], [1236, 551, 9, 6],
  [1288, 540, 4, 6], [1339, 538, 4, 6], [1382, 532, 6, 7],
];
const foreground = [
  [313, 629, 7, 15], [597, 664, 1, 0], [682, 667, 6, 14.5],
  [862, 617, 8, 20], [1040, 629, 7, 24], [1209, 632, 11, 21],
  [1272, 659, 4, 21], [1390, 636, 7, 23], [1086, 705, 5, 30],
];
const initials = [
  [[708, 353], [716, 317], [730, 337], [748, 314], [745, 351]],
  [[796, 316], [781, 312], [767, 322], [778, 333], [790, 341], [777, 353], [761, 348]],
];

// A fixed seed prevents the same building changing its lights when panning.
function distribution() {
  let state = 1344;
  return () => ((state = state * 16807 % 2147483647) / 2147483647);
}

function glow(ctx, x, y, radius, colour) {
  const fill = ctx.createRadialGradient(x, y, 0, x, y, radius);
  fill.addColorStop(0, colour);
  fill.addColorStop(1, 'transparent');
  ctx.fillStyle = fill;
  ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
}

export function projectCity({ photo, panes }, width, height) {
  const random = distribution();
  const scale = Math.abs(photo(1040, 490)[0] - photo(940, 490)[0]) / 100;
  const districts = Array.from({ length: 7 }, () => [new Path2D(), new Path2D(), new Path2D()]);
  function light(block, x, y, w, h) {
    const [px, py] = photo(x, y);
    districts[block % 7][Math.floor(random() * 3)].rect(px, py, w * scale, h * scale);
  }
  towers.forEach(([x, y, cols, rows], block) => {
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        if (random() < .48) light(block, x + col * 4.1, y + row * 4.8, 1 + random(), 1.6);
      }
    }
  });
  foreground.forEach(([x, y, n, spacing], block) => {
    for (let i = 0; i < n; i++) {
      if (random() < .42) continue;
      const left = x + spacing * i;
      light(block, left, y, 2.6, 4);
      light(block, left + 3.6, y, 2.5, 4);
      light(block, left, y + 5, 2.6, 5);
      light(block, left + 3.6, y + 5, 2.5, 5);
    }
  });
  const stars = new Path2D();
  for (let i = 0; i < 155; i++) {
    const [x, y] = photo(215 + random() * 1240, 238 + random() * 165);
    const r = .45 + random() * .75;
    stars.rect(x, y, r, r);
  }
  const lines = new Path2D();
  const dots = initials.flatMap(letter => letter.map(([x, y], i) => {
    const pos = photo(x, y);
    if (i) lines.lineTo(...pos);
    else lines.moveTo(...pos);
    return pos;
  }));
  function sky(ctx, t, darkness) {
    ctx.globalAlpha = darkness * .55;
    ctx.fillStyle = '#effaff';
    ctx.fill(stars);
    ctx.globalAlpha = darkness * .27;
    ctx.lineWidth = .8;
    ctx.strokeStyle = '#e1efff';
    ctx.stroke(lines);
    dots.forEach(([x, y], i) => {
      ctx.globalAlpha = darkness * (.78 + .2 * Math.sin(t * .77 + i));
      glow(ctx, x, y, 6, '#bbdbffab');
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(x, y, i % 3 === 0 ? 1.6 : 1.1, 0, 2 * Math.PI);
      ctx.fill();
    });
    ctx.globalAlpha = .105 - darkness * .047;
    for (let i = 0; i < 8; i++) {
      const x = (t * 2.3 + i * 369) % 1872 - 100;
      const y = 291 + (i * 41) % 117;
      ctx.save();
      ctx.translate(...photo(x, y));
      ctx.scale(scale * 5, scale * .53);
      glow(ctx, 0, 0, 37, '#ffebe1');
      glow(ctx, 17, 6, 25, '#f5e5f3');
      ctx.restore();
    }
    const flight = (t + 20) % 86;
    if (flight < 54) {
      const [x, y] = photo(240 + flight * 23, 419 - flight * 2.4);
      ctx.globalAlpha = .8;
      glow(ctx, x, y, 7, '#fff3c4');
      ctx.fillStyle = '#fff';
      ctx.fillRect(x, y, 2.6, 1.5);
      if (flight % 1.8 < .22) {
        ctx.fillStyle = '#ff7142';
        ctx.fillRect(x - 5, y, 2, 2);
      }
    }
  }
  function draw(ctx, t, darkness, levels) {
    ctx.clearRect(0, 0, width, height);
    ctx.save();
    ctx.clip(panes);
    sky(ctx, t, darkness);
    ctx.globalCompositeOperation = 'lighter';
    const lamps = ['#ffe3a0', '#ffc573', '#bddbff'];
    districts.forEach((paths, i) => {
      paths.forEach((path, shade) => {
        ctx.fillStyle = lamps[shade];
        ctx.globalAlpha = levels[i] * (.24 + .68 * darkness) * [1, .72, .56][shade];
        ctx.fill(path);
      });
    });
    // Two-way distant traffic in the gap behind the brick rooftops.
    for (let i = 0; i < 15; i++) {
      const right = i % 2 === 0;
      const x = 210 + (1240 + i * 173 + (right ? 1 : -1) * (t * 31 % 1240)) % 1240;
      if (x < 300 || x > 1390 || (x > 746 && x < 855) || (x > 550 && x < 692)) continue;
      const [px, py] = photo(x, (right ? 584 : 588) + (x - 700) * .002);
      ctx.globalAlpha = .46 + darkness * .4;
      ctx.fillStyle = right ? '#ffe5ae' : '#fc6641';
      ctx.fillRect(px, py, 2.4 * scale, 1.1 * scale);
      glow(ctx, px, py, 4, right ? '#ffd7908a' : '#ff541c70');
    }
    // Faint interior light on the glass, stationary against the skyline.
    const reflection = ctx.createLinearGradient(0, 0, width, height * .43);
    for (const [at, strength] of [[0, 0], [.23, 0], [.31, .047], [.315, 0], [.69, 0], [.87, .05], [.88, 0], [1, 0]]) {
      reflection.addColorStop(at, 'rgba(231,242,255,' + strength + ')');
    }
    ctx.globalAlpha = .52;
    ctx.fillStyle = reflection;
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
  }
  return { draw, beacon: photo(1016, 386), campus: photo(789, 557) };
}
