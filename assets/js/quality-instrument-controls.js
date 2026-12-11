import { qualityData, canFrames, canFindings, simulateMicrogrid } from './studio-demos.js';

const el = (tag, attrs = {}, text) => {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (key === 'class') node.className = value;
    else if (key.startsWith('aria-') || ['role', 'type', 'value', 'min', 'max', 'step', 'for'].includes(key)) node.setAttribute(key, String(value));
    else node[key] = value;
  }
  if (text != null) node.textContent = text;
  return node;
};

export const defaultInstrumentState = Object.freeze({
  quality: 'nominal', can: 'baseline|0', microgrid: 'grid-supported|0', trailhead: 'policy|0',
});

const primaryOptions = {
  quality: [['nominal', 'Nominal'], ['sag', 'Sag'], ['swell', 'Swell']],
  can: [['baseline', 'Replay baseline'], ['anomaly', 'Replay anomaly']],
  microgrid: [['grid-supported', 'Grid available'], ['islanded', 'Islanded']],
  trailhead: [['policy', 'Policy answer'], ['escalation', 'Escalate billing']],
};
const titles = { quality: 'Power quality trace', can: 'Synthetic CAN diagnostics', microgrid: 'Microgrid dispatch scenario', trailhead: 'Trailhead policy and escalation replay' };
const intros = {
  quality: 'Inspect three 60 Hz test waveforms on the scope.',
  can: 'Step through the synthetic recording on the diagnostics monitor.',
  microgrid: 'Scrub through eight 15-minute intervals on the dispatch screen.',
  trailhead: 'Follow a fictional support request from input to output.',
};

function decode(id, value) {
  const [scenario, ...rest] = String(value || defaultInstrumentState[id]).split('|');
  return { scenario, detail: rest.join('|') };
}
export function instrumentScenario(state) {
  if (typeof state === 'string') return state.split('|')[0];
  return state?.scenario ?? state?.primary ?? '';
}

function canvasButton(host, text, action, label) {
  const button = el('button', { type: 'button', 'aria-label': label || text }, text);
  button.addEventListener('click', action);
  host.append(button);
  return button;
}
function secondaryPanel(root, label) {
  const panel = el('div', { class: 'instrument-tools', role: 'group', 'aria-label': label });
  root.querySelector('.demo-output').before(panel);
  return panel;
}
function primaryButtons(host, id, initial, change) {
  const buttons = new Map();
  for (const [state, label] of primaryOptions[id]) {
    const button = el('button', { type: 'button', 'aria-pressed': String(state === initial) }, label);
    button.dataset.instrumentAction = state;
    button.addEventListener('click', () => {
      for (const [key, item] of buttons) item.setAttribute('aria-pressed', String(key === state));
      change(state);
    });
    buttons.set(state, button);
    host.append(button);
  }
}
function setPressed(map, value) {
  for (const [key, item] of map) item.setAttribute('aria-pressed', String(key === value));
}
function setText(element, value) { element.textContent = value; }
function timeLabel(index) { return `${String(17 + Math.floor(index * 15 / 60)).padStart(2, '0')}:${String(index * 15 % 60).padStart(2, '0')}`; }

