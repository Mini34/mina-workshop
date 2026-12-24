// Public interest links carry only portfolio topics, never guest names or job text.
const profile = (label, summary, ...picks) => ({label, summary, picks});
export const profiles = {
  power: profile('Power systems & energy', 'When should a converter connect its load? I tested that decision at three input voltages in LTspice.', 'utwind', 'microgrid', 'quality'),
  hardware: profile('Electronics & embedded systems', 'How do I check a measurement? I calibrated my Pico at five voltages and checked current independently across a shunt.', 'pico', 'can', 'aries'),
  robotics: profile('Robotics & mechanical design', 'Our intake kept snagging on the game balls. See how we changed the rollers and made room for three balls.', 'aries', 'safespool', 'pico'),
  software: profile('Software & automation', 'Follow a support request through my API, then see how I tested anomaly detection and power dispatch.', 'trailhead', 'can', 'microgrid'),
  consulting: profile('Engineering consulting', 'How would you power a 100 MW data centre? Our team compared cost, backup and emissions for a site in Ontario.', 'utek', 'microgrid', 'quality'),
  buildings: profile('Buildings', 'See how a voltage sag affects the waveform, then explore backup power and measurement.', 'quality', 'microgrid', 'pico'),
  infrastructure: profile('Infrastructure', 'How much demand can a battery cover during an outage? Try the dispatch model and inspect the supply options.', 'microgrid', 'utek', 'quality'),
  operations: profile('Operations', 'I checked a prototype against independent readings. Our robotics team changed its intake after match testing.', 'pico', 'aries', 'microgrid'),
  'technical-sales': profile('Technical sales', 'Try a measurement, explore a supply proposal and see how system limits change the result.', 'pico', 'utek', 'microgrid'),
  policy: profile('Energy policy', 'Compare supply options, emissions and the limits of battery backup.', 'utek', 'microgrid', 'quality')
};
export const focusKeys = ['power','hardware','robotics','software','consulting'];
const routes = {pico:'pico.html',utwind:'ut-wind.html',safespool:'#safespool-evidence',utek:'#utek-evidence'};
export function projectURL(id) { return routes[id] ?? '#project-' + id; }

// A more specific application can open on a decision within the same field.
export const briefs = {
  'converter-startup': profile(profiles.power.label, 'I compared three converter startups. At 68 V the output stayed above the qualification band and the load remained isolated.', 'utwind','pico','quality'),
  'backup-power': profile(profiles.power.label, 'When solar output falls, how much load goes unserved? Try the battery limit in my dispatch simulation.', 'microgrid','quality','utek'),
  'power-quality': profile(profiles.power.label, 'I used an RMS window to measure voltage sags. Try a one-cycle window and compare it with the reference.', 'quality','utwind','microgrid'),
  calibration: profile(profiles.hardware.label, 'I checked my instrument at five voltage points and compared its current reading with an independent shunt measurement.', 'pico','quality','utwind'),
  'sensor-data': profile(profiles.hardware.label, 'Can a sensor reading look reasonable in isolation and still be wrong? Explore the recorded CAN scenarios.', 'can','pico','trailhead'),
  'intake-design': profiles.robotics,
  'cable-handling': profile(profiles.robotics.label, 'We checked a cable clip against the traverse carriage in CAD. Explore the proposed path from one reel to the other.', 'safespool','aries','pico'),
  'support-api': profiles.software,
  'data-centre': profiles.consulting,
};
// A private employer page can set the project order for the rest of its tab.
// It keeps project names and the way back, never the employer or the posting.
const visitKey = 'employer-visit';
export function keepVisit(visit) {
  try {
    if (visit) sessionStorage.setItem(visitKey,JSON.stringify(visit));
    else sessionStorage.removeItem(visitKey);
  } catch { /* The page still works when storage is blocked. */ }
}
function keptVisit() {
  try {
    const visit = JSON.parse(sessionStorage.getItem(visitKey));
    return Array.isArray(visit?.picks) && visit.picks.length === 3 && visit.picks.every(id => typeof id === 'string') ? visit : null;
  } catch { return null; }
}
export function getVisit(search = location.search) {
  const params = new URLSearchParams(search);
  const value = params.get('focus');
  const focus = Object.hasOwn(profiles, value) ? value : '';
  const id = params.get('brief');
  const brief = Object.hasOwn(briefs,id) && briefs[id].label === profiles[focus]?.label ? id : '';
  const chosen = briefs[brief] ?? profiles[focus] ?? null, kept = chosen && keptVisit();
  return {focus, brief, profile: kept?.focus === focus ? {...chosen, picks:kept.picks} : chosen};
}
export function setFocus(key, reload = true) {
  const url = new URL(location.href);
  url.searchParams.delete('brief');
  url.searchParams.delete('model');
  if (Object.hasOwn(profiles, key)) url.searchParams.set('focus', key);
  else url.searchParams.delete('focus');
  if (reload) {
    url.hash = '';
    location.assign(url.href);
  } else {
    history.replaceState(history.state, '', url);
    document.dispatchEvent(new Event('portfolio:focus'));
  }
}
export function tourOrder(stops, selected) {
  return [...new Set([...(selected?.picks ?? []), ...stops])].filter(id => stops.includes(id));
}
