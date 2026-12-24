import { tauSeconds } from './pico-model.js';

// The sculpture is an illustration. These figures describe the linked
// experiment, simulation or study, never a reading from the canvas.
export const stories = {
  stack: {
    key:'pico', note:'project-pico',
    project:['Instrumentation', 'Pico 2 W', 'Bench Tool', 'I built a five-mode instrument to measure power and capture the instant a capacitor starts charging.'],
    result:['Bench measurement', tauSeconds.toFixed(3), 's', 'In one test, that’s how long the capacitor took to reach 63% of its final voltage.'],
  },
  flux: {
    key:'safespool', note:'safespool-evidence',
    project:['Mechanical design', 'SafeSpool', '', 'Our team designed a guarded machine to transfer cable between two reels. We checked the fit of the moving parts in CAD.'],
    result:['Cable path', 'Take-up reel', '', 'The guide slides from side to side to lay each turn beside the last. Follow the cable through our concept model.'],
  },
  bloom: {
    key:'utwind', note:'utwind-evidence',
    project:['Power electronics', 'UT Wind', 'Converter', 'On the converter team, I studied when a wind turbine’s power converter can connect its load.'],
    result:['LTspice simulation', '60', 'V', 'The converter reaches its target with a 20 V input. At 68 V, the load stays disconnected.'],
  },
};

export const duration = 6000;
export function smooth(lo, hi, value) {
  const x=Math.max(0,Math.min(1,(value-lo)/(hi-lo)));
  return x*x*(3-2*x);
}

export function composition(p) {
  const first=smooth(.035,.235,p);
  const second=smooth(.375,.565,p);
  const end=smooth(.72,.905,p);
  return {
    title:1-smooth(.01,.145,p),
    project:smooth(.125,.215,p)*(1-smooth(.365,.46,p)),
    result:smooth(.49,.575,p)*(1-smooth(.70,.79,p)),
    finish:smooth(.805,.94,p),
    // The study starts beside the introduction, then swaps sides for its result.
    side:1-2*second+end,
    framed:first-end,
    // An exploded view, a turn, then the camera passes into the room.
    travel: .32*first+.36*second+.32*end,
    zoom:end
  };
}
