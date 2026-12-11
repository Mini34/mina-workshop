import { tauSeconds, chargeFraction } from './pico-model.js';
// Lightweight interactive controls for the three project-specific bench exhibits.
// All plotted Pico responses are conceptual model outputs, not captured readings.
const el = (tag, attrs = {}, text) => {
  const svg = ['svg', 'line', 'path', 'text'].includes(tag);
  const node = svg
    ? document.createElementNS('http://www.w3.org/2000/svg', tag)
    : document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (svg || key.startsWith('aria-') || ['role', 'type', 'value'].includes(key)) node.setAttribute(key, String(value));
    else if (key === 'class') node.className = value;
    else node[key] = value;
  }
  if (text != null) node.textContent = text;
  return node;
};

function makePanel(container, title, intro) {
  container.replaceChildren();
  const panel = el('section', { class: 'studio-demo', 'aria-label': title });
  panel.append(el('p', { class: 'demo-intro' }, intro));
  const controls = el('div', { class: 'demo-options control-row', role: 'group', 'aria-label': `${title} controls` });
  const result = el('div', { class: 'demo-output', role: 'status', 'aria-live': 'polite', 'aria-atomic': 'true' });
  panel.append(controls, result);
  container.append(panel);
  return { controls, result };
}

function addButtons(host, project, definitions, initial, select) {
  const buttons = new Map();
  for (const [value, label] of definitions) {
    const button = el('button', { type: 'button', 'aria-pressed': String(value === initial) }, label);
    button.dataset.benchState = project + ':' + value;
    button.addEventListener('click', () => {
      for (const [key, item] of buttons) item.setAttribute('aria-pressed', String(key === value));
      select(value);
    });
    buttons.set(value, button);
    host.append(button);
  }
}

// Pure model data for reuse by a canvas or other preview renderer.
// Values are normalized to the nominal DC voltage; no measured samples are implied.
export const picoBenchStates = {
  charge: { tauSeconds, operation: 'charge', nominalVolts: 5.00 },
  discharge: { tauSeconds, operation: 'discharge', nominalVolts: 5.00 },
  dc: { nominalVolts: 5.00, operation: 'nominal-reference' },
};

export function picoLevel(state, seconds) {
  const configuration = picoBenchStates[state];
  if (!configuration?.tauSeconds) return 1;
  const charged = chargeFraction(seconds);
  return state === 'charge' ? charged : 1 - charged;
}

function picoTrace(state) {
  const svg = el('svg', {
    viewBox: '0 0 360 112', role: 'img',
    'aria-label': `${state === 'charge' ? 'Rising' : 'Falling'} normalized conceptual RC response with a fitted ${tauSeconds} second time constant`,
  });
  svg.setAttribute('preserveAspectRatio', 'none');
  for (const y of [18, 48, 78]) {
    const line = el('line');
    for (const [key, value] of Object.entries({ x1: 12, x2: 350, y1: y, y2: y, stroke: 'currentColor', opacity: '.18' })) line.setAttribute(key, String(value));
    svg.append(line);
  }
  const path = el('path');
  const points = Array.from({ length: 81 }, (_, i) => {
    const t = i / 20;
    const fraction = picoLevel(state, t);
    const y = 90 - fraction * 68;
    return `${i ? 'L' : 'M'}${(12 + i * 4.2).toFixed(1)} ${y.toFixed(1)}`;
  }).join(' ');
  path.setAttribute('d', points);
  path.setAttribute('fill', 'none');
  path.setAttribute('stroke', '#b55b3f');
  path.setAttribute('stroke-width', '2.5');
  svg.append(path);
  svg.append(el('text', { x: '12', y: '106', fill: 'currentColor', 'font-size': '10' }, '0 s'));
  svg.append(el('text', { x: '310', y: '106', fill: 'currentColor', 'font-size': '10' }, '4 s'));
  return svg;
}

