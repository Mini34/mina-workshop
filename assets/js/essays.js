import { sources, isArchive, spotFor, archiveFocus, prepareFragments, wheelStep } from './archives.js';

// English HL, pp. 2–3 and 5–6. The annotation is a question, not a quotation.
export function readingAt(split) {
  if (split >= 75) return [0, 'Meursault describes an action. He leaves his feelings out of the sentence.'];
  if (split <= 25) return [2, 'The prosecutor treats a cup of coffee as a sign that Meursault felt no grief.'];
  return [1, 'Slide the divider. What can a cup of coffee tell us about grief?'];
}

// Illustrative positions, not an ephemeris. The labels, lens focus and keyboard
// stops all use the same points in the two 3:2 prints. TOK essay, pp. 2 and 5.
export const views = {
  first: [
    [50, 48, 'Jupiter', 'Drag the lens to find four moons. Look again on a second night. What changes?'],
    [77, 46, 'Io', 'Here Io is to the right of Jupiter. Look for it again on the next night.'],
    [22, 51, 'Europa', 'Compare its position with Jupiter’s, then with the distant stars. The reference point matters.'],
    [90, 44, 'Ganymede', 'Another observer can search for the same point of light with a different telescope.'],
    [9, 53, 'Callisto', 'A single view gives us the position of a light. What would tell us that it moves?'],
  ],
  second: [
    [50, 48, 'Jupiter', 'Now three points lie to the left of Jupiter. On the first night there were two.'],
    [24.5, 51, 'Io', 'Now on the left of Jupiter. It takes a second look to see that the position has changed.'],
    [11.5, 53, 'Europa', 'Which light is which? Observations on more nights help trace the path of each moon.'],
    [81, 45, 'Ganymede', 'It is still on the right, but closer to Jupiter in this view. A point of reference lets us see the change.'],
    [18, 52, 'Callisto', 'The lights change position around Jupiter. Galileo could test that pattern night after night.'],
  ],
  ...Object.fromEntries(Object.entries(sources).map(([name, source]) => [
    name, source.details.map((detail, i) => [...spotFor(name, i), ...detail.slice(2, 4)]),
  ])),
};

export function focusAt(view, x, y, enhanced = false) {
  if (isArchive(view)) return archiveFocus(view, x, y, enhanced);
  let nearest = 0, radius = 6.5;
  views[view].forEach(([left, top], i) => {
    const distance = Math.hypot(x - left, (y - top) * 2 / 3);
    if (i && distance < radius) {
      nearest = i;
      radius = distance;
    }
  });
  return nearest;
}

function press(buttons, index) {
  buttons.forEach((button, i) => button.setAttribute('aria-pressed', String(i === index)));
}

function mountVigil(plate) {
  const slider = plate.querySelector('input');
  const note = plate.querySelector('p');
  const buttons = plate.querySelectorAll('button');
  function update() {
    const split = slider.valueAsNumber;
    const [index, text] = readingAt(split);
    plate.style.setProperty('--split', split + '%');
    plate.style.setProperty('--fraction', split / 100);
    slider.setAttribute('aria-valuetext', split + '% at the vigil, ' + (100 - split) + '% in court');
    if (note.textContent !== text) note.textContent = text;
    press(buttons, index);
  }
  buttons.forEach(button => button.addEventListener('click', () => {
    slider.value = button.dataset.split;
    update();
  }));
  slider.addEventListener('input', update);
  update();
  slider.hidden = plate.querySelector('.plate-switch').hidden = false;
}

