import { chargeFraction, tauSeconds } from './pico-model.js';

// Small, tested samples of the 20 and 68 V LTspice runs. Keep the full archive on
// the case-study page, where each individual bin can be inspected.
export const startupPreview = [
  0,1.4,3,4.4,5.7,6.9,8,9,9.9,10.8,11.5,12.3,12.9,13.5,14,14.5,15,15.4,15.8,
  16.1,16.5,16.8,17,17.3,17.5,17.7,17.9,23.2,39.2,50.3,59.1,60,
  ...Array(11).fill(60.1),60,...Array(14).fill(60.1),60,60.1,60.1
];

export const upperPreview = [0,4.7,10.1,14.9,19.3,23.4,27.1,30.5,33.6,36.5,39.1,41.6,43.8,45.8,47.6,49.3,50.9,52.3,53.6,54.8,55.9,56.9,57.9,58.7,59.5,60.2,60.8,...Array(34).fill(61.1)];

export function previewPath(kind) {
  const volts = kind==='high' ? upperPreview : startupPreview;
  const y = i => kind === 'pico' ? chargeFraction(i*tauSeconds/12) : volts[i]/60;
  return Array.from({length:61},(_,i) => (i?'L':'M')+(i+2)+' '+(27-23*y(i)).toFixed(2)).join('');
}

if (typeof document !== 'undefined') {
  for (const link of document.querySelectorAll('a[data-curve]')) {
    const ns = 'http://www.w3.org/2000/svg';
    const icon = document.createElementNS(ns,'svg');
    icon.setAttribute('viewBox','0 0 66 31');
    icon.setAttribute('aria-hidden','true');
    const path = document.createElementNS(ns,'path');
    path.setAttribute('d',previewPath(link.dataset.curve));
    path.setAttribute('pathLength',1);
    icon.append(path);
    link.prepend(icon);
  }
}