function mountPico(container, onState, showSample) {
  const { controls, result } = makePanel(container, 'Pico 2 W bench tool', 'Change the trace, then scrub the model response to read both physical displays.');
  let selected = 'charge';
  let sampled = showSample;
  const scrubber = el('input', { type: 'range', min: '0', max: '4', step: '0.001', value: showSample ? String(tauSeconds) : '0', 'aria-label': 'Elapsed time in RC response, seconds' });
  const scrubRow = el('label', { class: 'bench-scrubber instrument-tools' });
  const scrubTitle = el('span', {}, 'Sample time');
  const scrubReadout = el('output', { 'aria-live': 'off' }, '0.0 s');
  scrubRow.append(scrubTitle, scrubber, scrubReadout);
  controls.after(scrubRow);
  const sampleTime = () => {
    const seconds = Number(scrubber.value);
    const voltage = picoLevel(selected, seconds) * picoBenchStates[selected].nominalVolts;
    scrubReadout.textContent = `${seconds.toFixed(3)} s · ${voltage.toFixed(2)} V model`;
    return seconds.toFixed(3);
  };
  scrubber.addEventListener('input', () => {
    sampled = true;
    onState(`pico:${selected}:t=${sampleTime()}`);
  });
  const render = state => {
    selected = state;
    scrubRow.hidden = state === 'dc';
    scrubber.disabled = state === 'dc';
    if (state === 'dc') {
      result.replaceChildren(
        el('strong', {}, 'DC check · nominal reference 5.00 V'),
        el('p', {}, 'The scope and OLED show the model’s steady DC reference.'),
      );
    } else {
      const label = state === 'charge' ? 'Charge trace' : 'Discharge trace';
      result.replaceChildren(
        el('strong', {}, `${label} · fitted τ = ${tauSeconds} s`),
        picoTrace(state),
        el('p', {}, 'Model curve using the prototype’s fitted time constant.'),
      );
    }
    if (state === 'dc') onState('pico:dc');
    else {
      const seconds = sampleTime();
      onState(sampled ? `pico:${state}:t=${seconds}` : `pico:${state}`);
    }
  };
  addButtons(controls, 'pico', [['charge', 'Charge trace'], ['discharge', 'Discharge trace'], ['dc', 'DC check']], 'charge', render);
  render('charge');
}

function mountAries(container, onState) {
  const { controls, result } = makePanel(container, 'Aries robot inspection', 'Choose a feature to inspect, or run the illustrative game-piece path through the reconstructed robot.');
  let selected = 'intake';
  const content = {
    intake: ['Intake · green rollers', 'The paired green rollers form the visible intake assembly used to collect game pieces.'],
    chassis: ['Chassis · waterjet-cut aluminum', 'The aluminum chassis supports the drivetrain and robot mechanisms. The exhibit is a photo-based reconstruction.'],
    capacity: ['Capacity · game-piece guides', 'The guides show the route from the intake into the robot’s storage channel.'],
  };
  const render = state => {
    selected = state;
    result.replaceChildren(el('strong', {}, content[state][0]), el('p', {}, content[state][1]));
    onState(`aries:${state}`);
  };
  addButtons(controls, 'aries', [['intake', 'Intake'], ['chassis', 'Chassis'], ['capacity', 'Capacity']], 'intake', render);
  const tools = el('div', { class: 'instrument-tools' });
  const replayButton = el('button', { type: 'button' }, 'Replay piece path');
  replayButton.addEventListener('click', () => {
    result.replaceChildren(el('strong', {}, 'Intake to storage'), el('p', {}, 'Three markers show the route through the rollers and into the cage.'));
    onState(`aries:${selected}:flow=replay`);
  });
  tools.append(replayButton);
  controls.after(tools);
  render('intake');
}

function mountUtek(container, onState) {
  const { controls, result } = makePanel(container, 'UTEK power strategy', 'Choose a supply option and review its criteria on the case board.');
  let selected = 'grid';
  let lens = 'overview';
  const content = {
    grid: ['Grid supply · utility connection', 'A utility connection serves normal demand. Compare connection capacity, estimated cost, and emissions assumptions.'],
    onsite: ['On-site generation · local supply', 'Generation at the facility can offset imports. The case weighs the cost and emissions of that choice.'],
    backup: ['Emergency backup · continuity layer', 'Standby supply keeps critical loads running during a grid interruption.'],
  };
  const compareButton = el('button', { type: 'button', 'aria-pressed': 'false' }, 'Compare criteria');
  const tools = el('div', { class: 'instrument-tools' });
  tools.append(compareButton);
  controls.after(tools);
  function refresh() {
    compareButton.setAttribute('aria-pressed', String(lens === 'compare'));
    result.replaceChildren(
      el('strong', {}, lens === 'compare' ? 'Cost, reliability, and emissions' : content[selected][0]),
      el('p', {}, lens === 'compare'
        ? 'The board shows what the team would compare for the selected supply option.'
        : content[selected][1]),
    );
    onState(`utek:${selected}:lens=${lens}`);
  }
  addButtons(controls, 'utek', [['grid', 'Grid'], ['onsite', 'On-site generation'], ['backup', 'Emergency backup']], 'grid', state => {
    selected = state;
    refresh();
  });
  compareButton.addEventListener('click', () => {
    lens = lens === 'overview' ? 'compare' : 'overview';
    refresh();
  });
  refresh();
}

export function mountBenchControls(container, id, onState = () => {}, showSample = false) {
  if (!container) return false;
  if (id === 'pico') mountPico(container, onState, showSample);
  else if (id === 'aries') mountAries(container, onState);
  else if (id === 'utek') mountUtek(container, onState);
  else return false;
  return true;
}
