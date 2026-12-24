import { focusKeys, profiles, getVisit, setFocus } from './visitor-profiles.js';
import { cleanName, signBook } from './collector.js';
import { visitMemory } from './visit-memory.js';

// Shared by the final frame of the cover and the workshop toolbar.
// This template is constant. Visitor input is only rendered as text.
const markup = `<dialog id="visitor" aria-labelledby="visit-heading">
        <div class="visit-top">
          <span class="visit-mark" aria-hidden="true"><svg viewBox="0 0 46 17"><path d="M1 9h8l4-6 6 12L25 1l5 11 4-3h11"/></svg></span>
          <span id="visit-label">Toronto workshop</span>
          <button type="button" class="visit-close" aria-label="Close welcome">×</button>
        </div>
        <h2 id="visit-heading" tabindex="-1"></h2>
        <div id="visit-greeting">
          <p>What brings you to the workshop?</p>
          <div class="visit-choices">
            <button type="button" data-visit="recruiter">I’m recruiting</button>
            <button type="button" data-visit="engineer">I’m an engineer</button>
            <button type="button" data-visit="explore">Just exploring</button>
          </div>
        </div>
        <div id="visit-interests" hidden><div class="visit-choices"></div></div>
        <div id="visit-badge" hidden>
          <div class="pass-mount"></div>
          <form id="badge-form" autocomplete="off">
            <label for="first-name">First name</label>
            <div class="pass-edit">
              <input id="first-name" inputmode="text" autocomplete="off" maxlength="32" spellcheck="false" required placeholder="Your first name">
              <button type="button" id="pass-reset" aria-label="Clear pass on this device">Clear</button>
            </div>
            <p class="pass-hint">Your pass stays in this browser. Signing also sends your first name to Mina.</p>
            <div class="book-actions">
              <button type="button" id="sign-book">Sign Mina’s visitor book</button>
              <button type="button" id="pass-only">Save on device</button>
            </div>
            <p id="book-status" role="status"></p>
          </form>
        </div>
        <div class="visit-footer">
          <button type="button" id="visit-back">← Back</button>
          <button type="button" id="pass-link">Visitor book &amp; pass <span aria-hidden="true">↗</span></button>
          <button type="button" id="visit-skip">Skip</button>
        </div>
      </dialog>`;

