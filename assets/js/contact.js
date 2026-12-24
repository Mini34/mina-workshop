import { startupPreview } from './trace-previews.js';

// The 20 V startup from the converter study, drawn across the page.
const points = startupPreview.map((volts, i) =>
  (i ? 'L' : 'M') + (1200*i/(startupPreview.length-1)).toFixed(1) + ' ' + (190-180*volts/64).toFixed(1));
document.querySelector('.contact-line').setAttribute('d', points.join(''));
