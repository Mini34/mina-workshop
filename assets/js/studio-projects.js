// Exhibit metadata for the locally authored Mina Workshop Studio.
export const projects = {
  aries: {
    title: 'Aries', label: 'Aries', category: 'Robotics & mechanical',
    discipline: 'FTC Team 18444 · competition robot',
    description: 'My team built this competition robot to collect and carry game balls. This reconstruction shows the green intake rollers and waterjet-cut aluminum chassis. I worked on the mechanical side of the ball funnel and did the documentation and reporting.',
    evidence: 'View robot photos and design notes', href: '#project-aries',
    image: 'assets/img/aries/aries-front.jpg', alt: 'The actual Aries robot at a competition, showing its green intake rollers',
  },
  pico: {
    title: 'Pico 2 W Bench Tool', label: 'Pico 2 W', category: 'Electronics',
    discipline: 'Embedded instrumentation · physical prototype',
    description: 'I built a Pico 2 W bench tool for repeatable RC transient capture and calibrated DC checks. The case study shows the physical prototype and recorded measurements.',
    evidence: 'View prototype photos and measurements', href: '#project-pico',
    image: 'assets/img/case-pico-rc.webp', alt: 'Documented Pico 2 W RC transient evidence',
  },
  microgrid: {
    title: 'Microgrid Controller', label: 'Microgrid', category: 'Power & systems',
    discipline: 'Power systems · supervisory simulation',
    description: 'I built a supervisory model that balances solar, battery output, and capped grid imports. The outage scenario shows how much demand the model can serve from solar and storage.',
    evidence: 'Open the documented simulation', href: '#project-microgrid',
    image: 'assets/img/case-microgrid-dispatch.webp', alt: 'Microgrid simulation showing source dispatch during an outage',
  },
  quality: {
    title: 'Power Quality Lab', label: 'Power quality', category: 'Power & systems',
    discipline: 'Electrical measurements · waveform simulation',
    description: 'I built a waveform lab that estimates RMS voltage and frequency and flags sags or swells. The scope compares synthetic 60 Hz traces against a 120 V reference.',
    evidence: 'Open the waveform lab and validation', href: '#project-quality',
    image: 'assets/img/case-quality-traces.webp', alt: 'Synthetic nominal and sag voltage waveforms',
  },
  can: {
    title: 'CAN Bus Anomaly Lab', label: 'CAN diagnostics', category: 'Electronics',
    discipline: 'Defensive diagnostics · synthetic recorded traffic',
    description: 'I built a defensive rules engine for identifiers, timing, payloads, and rolling counters. Replay a synthetic baseline or compare it with a trace that triggers the rules.',
    evidence: 'Open the defensive diagnostics case study', href: '#project-can',
    image: 'assets/img/case-can-findings.webp', alt: 'Documented findings from a synthetic CAN frame replay',
  },
  safespool: {
    title: 'SafeSpool', label: 'SafeSpool', category: 'Robotics & mechanical',
    discipline: 'Mechanical concept · guarded winding cell',
    description: 'The SafeSpool CAD concept shows how payoff and take-up reels, a traverse carriage, and perimeter guarding fit together in a preliminary layout.',
    evidence: 'View the SafeSpool CAD concept', href: '#safespool-evidence',
    image: 'assets/img/safespool.webp', alt: 'SafeSpool guarded winding cell concept',
  },
  utek: {
    title: 'UTEK Consulting', label: 'UTEK · 3rd place', category: 'Power & systems',
    discipline: 'Third place · 2026 consulting competition',
    description: 'My team compared grid supply, on-site generation, and emergency backup for a hypothetical 100 MW data centre in Sault Ste. Marie. We modelled costs and emissions for the competition case.',
    evidence: 'Read the UTEK case notes', href: '#utek-evidence',
  },
  trailhead: {
    title: 'Trailhead Support API', label: 'Trailhead API', category: 'Software',
    discipline: 'Software demo · policy and escalation paths',
    description: 'I built a support API demo that answers from policy and routes billing cases for human review. The desk replays documented fictional examples locally.',
    evidence: 'Open the policy and escalation case study', href: '#project-trailhead',
    image: 'assets/img/case-trailhead-policy.webp', alt: 'Documented Trailhead policy answer with source evidence',
  },
};
