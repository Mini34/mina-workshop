import './photo-viewer.js';
import { chargeFraction, tauSeconds } from './pico-model.js';
import { converterCases } from './quality-ut-wind-data.js';
import { windSample, windPhases } from './quality-ut-wind-study.js';

const $ = (selector, root = document) => root.querySelector(selector);

function initPico() {
  const root = $('[data-rc-model]');
  if (!root) return;
  const slider = $('#charge-time', root);
  const line = $('#rc-curve', root);
  const guide = $('#rc-guide', root);
  const dot = $('#rc-dot', root);
  const percent = $('#charge-percent', root);
  const timeReadout = $('#charge-time-readout', root);
  const width = 800, height = 310, top = 14, bottom = 288;
  const points = Array.from({ length: 161 }, (_, i) => {
    const t = 5.38 * i / 160;
    const x = width * i / 160;
    const y = bottom - chargeFraction(t) * (bottom - top);
    return `${i ? 'L' : 'M'}${x.toFixed(2)} ${y.toFixed(2)}`;
  });
  line.setAttribute('d', points.join(' '));
  function update() {
    const seconds = Number(slider.value) / 1000;
    const fraction = chargeFraction(seconds);
    const x = width * seconds / 5.38;
    const y = bottom - fraction * (bottom - top);
    guide.setAttribute('d', `M${x} ${top}V${bottom} M0 ${y}H${width}`);
    dot.setAttribute('cx', x);
    dot.setAttribute('cy', y);
    percent.value = `${(fraction * 100).toFixed(1)}%`;
    timeReadout.value = `${seconds.toFixed(3)} s`;
    slider.setAttribute('aria-valuetext', `${seconds.toFixed(3)} seconds, ${(fraction * 100).toFixed(1)} percent in ideal model`);
    root.querySelector('.rc-chart').setAttribute('aria-label', `Ideal normalized RC charging response. At ${seconds.toFixed(3)} seconds, the model reaches ${(fraction * 100).toFixed(1)} percent. Time constant ${tauSeconds.toFixed(3)} seconds.`);
  }
  slider.addEventListener('input', update);
  update();
}

const labels = { low: '20', nominal: '65', high: '68' };
const stageName = (id, time) => {
  const { events } = converterCases[id];
  const phase = events.findLastIndex(event => event !== null && time >= event);
  return windPhases[Math.max(0, phase)];
};

