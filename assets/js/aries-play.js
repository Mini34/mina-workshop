// Positions in the reconstructed robot's local glTF axes. +Z is the intake.
// The receiving basket and scoring motion are an illustrative practice drill.
export const duration = 6.6;
export const ballRadius = .082;
export const goal = { z: -.68, y: .91, radius: .213, depth: .30 };
export const release = 3.23;
export const score = 4.86;
const startZ = .28, readyZ = .66, shotZ = .42;
const feedZ = readyZ + .321;
const ease = t => t*t*(3-2*t);
const mix = (a,b,t) => a+(b-a)*t;
const phase = (t,a,b) => Math.max(0,Math.min(1,(t-a)/(b-a)));

// Each roller centre comes from the GLB. The ball climbs the exposed side
// of the belt, at one roller radius plus one ball radius from the shaft.
const offset = .038 + ballRadius;
const slope = Math.atan2(.204-.058, .651-.456);
const contactAngle = Math.acos((feedZ-readyZ-.204)/offset);
export const feedPosition={z:feedZ,y:.456-offset*Math.sin(contactAngle)};
const first = [.204,.456], second = [.058,.651];
const releaseZ = shotZ + second[0] + offset*Math.cos(slope);
const releaseY = second[1] + offset*Math.sin(slope);
const drop = goal.y - releaseY;
// Match the direction and speed of the belt where the ball leaves it.
const rise = (releaseZ-goal.z)/Math.tan(slope)-drop;
const beltLength = Math.hypot(first[0]-second[0],second[1]-first[1]);
const exitSpeed = (releaseZ-goal.z)/((score-release)*Math.sin(slope));
const transfer = 1.91;
const beltRate = exitSpeed*(release-transfer)/beltLength;
const acceleration = (beltRate-1)/13;
const entrySpeed = (1-acceleration)*beltLength/(release-transfer);
const entryRate = entrySpeed*(transfer-1.36)/(offset*(slope+contactAngle));
const pocketY = goal.y-goal.depth+ballRadius;
const sink = goal.y-pocketY;
// Solve for contact with the bottom of the net on the same parabola.
const velocity = rise-drop;
const afterRim = (Math.sqrt(velocity*velocity+4*rise*sink)-velocity)/(2*rise);
export const impact = score + (score-release)*afterRim;
const incomingZ = (goal.z-releaseZ)*afterRim;

export function playAt(seconds) {
  const t = Math.max(0,Math.min(duration,seconds));
  const approach = ease(phase(t,0,1.36));
  const back = ease(phase(t,1.96,3.18));
  const robot = mix(startZ,readyZ,approach) + (shotZ-readyZ)*back;
  const lower = phase(t,1.36,transfer);
  const u = phase(t,transfer,release);
  const belt = mix(u,Math.pow(u,14),acceleration);
  const angle = mix(-contactAngle,slope,ease(lower)+entryRate*lower*lower*(lower-1));
  const travel = offset*(angle+contactAngle) + belt*beltLength;
  let z = robot + mix(first[0],second[0],belt) + offset*Math.cos(angle);
  let y = mix(first[1],second[1],belt) + offset*Math.sin(angle);
  let stretch = 0, sway = 0;
  if (t < 1.36) z = feedZ;
  if (t >= release) {
    // Slow-motion ballistic flight, with constant horizontal velocity and
    // uniform gravity until the first point of contact with the net pocket.
    const u = (t-release)/(score-release);
    z = mix(releaseZ,goal.z,u);
    y = mix(releaseY,goal.y,u) + rise*u*(1-u);
  }
  if (t > score && t < impact) sway=(z-goal.z)*ease(phase(t,score,impact));
  if (t >= impact) {
    const elapsed = t-impact;
    const contactSpeed=(velocity+2*rise*afterRim)/(score-release);
    stretch = Math.sin(12*elapsed)*Math.exp(-4.1*elapsed)*contactSpeed/12;
    const damping = (3.4+1/(impact-score))/7;
    sway = incomingZ*Math.exp(-3.4*elapsed)*(Math.cos(7*elapsed)+damping*Math.sin(7*elapsed));
    y = pocketY-stretch;
    z = goal.z+sway;
  }
  const stage = t<1.36 ? 'Approach' : t<2.76 ? 'Intake' : t<release ? 'Release' :
    t<score ? 'In flight' : 'Scored';
  return {
    t, robot, y, z, stretch, sway, stage,
    wheel:(robot-startZ)/.098,
    roller:-(travel/.038 + 2.1*approach + 2.8*ease(phase(t,release,release+.62))),
    spin: -travel/ballRadius - 7.6*(phase(t,release,impact)) - 1.4*ease(phase(t,impact,impact+.5)),
    pullBack:ease(phase(t,1.55,3.76)),
    light:ease(phase(t,score-.04,score+.14))
  };
}
