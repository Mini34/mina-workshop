import test from 'node:test';
import assert from 'node:assert/strict';

function setup({ dnt = '0', gpc = false, endpoint = '' } = {}) {
  const sent = [];
  const listeners = new Map();
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: {
    doNotTrack: dnt,
    globalPrivacyControl: gpc,
  } });
  Object.defineProperty(globalThis, 'location', { configurable: true, value: { hostname: 'localhost', origin: 'http://localhost:8500', pathname: '/about.html', hash: '' } });
  globalThis.window = { doNotTrack: dnt, addEventListener(name, fn) { listeners.set(name, fn); } };
  globalThis.addEventListener = (name, fn) => listeners.set(name, fn);
  globalThis.fetch = (url, options) => { sent.push({ url, options }); return Promise.resolve({ ok: true }); };
  globalThis.document = {
    querySelector(selector) {
      if (selector.startsWith('meta')) return endpoint ? { content: endpoint } : null;
      return null;
    },
    addEventListener(name, fn) { listeners.set(name, fn); },
  };
  return { sent };
}

test('sends only allowlisted event/value pairs to local collector', async () => {
  const { sent } = setup();
  const mod = await import(`../assets/js/analytics.js?test=${Math.random()}`);
  assert.equal(mod.track('cover_scene', 'flux'), true);
  assert.equal(mod.track('pageview', 'https://site.test/?email=x'), false);
  assert.equal(mod.track('pageview', '/about.html'), false);
  const request = sent.at(-1);
  assert.equal(request.url, 'http://localhost:8500/collect');
  assert.equal(request.options.body, '{"event":"cover_scene","value":"flux"}');
  assert.equal(request.options.credentials, 'omit');
  assert.equal(request.options.referrerPolicy, 'no-referrer');
});

test('respects DNT and GPC', async () => {
  for (const options of [{ dnt: '1' }, { gpc: true }]) {
    const { sent } = setup(options);
    const mod = await import(`../assets/js/analytics.js?test=${Math.random()}`);
    assert.equal(mod.track('pageview', 'home'), false);
    assert.equal(sent.length, 0);
  }
});

test('production requires explicit endpoint configuration', async () => {
  const { sent } = setup();
  globalThis.location.hostname = 'portfolio.example';
  globalThis.location.origin = 'https://portfolio.example';
  const mod = await import(`../assets/js/analytics.js?test=${Math.random()}`);
  assert.equal(mod.track('pageview', 'about'), false);
  assert.equal(sent.length, 0);
});

test('both public Research pages send a bounded category and no URL or pass data', async () => {
  for (const base of ['https://minasoliman.ca/', 'https://mini34.github.io/signal-and-self/']) {
    const {sent} = setup();
    Object.defineProperty(globalThis,'location',{configurable:true,value:new URL('research.html?focus=power#study',base)});
    await import('../assets/js/analytics.js?test='+Math.random());
    assert.equal(sent.length,1);
    assert.ok(sent[0].url.endsWith('/functions/v1/workshop/collect'));
    assert.deepEqual(JSON.parse(sent[0].options.body),{event:'pageview',value:'research'});
    assert.equal(sent[0].options.redirect,'error');
  }
});
