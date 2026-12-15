// Table 2, Mathematics AA HL. Simulations contain 100,000 turns per threshold.
// Each row gives the hold score, simulated mean and simulated bust probability.
const simulations = [
  [18, 8.089, .5893], [19, 8.137, .6066], [20, 8.161, .6237], [21, 8.155, .6407],
  [22, 8.153, .6560], [23, 8.120, .6713], [24, 8.059, .6861],
];

// Start at the hold threshold and work back to the first roll. A roll of one scores
// zero and adds 1/6 to the probability of a bust at every nonterminal state.
export function pig(hold) {
  const points = Array.from({length:hold + 6}, (_, i) => i);
  const bust = Array(hold + 6).fill(0);
  for (let i = hold-1; i >= 0; i--) {
    points[i] = 0;
    bust[i] = 1;
    for (let die = 2; die <= 6; die++) {
      points[i] += points[i+die];
      bust[i] += bust[i+die];
    }
    points[i] /= 6;
    bust[i] /= 6;
  }
  return [points[0], bust[0]*100];
}

// Tables 4 and 5, Chemistry. Mean temperature in K, mean pH, apparent Ka
// and its absolute uncertainty (both in units of 10^-5).
export const acid = [
  [296.4, 2.85, 2.0, .1], [301.2, 2.83, 2.2, .1], [306.1, 2.81, 2.5, .1],
  [311.0, 2.78, 2.9, .1], [315.9, 2.77, 3.0, .1], [320.8, 2.73, 3.5, .2],
  [326.0, 2.71, 3.8, .2], [332.9, 2.68, 4.4, .2],
];

// Table 3, Physics SL. Mass in grams, speed in m/s, speed squared and
// its uncertainty in m²/s². The squared values precede rounding the speeds.
export const sphere = [
  [14.67, 6.12, 37.5, .5], [18.90, 6.72, 45.1, .4], [24.92, 7.13, 50.9, .8],
  [29.10, 7.44, 55.3, .5], [35.09, 7.83, 61.3, .8], [39.14, 8.10, 65.6, .6],
  [43.25, 8.35, 69.7, .6], [49.61, 8.67, 75.2, .6],
];
export const fittedSquare = grams => 994.02 * grams / 1000 + 26.366;

const studies = {
  math: {
    name:'Pig', input:'Hold threshold', initial:2,
    rows:simulations.map(([x, mean, risk]) => ({x, values:pig(x), simulation:[mean, risk*100]})),
    xTicks:[18,19,20,21,22,23,24], formatX:x=>x+' points',
    measures:[
      {key:'Score', label:'Expected score', ticks:[8.04,8.08,8.12,8.16,8.20], digits:2, format:v=>v.toFixed(4)},
      {key:'Bust risk', label:'Bust risk', ticks:[56,60,64,68,72], suffix:'%', format:v=>v.toFixed(2)+'%'},
    ],
    caption:(row,mode) => {
      const trial = mode ? row.simulation[1].toFixed(2)+'% bust risk' : row.simulation[0].toFixed(3)+' points per turn';
      return 'The line shows the model. Open circles show the simulation results in Table 2. Holding at '+row.x+' gave me '+trial+'.';
    },
  },
  chemistry: {
    name:'Ethanoic acid', input:'Temperature', initial:4,
    rows:acid.map(([x, ph, ka, error]) => ({x, values:[ph,ka], errors:[.01,error]})),
    xTicks:[295,305,315,325,335], formatX:x=>x.toFixed(1)+' K',
    measures:[
      {key:'pH', label:'Mean pH', ticks:[2.65,2.70,2.75,2.80,2.85,2.90], digits:2, format:v=>v.toFixed(2)},
      {key:'Kₐ', label:'Apparent Kₐ', ticks:[1,2,3,4,5], format:v=>v.toFixed(1)+' × 10⁻⁵'},
    ],
    caption:(row,mode) => mode
      ? 'I calculated apparent Kₐ from pH. The vertical axis uses units of 10⁻⁵. The bars show propagated uncertainty from Table 5.'
      : 'Each point is the mean of five pH readings. The bars show the ±0.01 pH uncertainty reported in Table 4.',
  },
  physics: {
    name:'Free fall', input:'Sphere mass', initial:3,
    rows:sphere.map(([x, speed, squared, error]) => ({x, values:[squared,speed], errors:[error,0]})),
    xTicks:[0,10,20,30,40,50], altTicks:[10,20,30,40,50], formatX:x=>x.toFixed(2)+' g',
    measures:[
      {key:'Speed²', label:'Speed²', ticks:[0,20,40,60,80], format:v=>v.toFixed(1)+' m²/s²'},
      {key:'Speed', label:'Mean speed', ticks:[6,7,8,9], format:v=>v.toFixed(2)+' m/s'},
    ],
    caption:(row,mode) => {
      if (row.x === sphere[0][0]) return 'The diamond marks the lightest sphere. Its speed was still increasing, so this reading underestimates terminal speed.';
      return mode
        ? 'Table 3 gives the mean of five drops at each mass. The diamond marks the drop series that never reached a steady speed.'
        : 'The line fits the seven solid points. Extending it to zero mass gives an intercept of 26.4 m²/s² (Figure 3). The diamond is excluded.';
    },
  },
};