function initWind() {
  const root = $('[data-wind-lab]');
  if (!root) return;
  const time = $('#wind-time');
  const trace = $('[data-wind-trace]', root);
  const k1 = $('[data-wind-k1]', root);
  const k2 = $('[data-wind-k2]', root);
  const cursor = $('[data-wind-cursor]', root);
  const marker = $('[data-wind-marker]', root);
  const stageStatus = $('#wind-stage');
  const statusLive = $('#wind-switch-status');
  let caseId = new URLSearchParams(location.search).get('wind') || 'nominal';
  if (!['low', 'nominal', 'high'].includes(caseId)) caseId = 'nominal';
  let signal = 'voltage';
  const plot = { left: 48, right: 790, top: 25, bottom: 277 };
  const xAt = ms => plot.left + ms / 18 * (plot.right - plot.left);
  const pathAtEvent = ms => `M${xAt(ms).toFixed(2)} ${plot.top}V${plot.bottom}`;

  function caseEvent(caseKey, eventIndex) {
    const time = converterCases[caseKey].events[eventIndex];
    return time === null ? '' : pathAtEvent(time);
  }
  function getCurrentValue(state) {
    if (signal === 'voltage') return state.voltage;
    return state.inductor;
  }
  function draw() {
    const data = converterCases[caseId];
    const ms = Number(time.value) / 1000;
    const sample = windSample({ caseId, time: ms });
    const bins = signal === 'voltage' ? data.view.signals.out : data.view.signals.ind;
    const range = signal === 'voltage' ? [0, 72] : [-35, 55];
    const yValue = value => plot.bottom - (value - range[0]) / (range[1] - range[0]) * (plot.bottom - plot.top);
    trace.setAttribute('d', bins.map(([mean], index) => `${index ? 'L' : 'M'}${(plot.left + (index + .5) / bins.length * (plot.right - plot.left)).toFixed(2)} ${yValue(mean).toFixed(2)}`).join(' '));
    k1.setAttribute('d', caseEvent(caseId, 3));
    k2.setAttribute('d', caseEvent(caseId, 5));
    const x = xAt(ms);
    cursor.setAttribute('d', `M${x} ${plot.top}V${plot.bottom}`);
    marker.setAttribute('cx', x);
    marker.setAttribute('cy', yValue(getCurrentValue(sample)));
    const valueLabel = signal === 'voltage' ? `${sample.voltage.toFixed(1)} V` : `${sample.inductor.toFixed(1)} A`;
    $('[data-wind-value]', root).value = valueLabel;
    $('[data-wind-vin]', root).textContent = labels[caseId];
    $('[data-wind-stage]', root).textContent = data.events[5] === null && sample.phase >= 4 ? 'Above the load qualification band' : stageName(caseId, ms);
    $('[data-k2-inline]', root).textContent = sample.k2 ? 'K2 connected' : 'K2 open';
    $('#wind-time-readout').value = `${ms.toFixed(2)} ms`;
    time.setAttribute('aria-valuetext', `${ms.toFixed(2)} milliseconds, ${stageName(caseId, ms)}, K2 ${sample.k2 ? 'connected' : 'open'}`);
    stageStatus.textContent = sample.k2 ? 'K2 closed · load connected' : 'K2 open · load isolated';
    statusLive.textContent = `${labels[caseId]} volt source. ${stageName(caseId, ms)}. Output ${valueLabel}. K2 ${sample.k2 ? 'connected' : 'open'}, load ${sample.k2 ? 'connected' : 'isolated'}.`;
    $('[data-k2-status]').textContent = sample.k2 ? 'K2 connected after the voltage check' : 'K2 open · load remains isolated';
    $('[data-k2-switch]').classList.toggle('is-closed', sample.k2);
    $('[data-node="verify"]').classList.toggle('active', sample.phase >= 4);
    $('[data-node="load"]').classList.toggle('active', sample.k2);
    $('[data-diagram-vin]').textContent = `${data.vin} V`;
    $('[data-diagram-bus]').textContent = `${sample.voltage.toFixed(1)} V`;
    $('.legend-k2', root).parentElement.hidden = data.events[5] === null;
    const current = signal === 'current';
    $('.wind-plot', root).setAttribute('aria-label', `${current ? 'Archived inductor current' : 'Archived converter output voltage'} at ${data.vin} volt input`);
    const yLabels = current ? ['55', '32.5', '10', '−12.5', '−35'] : ['72', '54', '36', '18', '0'];
    $('.wind-grid g', root).querySelectorAll('text').forEach((label, index) => {
      if (index < 5) label.textContent = yLabels[index];
    });
    $('.wind-grid g text:last-child', root).textContent = current ? 'A' : 'V';
    $('.wind-legend > span:first-child', root).lastChild.textContent = current ? 'Inductor current' : 'Output voltage';
    $('#wind-plot-title').textContent = current ? 'Archived converter inductor current' : 'Archived converter output voltage';
    $('#wind-plot-desc').textContent = `Archived LTspice ${current ? 'current' : 'voltage'} trace for the ${data.vin} volt input case. The marker is at ${ms.toFixed(2)} milliseconds. K2 is ${sample.k2 ? 'closed and the load is connected' : 'open and the load is isolated'}.`;
    document.querySelectorAll('[data-wind-link]').forEach(link => {
      const destination = new URL(`workbench.html?demo=story&wind=${caseId}#bench-utwind`, location.href);
      link.href = window.portfolioURL ? window.portfolioURL(destination.href) : destination.href;
    });
  }
  root.querySelectorAll('input[name="wind-case"]').forEach(input => {
    input.checked = input.value === caseId;
    input.addEventListener('change', () => { caseId = input.value; draw(); });
  });
  root.querySelectorAll('input[name="wind-signal"]').forEach(input => input.addEventListener('change', () => { signal = input.value; draw(); }));
  time.addEventListener('input', draw);
  const initialTimeParam = new URLSearchParams(location.search).get('time');
  const initialTime = Number(initialTimeParam);
  if (initialTimeParam !== null && Number.isFinite(initialTime) && initialTime >= 0 && initialTime <= 18) time.value = String(Math.round(initialTime * 1000));
  draw();
}

initPico();
initWind();
