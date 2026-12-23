import {studyKinds, studyModel} from './study-models.js';

// Time labels refer to the same samples used for the summaries. Dispatch
// and queue balances are end-of-interval readings, so their first tick is 1.
export const axes = {
  drift:      {axis:'Elapsed time', unit:'°C', stamp:'min', factor:10, focus:12},
  dispatch:   {axis:'Hour ending', unit:'kWh', stamp:'h', offset:1, focus:5},
  quality:    {axis:'Cycle index', unit:'V', stamp:'cycle', focus:9, stepped:true},
  startup:    {axis:'Elapsed time', unit:'%', stamp:'ms', factor:20, focus:10, target:90},
  telemetry:  {axis:'Sample index', unit:'ms', stamp:'sample', focus:8},
  throughput: {axis:'Minute ending', unit:'items', stamp:'min', offset:1, focus:15},
  service:    {axis:'Minute ending', unit:'requests', stamp:'min', offset:1, focus:19},
  supply:     {axis:'Hour of supply', unit:'kWh', stamp:'h', focus:5}
};
export const projectModels = {
  pico:'drift', utwind:'startup', quality:'quality', microgrid:'dispatch',
  aries:'throughput', safespool:'throughput', can:'telemetry', trailhead:'service', utek:'supply'
};
export function modelFor(visit, requested) {
  if (studyKinds.includes(requested)) return requested;
  return projectModels[visit.profile?.picks?.[0]] || 'drift';
}
export function tickValue(kind, index) {
  const axis = axes[kind];
  return index * (axis.factor ?? 1) + (axis.offset ?? 0);
}
export function sampleLabel(kind, index) {
  const {stamp} = axes[kind];
  const value = tickValue(kind, index);
  return ['cycle','sample'].includes(stamp) ? stamp + ' ' + value : value + ' ' + stamp;
}
export const reading = (kind, n) => Number(n.toFixed(2)) + (kind === 'startup' ? '' : ' ') + axes[kind].unit;

// Keep physical scales stable when the parameter changes. For a queue,
// compare at its current order of magnitude to keep small counts legible.
export function verticalScale(kind, seed, model) {
  const values = result => result.lines.flatMap(series => series.values);
  const visible = values(model);
  const counts = kind === 'service' || kind === 'throughput';
  const all = counts ? visible : [...visible,...values(studyModel(kind,seed,model.min)),...values(studyModel(kind,seed,model.max))];
  const lo = Math.min(...all), hi = Math.max(...all);
  const zero = ['startup','supply','dispatch','service','throughput'].includes(kind);
  const start = zero ? 0 : lo;
  const raw = Math.max(.1, (hi - start)/(kind==='drift' ? 5 : 4));
  const magnitude = 10**Math.floor(Math.log10(raw));
  const nice = [1,1.25,1.5,2,2.5,3,4,5,6,7.5,8,10].find(step=>step*magnitude>=raw-1e-9) * magnitude;
  const spacing = counts ? Math.ceil(nice) : nice;
  const low = Math.floor(start/spacing) * spacing;
  const high = Math.max(low + 4*spacing, Math.ceil(hi/spacing)*spacing);
  const ticks = Array.from({length:Math.round((high-low)/spacing)+1},(_,i)=>Number((low + i*spacing).toFixed(3)));
  return {low,high,ticks};
}

export function linePath(values, x, y, stepped) {
  return values.map((v,i) => {
    const px = x(i).toFixed(2), py = y(v).toFixed(2);
    if (i===0) return 'M'+px+' '+py;
    return stepped ? 'H'+px+'V'+py : 'L'+px+' '+py;
  }).join('');
}
