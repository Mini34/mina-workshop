import { focusKeys, profiles, getVisit, setFocus } from './visitor-profiles.js';
import { cleanName, signBook } from './collector.js';

const seen = 'workshop:welcome-seen';
const badge = 'workshop:pass';
function read(key) {
  try {return sessionStorage.getItem(key) || '';} catch {return '';}
}
function save(key, value) {
  try {if (value) sessionStorage.setItem(key, value); else sessionStorage.removeItem(key);} catch {}
}

export function mountWelcome(onChoose) {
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
  let card = {};
  try { card = JSON.parse(read(badge) || '{}') || {}; } catch {}
  const setTitle = (base, emphasis) => {
    const em = document.createElement('em');
    em.textContent = emphasis;
    heading.replaceChildren(base, em);
  };
  const finish = () => {
    save(seen, '1');
    dialog.close();
    field.value = '';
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
    reset.disabled = local.disabled = sending;
    local.textContent = card.name && name === card.name ? 'Done' : 'Badge only';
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
    if (next === 'badge') previous = screen;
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
      else setTitle('Hey, I’m ', 'Mina.');
    } else if (next === 'badge') setTitle('Your ', 'pass.');
    if (!dialog.open) dialog.showModal();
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
    save(badge, '');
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
    save(badge, JSON.stringify(card));
    finish();
  });
  // Pressing Enter in the name field previews the pass. Only the signature button sends it.
  byId('badge-form').addEventListener('submit', event => event.preventDefault());
  sign.addEventListener('click', async () => {
    const name = acceptedName();
    if (!name || sending || sign.disabled) return;
    sending = true;
    if (pending?.name !== name) pending = {name, id:crypto.randomUUID()};
    updateBadge();
    const ok = await signBook(name, pending.id);
    sending = false;
    if (ok) {
      card = {name, signed:true};
      save(badge, JSON.stringify(card));
      pending = null;
    }
    if (screen === 'badge') {
      if (ok) field.value = name;
      updateBadge();
      if (!ok) status.textContent = 'Couldn’t confirm your signature. Retry or choose Badge only.';
    }
  });
  openButton.hidden = false;
  openButton.addEventListener('click', () => show('greeting'));
  return () => {
    if (getVisit().profile || read(seen) || !['','#workshop'].includes(location.hash)) return;
    show('greeting');
  };
}
