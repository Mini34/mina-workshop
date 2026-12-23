import { simulateMicrogrid } from './studio-demos.js';
import { beaconOn } from './sky-time.js';
import { projectCity } from './skyline-art.js';

// A small neighbourhood stands in for the 18:00 dispatch sample. The instant
// before the battery closes in is the only state outside the bench model.
export const eveningInterval = 4;
export function supplyAt(step) {
  const row = simulateMicrogrid(step === 'restored').rows[eveningInterval];
  const { demand } = row;
  const supplied = step === 'blackout' ? 0 : Math.round(demand - row.unserved);
  return { demand, supplied, grid: Math.round(row.grid), battery: step === 'blackout' ? 0 : Math.round(row.battery) };
}

export function mountSkyline(root, { getLighting, shade, openBench }) {
  const get = selector => root.querySelector(selector);
  const canvas = get('canvas');
  const ctx = canvas.getContext('2d');
  const clock = get('.sky-clock');
  const signal = get('.sky-signal');
  const paper = get('.sky-paper');
  const campus = get('.sky-campus');
  const card = get('#sky-card');
  const heading = get('#sky-heading');
  const copy = get('p');
  const action = get('.sky-next');
  const code = get('.sky-code');
  const meter = get('.sky-meter');
  const levels = Array(7).fill(1);
  const bars = levels.map(() => meter.appendChild(document.createElement('i')));
  let art, projection, opener, step, timer, transitionStart = 0;
  let live = false, still = false, darkness = 0;
  let target = levels.slice(), from = levels.slice();
  const time = () => performance.now() / 1000;
  const inDrill = () => opener === signal;

  function paint() {
    clearTimeout(timer);
    if (!art || root.hidden || !live || document.hidden) return;
    const now = time();
    for (let i = 0; i < levels.length; i++) {
      const progress = still ? 1 : Math.min(1, Math.max(0, (now - transitionStart - i * .09) / .23));
      levels[i] = from[i] + (target[i] - from[i]) * progress;
    }
    art.draw(ctx, still ? 0 : now, darkness, levels);
    signal.classList.toggle('lit', still || beaconOn(now));
    if (!still) timer = setTimeout(paint, 66);
  }

  // Use the same photograph and pixel landmarks if WebGL is unavailable.
  function stillView() {
    const { clientWidth: w, clientHeight: h } = root;
    const scale = Math.max(w / 1500, h / 660);
    const photo = (x, y) => [w / 2 + scale * (x - 866), h / 2 + scale * (y - 482)];
    root.style.setProperty('--sky-width', 1672 * scale + 'px');
    root.style.setProperty('--sky-origin', photo(0, 0).map(n => n + 'px').join(' '));
    const panes = new Path2D();
    panes.rect(0, 0, w, h);
    position({ photo, panes, ledge: [w * .77, h - 15] });
  }
  new ResizeObserver(() => {
    if (!root.hidden && root.hasAttribute('data-flat')) stillView();
  }).observe(root);

  function position(next) {
    projection = next;
    if (root.hidden || !projection) return;
    const { clientWidth: width, clientHeight: height } = root;
    const ratio = Math.min(2, devicePixelRatio || 1);
    if (canvas.width !== Math.round(width * ratio) || canvas.height !== Math.round(height * ratio)) {
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
    }
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    art = projectCity(projection, width, height);
    const [x, y] = projection.ledge;
    paper.style.left = x + 'px';
    paper.style.top = y + 'px';
    paper.hidden = x < 28 || x > width - 28 || y < 50 || y > height + 13;
    for (const [button, [x, y]] of [[signal, art.beacon], [campus, art.campus]]) {
      button.style.left = x + 'px';
      button.style.top = y + 'px';
      button.hidden = x < 10 || x > width - 10 || y < 10 || y > height - 10;
    }
    paint();
  }

  function light(entering = false) {
    const local = getLighting();
    if (root.hidden) {
      shade(local.darkness);
      return;
    }
    clock.hidden = inDrill();
    clock.textContent = 'Toronto  /  ' + (local.mode ? (local.mode === 'night' ? 'Night preview' : 'Day preview') : local.clock);
    // The 18:00 drill temporarily overrides the view, never the preference.
    darkness = inDrill() ? 1 : local.darkness;
    const { supplied, demand } = supplyAt(step);
    from = levels.slice();
    target = levels.map((_, i) => inDrill() ? Number(i < Math.round(supplied / demand * levels.length))
      : Math.max(0, Math.min(1, darkness * 1.9 + .15 - i * .16)));
    if (entering) from = target.slice();
    transitionStart = time();
    const outage = inDrill() ? 1 - supplied / demand : 0;
    if (root.hasAttribute('data-flat')) {
      root.style.setProperty('--sky-light', 1.3 - darkness * .52 - outage * .36);
      root.toggleAttribute('data-day', darkness < .5);
    }
    shade(darkness, outage, inDrill());
    paint();
  }

  function show(next) {
    step = next;
    root.dataset.detail = step;
    card.hidden = false;
    const grid = inDrill();
    const note = step === 'note';
    const { demand, supplied, grid: imported, battery } = supplyAt(step);
    get('.sky-eyebrow').textContent = grid ? 'Power the City   /   18:00 simulation' :
      note ? 'From the workbench' : 'University of Toronto';
    heading.textContent = {
      blackout: 'The block went dark.',
      islanded: supplied + ' of ' + demand + ' kW online',
      restored: 'Power restored.',
      campus: 'From Calgary to Toronto',
      note: 'On my bench',
    }[step];
    copy.textContent = {
      blackout: 'The grid is down. Can the battery cover all ' + demand + ' kW?',
      islanded: 'The battery is at its ' + battery + ' kW limit. We’re still ' + (demand - supplied) + ' kW short.',
      restored: 'The grid supplies ' + imported + ' kW and the battery adds ' + battery + ' kW. All ' + demand + ' kW covered.',
      campus: 'I started out bending conduit in Calgary. Now I study electrical engineering at U of T and work on power conversion with UT Wind.',
      note: 'I’m working on the UT Wind converter. Why does the load stay disconnected at 68 V?  — Mina',
    }[step];
    action.textContent = {
      blackout: 'Use battery', islanded: 'Reconnect grid', restored: 'See dispatch ↗', note: 'Try 68 V ↗',
    }[step] ?? '';
    action.hidden = step === 'campus';
    get('a').hidden = step !== 'campus';
    code.hidden = !grid;
    meter.hidden = !grid;
    for (const [i, bar] of bars.entries()) bar.classList.toggle('on', i < supplied);
    light();
    (action.hidden ? get('a') : action).focus({ preventScroll: true });
  }
  function close(restore = true) {
    if (card.hidden) return false;
    card.hidden = true;
    delete root.dataset.detail;
    const previous = opener;
    opener = step = undefined;
    code.setAttribute('aria-expanded', 'false');
    code.textContent = '−− ·· −· ·−';
    code.setAttribute('aria-label', 'Decode tower signal');
    if (restore) {
      light();
      previous?.focus({ preventScroll: true });
    }
    return true;
  }
  for (const [button, detail] of [[signal, 'blackout'], [campus, 'campus'], [paper, 'note']]) {
    button.addEventListener('click', () => {
      opener = button;
      show(detail);
    });
  }
  action.addEventListener('click', () => {
    if (step === 'blackout') show('islanded');
    else if (step === 'islanded') show('restored');
    else openBench(step === 'note' ? 'utwind' : 'microgrid');
  });
  code.addEventListener('click', () => {
    const reveal = code.getAttribute('aria-expanded') !== 'true';
    code.setAttribute('aria-expanded', String(reveal));
    code.textContent = reveal ? 'M I N A' : '−− ·· −· ·−';
    code.setAttribute('aria-label', reveal ? 'MINA in Morse. Show tower signal' : 'Decode tower signal');
  });
  get('.sky-dismiss').addEventListener('click', () => close());
  new IntersectionObserver(([entry]) => {
    live = entry.isIntersecting;
    paint();
  }).observe(root);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) clearTimeout(timer);
  });
  return {
    position, close, refresh: light,
    setMotion(enabled) { still = !enabled; paint(); },
    enter() {
      root.hidden = false;
      root.toggleAttribute('data-flat', !projection);
      light(true);
      // The camera can arrive with unchanged lighting and no extra WebGL draw.
      // Lay out the controls now that the previously hidden layer has a size.
      if (projection) position(projection);
      else stillView();
    },
    leave() {
      const restore = inDrill();
      close(false);
      root.hidden = true;
      clearTimeout(timer);
      art = projection = undefined;
      if (restore) light();
    },
  };
}
