import { converterCases } from './quality-ut-wind-data.js';

export const windCaseLabels = { low: 'Low wind', nominal: 'Nominal', high: 'Upper input' };
export const windPhases = [
  'Source rises', 'Gate drivers wake up', 'Resistor precharge', 'K1 bypasses the resistor',
  'Soft start and voltage check', 'K2 connects the load',
];
export const initialWindState = { caseId: 'nominal', signal: 'voltage', time: windStageTime('nominal', 'precharge') };

export function windSample({ caseId, time }) {
  const data = converterCases[caseId];
  const { a, b, n, gates, signals } = data.view;
  const index = Math.min(n - 1, Math.max(0, Math.floor(n * (time - a) / (b - a))));
  const phase = Math.max(0, data.events.findLastIndex(event => event !== null && time >= event));
  const earlyDrive = [[0, 0, 0, 0], [0, 1, 1, 0], [1, 0, 0, 1], [1, 0, 0, 1]];
  return {
    data, phase, gates: phase < 4 ? earlyDrive[phase] : gates.map(row => row[index]),
    voltage: signals.out[index][0], inductor: signals.ind[index][0],
    k1: phase >= 3, k2: phase >= 5,
  };
}

export function windStageTime(caseId, stage) {
  const { events, metrics, view } = converterCases[caseId];
  if (stage === 'precharge') return (events[2] + events[3]) / 2;
  if (stage === 'bypass') return Math.min(metrics.surgeTime, (events[3] + events[4]) / 2);
  if (stage === 'soft-start') return (events[4] + (events[5] ?? events[4] + 1.2)) / 2;
  return events[5] === null ? view.b : events[5] + .55;
}

const traceColors = { out: '#71e0bd', ind: '#83cfff', contact: '#ffc475' };

export function drawWindTrace(ctx, state, box) {
  const { x, y, width, height } = box;
  const { data } = windSample(state);
  const { a, b, signals } = data.view;
  const left = x + 35;
  const right = x + width - 9;
  const top = y + 7;
  const bottom = y + height - 25;
  const voltage = state.signal === 'voltage';
  const [min, max] = voltage ? [0, 72] : [-35, 55];
  const xAt = time => left + (time - a) / (b - a) * (right - left);
  const yAt = value => bottom - (value - min) / (max - min) * (bottom - top);
  ctx.save();
  ctx.fillStyle = '#cedee3';
  ctx.strokeStyle = '#385260';
  ctx.lineWidth = 1;
  ctx.font = '600 13px system-ui';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  for (const value of voltage ? [0, 20, 40, 60] : [-30, 0, 25, 50]) {
    const py = yAt(value);
    ctx.beginPath();
    ctx.moveTo(left, py);
    ctx.lineTo(right, py);
    ctx.stroke();
    ctx.fillText(String(value), left - 7, py);
  }
  ctx.textAlign = 'center';
  for (const ms of [0, 6, 12, 18]) {
    const px = xAt(ms);
    ctx.beginPath();
    ctx.moveTo(px, top);
    ctx.lineTo(px, bottom);
    ctx.stroke();
    ctx.fillText(ms === 18 ? '18 ms' : String(ms), ms === 18 ? px - 12 : px, bottom + 14);
  }

  const guide = (px, color) => {
    ctx.strokeStyle = color;
    ctx.setLineDash([4, 5]);
    ctx.beginPath();
    ctx.moveTo(px, top);
    ctx.lineTo(px, bottom);
    ctx.stroke();
  };
  guide(xAt(data.events[3]), '#d9a85fa0');
  if (data.events[5] !== null) guide(xAt(data.events[5]), '#85e0c68c');
  if (voltage) {
    ctx.strokeStyle = '#b1d9c39c';
    ctx.beginPath();
    ctx.moveTo(left, yAt(60));
    ctx.lineTo(right, yAt(60));
    ctx.stroke();
  }
  ctx.setLineDash([]);
  for (const key of voltage ? ['out'] : ['contact', 'ind']) {
    const bins = signals[key];
    const binX = index => left + (right - left) * (index + .5) / bins.length;
    ctx.globalAlpha = .40;
    ctx.strokeStyle = traceColors[key];
    ctx.beginPath();
    for (const [index, [, low, high]] of bins.entries()) {
      const px = binX(index);
      ctx.moveTo(px, yAt(low));
      ctx.lineTo(px, yAt(high));
    }
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(binX(0), yAt(bins[0][0]));
    for (let i = 1; i < bins.length; i++) ctx.lineTo(binX(i), yAt(bins[i][0]));
    ctx.stroke();
    ctx.lineWidth = 1;
  }
  const cursor = xAt(state.time);
  ctx.strokeStyle = '#f6f7e9';
  ctx.beginPath();
  ctx.moveTo(cursor, top);
  ctx.lineTo(cursor, bottom);
  ctx.stroke();
  ctx.restore();
}

export function drawWindScope(ctx, state) {
  const { data, phase, voltage, inductor, k1, k2 } = windSample(state);
  ctx.fillStyle = '#142735';
  ctx.fillRect(0, 0, 768, 384);
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#97cec7';
  ctx.font = '700 21px system-ui';
  ctx.fillText('UT WIND  /  CONVERTER', 28, 37);
  ctx.textAlign = 'right';
  ctx.fillText(data.vin + ' V · ' + windCaseLabels[state.caseId], 740, 37);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#f2f7f4';
  ctx.font = '700 42px system-ui';
  const value = state.signal === 'voltage' ? voltage.toFixed(1) + ' V' : inductor.toFixed(1) + ' A';
  ctx.fillText(value, 27, 86);
  ctx.font = '600 21px system-ui';
  ctx.fillStyle = '#bed0d6';
  ctx.fillText(windPhases[phase], 28, 114);
  ctx.textAlign = 'right';
  ctx.fillText(state.time.toFixed(2) + ' ms', 740, 86);
  ctx.fillStyle = '#ffc475';
  ctx.fillText(state.signal === 'voltage' ? 'Output voltage · 60 V target' : 'Blue I(L) · Amber I(K1)', 740, 114);
  drawWindTrace(ctx, state, { x: 25, y: 136, width: 718, height: 202 });
  ctx.textAlign = 'left';
  ctx.font = '650 19px system-ui';
  ctx.fillStyle = k1 ? '#83e2ba' : '#edbf84';
  ctx.fillText('K1 ' + (k1 ? 'BYPASS' : 'OPEN'), 28, 365);
  ctx.fillStyle = k2 ? '#83e2ba' : '#edbf84';
  ctx.fillText('K2 ' + (k2 ? 'CONNECTED' : 'OPEN'), 227, 365);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#b0c2c8';
  ctx.fillText('LTSPICE REPLAY', 739, 365);
}

export { converterCases };
