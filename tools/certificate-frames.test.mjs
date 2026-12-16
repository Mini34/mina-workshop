import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import * as THREE from '../assets/vendor/three.module.min.js';
import { addWorkshopGallery, certificateLayout } from '../assets/js/quality-gallery.js';

const file = path => readFileSync(new URL('../' + path, import.meta.url));
const html = file('workbench.html').toString();
const papers = Object.fromEntries([...html.matchAll(
  /data-certificate="(\w+)"[^>]*>\s*<img src="([^"]+)" width="(\d+)" height="(\d+)"/g,
)].map(([, id, src, w, h]) => [id, { src, naturalWidth: +w, naturalHeight: +h, decode: async () => {} }]));

test('the wall and the zoom controls share the two public documents', () => {
  assert.deepEqual(Object.keys(papers), ['utek', 'cpr']);
  assert.equal(papers.utek.src, 'assets/img/utek-consulting-2026.webp');
  assert.equal(papers.cpr.src, 'assets/img/cpr-aed-level-c.webp');
  assert.doesNotMatch(html, /(?:cpr|first.aid)[^"]*\.pdf/i);
  const card = file(papers.cpr.src);
  assert.equal(card.toString('ascii', 8, 12), 'WEBP');
  assert.equal(card.toString('ascii', 12, 16), 'VP8L');
  assert.equal(card[20], 0x2f);
  const size = card.readUInt32LE(21);
  assert.equal((size & 0x3fff) + 1, papers.cpr.naturalWidth);
  assert.equal(((size >> 14) & 0x3fff) + 1, papers.cpr.naturalHeight);
  assert.equal(card.length, 20 + card.readUInt32LE(16) + (card[16] & 1), 'only image pixels, no metadata chunks');
});

test('the wall camera keeps both frames clear of the consulting panel and labels', () => {
  for (const [width, height] of [[305,350], [375,599], [414,430], [740,390], [900,540],
    [905,805], [1024,650], [1280,834], [1440,730], [1920,890], [1120,1310]]) {
    const room = certificateLayout(width, height);
    for (const consulting of [true, false]) {
      const withPanel = consulting && width > 900;
      const { utek, cpr, span, y, z } = certificateLayout(width, height, withPanel);
      assert.deepEqual([utek, cpr], [room.utek, room.cpr], 'only the camera moves');
      const scale = height / span;
      const edge = withPanel ? width - Math.min(width * .27, 304) - Math.min(28, .021 * width) : width;
      for (const [cy, cz] of [utek, cpr]) {
        const left = width / 2 + (cz - z - .519) * scale;
        const top = height / 2 - (cy - y + .434) * scale;
        assert.ok(left > 0 && left + 1.038 * scale < edge, 'horizontal clearance at ' + width);
        assert.ok(top > 0 && top + .868 * scale + 44 < height, 'vertical clearance at ' + width);
      }
      assert.ok(Math.abs(utek[1] - cpr[1]) > 1.038 || Math.abs(utek[0] - cpr[0]) > .868 + 39 / scale);
    }
  }
});

test('the real Three.js face, brass inset and wood all open the matching original', async t => {
  // Only the 2D drawing surface is stubbed. Exercise the actual frame geometry
  // and a ray from the room in each layout, independently of the HTML labels.
  const oldImage = globalThis.Image, oldDocument = globalThis.document;
  t.after(() => { globalThis.Image = oldImage; globalThis.document = oldDocument; });
  globalThis.Image = class { async decode() {} };
  globalThis.document = {
    createElement() {
      const context = { fillRect() {}, strokeRect() {}, fillText() {}, beginPath() {}, moveTo() {}, lineTo() {}, stroke() {},
        drawImage(source, x, y, width, height) { this.drawing = {source, x, y, width, height}; } };
      return { getContext: () => context };
    },
  };
  const model = new THREE.Group();
  const old = new THREE.Mesh(new THREE.BoxGeometry(1,1,1), new THREE.MeshBasicMaterial());
  old.userData.name = 'UTEK presentation paper';
  model.add(old);
  const renderer = {capabilities: {getMaxAnisotropy: () => 8}};
  const gallery = await addWorkshopGallery({THREE, model, renderer, certificateImages: papers});
  assert.equal(old.visible, false);
  assert.ok(gallery.resumeFrame.children.every(item => item.userData.workshopAction === 'resume'));
  for (const [w, h] of [[1440,730], [375,599]]) {
    const layout = certificateLayout(w, h);
    gallery.arrange(layout);
    model.updateMatrixWorld(true);
    for (const [name, frame] of Object.entries(gallery.frames)) {
      const face = frame.children[2];
      const canvas = face.material.map.image;
      const {source,x,y,width,height} = canvas.getContext('2d').drawing;
      assert.equal(source, papers[name]);
      assert.ok(x > 0 && y > 0 && x + width < canvas.width && y + height < canvas.height);
      assert.ok(Math.abs(width / height - source.naturalWidth / source.naturalHeight) < 1e-6);
      for (const [localX, part] of [[0,2], [.499,1], [-.499,1], [.511,0], [-.511,0]]) {
        const target = frame.localToWorld(new THREE.Vector3(localX, 0, .0205));
        const origin = new THREE.Vector3(2.36, layout.y, layout.z);
        const ray = new THREE.Raycaster(origin, target.sub(origin).normalize());
        const hit = ray.intersectObject(model, true).find(h => h.object.visible).object;
        assert.equal(hit.id, frame.children[part].id, name + ' at ' + localX);
        assert.equal(hit.userData.workshopAction, 'certificate-' + name);
        assert.equal(hit.userData.benchAction, undefined, 'no supply-cycling action on the frame');
      }
    }
  }
});

test('a delayed close event from one frame cannot erase the next certificate', async t => {
  const original = globalThis.document;
  t.after(() => { globalThis.document = original; });
  const element = properties => Object.assign(new EventTarget(), {
    dataset: {}, setAttribute() {}, hasAttribute() { return false; },
    removeAttribute(key) { delete this[key]; }, ...properties,
  });
  const image = element({ style: { removeProperty() {} } });
  const parts = { img: image, '.photo-pan': element({ scrollTo() {} }), figcaption: element() };
  const controls = [element(), element(), element(), element()];
  const dialog = element({
    querySelector: selector => parts[selector], querySelectorAll: () => controls,
    showModal() { this.open = true; },
  });
  globalThis.document = { createElement: () => dialog, body: { append() {} }, querySelectorAll: () => [] };
  const { bindPhotoGallery } = await import('../assets/js/photo-viewer.js');
  let focus;
  const buttons = Object.entries(papers).map(([id, paper]) => element({
    querySelector: () => element(paper), matches: selector => selector === '[data-certificate]',
    getClientRects: () => [{}], focus() { focus = id; },
  }));
  const open = bindPhotoGallery({ querySelectorAll: () => buttons });
  open(0);
  dialog.open = false; // The browser queues the close event for a later frame.
  open(1);
  dialog.dispatchEvent(new Event('close'));
  assert.equal(image.src, papers.cpr.src);
  assert.equal(focus, undefined);
  controls[0].dispatchEvent(new Event('click'));
  assert.equal(image.src, papers.utek.src);
  dialog.open = false;
  dialog.dispatchEvent(new Event('close'));
  assert.equal(image.src, undefined);
  assert.equal(focus, 'cpr');
});
