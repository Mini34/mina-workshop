import { converterCases } from './quality-ut-wind-data.js';
import { windSample, windPhases } from './quality-ut-wind-study.js';
import { attachTracePlayer, playControl } from './trace-player.js';
const $ = (selector, root = document) => root.querySelector(selector);

const text = (node,value) => {
  if (node.textContent !== value) node.textContent = value;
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
  const stageLabel = $('[data-wind-stage]',root);
  const badge = $('[data-k2-inline]',root);
  const measurement = $('[data-wind-value]',root);
  const timeLabel = $('#wind-time-readout');
  const diagram = {
    source:$('[data-diagram-vin]'), bus:$('[data-diagram-bus]'), k2:$('[data-k2-switch]'),
    verify:$('[data-node="verify"]'), load:$('[data-node="load"]'), status:$('[data-k2-status]')
  };
  let caseId = new URLSearchParams(location.search).get('wind') || 'nominal';
  if (!['low', 'nominal', 'high'].includes(caseId)) caseId = 'nominal';
  let signal = 'voltage';
  const plot = { left: 48, right: 790, top: 25, bottom: 277 };
  const xAt = ms => plot.left + ms / 18 * (plot.right - plot.left);
  const pathAtEvent = ms => `M${xAt(ms).toFixed(2)} ${plot.top}V${plot.bottom}`;

  const cueTime = () => Math.ceil((converterCases[caseId].events[5] ?? 18)*100 - 1e-8)*10;
  function caseEvent(caseKey, eventIndex) {
    const time = converterCases[caseKey].events[eventIndex];
    return time === null ? '' : pathAtEvent(time);
  }
  function getCurrentValue(state) {
    if (signal === 'voltage') return state.voltage;
    return state.inductor;
  }
  const play = playControl('converter startup');
  const cue = document.createElement('button');
  cue.type='button';
  cue.className='trace-cue';
  const controls = document.createElement('div');
  controls.className='trace-controls';
  controls.append(play,cue);
  $('.wind-legend',root).after(controls);
  let drawn;
  function draw(_value,playing=false) {
    const data = converterCases[caseId];
    const ms = Number(time.value) / 1000;
    const sample = windSample({ caseId, time: ms });
    const current = signal === 'current';
    const bins = signal === 'voltage' ? data.view.signals.out : data.view.signals.ind;
    const range = signal === 'voltage' ? [0, 72] : [-35, 55];
    const yValue = value => plot.bottom - (value - range[0]) / (range[1] - range[0]) * (plot.bottom - plot.top);
    // The archive and axes change only when switching voltage or case.
    if (drawn!==caseId+signal) {
      drawn=caseId+signal;
      cue.textContent=data.events[5]===null ? 'End · 18 ms' : 'K2 · '+(cueTime()/1000).toFixed(2)+' ms';
      $('[data-wind-vin]',root).textContent = data.vin;
      diagram.source.textContent = data.vin+' V';
      trace.setAttribute('d', bins.map(([mean], index) => `${index ? 'L' : 'M'}${(plot.left + (index + .5) / bins.length * (plot.right - plot.left)).toFixed(2)} ${yValue(mean).toFixed(2)}`).join(' '));
      k1.setAttribute('d', caseEvent(caseId, 3));
      k2.setAttribute('d', caseEvent(caseId, 5));
      $('.legend-k2', root).parentElement.hidden = data.events[5] === null;
      $('.wind-plot', root).setAttribute('aria-label', `${current ? 'Archived inductor current' : 'Archived converter output voltage'} at ${data.vin} volt input`);
      const yLabels = current ? ['55', '32.5', '10', '−12.5', '−35'] : ['72', '54', '36', '18', '0'];
      $('.wind-grid g', root).querySelectorAll('text').forEach((label, index) => {
        if (index < 5) label.textContent = yLabels[index];
      });
      $('.wind-grid g text:last-child', root).textContent = current ? 'A' : 'V';
      $('.wind-legend > span:first-child', root).lastChild.textContent = current ? 'Inductor current' : 'Output voltage';
      $('#wind-plot-title').textContent = current ? 'Archived converter inductor current' : 'Archived converter output voltage';
      document.querySelectorAll('[data-wind-link]').forEach(link => {
        const destination = new URL(`workbench.html?demo=story&wind=${caseId}#bench-utwind`, location.href);
        link.href = window.portfolioURL ? window.portfolioURL(destination.href) : destination.href;
      });
    }
    const x = xAt(ms);
    cursor.setAttribute('d', `M${x} ${plot.top}V${plot.bottom}`);
    marker.setAttribute('cx', x);
    marker.setAttribute('cy', yValue(getCurrentValue(sample)));
    const valueLabel = signal === 'voltage' ? `${sample.voltage.toFixed(1)} V` : `${sample.inductor.toFixed(1)} A`;
    const phase = data.events[5] === null && sample.phase >= 4
      ? 'Above the load qualification band' : windPhases[sample.phase];
    const connection = sample.k2 ? 'K2 connected' : 'K2 open';
    measurement.value = valueLabel;
    text(stageLabel,phase);
    text(badge,connection);
    timeLabel.value = ms.toFixed(2)+' ms';
    const summary = ms.toFixed(2)+' milliseconds, '+phase+', '+valueLabel+', '+connection;
    time.setAttribute('aria-valuetext',summary);
    text(stageStatus, sample.k2 ? 'K2 closed · load connected' : 'K2 open · load isolated');
    if (!playing) {
      text(statusLive, data.vin+' volt source. '+summary+'.');
      text($('#wind-plot-desc'), 'Archived LTspice '+(current?'current':'voltage')+' trace. '+summary+'.');
    }
    text(diagram.status,sample.k2 ? 'K2 connected after the voltage check' : 'K2 open · load remains isolated');
    diagram.k2.classList.toggle('is-closed',sample.k2);
    diagram.verify.classList.toggle('active',sample.phase >= 4);
    diagram.load.classList.toggle('active',sample.k2);
    text(diagram.bus,sample.voltage.toFixed(1)+' V');
  }
  const player = attachTracePlayer({input:time, surface:trace.ownerSVGElement, button:play,
    render:draw, duration:6600,
    valueAt:ratio=>Math.round((ratio*800-plot.left)/(plot.right-plot.left)*1800)*10});
  cue.addEventListener('click',()=>{
    // First representable reading at or after the recorded event.
    time.value=String(cueTime());
    player.reset();
    draw();
  });
  root.querySelectorAll('input[name="wind-case"]').forEach(input => {
    input.checked = input.value === caseId;
    input.addEventListener('change', () => { player.stop(); caseId = input.value; draw(); });
  });
  root.querySelectorAll('input[name="wind-signal"]').forEach(input => input.addEventListener('change', () => { player.stop(); signal = input.value; draw(); }));
  const initialTimeParam = new URLSearchParams(location.search).get('time');
  const initialTime = Number(initialTimeParam);
  if (initialTimeParam !== null && Number.isFinite(initialTime) && initialTime >= 0 && initialTime <= 18) time.value = String(Math.round(initialTime * 1000));
  player.reset();
  draw();
}
initWind();
