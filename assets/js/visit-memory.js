import { cleanName } from './collector.js';

const seen = 'workshop:welcome-seen';
const badge = 'workshop:pass';

// No visitor identifier, receipt ID or network access. A blocked store must
// never prevent someone from entering the room.
export function visitMemory(browser = window) {
  const memory = new Map();
  function load(store, key) {
    try { return browser[store].getItem(key); } catch { return null; }
  }
  function read(key) {
    if (memory.has(key)) return memory.get(key);
    return load('localStorage', key) ?? load('sessionStorage', key);
  }
  function write(key, value) {
    for (const store of ['localStorage', 'sessionStorage']) {
      try {
        if (value) browser[store].setItem(key, value);
        else browser[store].removeItem(key);
        if (store === 'localStorage') {
          try { browser.sessionStorage.removeItem(key); } catch {}
        }
        memory.delete(key);
        return;
      } catch { /* Try the shorter-lived store. */ }
    }
    memory.set(key, value);
  }
  function card() {
    try {
      const data = JSON.parse(read(badge) || 'null');
      const name = typeof data?.name === 'string' && cleanName(data.name);
      if (name) return {name, signed:data.signed === true};
    } catch { /* Discard malformed legacy values. */ }
    return {};
  }
  function remember(value) {
    const name = typeof value?.name === 'string' && cleanName(value.name);
    if (name) write(badge, JSON.stringify({name, signed:value.signed === true}));
    write(seen, '1');
  }
  // Upgrade a pre-existing tab's pass or Skip selection once.
  if (load('sessionStorage', seen) || load('sessionStorage', badge)) {
    if (load('localStorage', seen) !== '1') remember(card());
    else {
      // A newer tab may already have removed the pass.
      try {
        browser.sessionStorage.removeItem(seen);
        browser.sessionStorage.removeItem(badge);
      } catch {}
    }
  }
  return {
    card, remember,
    visited: () => read(seen) === '1' || Boolean(card().name),
    reset: () => { write(badge, ''); write(seen, '1'); },
  };
}

// Wait for the last frame to settle. Every new scroll, scene change or
// interruption cancels a pending invitation, including a quick scroll back.
export function endInvitation(offer, timer = globalThis) {
  let pending, complete = false;
  return atEnd => {
    if (complete === atEnd) return;
    complete = atEnd;
    timer.clearTimeout(pending);
    if (atEnd) pending = timer.setTimeout(offer, 650);
  };
}
