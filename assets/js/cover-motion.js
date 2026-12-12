// The text and camera follow scroll position. The moving parts respond to
// how fast the page actually moves, including touch, keys and the guided tour.
const turn = Math.PI * 2;
const rotorStep = .86 * Math.PI / 21;
const reelStep = .84 / (2 * 6);
const reelTravel = 5.7;

export function coverMotion() {
  const state = { boost: 0, rotor: 0, reelTurns: 0, sweep: 0 };
  let previous, speed = 0;
  function reset(fraction) {
    previous = fraction;
    if (fraction !== undefined) state.reelTurns = reelTravel * fraction;
    speed = state.boost = 0;
  }

  function advance(fraction, screens, dt) {
    // Measure in viewport heights per second. An exponential average smooths
    // discrete wheel notches without accumulating spin while the tab is away.
    const distance = Math.abs(fraction - (previous ?? fraction)) * screens;
    const target = reelTravel * fraction;
    if (previous === undefined) state.reelTurns = target;
    previous = fraction;
    if (dt <= 0) return state;
    speed += (distance / dt - speed) * (1 - Math.exp(-dt / .24));
    speed = Math.min(speed, 6);
    state.boost = 1 - Math.exp(-.62 * speed);

    // Limit each step to less than half a blade or spoke spacing. Otherwise
    // rotating parts can appear to reverse on a slower display.
    const angle = Math.min(rotorStep, (.42 + 6.3 * state.boost) * dt);
    state.rotor = (state.rotor + angle) % turn;
    state.sweep = (state.sweep + (1.46 + 8.4 * state.boost) * dt) % turn;

    // A damped follower gives the reel a signed velocity proportional to
    // scrolling speed. All the cable paid out on the way down must rewind.
    const limit = Math.min(reelStep, 2.85 * dt);
    const step = (target - state.reelTurns) * (1 - Math.exp(-dt / .19));
    state.reelTurns += Math.max(-limit, Math.min(limit, step));
    return state;
  }
  return { advance, reset, state };
}
