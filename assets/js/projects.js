export const projects = {
  aries: {
    title: 'Aries',
    category: 'FIRST Tech Challenge · Team 18444 · 2025–26 DECODE',
    summary: 'A compact ball-handling robot designed by our team to collect and carry up to three game balls.',
    html: `
      <h3>My part</h3>
      <p>I worked on the mechanical side of the ball funnel and did the project documentation and reporting. The rest of this page covers what we built as a team.</p>
      <h3>Inside the intake</h3>
      <p>Two rollers laced with rubber bands pull each ball up an aluminum ramp. With three balls inside, the space between the rollers and the rest of the mechanism gets tight.</p>
      <div class="evidence-grid">
        <figure>
          <button type="button" data-photo="assets/img/aries/aries.jpg"><img src="assets/img/aries/aries.jpg" alt="Aries with its red 18444 number plate fitted; openings in the aluminum sides expose the drive wheels and wiring." width="474" height="577"></button>
          <figcaption>Aries with the red 18444 number plate fitted. Openings in the aluminum sides expose the drive wheels and wiring.</figcaption>
        </figure>
        <figure>
          <button type="button" data-photo="assets/img/aries/aries-front.jpg"><img src="assets/img/aries/aries-front.jpg" alt="Front view of Aries at a competition, showing rubber bands laced between the green intake rollers." width="1200" height="1600"></button>
          <figcaption>Front view at competition, showing the rubber bands laced between the green intake rollers.</figcaption>
        </figure>
        <figure>
          <button type="button" data-photo="assets/img/aries/chassis.jpg"><img src="assets/img/aries/chassis.jpg" alt="Waterjet-cut aluminum chassis plates before the wheels and bumpers were installed." width="548" height="731"></button>
          <figcaption>Waterjet-cut aluminum chassis plates before the wheels and flexible TPU bumpers went on.</figcaption>
        </figure>
        <figure>
          <button type="button" data-photo="assets/img/aries/midtake.jpg"><img src="assets/img/aries/midtake.jpg" alt="Elastic bands stretched between printed rollers carry balls up the ramp; the team called this section the midtake." width="381" height="270"></button>
          <figcaption>Elastic bands between printed rollers carry balls up the ramp. We called this section the midtake.</figcaption>
        </figure>
        <figure>
          <button type="button" data-photo="assets/img/aries/capacity.jpg"><img src="assets/img/aries/capacity.jpg" alt="Top view of the team CAD model, with three purple game balls showing the close fit around the mechanisms." width="305" height="292"></button>
          <figcaption>Top view from our CAD model. Three game balls show how tightly the mechanisms fit around them.</figcaption>
        </figure>
      </div>
      <h3>What changed after matches</h3>
      <p>Our sponsor, Seebe Inc., waterjet-cut the aluminum sides for our chassis. We added flexible TPU bumpers after the plates took damage in matches. The bumpers also guide incoming balls toward the intake.</p>
      <p>The intake wheels kept catching in the holes in the game balls. We widened the wheels and thinned the walls of the spokes to about 2 mm so they could flex around a ball.</p>
    `
  },
  pico: {
    title: 'Pico 2 W Bench Tool',
    category: 'Embedded instrumentation · Hardware prototype · 2026',
    summary: 'I wanted to measure power and watch a capacitor charge with the same instrument.',
    html: `
      <h3>Five modes on one board</h3>
      <p>I built a Raspberry Pi Pico 2 W tool that brings together an INA219 current and voltage sensor, ADC capture, an OLED, and a Wi-Fi dashboard. Five modes cover Power/Energy, RC Analyzer, Diode Analyzer, internal MCU Temperature, and Guided Source Test.</p>
      <figure>
        <button type="button" data-photo="assets/img/pico-2w-physical-annotated.webp"><img src="assets/img/pico-2w-physical-annotated.webp" alt="Annotated photograph of the Pico 2 W prototype, with callouts for the controller, INA219 sensor, OLED, 1000 microfarad capacitor, manual switch, and close-ups of the capacitor and load resistor." width="2048" height="1152"></button>
        <figcaption>Physical prototype with component callouts and original close-ups. Callout leaders identify components; they do not show electrical connections.</figcaption>
      </figure>
      <h3>Calibration and bench results</h3>
      <p>I calibrated voltage at five points and checked the current across the shunt independently. The prototype measured a 1.404 W load. In RC mode, time constants of 1.076–1.079 s gave capacitance estimates of 1076–1079 µF.</p>
      <p>I still need to test the updated Source Test guard and replacement OLED driver on the device. The monitor reports faults and leaves power connected.</p>
      <div class="project-actions"><a href="https://github.com/Mini34/pico-2w-power-transient-analyzer">View source and documentation</a></div>
    `
  },
  microgrid: {
    title: 'Microgrid Controller',
    category: 'Power systems · Supervisory simulation · 2026',
    summary: 'How much demand can a microgrid serve when the grid goes down?',
    html: `
      <h3>Where the power comes from</h3>
      <p>My simulation uses solar power first and stores any surplus in the battery. When demand exceeds solar output, grid imports and battery discharge cover the shortfall up to their respective limits. It records any remaining shortfall as unserved load.</p>
      <div id="microgrid-demo"></div>
      <h3>How I checked it</h3>
      <p>The project includes unit tests for the dispatch logic. In the demo, you can check the energy balance by comparing demand with the solar, battery, grid and unserved columns for each interval.</p>
      <p>The simulation covers dispatch decisions only. Voltage dynamics, reactive power, protection, thermal behaviour and communication delays are outside its scope.</p>
      <div class="project-actions"><a href="https://github.com/Mini34/microgrid-controller-sim">View source and documentation</a></div>
    `
  },
  quality: {
    title: 'Power Quality Lab',
    category: 'Electrical measurements · Waveform simulation · 2026',
    summary: 'What changes in an AC waveform when the voltage drops but the frequency stays at 60 Hz?',
    html: `
      <h3>Reading the waveform</h3>
      <p>I built a simulation that preserves simultaneous voltage and current samples, interpolates positive-going zero crossings to estimate frequency, and classifies conditions against explicit thresholds.</p>
      <div id="waveform-demo"></div>
      <h3>Testing the thresholds</h3>
      <p>I use the same synthetic signals in each test run so I can check how a change in the thresholds affects the result. The source includes the unit tests.</p>
      <p>This is a simulation. ADC quantization, isolation, harmonics, calibration drift, and electrical safety are not modeled. A hardware extension would need isolated sensing and calibration in a safe, low-voltage test setup.</p>
      <div class="project-actions"><a href="https://github.com/Mini34/power-quality-lab">View source and documentation</a></div>
    `
  },
  can: {
    title: 'CAN Bus Anomaly Lab',
    category: 'Embedded networks · Defensive monitoring · 2026',
    summary: 'When a simulated CAN message gets flagged, I want to see which value triggered the alert.',
    html: `
      <h3>Checking each frame</h3>
      <p>My simulator checks the frame format, then compares its identifier, timing, payload and rolling counter against a set of rules. Each alert includes the value that fell outside the rule.</p>
      <h3>Where the rules fall short</h3>
      <p>I tested the rules against synthetic traffic with and without anomalies. The simulator runs offline and has no connection to a vehicle.</p>
      <p>A value can drift slowly or be unusual only in a particular context. Fixed thresholds can miss both cases. I would need representative traffic from the system to calibrate the rules.</p>
      <div class="project-actions"><a href="https://github.com/Mini34/can-bus-anomaly-lab">View source and documentation</a></div>
    `
  },
  trailhead: {
    title: 'Trailhead Support API',
    category: 'Backend systems · Fictional support cases',
    summary: 'How can a support assistant explain a policy without promising a refund it cannot issue?',
    html: `
      <h3>Who decides a refund?</h3>
      <p>I used FastAPI to separate the conversation from the rules for policy lookup, calculations and escalation. An answer points to a policy source. A billing dispute goes to a person for review.</p>
      <figure><button type="button" data-photo="assets/img/case-trailhead-policy.webp"><img src="assets/img/case-trailhead-policy.webp" alt="Example policy answer with its supporting source"></button><figcaption>A fictional support request and its source.</figcaption></figure>
      <h3>What the demo checks</h3>
      <p>Automated tests mock the language model and check the service responses. The demo is read-only. It uses an email address as a stand-in for authentication and cannot issue a refund or cancel an account.</p>
      <div class="project-actions"><a href="https://github.com/Mini34/trailhead-claude-support-api">View source and documentation</a></div>
    `
  }
};
