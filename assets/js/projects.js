export const projects = {
  aries: {
    title: 'Aries',
    category: 'FIRST Tech Challenge · Team 18444 · 2025–26 DECODE',
    summary: 'A compact ball-handling robot designed by our team to collect and carry up to three game balls.',
    html: `
      <h3>Collect. Carry. Keep moving.</h3>
      <p>Our team built Aries to collect and carry up to three game balls. Two rollers laced with rubber bands pull each ball up an aluminum ramp.</p>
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
      <h3>Design decisions</h3>
      <p>Our sponsor, Seebe Inc., waterjet-cut the aluminum sides for our chassis. We added flexible TPU bumpers after the plates took damage in matches. The bumpers also guide incoming balls toward the intake.</p>
      <p>The intake wheels kept catching in the holes in the game balls. We widened the wheels and thinned the walls of the spokes to about 2 mm so they could flex around a ball.</p>
      <p>Before the portfolio deadline, we brought the CAD and design notes together to show how Aries changed through the season. The photos and captions here document that team build.</p>
    `
  },
  pico: {
    title: 'Pico 2 W EE Lab Tool',
    category: 'Embedded instrumentation · Hardware prototype · 2026',
    summary: 'A bench tool combining electrical measurements, guided experiments, and visible measurement limits.',
    html: `
      <h3>Measure real circuits and show what the readings mean</h3>
      <p>I built a Raspberry Pi Pico 2 W tool that brings together an INA219 current and voltage sensor, ADC capture, an OLED, and a Wi-Fi dashboard. Five modes cover Power/Energy, RC Analyzer, Diode Analyzer, internal MCU Temperature, and Guided Source Test.</p>
      <figure>
        <button type="button" data-photo="assets/img/pico-2w-physical-annotated.webp"><img src="assets/img/pico-2w-physical-annotated.webp" alt="Annotated photograph of the Pico 2 W prototype, with callouts for the controller, INA219 sensor, OLED, 1000 microfarad capacitor, manual switch, and close-ups of the capacitor and load resistor." width="2048" height="1152"></button>
        <figcaption>Physical prototype with component callouts and original close-ups. Callout leaders identify components; they do not show electrical connections.</figcaption>
      </figure>
      <h3>What the measurements support</h3>
      <p>The integrated prototype was verified on hardware. Documented RC time constants are 1.076–1.079 s, with calibrated voltage and independently checked shunt current. Recorded examples include a 1.404 W load and capacitance estimates of 1076–1079 µF; these are documented measurements, not new tests for this page.</p>
      <p>The latest Source Test guard and replacement OLED driver still need device rechecks. Fault monitoring reports conditions but does not disconnect power. Next I would recheck those changes on hardware, then investigate automated electronic-load stepping.</p>
      <div class="project-actions"><a href="https://github.com/Mini34/pico-2w-power-transient-analyzer">View source and documentation</a></div>
    `
  },
  microgrid: {
    title: 'Microgrid Controller Sim',
    category: 'Power systems · Supervisory simulation · 2026',
    summary: 'An inspectable dispatch model for solar, battery, grid import, and unserved load.',
    html: `
      <h3>Make every dispatch decision visible</h3>
      <p>I built a supervisory simulation that serves load from solar, charges the battery from surplus, discharges within battery limits, and caps grid imports. When available supply cannot meet demand, it reports unserved load instead of hiding an impossible energy balance.</p>
      <div id="microgrid-demo"></div>
      <h3>How I checked it</h3>
      <p>The model has a unittest suite and inspectable dispatch decisions, including explicit energy-balance error and unserved-load reporting. The simulation surfaces why a decision was made so its behavior can be reviewed.</p>
      <p>This is supervisory simulation only. It does not model voltage dynamics, reactive power, protection, thermal behavior, or communications delay, and it is not a deployed controller.</p>
      <div class="project-actions"><a href="https://github.com/Mini34/microgrid-controller-sim">View source and documentation</a></div>
    `
  },
  quality: {
    title: 'Power Quality Lab',
    category: 'Electrical measurements · Waveform simulation · 2026',
    summary: 'A reproducible waveform analysis simulation that classifies synthetic electrical conditions.',
    html: `
      <h3>Turn sampled waveforms into reproducible evidence</h3>
      <p>I built a simulation that preserves simultaneous voltage and current samples, interpolates positive-going zero crossings to estimate frequency, and classifies conditions against explicit thresholds.</p>
      <div id="waveform-demo"></div>
      <h3>What is validated</h3>
      <p>Deterministic synthetic waveforms, visible classification thresholds, and a public unittest suite support repeatable reports of electrical measurements and each scenario’s classified condition.</p>
      <p>This is a simulation. ADC quantization, isolation, harmonics, calibration drift, and electrical safety are not modeled. A hardware extension would need isolated sensing and calibration in a safe, low-voltage test setup.</p>
      <div class="project-actions"><a href="https://github.com/Mini34/power-quality-lab">View source and documentation</a></div>
    `
  },
  can: {
    title: 'CAN Bus Anomaly Lab',
    category: 'Embedded networks · Defensive monitoring · 2026',
    summary: 'A defensive simulator that compares synthetic traffic with inspectable rules and a benign baseline.',
    html: `
      <h3>Explain unusual traffic through inspectable rules</h3>
      <p>I built a defensive traffic simulator and rule engine for identifiers, message timing, payload ranges, and rolling counters. It validates frames first, then reports the rule that a synthetic observation violates and the value that triggered the finding.</p>
      <h3>Baseline and limits</h3>
      <p>Synthetic benign and anomalous traffic exercise the rules; a public unittest suite checks the findings. The demo distinguishes a benign baseline from synthetic anomalies without transmitting or modifying frames.</p>
      <p>There is no physical CAN connection. Static rules can miss slow or context-dependent behavior and need system-specific calibration. A hardware extension would require an isolated development bus and recorded benign traffic within strict safety boundaries.</p>
      <div class="project-actions"><a href="https://github.com/Mini34/can-bus-anomaly-lab">View source and documentation</a></div>
    `
  },
  trailhead: {
    title: 'Trailhead Support API',
    category: 'Backend systems · Fictional support cases',
    summary: 'How can a support assistant explain a policy without promising a refund it cannot issue?',
    html: `
      <h3>Keep the decision in the service</h3>
      <p>I used FastAPI to separate the conversation from the rules for policy lookup, calculations and escalation. An answer points to a policy source. A billing dispute goes to a person for review.</p>
      <figure><button type="button" data-photo="assets/img/case-trailhead-policy.webp"><img src="assets/img/case-trailhead-policy.webp" alt="Example policy answer with its supporting source"></button><figcaption>A fictional support request and its source.</figcaption></figure>
      <h3>What the demo checks</h3>
      <p>Automated tests mock the language model and check the service responses. The demo is read-only. It uses an email address as a stand-in for authentication and cannot issue a refund or cancel an account.</p>
      <div class="project-actions"><a href="https://github.com/Mini34/trailhead-claude-support-api">View source and documentation</a></div>
    `
  }
};
