// Small offline exhibit controls. Values and limits follow the linked case-study demos.
const el = (tag, attrs = {}, text) => {
  const svg = tag === 'svg' || tag === 'line' || tag === 'path';
  const node = svg ? document.createElementNS('http://www.w3.org/2000/svg', tag) : document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (svg || key.startsWith('aria-') || key === 'role' || key === 'type' || key === 'value') {
      node.setAttribute(key, String(value));
    } else if (key === 'class') node.className = value;
    else node[key] = value;
  }
  if (text != null) node.textContent = text;
  return node;
};

function shell(container, title, description) {
  container.replaceChildren();
  const root = el('section', { class: 'studio-demo', 'aria-label': title });
  root.append(el('p', { class: 'demo-intro' }, description));
  const options = el('div', { class: 'demo-options', role: 'group', 'aria-label': title + ' scenarios' });
  const output = el('div', { class: 'demo-output', role: 'status', 'aria-live': 'polite', 'aria-atomic': 'true' });
  root.append(options, output);
  container.append(root);
  return { root, options, output };
}

function choices(host, list, selected, change) {
  const buttons = new Map();
  for (const [value, label] of list) {
    const button = el('button', { type: 'button', 'aria-pressed': String(value === selected) }, label);
    button.addEventListener('click', () => {
      if (value === selected) return;
      selected = value;
      for (const [key, item] of buttons) item.setAttribute('aria-pressed', String(key === value));
      change(value);
    });
    buttons.set(value, button);
    host.append(button);
  }
}

export const qualityData = {
  nominal: { rms: 120, peak: 120 * Math.SQRT2, diagnosis: 'Normal band', note: 'Within the inclusive 108–132 V model band.' },
  sag: { rms: 96, peak: 96 * Math.SQRT2, diagnosis: 'Voltage sag', note: 'Below 108 V (90% of the 120 V nominal model).' },
  swell: { rms: 144, peak: 144 * Math.SQRT2, diagnosis: 'Voltage swell', note: 'Above 132 V (110% of the 120 V nominal model).' },
};
function scopeTrace(kind) {
  const data = qualityData[kind];
  const path = Array.from({ length: 161 }, (_, i) => {
    const x = 8 + i * 2.35;
    const y = 46 - Math.sin(i / 20 * Math.PI) * (data.peak / (120 * Math.SQRT2)) * 29;
    return `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`;
  }).join(' ');
  const svg = el('svg', { viewBox: '0 0 390 92', role: 'img', 'aria-label': `${kind} synthetic voltage trace, ${data.rms} volts RMS at 60 hertz` });
  svg.setAttribute('preserveAspectRatio', 'none');
  for (let y = 17; y <= 75; y += 29) {
    const line = el('line');
    line.setAttribute('x1', '8'); line.setAttribute('x2', '385'); line.setAttribute('y1', String(y)); line.setAttribute('y2', String(y));
    line.setAttribute('stroke', 'currentColor'); line.setAttribute('opacity', '.18'); svg.append(line);
  }
  const curve = el('path');
  curve.setAttribute('d', path); curve.setAttribute('fill', 'none'); curve.setAttribute('stroke', '#b55b3f'); curve.setAttribute('stroke-width', '2.5');
  svg.append(curve);
  return svg;
}

const LOAD_KW = [6, 6, 7, 7, 7, 8, 8, 7];
export function simulateMicrogrid(gridAvailable) {
  let charge = .65;
  const rows = LOAD_KW.map((demand, i) => {
    const hour = 17 + i * .25;
    const solar = 9 * Math.max(0, Math.sin(Math.PI * (hour - 6) / 12));
    const deficit = Math.max(0, demand - solar);
    const grid = Math.min(deficit, gridAvailable ? 6 : 0);
    const available = Math.max(0, charge - .15) * 20 * .95 / .25;
    const battery = Math.min(Math.max(0, deficit - grid), 5, available);
    const unserved = Math.max(0, deficit - battery - grid);
    charge = Math.max(.15, charge - battery * .25 / .95 / 20);
    return { demand, solar, battery, grid, unserved, charge };
  });
  return {
    rows,
    unmet: rows.reduce((sum, row) => sum + row.unserved * .25, 0),
    ending: rows.at(-1).charge * 100,
    gridEnergy: rows.reduce((sum, row) => sum + row.grid * .25, 0),
    batteryEnergy: rows.reduce((sum, row) => sum + row.battery * .25, 0),
  };
}

export const canFrames = {
  baseline: [
    { ms: 0, id: '0x120', counter: 0, data: '10 22 30 40' },
    { ms: 20, id: '0x121', counter: 0, data: '11 23 31 41' },
    { ms: 40, id: '0x120', counter: 1, data: '12 24 32 42' },
    { ms: 60, id: '0x121', counter: 1, data: '13 25 33 43' },
  ],
  anomaly: [
    { ms: 0, id: '0x120', counter: 0, data: '10 22 30 40' },
    { ms: 20, id: '0x121', counter: 0, data: '11 23 31 41' },
    { ms: 40, id: '0x120', counter: 1, data: '12 24 32 42' },
    { ms: 60, id: '0x121', counter: 1, data: '13 25 33 43' },
    { ms: 61, id: '0x7FF', counter: 9, data: 'FF FF FF FF' },
    { ms: 62, id: '0x7FF', counter: 9, data: 'FF FF FF FF' },
  ],
};
export function canFindings(frames) {
  const findings = [];
  let lastAt = -Infinity;
  const counters = new Map();
  for (const [i, frame] of frames.entries()) {
    const bytes = frame.data.split(' ').map(v => Number.parseInt(v, 16));
    if (!/^0x[0-7][0-9A-F]{2}$/.test(frame.id)) findings.push(`Frame ${i + 1}: identifier outside standard 11-bit format.`);
    if (!['0x120', '0x121'].includes(frame.id)) findings.push(`Frame ${i + 1}: ${frame.id} is outside the synthetic allowlist.`);
    if (frame.ms - lastAt < 5) findings.push(`Frame ${i + 1}: ${frame.ms - lastAt} ms interval is below the synthetic 5 ms rate floor.`);
    if (bytes.some(v => v > 200)) findings.push(`Frame ${i + 1}: payload byte exceeds the synthetic 200 limit.`);
    const expected = counters.get(frame.id);
    if (expected !== undefined && frame.counter !== expected) findings.push(`Frame ${i + 1}: rolling counter ${frame.counter} differs from expected ${expected}.`);
    counters.set(frame.id, (frame.counter + 1) % 16);
    lastAt = frame.ms;
  }
  return findings;
}

