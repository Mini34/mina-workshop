// Local-only application preparation. No posting text or employer ID leaves this machine.
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { briefs, focusKeys, profiles } from '../assets/js/visitor-profiles.js';

const signals = {
  'converter-startup': ['power electronics','converter','inverter','ltspice','rectifier','wind turbine','soft start','precharge','buck boost'],
  'backup-power': ['microgrid','grid resilience','dispatch','power supply','energy storage','battery','solar','backup power','outage'],
  'power-quality': ['power quality','voltage sag','harmonic','power distribution','rms','waveform'],
  calibration: ['calibration','oscilloscope','test equipment','instrumentation','measurements','sensor','pcb','firmware','microcontroller','embedded'],
  'sensor-data': ['can bus','canbus','telemetry','anomaly detection','automotive','sensor data','vehicle network'],
  'intake-design': ['robotics','robot','rapid prototyping','3d printing','actuator','chassis'],
  'cable-handling': ['cable','reel','solidworks','cad','mechanical design','manufacturing','machinery'],
  'support-api': ['api','backend','automation','python','fastapi','database','software development','unit test'],
  'data-centre': ['data centre','data center','consulting','cost analysis','emissions','feasibility','net zero'],
};

export function applicationLink(text, override = '') {
  const words = text.toLowerCase().replace(/[^a-z0-9]+/g,' ');
  const ranked = Object.entries(signals).map(([id, terms]) => {
    const score = terms.reduce((sum, term) => sum + ((' '+words+' ').includes(' '+term+' ') ? term.split(' ').length : 0), 0);
    return {id,score};
  }).sort((a,b) => b.score-a.score);
  if (override && !Object.hasOwn(signals, override)) throw new Error('Choose a listed topic.');
  const brief = override || (ranked[0].score ? ranked[0].id : '');
  const url = new URL('https://minasoliman.ca/projects.html');
  if (brief) {
    const focus = focusKeys.find(id => profiles[id].label === briefs[brief].label);
    url.searchParams.set('focus',focus);
    url.searchParams.set('brief',brief);
  }
  return url.href;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [, , arg, value] = process.argv;
  if (!arg || arg === '--help') {
    console.log('node tools/application-link.mjs <posting.txt>   or   --topic <topic>\n'+Object.keys(signals).join(', '));
  } else {
    const manual = arg === '--topic';
    if (manual && !value) throw new Error('Use --help for the list of topics.');
    console.log(applicationLink(manual ? '' : readFileSync(arg,'utf8'), manual ? value : ''));
  }
}
