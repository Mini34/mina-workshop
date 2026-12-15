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
  history: [
    [46, 48, 'The gap', 'A bill of sale could record a transaction and omit the enslaved person’s own account.'],
    [22, 42, 'The record', 'Magnification brings the ink into focus. Whose interests did the writer serve?'],
    [74, 56, 'Other sources', 'A historian can compare surviving records and explain which questions remain open.'],
  ],
};

export function focusAt(view, x, y) {
  // The gap slopes left towards the bottom of the torn page.
  if (view === 'history') {
    const centre = 53 - .14 * y;
    return x < centre - 9 ? 1 : x > centre + 9 ? 2 : 0;
  }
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
  let view, x, y, current;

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

  function aim(left, top) {
    x = Math.max(7, Math.min(93, left));
    y = Math.max(12, Math.min(88, top));
    stage.style.setProperty('--x', x + '%');
    stage.style.setProperty('--y', y + '%');
    const index = focusAt(view, x, y);
    if (current === index) return;
    current = index;
    const [, , heading, text] = views[view][index];
    glass.querySelectorAll('[data-moon]').forEach(dot => {
      dot.classList.toggle('identified', dot.dataset.moon === heading);
    });
    glass.classList.toggle('in-gap', view === 'history' && index === 0);
    title.textContent = heading;
    note.textContent = text;
  }

  function choose(name, detail = 0) {
    view = name;
    current = -1;
    const printIndex = view === 'history' ? 1 : 0;
    press(buttons, printIndex);
    prints.forEach((print, i) => { print.hidden = printIndex !== i; });
    night.hidden = view === 'history';
    label.textContent = view === 'history' ? 'Illustration' :
      'Illustration · Night ' + (view === 'first' ? '1' : '2');
    night.querySelector('span').textContent = view === 'first' ? 'Next night' : 'First night';
    if (view !== 'history') drawMoons();
    glass.replaceChildren(prints[printIndex].cloneNode(true));
    aim(...views[view][detail]);
  }

  function point(event) {
    const rect = stage.getBoundingClientRect();
    aim((event.clientX - rect.left) * 100 / rect.width, (event.clientY - rect.top) * 100 / rect.height);
  }
  stage.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0) return;
    stage.setPointerCapture(event.pointerId);
    point(event);
  });
  stage.addEventListener('pointermove', event => {
    if (stage.hasPointerCapture(event.pointerId)) point(event);
  });
  stage.addEventListener('keydown', event => {
    const step = event.shiftKey ? 10 : 3;
    switch (event.key) {
      case 'ArrowLeft': aim(x - step, y); break;
      case 'ArrowRight': aim(x + step, y); break;
      case 'ArrowUp': aim(x, y - step * 1.5); break;
      case 'ArrowDown': aim(x, y + step * 1.5); break;
      case 'Home': aim(...views[view][0]); break;
      default: return;
    }
    event.preventDefault();
  });
  buttons[0].addEventListener('click', () => choose('first'));
  buttons[1].addEventListener('click', () => choose('history'));
  // Follow the same moon between nights. Starting from the planet, pick Io.
  night.addEventListener('click', () => choose(view === 'first' ? 'second' : 'first', current || 1));
  plate.querySelector('.step-lens').addEventListener('click', () => {
    aim(...views[view][(current + 1) % views[view].length]);
  });
  stage.tabIndex = 0;
  stage.setAttribute('role', 'group');
  stage.setAttribute('aria-label', 'Drag the lens or use the arrow keys. Press Home to centre it.');
  stage.setAttribute('aria-describedby', 'optic-note');
  choose('first');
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