function mountOptics(plate) {
  const stage = plate.querySelector('.optic-field');
  const glass = stage.querySelector('.loupe');
  const rim = stage.querySelector('.lens-rim');
  const prints = [...stage.querySelectorAll('.optic-art')];
  const buttons = plate.querySelectorAll('.plate-switch button');
  const title = plate.querySelector('#optic-note strong');
  const note = plate.querySelector('#optic-note span');
  const night = plate.querySelector('.switch-night');
  const label = plate.querySelector('.plate-title');
  const pins = stage.querySelector('.detail-pins');
  const strip = plate.querySelector('.source-strip');
  const footer = plate.querySelector('.archive-foot');
  const counter = plate.querySelector('.detail-count');
  const action = plate.querySelector('.study-source');
  const actionName = action.querySelector('span');
  const next = plate.querySelector('.step-lens');
  const tabs = [...strip.querySelectorAll('button')];
  const stamp = document.createElement('span');
  stamp.className = 'lens-stamp';
  stamp.setAttribute('aria-hidden', 'true');
  stage.append(stamp);
  prepareFragments(stage.querySelector('.scrolls'));
  const compared = new Set();
  const lastStop = new Map();
  let view, x, y, current, wheel;
  let archiveView = 'history', skyView = 'first';

  function locate(index, glide = true) {
    const point = isArchive(view) ? spotFor(view, index, compared.has(view)) : views[view][index];
    aim(point[0], point[1], glide);
  }

  function pinDetails() {
    const source = sources[view];
    const enhanced = compared.has(view);
    actionName.textContent = source.action[Number(enhanced)];
    action.setAttribute('aria-pressed', String(enhanced));
    stage.classList.toggle('comparing', enhanced);
    source.details.forEach((detail, i) => {
      let pin = pins.children[i];
      if (!pin) {
        pin = document.createElement('button');
        pin.type = 'button';
        pin.setAttribute('aria-controls', 'optic-note');
        pin.textContent = i + 1;
        pin.addEventListener('click', () => locate(i));
        pins.append(pin);
      }
      pin.setAttribute('aria-label', 'Detail ' + (i + 1) + ' of ' + source.details.length + ', ' + detail[2]);
      const [left, top] = spotFor(view, i, enhanced);
      pin.style.left = left + '%';
      pin.style.top = top + '%';
    });
  }

  function describe(index) {
    const source = sources[view];
    const detail = source.details[index];
    const gap = view === 'history' && index === 0;
    glass.classList.toggle('in-gap', gap);
    stamp.hidden = !detail || gap;
    // Keep the caption above the hole, clear of the join and its marker.
    stamp.classList.toggle('above', view === 'scrolls' && index === 2);
    stamp.textContent = detail?.[2] || '';
    counter.textContent = (detail ? '0' + (index + 1) : '–') + ' / 0' + source.details.length;
    title.textContent = detail ? detail[2] : source.name;
    note.textContent = detail ? detail[compared.has(view) ? 4 : 3] : source.overview;
    press([...pins.children], index);
  }

  function drawMoons() {
    prints[0].querySelectorAll('[data-moon]').forEach(dot => dot.remove());
    for (const [left, top, moon] of views[view].slice(1)) {
      const dot = document.createElement('i');
      dot.style.left = left + '%';
      dot.style.top = top + '%';
      dot.setAttribute('aria-hidden', 'true');
      dot.dataset.moon = moon;
      prints[0].append(dot);
    }
  }

  function aim(left, top, glide = false) {
    stage.classList.toggle('gliding', glide && isArchive(view));
    x = Math.max(7, Math.min(93, left));
    y = Math.max(12, Math.min(88, top));
    stage.style.setProperty('--x', x + '%');
    stage.style.setProperty('--y', y + '%');
    const index = focusAt(view, x, y, compared.has(view));
    if (current === index) return;
    current = index;
    if (index >= 0) lastStop.set(view, index);
    if (isArchive(view)) return describe(index);
    const [, , heading, text] = views[view][index];
    glass.querySelectorAll('[data-moon]').forEach(dot => {
      dot.classList.toggle('identified', dot.dataset.moon === heading);
    });
    title.textContent = heading;
    note.textContent = text;
  }

  function choose(name, detail = lastStop.get(name) ?? 0) {
    view = name;
    current = null;
    wheel = null;
    const historical = isArchive(name);
    const print = historical ? prints.find(el => el.classList.contains(sources[name].print)) : prints[0];
    prints.forEach(el => { el.hidden = el !== print; });
    press(buttons, historical ? 1 : 0);
    night.hidden = historical;
    for (const control of [pins, action, counter, strip, footer]) control.hidden = !historical;
    stage.classList.remove('comparing');
    glass.classList.remove('in-gap');
    stamp.hidden = true;
    if (historical) {
      archiveView = name;
      label.textContent = 'Illustration · ' + sources[name].name;
      press(tabs, tabs.findIndex(tab => tab.dataset.source === name));
      footer.querySelectorAll('a').forEach(a => { a.hidden = a.dataset.ref !== name; });
      pinDetails();
    } else {
      skyView = name;
      label.textContent = 'Illustration · Night ' + (name === 'first' ? '1' : '2');
      night.querySelector('span').textContent = name === 'first' ? 'Next night' : 'First night';
      drawMoons();
    }
    glass.replaceChildren(print.cloneNode(true));
    locate(detail, false);
  }

  function point(event) {
    const rect = stage.getBoundingClientRect();
    aim((event.clientX - rect.left) * 100 / rect.width, (event.clientY - rect.top) * 100 / rect.height);
  }
  stage.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0 || pins.contains(event.target)) return;
    stage.focus({ preventScroll: true });
    stage.setPointerCapture(event.pointerId);
    point(event);
  });
  stage.addEventListener('pointermove', event => {
    if (stage.hasPointerCapture(event.pointerId)) point(event);
  });
  stage.addEventListener('keydown', event => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const step = event.shiftKey ? 10 : 3;
    switch (event.key) {
      case 'ArrowLeft': aim(x - step, y); break;
      case 'ArrowRight': aim(x + step, y); break;
      case 'ArrowUp': aim(x, y - step * 1.5); break;
      case 'ArrowDown': aim(x, y + step * 1.5); break;
      case 'Home': locate(0); break;
      case 'End': locate(views[view].length - 1); break;
      case 'PageDown': locate((current + 1) % views[view].length); break;
      case 'PageUp': locate(current > 0 ? current - 1 : views[view].length - 1); break;
      default: return;
    }
    event.preventDefault();
    if (event.target !== stage) stage.focus({ preventScroll: true });
  });
  stage.addEventListener('wheel', event => {
    if (!isArchive(view) || !plate.contains(document.activeElement) || !event.cancelable) return;
    wheel = wheelStep(event, current, views[view].length, wheel);
    if (!wheel) return;
    event.preventDefault();
    if (wheel.index !== current) locate(wheel.index);
  }, { passive: false });
  plate.addEventListener('focusout', event => {
    if (!plate.contains(event.relatedTarget)) wheel = null;
  });
  // Some browsers leave focus on the page when a button is clicked.
  plate.addEventListener('click', event => {
    if (isArchive(view)) event.target.closest('button')?.focus({ preventScroll: true });
  });
  function selectView(name) {
    choose(name);
    // Keep the selected source shareable without adding a history entry
    // for every switch, or changing the visitor's theme and motion settings.
    const url = new URL(location.href);
    if (isArchive(name)) url.searchParams.set('lens', name);
    else url.searchParams.delete('lens');
    url.hash = 'tok-essay';
    history.replaceState(history.state, '', url);
  }
  buttons[0].addEventListener('click', () => selectView(skyView));
  buttons[1].addEventListener('click', () => selectView(archiveView));
  tabs.forEach(tab => tab.addEventListener('click', () => selectView(tab.dataset.source)));
  for (const link of document.querySelectorAll('#tok-essay .paper-note a')) {
    link.addEventListener('click', event => {
      if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
      const source = new URLSearchParams(link.search).get('lens');
      if (!isArchive(source)) return;
      event.preventDefault();
      selectView(source);
      stage.focus({ preventScroll: true });
      plate.scrollIntoView({ block: 'nearest' });
    });
  }
  action.addEventListener('click', () => {
    const index = current < 0 ? 0 : current;
    if (compared.has(view)) compared.delete(view);
    else compared.add(view);
    pinDetails();
    current = null;
    locate(index);
  });
  // Follow the same moon between nights. Starting from the planet, pick Io.
  night.addEventListener('click', () => choose(view === 'first' ? 'second' : 'first', current || 1));
  next.addEventListener('click', () => locate((current + 1) % views[view].length));
  stage.tabIndex = 0;
  stage.setAttribute('role', 'group');
  stage.setAttribute('aria-label', 'Drag the lens or use the arrow keys. Page Up and Page Down move between details.');
  stage.setAttribute('aria-describedby', 'optic-note');
  // Keep the archive off the initial page load. Warm up the hidden prints
  // as the essay approaches so the first source switch has artwork ready.
  if ('IntersectionObserver' in window && !navigator.connection?.saveData) {
    const nearby = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      nearby.disconnect();
      for (const image of plate.querySelectorAll('img')) image.loading = 'eager';
    }, { rootMargin: '500px 0px' });
    nearby.observe(plate);
  }
  const requested = new URLSearchParams(location.search).get('lens');
  choose(isArchive(requested) ? requested : 'first');
  glass.hidden = rim.hidden = false;
  plate.querySelector('.plate-switch').hidden = plate.querySelector('.optic-tools').hidden = false;
}