export function mountInstrumentControls(container, id, onState = () => {}) {
  if (!container || !primaryOptions[id]) return false;
  const initial = decode(id, defaultInstrumentState[id]);
  container.replaceChildren();
  const root = el('section', { class: 'studio-demo', 'aria-label': titles[id] });
  root.append(el('p', { class: 'demo-intro' }, intros[id]));
  const options = el('div', { class: 'demo-options', role: 'group', 'aria-label': `${titles[id]} scenarios` });
  const output = el('div', { class: 'demo-output', role: 'status', 'aria-live': 'polite', 'aria-atomic': 'true' });
  root.append(options, output); container.append(root);
  let scenario = initial.scenario;
  const emit = detail => onState(detail ? `${scenario}|${detail}` : scenario);

  if (id === 'quality') {
    const tools = secondaryPanel(root, 'Power quality comparison');
    const compareLabel = el('label', { class: 'instrument-tool-label' });
    const compare = el('input', { type: 'checkbox', 'aria-label': 'Compare with nominal reference' });
    compare.dataset.instrumentAction = 'compare';
    compareLabel.append(compare, document.createTextNode(' Compare nominal reference'));
    tools.append(compareLabel);
    const numeric = el('p', { class: 'instrument-readout' }); output.append(numeric);
    let comparing = false;
    let zoomed = false;
    const refresh = () => {
      const d = qualityData[scenario];
      setText(numeric, `${d.diagnosis} · ${d.rms} V RMS · ${d.peak.toFixed(1)} V peak`);
      emit([comparing ? 'compare' : '', zoomed ? 'zoom' : ''].filter(Boolean).join('+'));
    };
    compare.addEventListener('change', () => { comparing = compare.checked; refresh(); });
    const zoom = canvasButton(tools, 'One-cycle zoom', () => {
      zoomed = !zoomed;
      zoom.setAttribute('aria-pressed', String(zoomed));
      refresh();
    });
    zoom.dataset.instrumentAction = 'zoom';
    zoom.setAttribute('aria-pressed', 'false');
    primaryButtons(options, id, scenario, value => { scenario = value; refresh(); });
    refresh();
    return true;
  }

  if (id === 'can') {
    let index = 0;
    const tools = secondaryPanel(root, 'Recorded CAN frame selection');
    const controls = el('div', { class: 'instrument-control-row' });
    const count = el('span', { class: 'instrument-readout', 'aria-live': 'polite' });
    const prev = canvasButton(controls, 'Previous frame', () => move(-1));
    const next = canvasButton(controls, 'Next frame', () => move(1));
    const range = el('input', { type: 'range', min: '0', max: String(canFrames[scenario].length - 1), step: '1', value: '0', 'aria-label': 'Selected recorded frame' });
    controls.append(range, count); tools.append(controls);
    const findingsBox = el('p', { class: 'instrument-readout' }); output.append(findingsBox);
    function refresh() {
      const frames = canFrames[scenario];
      const f = frames[index];
      const finding = canFindings(frames).filter(item => item.startsWith(`Frame ${index + 1}:`));
      setText(count, `Frame ${index + 1} of ${frames.length} · ${f.ms} ms · ${f.id} · counter ${f.counter} · ${f.data}`);
      setText(findingsBox, finding.length ? finding.join(' ') : 'Selected frame passes the configured checks.');
      range.value = String(index); prev.disabled = index === 0; next.disabled = index === frames.length - 1;
      emit(String(index));
    }
    function move(delta) { index = Math.max(0, Math.min(canFrames[scenario].length - 1, index + delta)); refresh(); }
    range.addEventListener('input', () => { index = Number(range.value); refresh(); });
    primaryButtons(options, id, scenario, value => {
      scenario = value; index = 0; range.max = String(canFrames[value].length - 1); refresh();
      const summary = output.querySelector('.instrument-can-summary'); if (summary) summary.remove(); addCanSummary(output, value);
    });
    addCanSummary(output, scenario); refresh();
    return true;
  }

  if (id === 'microgrid') {
    let interval = 0;
    const tools = secondaryPanel(root, 'Dispatch interval selection');
    const controls = el('div', { class: 'instrument-control-row' });
    const label = el('label', { class: 'instrument-tool-label' }, 'Interval');
    const range = el('input', { type: 'range', min: '0', max: '7', step: '1', value: '0', 'aria-label': 'Dispatch interval from 17:00 to 18:45' });
    const readout = el('span', { class: 'instrument-readout', 'aria-live': 'polite' });
    label.append(range); controls.append(label, readout); tools.append(controls);
    const summary = el('p', { class: 'instrument-readout' }); output.append(summary);
    const totals = el('p', { class: 'instrument-readout' });
    const details = el('details', { class: 'demo-frames' });
    const intervals = el('ol');
    details.append(el('summary', {}, 'Dispatch for all intervals'), totals, intervals);
    output.append(details);
    function updateTotals() {
      const result = simulateMicrogrid(scenario === 'grid-supported');
      setText(totals, `Unmet ${result.unmet.toFixed(2)} kWh · import ${result.gridEnergy.toFixed(2)} kWh · battery ${result.batteryEnergy.toFixed(2)} kWh · ending charge ${result.ending.toFixed(1)}%.`);
      intervals.replaceChildren(...result.rows.map((row, index) => el('li', {}, `${timeLabel(index)} · load ${row.demand.toFixed(1)} · solar ${row.solar.toFixed(1)} · battery ${row.battery.toFixed(1)} · grid ${row.grid.toFixed(1)} · unmet ${row.unserved.toFixed(1)} kW`)));
    }
    const refresh = () => {
      const row = simulateMicrogrid(scenario === 'grid-supported').rows[interval];
      setText(readout, `${timeLabel(interval)} · ${interval + 1}/8`);
      setText(summary, `At ${timeLabel(interval)} · demand ${row.demand.toFixed(1)} kW · solar ${row.solar.toFixed(1)} kW · battery ${row.battery.toFixed(1)} kW · grid ${row.grid.toFixed(1)} kW · unserved ${row.unserved.toFixed(1)} kW · battery charge ${(row.charge * 100).toFixed(1)}%.`);
      emit(String(interval));
    };
    range.addEventListener('input', () => { interval = Number(range.value); refresh(); });
    primaryButtons(options, id, scenario, value => { scenario = value; updateTotals(); refresh(); });
    updateTotals();
    refresh(); return true;
  }

  const tools = secondaryPanel(root, 'Case trace step');
  const steps = [['0', 'Input'], ['1', 'Decision'], ['2', 'Output']];
  const stepButtons = new Map();
  const description = el('p', { class: 'instrument-readout' }); tools.append(description);
  const content = el('p'); output.append(content);
  let step = '0';
  function refresh() {
    setPressed(stepButtons, step);
    const policy = scenario === 'policy';
    const caseName = policy ? 'student discount' : 'duplicate charge';
    const trace = policy
      ? ['Verified student; 30-day cooldown is still active.', 'Apply the one-use-per-30-days discount rule; verification does not bypass cooldown.', 'Answer from the discount policy and cite its cooldown rule.']
      : ['Customer reports a duplicate charge.', 'A billing reviewer must determine how to resolve the charge.', 'Route the case for structured human billing review.'];
    setText(description, `${caseName} · ${steps[Number(step)][1]} step`);
    setText(content, trace[Number(step)]);
    emit(step);
  }
  for (const [value, label] of steps) {
    const button = el('button', { type: 'button', 'aria-pressed': String(value === step) }, label);
    button.addEventListener('click', () => { step = value; refresh(); });
    stepButtons.set(value, button); tools.append(button);
  }
  primaryButtons(options, id, scenario, value => { scenario = value; refresh(); });
  refresh(); return true;
}

