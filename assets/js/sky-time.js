const TORONTO_ZONE = 'America/Toronto';
const MORSE_UNIT = 0.3;
const BEACON_CYCLE_UNITS = 36;

function smoothstep(edge0, edge1, value) {
  const x = Math.max(0, Math.min(1, (value - edge0) / (edge1 - edge0)));
  return x * x * (3 - 2 * x);
}

function torontoParts(date) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: TORONTO_ZONE,
    year: 'numeric', month: 'numeric', day: 'numeric',
    hour: 'numeric', minute: 'numeric', second: 'numeric', hourCycle: 'h23',
  }).formatToParts(date);
  return Object.fromEntries(parts.filter(({ type }) => type !== 'literal').map(({ type, value }) => [type, Number(value)]));
}

/** Toronto clock and illustrative seasonal darkness level (0 day, 1 night). */
export function torontoSky(date = new Date()) {
  const { year, month, day, hour, minute, second } = torontoParts(date);
  const clock = new Intl.DateTimeFormat('en-US', {
    timeZone: TORONTO_ZONE, hour: 'numeric', minute: '2-digit', hourCycle: 'h12',
  }).format(date);

  const dayOfYear = Math.floor((Date.UTC(year, month - 1, day) - Date.UTC(year, 0, 1)) / 86400000) + 1;
  // Approximate Toronto daylight range: about 8.8 h in winter and 15.5 h in summer.
  const daylightHours = 12.15 + 3.35 * Math.cos((2 * Math.PI * (dayOfYear - 172)) / 365.2425);
  // Solar noon moves an hour on the civil clock when daylight saving starts.
  const hoursWest = (date.getUTCHours() - hour + 24) % 24;
  const solarNoon = (17 - hoursWest) * 60 + 20;
  const sunrise = solarNoon - daylightHours * 30;
  const sunset = solarNoon + daylightHours * 30;
  const localMinutes = hour * 60 + minute + second / 60;
  const daylight = smoothstep(sunrise - 45, sunrise + 45, localMinutes)
    * (1 - smoothstep(sunset - 45, sunset + 45, localMinutes));

  return { clock, darkness: 1 - daylight };
}

// MINA in International Morse: -- / .. / -. / .-; dots and intra-letter gaps are one unit.
const MINA_SEGMENTS = [
  [true, 3], [false, 1], [true, 3], [false, 3],
  [true, 1], [false, 1], [true, 1], [false, 3],
  [true, 3], [false, 1], [true, 1], [false, 3],
  [true, 1], [false, 1], [true, 3], [false, 7],
];

/** Whether the slow repeating MINA Morse beacon is lit at elapsed seconds. */
export function beaconOn(seconds) {
  if (!Number.isFinite(seconds)) return false;
  let positionUnits = ((((seconds % (BEACON_CYCLE_UNITS * MORSE_UNIT)) + (BEACON_CYCLE_UNITS * MORSE_UNIT))
    % (BEACON_CYCLE_UNITS * MORSE_UNIT)) / MORSE_UNIT);
  for (const [on, units] of MINA_SEGMENTS) {
    if (positionUnits < units - 1e-9) return on;
    positionUnits -= units;
  }
  return false;
}
