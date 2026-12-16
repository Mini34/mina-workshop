import { attachTracePlayer } from './trace-player.js';
import { mountInvestigations } from './investigations.js';

// Table 3 of the extended essay. Each row pairs nominal capacitance (µF)
// with the mean experimental time constant (s) from three discharges.
export const measurements = [
  [.068, .004578], [.1, .00723], [.22, .01658], [.33, .0233], [.47, .034],
  [1, .066], [2.2, .1758], [3.3, .2161], [4.7, .3364], [6.8, .4631],
  [10, .7381], [22, 1.672], [33, 2.459], [47, 3.459], [68, 4.87],
  [100, 7.40], [220, 16.7], [330, 21], [470, 30], [680, 48], [1000, 70],
];

export function discharge(index) {
  const [cap, measured] = measurements[index];
  const ideal = 67200 * cap * 1e-6;
  // Four ideal time constants fill the horizontal axis. Voltage is normalized
  // to the initial voltage so the reader can compare components of any size.
  function path(tau) {
    const segments = [];
    for (let i = 0; i <= 112; i++) {
      const t = ideal * i / 28;
      const y = 189 - 176 * Math.exp(-t / tau);
      segments.push((i ? 'L' : 'M') + (45 + i * 4) + ' ' + y.toFixed(2));
    }
    return segments.join('');
  }
  return { cap, measured, ideal, model: path(ideal), fit: path(measured),
    markerX: 45 + 112 * measured / ideal };
}

function mount() {
  const byId = id => document.getElementById(id);
  const control = byId('capacitance');
  const time = t => t < 1 ? +(t * 1000).toPrecision(4) + ' ms' : +t.toPrecision(4) + ' s';
  const update = () => {
    const { cap, measured, ideal, model, fit, markerX } = discharge(control.valueAsNumber);
    byId('cap-value').textContent = cap + ' µF';
    control.setAttribute('aria-valuetext', cap + ' microfarads, measured ' + time(measured) + ', ideal ' + time(ideal));
    byId('tau-measured').textContent = time(measured);
    byId('tau-ideal').textContent = time(ideal);
    byId('fitted').setAttribute('d', fit);
    byId('ideal').setAttribute('d', model);
    byId('envelope').setAttribute('d', fit + 'V189H45Z');
    byId('marker').setAttribute('transform', 'translate(' + markerX + ',124.25)');
    byId('plot-desc').textContent = 'At ' + cap + ' µF the measured time constant is ' +
      time(measured) + '. The ideal time constant is ' + time(ideal) + '.';
    const unit = 4 * ideal < 1 ? 'ms' : 's';
    for (let i = 1; i <= 4; i++) {
      const tick = +(i * ideal * (unit === 'ms' ? 1000 : 1)).toPrecision(3);
      byId('t' + i).textContent = tick + (i === 4 ? ' ' + unit : '');
    }
  };
  const button = byId('rc-play');
  button.dataset.subject = 'RC comparisons';
  button.hidden = false;
  attachTracePlayer({ input: control, surface: byId('fitted').ownerSVGElement, scrub: false, button, render: update });
  update();
  control.closest('.cap-control').hidden = false;
  mountInvestigations();
}
if (typeof document !== 'undefined') mount();
