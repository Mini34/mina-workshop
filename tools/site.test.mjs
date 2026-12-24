import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const source = readFileSync(new URL('../assets/js/site.js', import.meta.url), 'utf8');

// Run the routing script for one address and report where the visitor ends up.
function open(address) {
  const location = new URL(address, 'https://minasoliman.ca/');
  let moved = '';
  const window = { addEventListener() {} };
  const classes = new Set();
  vm.runInNewContext(source, {
    window, URL, URLSearchParams, MutationObserver: class {},
    matchMedia: () => ({ matches: false }),
    location: {
      get href() { return location.href; }, get origin() { return location.origin; },
      get pathname() { return location.pathname; }, get search() { return location.search; },
      get hash() { return location.hash; },
      replace(target) { moved = new URL(target, location).href; },
    },
    history: { state: null, replaceState(state, title, url) { location.href = new URL(url, location).href; } },
    document: {
      referrer: '', addEventListener() {},
      documentElement: { dataset: {}, classList: {
        add: name => classes.add(name), remove: name => classes.delete(name),
        contains: name => classes.has(name), toggle() {},
      } },
    },
  });
  const end = new URL(moved || location.href);
  return end.pathname + end.search + end.hash;
}

test('Portfolio links in issued résumés and cover letters open the cover', () => {
  assert.equal(open('/?focus=operations#project-pico'), '/?focus=operations');
  assert.equal(open('/?focus=infrastructure#project-microgrid'), '/?focus=infrastructure');
  assert.equal(open('/?focus=power#project-microgrid'), '/?focus=power');
  assert.equal(open('/index.html?focus=power#project-microgrid'), '/index.html?focus=power');
});

test('other old home page anchors still open their page', () => {
  assert.equal(open('/#project-pico'), '/projects.html#project-pico');
  assert.equal(open('/?cover=flux#project-aries'), '/projects.html?cover=flux#project-aries');
  assert.equal(open('/?focus=power#projects'), '/projects.html?focus=power#projects');
  assert.equal(open('/?focus=power#project-index'), '/projects.html?focus=power#project-index');
  assert.equal(open('/?focus=consulting#utek-evidence'), '/projects.html?focus=consulting#utek-evidence');
  assert.equal(open('/?focus=hardware#bench-pico'), '/workbench.html?focus=hardware#bench-pico');
  assert.equal(open('/#contact'), '/contact.html#contact');
});

test('project links on the Projects page keep their project', () => {
  assert.equal(open('/projects.html?focus=power#project-microgrid'), '/projects.html?focus=power#project-microgrid');
  assert.equal(open('/pico.html'), '/pico.html');
});