export function mountDemo(container, id, onState = () => {}) {
  if (!container) return;
  if (id === 'quality') {
    const { options, output } = shell(container, 'Power quality trace', 'Compare synthetic 60 Hz voltage traces.');
    const render = state => {
      const d = qualityData[state];
      output.replaceChildren(el('strong', {}, `${d.diagnosis} · ${d.rms} V RMS`), scopeTrace(state), el('p', {}, `${d.note} Four-cycle synthetic signal. The plotted trace is voltage only.`));
      onState(state);
    };
    choices(options, [['nominal', 'Nominal'], ['sag', 'Sag'], ['swell', 'Swell']], 'nominal', render);
    render('nominal');
    return;
  }
  if (id === 'can') {
    const { options, output } = shell(container, 'Synthetic CAN diagnostics', 'Compare offline replays of fixed synthetic traffic.');
    const render = state => {
      const frames = canFrames[state];
      const findings = canFindings(frames);
      const recorder = el('details', { class: 'demo-frames' });
      const list = el('ul');
      for (const frame of frames) {
        list.append(el('li', {}, frame.ms + ' ms · ' + frame.id + ' · counter ' + frame.counter + ' · ' + frame.data));
      }
      recorder.append(el('summary', {}, 'Show recorded frames and rules'),
        el('p', {}, 'Rules: allowlisted IDs 0x120 / 0x121, ≥5 ms interval, payload bytes ≤200, 4-bit counter continuity.'),
        list);
      const result = findings.length
        ? el('ul', { class: 'demo-findings' })
        : el('p', {}, 'No configured rule violations in this baseline.');
      for (const finding of findings) result.append(el('li', {}, finding));
      const title = state === 'baseline' ? 'Baseline' : 'Synthetic anomaly';
      output.replaceChildren(el('strong', {}, title + ' · ' + frames.length + ' frames · ' + findings.length + ' findings'), result, recorder);
      onState(state);
    };
    choices(options, [['baseline', 'Replay baseline'], ['anomaly', 'Replay anomaly']], 'baseline', render);
    render('baseline');
    return;
  }
  if (id === 'trailhead') {
    const { options, output } = shell(container, 'Trailhead policy and escalation replay', 'Replay two fictional cases from the support API.');
    const render = state => {
      const policy = state === 'policy';
      output.replaceChildren(
        el('strong', {}, policy ? 'Policy path · student discount' : 'Escalation path · duplicate charge'),
        el('p', {}, policy
          ? 'A verified student is still within the 30-day cooldown. Explain the one-use-per-30-days rule and cite the discount policy; the cooldown still applies after verification.'
          : 'A reported duplicate charge is routed for human billing review. A billing reviewer determines how to resolve the charge.'),
        el('p', {}, policy ? 'Decision: answer from the discount policy.' : 'Decision: structured escalation · human review required.'),
      );
      onState(state);
    };
    choices(options, [['policy', 'Policy answer'], ['escalation', 'Escalate billing']], 'policy', render);
    render('policy');
    return;
  }
  if (id === 'microgrid') {
    const { options, output } = shell(container, 'Microgrid dispatch scenario', 'Eight 15-minute evening intervals from the documented supervisory dispatch model; solar, battery, and capped grid imports serve demand.');
    const render = state => {
      const grid = state === 'grid-supported';
      const result = simulateMicrogrid(grid);
      const table = el('table', { 'aria-label': 'Simulated source dispatch by interval' });
      const head = el('thead');
      const tr = el('tr');
      for (const label of ['Time', 'Demand', 'Solar', 'Battery', 'Grid', 'Unserved']) tr.append(el('th', { scope: 'col' }, label));
      head.append(tr); table.append(head);
      const body = el('tbody');
      result.rows.forEach((row, i) => {
        const hour = 17 + Math.floor(i * 15 / 60);
        const minute = (i * 15) % 60;
        const tr = el('tr');
        for (const value of [`${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`, ...[row.demand, row.solar, row.battery, row.grid, row.unserved].map(n => `${n.toFixed(1)} kW`)]) tr.append(el('td', {}, value));
        body.append(tr);
      });
      table.append(body);
      output.replaceChildren(
        el('strong', {}, grid ? 'Grid-supported · imports capped at 6 kW' : 'Islanded · grid unavailable'),
        el('p', {}, `Simulated unmet load ${result.unmet.toFixed(2)} kWh · grid energy ${result.gridEnergy.toFixed(2)} kWh · battery output ${result.batteryEnergy.toFixed(2)} kWh · ending charge ${result.ending.toFixed(1)}%.`),
        table,
        el('p', {}, 'Supervisory model only: voltage dynamics, reactive power, protection, thermal behavior, and communication delay are omitted.'),
      );
      onState(state);
    };
    choices(options, [['grid-supported', 'Grid available'], ['islanded', 'Islanded']], 'grid-supported', render);
    render('grid-supported');
  }
}