const left = 57, right = 489, top = 16, bottom = 192;
function scale(ticks, start, end) {
  return n => start + (n - ticks[0]) / (ticks.at(-1) - ticks[0]) * (end - start);
}

export function chartData(key, mode) {
  const study = studies[key];
  const measure = study.measures[mode];
  const ticks = mode && study.altTicks ? study.altTicks : study.xTicks;
  const x = scale(ticks,left,right);
  const y = scale(measure.ticks,bottom,top);
  const points = study.rows.map(row => ({
    row, x:x(row.x), y:y(row.values[mode]),
    error:row.errors?.[mode] ? Math.abs(y(row.errors[mode])-y(0)) : 0,
    simulation:row.simulation && y(row.simulation[mode]),
  }));
  return {study, measure, ticks, x, y, points};
}

function draw(chart, key, mode, data) {
  const {measure, ticks, x, y, points} = data;
  const axes = chart.querySelector('.lab-axes');
  const series = chart.querySelector('.lab-series');
  axes.replaceChildren();
  series.replaceChildren();
  function add(parent, tag, attrs, label) {
    const node = document.createElementNS('http://www.w3.org/2000/svg',tag);
    for (const [name,value] of Object.entries(attrs)) node.setAttribute(name,value);
    if (label !== undefined) node.textContent = label;
    parent.append(node);
  }
  const path = (d,style) => add(series,'path',{d, class:style});
  add(axes,'rect',{x:left,y:top,width:right-left,height:bottom-top,fill:'url(#scope-minor)'});
  for (const tick of ticks) {
    add(axes,'path',{d:'M'+x(tick)+' '+top+'V'+bottom});
    add(axes,'text',{x:x(tick),y:222,'text-anchor':'middle'},tick);
  }
  for (const tick of measure.ticks) {
    add(axes,'path',{d:'M'+left+' '+y(tick)+'H'+right});
    add(axes,'text',{x:left-12,y:y(tick)+5,'text-anchor':'end'},tick.toFixed(measure.digits || 0)+(measure.suffix || ''));
  }
  add(axes,'path',{d:'M'+left+' '+top+'V'+bottom+'H'+right,class:'baseline'});

  if (key === 'physics' && !mode) {
    const fit = g => x(g)+' '+y(fittedSquare(g));
    const first = sphere[1][0];
    path('M'+fit(0)+'L'+fit(first),'extension');
    path('M'+fit(first)+'L'+fit(sphere.at(-1)[0]),'trace');
    add(series,'circle',{cx:left,cy:y(fittedSquare(0)),r:3.5,fill:'currentColor'});
  } else {
    const start = key === 'physics' ? 1 : 0;
    const line = 'M'+points.slice(start).map(p=>p.x+' '+p.y).join('L');
    path(line+'V'+bottom+'H'+points[start].x+'Z','wash');
    path(line,'trace');
  }

  points.forEach(({x,y,error,simulation},i) => {
    if (error) {
      const high = y-error, low = y+error;
      path('M'+x+' '+low+'V'+high+'M'+(x-5)+' '+low+'h10M'+(x-5)+' '+high+'h10','uncertainty');
    }
    if (simulation !== undefined) add(series,'circle',{cx:x,cy:simulation,r:6,class:'trial'});
    if (key === 'physics' && i === 0) {
      path('M'+x+' '+(y-6.5)+'l6.5 6.5-6.5 6.5-6.5-6.5Z','anomaly');
    } else {
      add(series,'circle',{cx:x,cy:y,r:4.5,class:'sample'});
    }
  });
}

