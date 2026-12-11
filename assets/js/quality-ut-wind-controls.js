import {
  converterCases, drawWindTrace, initialWindState, windCaseLabels, windPhases,
  windSample, windStageTime,
} from './quality-ut-wind-study.js';

export function mountWindControls(container, onState) {
  const make = (tag, className, text) => {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (text) element.textContent = text;
    return element;
  };
  const group = (label, className = 'demo-options') => {
    const element = make('div', className);
    element.setAttribute('role', 'group');
    element.setAttribute('aria-label', label);
    return element;
  };
  const actionButton = (parent, label, action, accessibleLabel) => {
    const button = make('button', '', label);
    button.type = 'button';
    button.dataset.windAction = action;
    if (accessibleLabel) button.setAttribute('aria-label', accessibleLabel);
    button.addEventListener('click', () => activate(action));
    parent.append(button);
    return button;
  };

  const panel = make('section', 'studio-demo wind-study');
  panel.setAttribute('aria-label', 'Converter startup replay');
  const cases = group('Converter input case', 'demo-options wind-cases');
  const caseButtons = Object.fromEntries(Object.entries(converterCases).map(([id, data]) => [
    id, actionButton(cases, data.vin + ' V', 'case:' + id, data.vin + ' V · ' + windCaseLabels[id]),
  ]));
  const caseTitle = make('strong');
  const runLabel = make('p', 'wind-case-label');
  runLabel.append(caseTitle, make('span', '', 'LTspice replay'));

  const traces = group('Scope trace');
  const signalButtons = {
    voltage: actionButton(traces, 'Voltage', 'signal:voltage'),
    current: actionButton(traces, 'Current', 'signal:current'),
  };
  const graph = make('canvas', 'wind-graph');
  graph.width = 720;
  graph.height = 272;
  graph.setAttribute('role', 'img');
  const ctx = graph.getContext('2d');
  ctx?.scale(2, 2);
  const graphLabel = make('p', 'wind-graph-label');

  const timeline = make('label', 'wind-timeline');
  const timeDisplay = make('output');
  const scrubber = make('input');
  scrubber.type = 'range';
  scrubber.min = '0';
  scrubber.max = '18';
  scrubber.step = '.001';
  scrubber.setAttribute('aria-label', 'Startup time in milliseconds');
  timeline.append(make('span', '', 'Startup time'), timeDisplay, scrubber);
  const stages = group('Jump to startup stage', 'demo-options wind-steps');
  const stepLabels = {
    precharge: 'Precharge', bypass: 'K1 bypass', 'soft-start': 'Soft start', load: 'K2 load check',
  };
  for (const [key, label] of Object.entries(stepLabels)) actionButton(stages, label, 'step:' + key);
  const transport = group('Replay controls');
  const play = actionButton(transport, 'Replay', 'play', 'Replay startup');
  const playback = make('div', 'wind-playback');
  playback.append(timeline, transport);

  const reading = make('div', 'wind-reading');
  const phaseTitle = make('strong');
  phaseTitle.setAttribute('role', 'status');
  const voltages = make('p', 'wind-readout');
  const contacts = make('p', 'wind-contacts');
  const takeaway = make('p', 'wind-takeaway');
  reading.append(phaseTitle, voltages, contacts);
  panel.append(cases, runLabel, reading, playback, stages, traces, graph, graphLabel, takeaway);
  container.replaceChildren(panel);

  const state = { ...initialWindState };
  const replayLength = 6400;
  let animation = 0;
  let playing = false;

  function update() {
    const sample = windSample(state);
    const { data, voltage, inductor, phase, k1, k2 } = sample;
    const caseLabel = data.vin + ' V · ' + windCaseLabels[state.caseId];
    for (const [id, button] of Object.entries(caseButtons)) button.setAttribute('aria-pressed', String(state.caseId === id));
    for (const [id, button] of Object.entries(signalButtons)) button.setAttribute('aria-pressed', String(state.signal === id));
    caseTitle.textContent = caseLabel;
    const stamp = state.time.toFixed(2) + ' ms';
    timeDisplay.textContent = stamp;
    scrubber.value = String(state.time);
    scrubber.setAttribute('aria-valuetext', stamp);
    const phaseName = windPhases[phase];
    if (phaseTitle.textContent !== phaseName) phaseTitle.textContent = phaseName;
    voltages.textContent = voltage.toFixed(1) + ' V output · ' + inductor.toFixed(1) + ' A inductor';
    contacts.textContent = 'K1 ' + (k1 ? 'bypassing' : 'open') + ' · K2 ' + (k2 ? 'load connected' : 'load isolated');
    if (data.events[5] === null) {
      takeaway.textContent = 'K2 stays open through 18 ms. The output averages ' + data.metrics.final.toFixed(1) + ' V at the end, above the load qualification band.';
    } else if (phase === 3) {
      takeaway.textContent = 'K1 peaks at ' + data.metrics.surge.toFixed(1) + ' A in the first 20 µs after bypass.';
    } else {
      takeaway.textContent = 'The simulation connects the load at ' + data.events[5].toFixed(2) + ' ms, after the output qualifies.';
    }
    const legend = state.signal === 'voltage' ? 'Output voltage · 60 V target' : 'Blue: inductor · Amber: K1 contact';
    graphLabel.textContent = legend;
    graph.setAttribute('aria-label', legend + ' for ' + caseLabel + ', with the cursor at ' + stamp);
    if (ctx) {
      ctx.fillStyle = '#142735';
      ctx.fillRect(0, 0, 360, 136);
      drawWindTrace(ctx, state, { x: 0, y: 0, width: 360, height: 136 });
    }
    onState({ ...state });
  }

  function stop() {
    cancelAnimationFrame(animation);
    animation = 0;
    playing = false;
    play.textContent = 'Replay';
    play.setAttribute('aria-label', 'Replay startup');
  }

  function replay() {
    playing = true;
    play.textContent = 'Pause';
    play.setAttribute('aria-label', 'Pause startup replay');
    state.time = 0;
    update();
    const start = performance.now();
    let previous = start;
    const end = converterCases[state.caseId].view.b;
    const tick = now => {
      const progress = Math.min(1, (now - start) / replayLength);
      if (now - previous >= 42 || progress === 1) {
        state.time = progress * end;
        update();
        previous = now;
      }
      if (progress === 1) stop();
      else animation = requestAnimationFrame(tick);
    };
    animation = requestAnimationFrame(tick);
  }

  function activate(action) {
    if (action === 'play') {
      if (playing) stop();
      else replay();
      return;
    }
    const [kind, value] = action?.split(':') ?? [];
    if (kind === 'case' && converterCases[value]) {
      stop();
      state.caseId = value;
    } else if (kind === 'step' && stepLabels[value]) {
      stop();
      state.time = windStageTime(state.caseId, value);
    } else if (kind === 'signal' && signalButtons[value]) {
      state.signal = value;
    } else if (action === 'scope') {
      state.signal = state.signal === 'voltage' ? 'current' : 'voltage';
    } else {
      return;
    }
    update();
  }

  scrubber.addEventListener('input', () => {
    stop();
    state.time = Number(scrubber.value);
    update();
  });
  update();
  return { activate, stop };
}
