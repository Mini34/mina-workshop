export const studyKinds = ['drift','dispatch','quality','startup','telemetry','throughput','service','supply'];

const round = (n, digits = 2) => Number(n.toFixed(digits));
const seq = (n, fn) => Array.from({length:n}, (_, i) => round(fn(i), 4));
const line = (name, values) => ({name, values});
const metric = (label, value) => ({label, value});
function random(seed) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function studyModel(kind, seed = 0, setting) {
  if (!studyKinds.includes(kind)) throw new RangeError('Unknown study kind');
  const rand = random(seed);
  const bounds = {
    drift:[0, 2, 0.1, 0.8], dispatch:[0, 24, 1, 12],
    quality:[0, 40, 1, 20], startup:[10, 100, 5, 40],
    telemetry:[0, 40, 1, 15], throughput:[2, 16, 1, 9],
    service:[2, 16, 1, 8], supply:[0, 100, 5, 50]
  }[kind];
  const [min,max,step,initial] = bounds;
  const raw = Number.isFinite(setting) ? setting : initial;
  const current = round(Math.max(min, Math.min(max, min + Math.round((raw-min)/step)*step)), 4);
  const base = {min,max,step,initial,current};
  const finish = (title,question,label,unit,lines,xLabel,yLabel,metrics,takeaway,assumptions,method) =>
    ({...base,title,question,label,unit,lines,xLabel,yLabel,metrics,takeaway,assumptions,method});
  switch (kind) {
    case 'drift': {
      const offset = round(19 + rand()*4);
      const a = seq(13, i => offset + 0.2*Math.sin(i));
      const b = seq(13, i => offset + 0.15 + 0.15*Math.cos(i));
      const c = seq(13, i => offset + current*i/6);
      return finish('Sensor drift','Which sensor drifts over two hours?','Drift rate','°C/h',
        [line('Sensor A',a),line('Sensor B',b),line('Sensor C',c)],'Sample (10 min apart)','Temperature (°C)',
        [metric('Final drift', round(current*2)+' °C'),metric('Elapsed time','2 h')],
        current ? 'After two hours, sensor C reads '+round(2*current)+' °C above the baseline.' : 'Sensor C stays at the baseline.',
        'Synthetic constant temperature with small bounded variations in A and B.',
        'C adds a constant hourly drift to the baseline. A and B use deterministic oscillations.');
    }
    case 'dispatch': {
      const load = round(3 + rand()*2);
      const solar = seq(12, i => Math.max(0, 4*Math.sin(Math.PI*i/11)));
      let battery = current;
      const used = [], remaining = [];
      let unmet = 0;
      for (const sun of solar) {
        const need = Math.max(0, load-sun);
        const draw = Math.min(battery,need);
        battery -= draw;
        unmet += need-draw;
        used.push(round(draw,4));
        remaining.push(round(battery,4));
      }
      return finish('Outage dispatch','How much demand remains unmet during a 12-hour outage?','Initial battery energy','kWh',
        [line('Solar energy per hour',solar),line('Battery draw per hour',used),line('Battery remaining',remaining)],
        'Hour ending (1–12)','Energy (kWh)',[metric('Unmet demand',round(unmet)+' kWh'),metric('Battery left',round(battery)+' kWh')],
        unmet>0 ? 'Some demand remains after solar and available battery energy.' : 'The modeled supply covers all demand.',
        'Synthetic hourly solar profile with a constant '+load+' kW load. No charging, losses or power limits.',
        'Solar serves load first. Battery supplies the remaining hourly demand until depleted. Remaining energy is measured at each hour end.');
    }
    case 'quality': {
      const nominal = round(225 + rand()*15);
      const v = seq(21, i => i>=6 && i<13 ? nominal*(1-current/100) : nominal);
      return finish('Voltage sag','How does sag depth change RMS voltage during a disturbance?','Sag depth','%',
        [line('RMS voltage',v)],'Cycle index','RMS voltage (V)',
        [metric('Minimum RMS',round(Math.min(...v))+' V'),metric('Sag duration',current ? '7 cycles' : '0 cycles')],
        current ? 'The disturbance lowers RMS voltage for seven cycles.' : 'Voltage stays at its nominal level.',
        'Synthetic rectangular RMS envelope. No waveform or equipment response is modeled.',
        'During cycles 6 through 12, nominal RMS voltage is multiplied by one minus the sag fraction.');
    }
    case 'startup': {
      const cap = round(2 + rand()*2);
      const tau = current*cap/1000;
      // 1.2 s covers the slowest case, 100 ohms with 4 mF, which reaches 90% at 921 ms.
      const v = seq(61, i => 100*(1-Math.exp(-(i*0.02)/tau)));
      return finish('RC charging','How does resistance change the time to reach 90% of the final voltage?','Resistance','Ω',
        [line('Charge level',v)],'Time index (20 ms per step)','Final voltage reached (%)',
        [metric('Time constant',round(tau*1000)+' ms'),metric('Time to 90%',round(tau*Math.log(10)*1000)+' ms')],
        'Higher resistance increases the charging time for this fixed capacitance.',
        'Independent ideal RC example with synthetic capacitance '+cap+' mF. No real equipment settings are implied.',
        'The ideal capacitor starts empty and follows 1 − exp(−t/RC).');
    }
    case 'telemetry': {
      const jitter = seq(25, i => i===8 || i===19 ? current*2 : (rand()*2-1)*current*0.25);
      const intervals = jitter.map(j => round(100+j,4));
      const outliers = intervals.filter(v => Math.abs(v-100)>20).length;
      return finish('Telemetry intervals','How does interval deviation affect the number of late or early samples?','Deviation scale','ms',
        [line('Sample interval',intervals)],'Sample index','Interval (ms)',
        [metric('Outside ±20 ms',String(outliers)),metric('Largest deviation',round(Math.max(...intervals.map(v => Math.abs(v-100))))+' ms')],
        outliers ? 'Some synthetic intervals exceed the tolerance.' : 'All synthetic intervals stay within tolerance.',
        'Nominal interval is 100 ms. Two synthetic events have twice the selected deviation.',
        'A seeded sequence supplies bounded jitter. Outliers are counted using an absolute deviation greater than 20 ms.');
    }
    case 'throughput': {
      const capacity = 8 + Math.floor(rand()*4);
      let backlog = 0;
      const queue = [], output = [];
      for (let i=0;i<16;i++) {
        const done = Math.min(backlog+current,capacity);
        backlog += current-done;
        queue.push(backlog); output.push(done);
      }
      return finish('Handling bottleneck','When does incoming feed build a handling queue?','Feed rate','items/min',
        [line('Waiting items',queue),line('Processed this minute',output)],'Minute ending','Items at minute end',
        [metric('Handling capacity',capacity+' items/min'),metric('Final queue',backlog+' items')],
        backlog ? 'Feed exceeds handling capacity and the queue grows.' : 'Handling keeps up with the selected feed.',
        'Synthetic fixed handling capacity and uniform arrivals. No breakdowns or scrap.',
        'Each minute, handling processes up to capacity from waiting and arriving items.');
    }
    case 'service': {
      const arrivals = 8 + Math.floor(rand()*4);
      let backlog = 0;
      const queue = [], served = [];
      for (let i=0;i<20;i++) {
        const done = Math.min(backlog+arrivals,current);
        backlog += arrivals-done;
        queue.push(backlog); served.push(done);
      }
      return finish('Request queue','How does worker capacity affect the request backlog?','Worker capacity','requests/min',
        [line('Queued requests',queue),line('Served this minute',served)],'Minute ending','Requests at minute end',
        [metric('Incoming rate',arrivals+' requests/min'),metric('Final backlog',backlog+' requests')],
        backlog ? 'Requests accumulate because arrivals exceed service capacity.' : 'Service capacity keeps up with arrivals.',
        'Synthetic constant arrivals and aggregate worker capacity. No retries or variable service times.',
        'Each minute, available capacity serves arriving and queued requests without exceeding demand.');
    }
    case 'supply': {
      const demand = round(8 + rand()*4);
      const share = current/100;
      const renewable = seq(12, i => demand*share*(0.55+0.4*Math.sin(Math.PI*i/11)));
      const purchased = renewable.map(v => round(demand-v,4));
      const total = renewable.reduce((a,b)=>a+b,0);
      return finish('Supply mix','How does the planned renewable share affect purchased energy?','Planned renewable share','%',
        [line('Renewable supply',renewable),line('Purchased supply',purchased)],'Hour (starts at 0)','Energy per hour (kWh)',
        [metric('Renewable energy',round(total)+' kWh'),metric('Purchased energy',round(demand*12-total)+' kWh')],
        'A higher planned share reduces purchased energy in this synthetic profile.',
        'Constant '+demand+' kW demand and synthetic renewable availability. Costs, emissions and contracts are excluded.',
        'Renewable supply equals demand times the planned share times an hourly availability factor. Purchases cover the remainder.');
    }
  }
}