async function mountExhibition(plate) {
  const { bindPhotoGallery } = await import('./photo-viewer.js');
  const tabs = [...plate.querySelectorAll('.plate-switch button')];
  const cards = [...plate.querySelectorAll('.specimen')];
  const [turn, enlarge] = plate.querySelectorAll('.exhibit-actions button');
  let current = 0;
  let flipped = false;
  cards.forEach(card => {
    const image = card.querySelector('img');
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.photo = '';
    button.setAttribute('aria-label', 'Enlarge ' + card.querySelector('figcaption').textContent);
    image.replaceWith(button);
    button.append(image);
  });
  const open = bindPhotoGallery(plate, index => {
    if (index !== current) show(index, false);
  });

  function show(index, reverse) {
    current = index;
    flipped = reverse;
    press(tabs, index);
    cards.forEach((card, i) => {
      card.hidden = i !== current;
      card.classList.toggle('reversed', flipped);
    });
    turn.querySelector('span').textContent = flipped ? 'View object' : 'Turn over';
  }
  tabs.forEach((button, i) => button.addEventListener('click', () => show(i, false)));
  turn.addEventListener('click', () => show(current, !flipped));
  enlarge.addEventListener('click', () => open(current, enlarge));
  plate.classList.add('mounted');
  show(0, false);
  plate.querySelector('.plate-switch').hidden = plate.querySelector('.exhibit-actions').hidden = false;
}

if (typeof document !== 'undefined') {
  mountVigil(document.querySelector('.vigil'));
  mountOptics(document.querySelector('.optics'));
  mountExhibition(document.querySelector('.exhibition'));
}