function mountChart(key, study) {
  const figure = document.querySelector('#'+key+' .lab-plot');
  figure.append(document.getElementById('lab-template').content.cloneNode(true));
  const find = selector => figure.querySelector(selector);
  const name = find('.lab-name');
  name.id = key+'-chart';
  name.textContent = study.name;
  const art = document.getElementById('lab-artwork').content.querySelector('[data-study='+key+']');
  find('.lab-art').append(art.cloneNode(true));
  const chart = find('.lab-chart');
  const selector = find('.lab-selection');
  const caption = find('figcaption');
  const input = find('input');
  const output = find('output');
  const controls = [...figure.querySelectorAll('.plot-switch button')];
  const readings = [...figure.querySelectorAll('.lab-readings strong')];
  find('.plot-switch').setAttribute('aria-label',study.name+' graph');
  input.id = key+'-value';
  input.max = study.rows.length-1;
  input.value = study.initial;
  find('label').htmlFor = input.id;
  find('label').textContent = study.input;
  output.setAttribute('for',input.id);
  caption.id = key+'-caption';
  input.setAttribute('aria-describedby',caption.id);
  let mode, data;
  function selectPoint() {
    const {row,x,y} = data.points[input.valueAsNumber];
    const value = study.formatX(row.x);
    output.textContent = value;
    const details = study.measures.map((measure,i) => {
      const reading = measure.format(row.values[i]);
      readings[i].textContent = reading;
      return measure.label+' '+reading;
    });
    input.setAttribute('aria-valuetext',[value,...details].join(', '));
    selector.setAttribute('transform','translate('+x+' '+y+')');
    selector.querySelector('path').setAttribute('d','M0 0V'+(bottom-y));
    caption.textContent = study.caption(row,mode);
    chart.setAttribute('aria-label',data.measure.label+' by '+study.input.toLowerCase()+'. At '+value+', '+details[mode]+'. '+caption.textContent);
  }
  function switchPlot(next) {
    mode = next;
    data = chartData(key, mode);
    controls.forEach((button,i)=>button.setAttribute('aria-pressed',String(i===mode)));
    draw(chart,key,mode,data);
    selectPoint();
  }
  controls.forEach((button,i) => {
    button.textContent = study.measures[i].key;
    readings[i].previousElementSibling.textContent = study.measures[i].label;
    button.addEventListener('click',()=>switchPlot(i));
  });
  input.addEventListener('input',selectPoint);
  // The slider uses discrete readings. On the graph, distances are physical
  // and different between observations, so always snap to the nearest x.
  function pointAt(event) {
    const rect = chart.getBoundingClientRect();
    const pos = (event.clientX-rect.left)*510/rect.width;
    const index = data.points.reduce((closest,p,i) =>
      Math.abs(p.x-pos) < Math.abs(data.points[closest].x-pos) ? i : closest,0);
    if (index !== input.valueAsNumber) {
      input.value = index;
      selectPoint();
    }
  }
  chart.addEventListener('pointerdown',event=>{
    if (!event.isPrimary || event.button !== 0) return;
    chart.setPointerCapture(event.pointerId);
    pointAt(event);
  });
  chart.addEventListener('pointermove',event=>{
    if (chart.hasPointerCapture(event.pointerId)) pointAt(event);
  });
  switchPlot(0);
  figure.hidden = false;
}

export function mountInvestigations() {
  for (const [key,study] of Object.entries(studies)) mountChart(key,study);
}
