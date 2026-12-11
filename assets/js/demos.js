const intervalHours = .25;
const load = [6, 6, 7, 7, 7, 8, 8, 7];
const series = ['solar', 'battery', 'grid', 'short'];

// Evening deficit path of the linked Python dispatch model.
export function dispatchEvening(startingCharge, connected) {
  let charge = startingCharge / 100;
  return load.map((demand, index) => {
    const solar = 9 * Math.max(0, Math.sin(Math.PI * (11 + index * intervalHours) / 12));
    const deficit = demand - solar;
    const gridLimit = connected ? 6 : 0;
    const available = Math.max(0, charge - .15) * 20 * .95 / intervalHours;
    const battery = Math.min(Math.max(0, deficit - gridLimit), 5, available);
    const grid = Math.min(deficit - battery, gridLimit);
    const short = Math.max(0, deficit - battery - grid);
    charge = Number(Math.max(.15, charge - battery * intervalHours / .95 / 20).toFixed(5));
    return { demand, solar, battery, grid, short, charge };
  });
}

export function mountMicrogrid(root) {
  root.className = 'demo';
  root.innerHTML = `
    <h3>Try an evening outage</h3>
    <p>Change the starting charge or reconnect the grid. The battery can deliver up to 5 kW and keeps a 15% reserve.</p>
    <fieldset><legend>Grid connection</legend>
      <label><input type="radio" name="utility" value="outage" checked>Grid outage</label>
      <label><input type="radio" name="utility" value="online">Grid online</label>
    </fieldset>
    <div class="demo-charge"><label for="battery-charge">Starting charge</label><output for="battery-charge">55%</output><input type="range" id="battery-charge" min="15" max="95" step="5" value="55"></div>
    <dl class="demo-metrics" aria-live="polite" aria-atomic="true">
      <div><dt>Demand served</dt><dd id="served"></dd></div>
      <div><dt>Energy unserved</dt><dd id="unserved"></dd></div>
      <div><dt>Final battery</dt><dd id="ending-charge"></dd></div>
    </dl>
    <div class="dispatch-bars" aria-hidden="true"></div>
    <div class="demo-legend" aria-hidden="true"><span class="solar">Solar</span><span class="battery">Battery</span><span class="grid">Grid</span><span class="short">Unserved</span></div>
    <p class="demo-result"></p>
    <details><summary>Inspect each 15-minute interval</summary><div class="demo-table" role="region" aria-label="Scrollable dispatch table" tabindex="0"><table>
      <caption>Power in kW</caption>
      <thead><tr><th scope="col">Time</th><th scope="col">Load</th><th scope="col">Solar</th><th scope="col">Battery</th><th scope="col">Grid</th><th scope="col">Unserved</th></tr></thead>
      <tbody></tbody>
    </table></div></details>`;
  const slider = root.querySelector('#battery-charge');
  const online = root.querySelector('[value="online"]');
  const bars = root.querySelector('.dispatch-bars');
  const rows = root.querySelector('tbody');

  function update() {
    const intervals = dispatchEvening(slider.valueAsNumber, online.checked);
    const demand = intervals.reduce((sum, row) => sum + row.demand * intervalHours, 0);
    const unserved = intervals.reduce((sum, row) => sum + row.short * intervalHours, 0);
    const charge = intervals.at(-1).charge;
    root.querySelector('output').value = `${slider.value}%`;
    root.querySelector('#served').textContent = `${(100 * (1 - unserved / demand)).toFixed(1)}%`;
    root.querySelector('#unserved').textContent = `${unserved.toFixed(2)} kWh`;
    root.querySelector('#ending-charge').textContent = `${(100 * charge).toFixed(1)}%`;
    root.querySelector('.demo-result').textContent = unserved < 1e-6
      ? 'Available power covers all eight intervals.'
      : charge === .15
        ? 'The battery reaches its 15% reserve. Adding starting charge reduces the energy shortfall.'
        : 'The battery has energy left, but the 5 kW output limit still leaves demand unserved.';
    bars.replaceChildren();
    rows.replaceChildren();
    intervals.forEach((interval, index) => {
      const bar = document.createElement('div');
      bar.className = 'dispatch-bar';
      for (const key of series) {
        const segment = document.createElement('span');
        segment.className = key;
        segment.style.height = `${interval[key] / 8 * 100}%`;
        bar.append(segment);
      }
      bars.append(bar);
      const row = rows.insertRow();
      const time = document.createElement('th');
      time.scope = 'row';
      time.textContent = `${17 + Math.floor(index / 4)}:${String(index % 4 * 15).padStart(2, '0')}`;
      row.append(time);
      for (const key of ['demand', ...series]) {
        row.insertCell().textContent = interval[key].toFixed(2);
      }
    });
  }
  root.addEventListener('input', update);
  update();
}

export function mountWaveform(root) {
  root.className = 'demo';
  root.innerHTML = `
    <h3>Compare three AC waveforms</h3>
    <p>This illustration uses a 120 V RMS baseline at 60 Hz. The dashed line is the nominal waveform.</p>
    <fieldset><legend>Voltage condition</legend>
      <label><input type="radio" name="voltage" value="120" checked>Nominal</label>
      <label><input type="radio" name="voltage" value="90">Sag</label>
      <label><input type="radio" name="voltage" value="138">Swell</label>
    </fieldset>
    <dl class="demo-metrics" aria-live="polite" aria-atomic="true"><div><dt>RMS voltage</dt><dd id="wave-rms"></dd></div><div><dt>Peak voltage</dt><dd id="wave-peak"></dd></div><div><dt>Frequency</dt><dd>60 Hz</dd></div></dl>
    <canvas class="wave-canvas" width="720" height="165" aria-hidden="true"></canvas>
    <div class="wave-axis" aria-hidden="true"><span>0 ms</span><span>16.7 ms</span><span>33.3 ms</span></div>`;
  const canvas = root.querySelector('canvas');
  const ctx = canvas.getContext('2d');

  function plot(voltage, color, dash) {
    const peak = Math.SQRT2 * voltage;
    ctx.beginPath();
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.setLineDash(dash);
    for (let x = 0; x <= canvas.width; x += 2) {
      const y = canvas.height / 2 - Math.sin(x / canvas.width * 4 * Math.PI) * peak * .35;
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  function update() {
    const voltage = Number(root.querySelector('input:checked').value);
    root.querySelector('#wave-rms').textContent = `${voltage} V`;
    root.querySelector('#wave-peak').textContent = `${(voltage * Math.SQRT2).toFixed(1)} V`;
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = '#4c6364';
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.moveTo(0, canvas.height / 2);
    ctx.lineTo(canvas.width, canvas.height / 2);
    ctx.stroke();
    plot(120, '#a4afb1', [5, 5]);
    plot(voltage, voltage === 120 ? '#bcf4ce' : '#ffa789', []);
  }
  root.addEventListener('input', update);
  update();
}
