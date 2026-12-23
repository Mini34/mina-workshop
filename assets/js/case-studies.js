import './photo-viewer.js';
import { chargeFraction, tauSeconds } from './pico-model.js';
import { attachTracePlayer, playControl } from './trace-player.js';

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
  const width = 800, top = 14, bottom = 288, duration = Number(slider.max);
  const points = Array.from({ length: 161 }, (_, i) => {
    const t = (duration / 1000) * (i / 160);
    const x = width * i / 160;
    const y = bottom - chargeFraction(t) * (bottom - top);
    return `${i ? 'L' : 'M'}${x.toFixed(2)} ${y.toFixed(2)}`;
  });
  line.setAttribute('d', points.join(' '));
  function update() {
    const seconds = Number(slider.value) / 1000;
    const fraction = chargeFraction(seconds);
    const x = width * slider.valueAsNumber / duration;
    const y = bottom - fraction * (bottom - top);
    guide.setAttribute('d', `M${x} ${top}V${bottom} M0 ${y}H${width}`);
    dot.setAttribute('cx', x);
    dot.setAttribute('cy', y);
    percent.value = `${(fraction * 100).toFixed(1)}%`;
    timeReadout.value = `${seconds.toFixed(3)} s`;
    slider.setAttribute('aria-valuetext', `${seconds.toFixed(3)} seconds, ${(fraction * 100).toFixed(1)} percent in ideal model`);
    root.querySelector('.rc-chart').setAttribute('aria-label', `Ideal normalized RC charging response. At ${seconds.toFixed(3)} seconds, the model reaches ${(fraction * 100).toFixed(1)} percent. Time constant ${tauSeconds.toFixed(3)} seconds.`);
  }
  const play = playControl('charging curve');
  const restore = document.createElement('button');
  restore.type='button';
  restore.className='trace-cue';
  restore.textContent='1 τ · '+tauSeconds.toFixed(3)+' s';
  restore.setAttribute('aria-label',restore.textContent+', return to one time constant');
  const bar = document.createElement('div');
  bar.className='trace-controls';
  bar.append(play,restore);
  $('.rc-control',root).after(bar);
  const player = attachTracePlayer({input:slider, surface:line.ownerSVGElement, button:play,
    duration, render:update});
  restore.addEventListener('click',()=>{
    slider.value=String(Math.round(tauSeconds*1000));
    player.reset();
    update();
  });
  update();
}

initPico();
if ($('[data-wind-lab]')) import('./wind-replay.js');
