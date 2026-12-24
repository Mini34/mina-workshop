// A line of chalk on the room's own blackboard, beside "Power systems". Only someone who came
// through a private employer page sees it, and the name never leaves the tab.
const board = {x:3.195, y:2.6, z:-2.652, width:.79, height:.33};
const face = size => `italic 600 ${size}px FolioReader, Georgia, serif`;

// The largest lettering that fits in two lines. A long name gets smaller, never cut.
export function chalkLines(name, measure, width, height) {
  const words = ('Hey ' + name).split(/\s+/);
  for (let size = 132; ; size -= 6) {
    const fits = text => measure(text, size) <= width;
    for (let i = words.length; i > 0; i--) {
      const lines = [words.slice(0,i).join(' '), words.slice(i).join(' ')].filter(Boolean);
      if (lines.every(fits) && lines.length * size * 1.08 <= height) return {size, lines};
    }
    if (size <= 30) return {size, lines:[words.join(' ')]};
  }
}

export async function createChalk({THREE, scene, name, anisotropy = 1}) {
  await document.fonts?.load(face(100), name).catch(() => {});
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = Math.round(1024 * board.height / board.width);
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const measure = (text, size) => { ctx.font = face(size); return ctx.measureText(text).width; };
  const {size, lines} = chalkLines(name, measure, canvas.width - 24, canvas.height - 16);
  ctx.font = face(size);
  ctx.fillStyle = '#fbfdf4';
  ctx.textBaseline = 'middle';
  lines.forEach((text, i) => ctx.fillText(text, 10, canvas.height / 2 + (i - (lines.length - 1) / 2) * size * 1.08, canvas.width - 20));
  // Chalk skips over the grain of the board.
  ctx.globalCompositeOperation = 'destination-out';
  for (let i = 0, seed = 7; i < 5200; i++) {
    seed = seed * 16807 % 2147483647;
    const x = seed % canvas.width;
    seed = seed * 16807 % 2147483647;
    ctx.globalAlpha = .25 + (seed % 100) / 180;
    ctx.fillRect(x, seed % canvas.height, 1 + seed % 4, 1 + seed % 2);
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = anisotropy;
  const material = new THREE.MeshBasicMaterial({map, transparent:true, depthWrite:false, opacity:.96});
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(board.width, board.height), material);
  mesh.position.set(board.x, board.y, board.z);
  mesh.name = 'Greeting';
  mesh.raycast = () => {}; // The board behind it still opens the microgrid.
  scene.add(mesh);
  return {
    light(dark) { material.color.setScalar(dark ? .5 : 1); },
    dispose() { scene.remove(mesh); mesh.geometry.dispose(); map.dispose(); material.dispose(); },
  };
}