function addCanSummary(output, scenario) {
  const frames = canFrames[scenario]; const findings = canFindings(frames);
  const box = el('div', { class: 'instrument-can-summary' });
  box.append(el('strong', {}, `${scenario === 'baseline' ? 'Baseline' : 'Synthetic anomaly'} · ${frames.length} frames · ${findings.length} findings`));
  const ul = el('ul', { class: 'demo-findings' });
  if (findings.length) for (const finding of findings) ul.append(el('li', {}, finding));
  else ul.append(el('li', {}, 'No configured rule violations in this baseline.'));
  const detail = el('details', { class: 'demo-frames' });
  detail.append(el('summary', {}, 'Inspect all replay findings'), ul);
  box.append(detail);
  output.append(box);
}

function roundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fill();
}
function drawFrame(ctx, id, state) {
  ctx.save(); ctx.clearRect(0, 0, 768, 432); ctx.fillStyle = '#0d1822'; ctx.fillRect(0, 0, 768, 432);
  ctx.fillStyle = '#1a2c39'; ctx.fillRect(20, 20, 728, 392);
  ctx.fillStyle = '#88d9d1'; ctx.font = '700 20px system-ui, sans-serif'; ctx.fillText(id === 'quality' ? 'POWER QUALITY · SYNTHETIC' : id === 'microgrid' ? 'MICROGRID DISPATCH · MODEL' : id === 'trailhead' ? 'TRAILHEAD CASE TRACE · FICTIONAL' : 'CAN DIAGNOSTICS · OFFLINE REPLAY', 40, 53);
  ctx.restore();
}
function drawQuality(ctx, state) {
  const d = qualityData[state.scenario] || qualityData.nominal;
  const modes = state.detail.split('+');
  const compare = modes.includes('compare');
  const cycles = modes.includes('zoom') ? 1 : 4;
  drawFrame(ctx, 'quality', state); ctx.save();
  ctx.fillStyle = '#dce9ed'; ctx.font = '700 28px system-ui'; ctx.fillText(`${d.rms} V RMS  ·  ${d.diagnosis}`, 42, 104);
  ctx.font = '16px system-ui'; ctx.fillStyle = '#aebfc7'; ctx.fillText(`Model peak ${d.peak.toFixed(1)} V · band 108–132 V · ${cycles === 1 ? 'one 60 Hz cycle' : 'four 60 Hz cycles'}`, 42, 132);
  const y0 = 272, amp = 86;
  for (const y of [174, y0, 370]) { ctx.strokeStyle = '#466171'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(50, y); ctx.lineTo(716, y); ctx.stroke(); }
  const trace = (rms, color, width, dash = []) => { ctx.strokeStyle = color; ctx.lineWidth = width; ctx.setLineDash(dash); ctx.beginPath();
    for (let i = 0; i <= 240; i++) { const x = 52 + i * 2.75; const y = y0 - Math.sin(i * Math.PI * cycles / 120) * amp * rms / 120; i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); } ctx.stroke(); ctx.setLineDash([]); };
  trace(d.rms, state.scenario === 'sag' ? '#63c8e5' : state.scenario === 'swell' ? '#ff966e' : '#73e0b7', 5);
  if (compare) trace(120, '#f6c674', 2.5, [8, 7]);
  ctx.font = '600 17px system-ui'; ctx.fillStyle = '#b7c8ce'; ctx.fillText('VOLTAGE', 54, 397); ctx.fillText('TIME →', 654, 397);
  if (compare) { ctx.fillStyle = '#f6c674'; ctx.fillText('— nominal reference · 120 V RMS', 350, 397); }
  ctx.restore();
}
function drawCan(ctx, state) {
  const scenario = canFrames[state.scenario] ? state.scenario : 'baseline'; const frames = canFrames[scenario]; const findings = canFindings(frames);
  const selected = Math.max(0, Math.min(frames.length - 1, Number(state.detail) || 0));
  drawFrame(ctx, 'can', state); ctx.save();
  const bad = findings.length > 0; ctx.fillStyle = bad ? '#ffd07a' : '#70e2b5'; ctx.font = '800 30px system-ui'; ctx.fillText(bad ? 'ANOMALY DETECTED' : 'BASELINE CLEAR', 42, 103);
  ctx.fillStyle = '#e3edf0'; ctx.font = '600 17px ui-monospace, Consolas, monospace'; ctx.fillText(`${frames.length} FRAMES · ${findings.length} RULE FINDINGS · SELECTED ${selected + 1}`, 42, 133);
  frames.forEach((frame, i) => { const y = 158 + i * 36; ctx.fillStyle = i === selected ? '#24536a' : '#142530'; roundedRect(ctx, 38, y, 690, 30, 4); ctx.fillStyle = i === selected ? '#7de2e6' : '#dce9ed'; ctx.font = `${i === selected ? '700' : '500'} 16px ui-monospace, Consolas, monospace`; ctx.fillText(`${String(frame.ms).padStart(3, ' ')} ms  ${frame.id}  ctr ${frame.counter}  ${frame.data}`, 52, y + 21); });
  const selectedFindings = findings.filter(f => f.startsWith(`Frame ${selected + 1}:`));
  ctx.fillStyle = selectedFindings.length ? '#ffb379' : '#90d9bd'; ctx.font = '600 15px system-ui'; ctx.fillText(selectedFindings.length ? selectedFindings[0] : 'Selected frame passes configured synthetic checks.', 42, 395);
  ctx.restore();
}
function drawMicrogrid(ctx, state) {
  const scenario = state.scenario === 'islanded' ? 'islanded' : 'grid-supported'; const index = Math.max(0, Math.min(7, Number(state.detail) || 0));
  const result = simulateMicrogrid(scenario === 'grid-supported'); const row = result.rows[index];
  drawFrame(ctx, 'microgrid', state); ctx.save();
  ctx.fillStyle = '#e2edf0'; ctx.font = '700 28px system-ui'; ctx.fillText(`${timeLabel(index)} · ${scenario === 'islanded' ? 'ISLANDED' : 'GRID AVAILABLE'}`, 42, 102);
  ctx.fillStyle = '#acbec6'; ctx.font = '16px system-ui'; ctx.fillText(`Interval ${index + 1} of 8 · supervisory model only · powers in kW`, 42, 130);
  const values = [['SOLAR', row.solar, '#f6c674'], ['BATTERY', row.battery, '#65d6b6'], ['GRID', row.grid, '#70c9ed'], ['LOAD', row.demand, '#f5a184']];
  values.forEach(([name, value, color], i) => { const y = 170 + i * 51; ctx.fillStyle = '#dce8eb'; ctx.font = '700 16px system-ui'; ctx.fillText(name, 46, y + 16); ctx.fillStyle = '#354a56'; roundedRect(ctx, 151, y, 436, 26, 5); ctx.fillStyle = color; roundedRect(ctx, 151, y, 436 * Math.max(0, Math.min(1, value / 8)), 26, 5); ctx.fillStyle = '#e3edf0'; ctx.font = '600 17px ui-monospace, Consolas, monospace'; ctx.fillText(`${value.toFixed(1)} kW`, 608, y + 19); });
  ctx.fillStyle = row.unserved > .01 ? '#ffb379' : '#a9c8c7'; ctx.font = '600 16px system-ui'; ctx.fillText(`Unserved ${row.unserved.toFixed(1)} kW · battery charge ${(row.charge * 100).toFixed(1)}%`, 46, 390);
  ctx.restore();
}
function drawTrailhead(ctx, state) {
  const policy = state.scenario !== 'escalation'; const step = Math.max(0, Math.min(2, Number(state.detail) || 0)); const names = ['INPUT', 'DECISION', 'OUTPUT'];
  const lines = policy
    ? [['Verified student · 30-day cooldown active', 'Discount policy applies; verification does not bypass the cooldown', 'Answer with the one-use-per-30-days rule and cite the policy']]
    : [['Customer reports a duplicate charge', 'Billing reviewer determines resolution', 'Route for structured human billing review']];
  drawFrame(ctx, 'trailhead', state); ctx.save();
  ctx.fillStyle = policy ? '#82dfbf' : '#ffc778'; ctx.font = '800 28px system-ui'; ctx.fillText(policy ? 'STUDENT DISCOUNT' : 'DUPLICATE CHARGE', 42, 106);
  ctx.fillStyle = '#e2edf0'; ctx.font = '700 17px system-ui'; ctx.fillText(`TRACE STEP ${step + 1}/3 · ${names[step]}`, 42, 147);
  ctx.fillStyle = '#304958'; roundedRect(ctx, 38, 171, 690, 147, 8);
  ctx.fillStyle = '#f0f4f4'; ctx.font = '600 23px system-ui'; wrapText(ctx, lines[0][step], 62, 221, 638, 34);
  ctx.fillStyle = '#aac0c8'; ctx.font = '15px system-ui'; ctx.fillText('Local fictional case evidence · no external API calls', 42, 375);
  ctx.restore();
}
function wrapText(ctx, text, x, y, maxWidth, lineHeight) {
  const words = text.split(/\s+/); let line = '', row = 0;
  for (const word of words) { const candidate = line ? `${line} ${word}` : word; if (line && ctx.measureText(candidate).width > maxWidth) { ctx.fillText(line, x, y + row++ * lineHeight); line = word; } else line = candidate; }
  if (line) ctx.fillText(line, x, y + row * lineHeight);
}

/** Draw a device screen in the viewer's normalized 768 x 432 display space. */
export function drawInstrumentDisplay(ctx, id, state) {
  if (!ctx || !['quality', 'can', 'microgrid', 'trailhead'].includes(id)) return false;
  const decoded = decode(id, state);
  if (id === 'quality') drawQuality(ctx, decoded);
  else if (id === 'can') drawCan(ctx, decoded);
  else if (id === 'microgrid') drawMicrogrid(ctx, decoded);
  else drawTrailhead(ctx, decoded);
  return true;
}