export function mountWelcome(onChoose) {
  // Keep the personal pass out of embedded pages and shared hosting origins.
  if (window.self !== window.top || location.origin === 'https://mini34.github.io') {
    document.getElementById('visit-button').hidden = true;
    return () => {};
  }
  const memory = visitMemory();
  document.body.insertAdjacentHTML('beforeend', markup);
  const byId = id => document.getElementById(id);
  const dialog = byId('visitor');
  const openButton = byId('visit-button');
  const heading = byId('visit-heading');
  const field = byId('first-name');
  const sign = byId('sign-book');
  const status = byId('book-status');
  const passLink = byId('pass-link');
  const reset = byId('pass-reset');
  const local = byId('pass-only');
  const pick = byId('visit-interests').querySelector('.visit-choices');
  let screen, previous, lastRole, pass, sending = false, pending;
  let card;
  function refresh() {
    card = memory.card();
    const label = openButton.querySelector('span');
    label.textContent = card.name ? 'My pass' : openButton.dataset.label || 'Your visit';
    openButton.toggleAttribute('data-saved', Boolean(card.name));
    openButton.setAttribute('aria-label', card.name ? 'View my visitor pass' : 'Your visit and visitor pass');
  }
  refresh();
  window.addEventListener('pageshow', refresh);
  window.addEventListener('storage', () => {
    if (!dialog.open) refresh();
  });
  const setTitle = (base, emphasis) => {
    const em = document.createElement('em');
    em.textContent = emphasis;
    heading.replaceChildren(base, em);
  };
  const finish = () => {
    dialog.close();
    if (!openButton.disabled) openButton.focus({preventScroll:true});
    refresh();
    field.value = '';
    if (!sending) pending = null;
    pass?.dispose();
    pass = null;
  };
  function updateBadge() {
    const name = cleanName(field.value);
    pass?.setName(name || 'Guest');
    field.setCustomValidity('');
    const signed = !!card.signed && card.name === name;
    sign.disabled = sending || signed;
    sign.textContent = sending ? 'Signing…' : signed ? 'Signed ✓' : 'Sign Mina’s visitor book';
    status.textContent = signed ? 'Thanks for stopping by, ' + name + '.' : '';
    reset.disabled = sending || (!field.value && !card.name);
    local.disabled = sending;
    local.textContent = card.name && name === card.name ? 'Done' : 'Save on device';
    field.readOnly = sending;
  }
  async function showBadge() {
    field.value = card.name || '';
    updateBadge();
    try {
      const { mountPass } = await import('./visitor-pass.js');
      if (!dialog.open || screen !== 'badge' || pass) return;
      pass = mountPass(dialog.querySelector('.pass-mount'), cleanName(field.value) || 'Guest');
    } catch {
      status.textContent = 'The 3D pass is unavailable. You can still sign the book.';
    }
  }
  function show(next) {
    if (next === 'badge') previous = dialog.open ? screen : 'greeting';
    if (screen === 'badge') { pass?.dispose(); pass = null; }
    screen = next;
    dialog.dataset.screen = next;
    for (const id of ['greeting','interests','badge']) byId('visit-' + id).hidden = id !== next;
    passLink.hidden = next === 'badge';
    passLink.firstChild.nodeValue = card.name ? 'View visitor pass ' : 'Visitor book & pass ';
    byId('visit-back').hidden = next === 'greeting';
    byId('visit-skip').textContent = next === 'badge' ? 'Close' : 'Skip';
    byId('visit-label').textContent = next === 'badge' ? 'Visitor pass' : 'Toronto workshop';
    dialog.querySelector('.visit-close').setAttribute('aria-label', next === 'badge' ? 'Close visitor pass' : 'Close welcome');
    if (next === 'greeting') {
      if (card.name) setTitle('Welcome back, ', card.name + '.');
      else {
        const {employer} = getVisit().profile ?? {};
        setTitle(employer ? 'Hey ' + employer + ', I’m ' : 'Hey, I’m ', 'Mina.');
      }
    } else if (next === 'badge') setTitle('Your ', 'pass.');
    if (!dialog.open) {
      dialog.showModal();
      memory.remember();
    }
    dialog.scrollTop = 0;
    heading.focus({preventScroll:true});
    if (next === 'badge') showBadge();
  }
  function interests(recruiter) {
    setTitle(recruiter ? 'What are you ' : 'What do you ', recruiter ? 'hiring for?' : 'want to explore?');
    for (const b of pick.children) b.setAttribute('aria-pressed', String(b.dataset.focus === getVisit().focus));
    show('interests');
  }
  for (const key of [...focusKeys, '']) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = key ? profiles[key].label : 'Everything';
    button.dataset.focus = key;
    button.addEventListener('click', event => {
      finish();
      setFocus(key, false);
      onChoose(getVisit().profile, event.detail === 0);
    });
    pick.append(button);
  }
  for (const b of dialog.querySelectorAll('[data-visit]')) {
    b.addEventListener('click', () => {
      lastRole = b.dataset.visit;
      if (lastRole === 'explore') finish();
      else interests(b.dataset.visit === 'recruiter');
    });
  }
  passLink.addEventListener('click', () => show('badge'));
  byId('visit-back').addEventListener('click', () => {
    if (screen === 'badge' && previous === 'interests') interests(lastRole === 'recruiter');
    else show('greeting');
  });
  dialog.addEventListener('cancel', event => {event.preventDefault(); finish();});
  dialog.querySelector('.visit-close').addEventListener('click', finish);
  byId('visit-skip').addEventListener('click', finish);
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return;
    const box = dialog.getBoundingClientRect();
    if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) finish();
  });
  field.addEventListener('input', updateBadge);
  reset.addEventListener('click', () => {
    card = {}; pending = null;
    memory.reset();
    refresh();
    field.value = '';
    updateBadge();
    field.focus();
  });
  function acceptedName() {
    const name = cleanName(field.value);
    if (!name) {
      field.setCustomValidity('Use a first name with letters, spaces, hyphens or apostrophes.');
      field.reportValidity();
    }
    return name;
  }
  local.addEventListener('click', () => {
    const name = acceptedName();
    if (!name || sending) return;
    if (card.name !== name) card = {name};
    memory.remember(card);
    finish();
  });
  // Enter never submits a signature. Only the signature button can do that.
  byId('badge-form').addEventListener('submit', event => event.preventDefault());
  sign.addEventListener('click', async () => {
    const name = acceptedName();
    if (!name || sending || sign.disabled) return;
    const saved = memory.card();
    if (saved.signed && saved.name === name) {
      card = saved;
      updateBadge();
      return;
    }
    sending = true;
    if (pending?.name !== name) pending = {name, id:crypto.randomUUID()};
    updateBadge();
    const ok = await signBook(name, pending.id);
    sending = false;
    if (ok) {
      card = {name, signed:true};
      memory.remember(card);
      refresh();
      pending = null;
    }
    if (dialog.open && screen === 'badge') {
      if (ok) field.value = name;
      updateBadge();
      if (!ok) status.textContent = 'Couldn’t confirm your signature. Retry or save on this device.';
    }
  });
  openButton.hidden = false;
  openButton.addEventListener('click', () => {
    refresh();
    show(card.name ? 'badge' : 'greeting');
  });
  return () => {
    if (memory.visited() || getVisit().profile || document.hidden ||
        document.querySelector('dialog[open]') || !['','#home'].includes(location.hash)) return;
    refresh();
    show('greeting');
  };
}
