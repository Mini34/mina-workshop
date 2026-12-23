import {studyKinds, studyModel} from './study-models.js';
import {axes, linePath, reading, sampleLabel, tickValue, verticalScale} from './plot-data.js';
import {attachTracePlayer, playControl} from './trace-player.js';

const ns = 'http://www.w3.org/2000/svg';
function svg(tag, attrs, label) {
  const node = document.createElementNS(ns, tag);
  for (const [key,value] of Object.entries(attrs)) node.setAttribute(key, value);
  if (label !== undefined) node.textContent = label;
  return node;
}
const set = (node, text) => { if (node.textContent !== text) node.textContent = text; };
const inner = `
<div class="study-inner">
  <div class="study-heading">
    <span class="study-kicker" id="exercise"></span>
    <label class="model-choice" hidden>Model <select aria-label="Choose a model"></select></label>
  </div>
  <h2 id="question"></h2>
  <div class="instrument">
    <div class="plot">
      <div id="legend"></div>
      <div id="chart"></div>
      <div id="xaxis"></div>
      <div class="timeline">
        <input id="trace-time" aria-label="Inspect a reading" type="range" min="0" step="1">
        <span id="trace-value"></span>
      </div>
    </div>
    <div class="settings">
      <div class="reading"><label for="setting" id="parameter"></label><output id="amount" for="setting"></output></div>
      <input id="setting" type="range">
      <div id="limits" aria-hidden="true"><span></span><span></span></div>
      <div aria-live="polite" aria-atomic="true">
        <dl id="metrics"><div><dt></dt><dd></dd></div><div><dt></dt><dd></dd></div></dl>
        <p id="finding"></p>
      </div>
      <button type="button" id="reset">Reset model <span aria-hidden="true">↺</span></button>
    </div>
  </div>
  <details>
    <summary>Method and assumptions</summary><p id="method"></p><p id="limits-note"></p>
    <p>This is an independent exercise with synthetic inputs. Project measurements and archived simulations are labelled separately.</p>
  </details>
</div>`;

export function mountStudy(root, {kind, seed=6712, selectable=false, onChoose, onInspect}={}) {
  root.innerHTML = inner;
  const $ = selector => root.querySelector(selector);
  const range = $('#setting'), scrub = $('#trace-time'), chart = $('#chart');
  const button = playControl('model');
  $('.timeline').prepend(button);
  const menu = $('.model-choice select');
  const metrics = [...root.querySelectorAll('#metrics div')];
  const inspect = event => { if (event.isTrusted) onInspect?.(event); };
  let current, model, axis, width, geometry, player, legend;
  let readouts = [], curves = [], markers = [], cursor, graph;
  if (selectable) {
    $('.model-choice').hidden = false;
    for (const id of studyKinds) {
      const opt = document.createElement('option');
      opt.value = id;
      opt.textContent = studyModel(id, seed).title;
      menu.append(opt);
    }
    menu.addEventListener('change', () => {
      present(menu.value);
      onChoose?.(menu.value);
    });
  }
  function coordinates() {
    width = Math.max(214,Math.floor(chart.clientWidth));
    const height = Math.round(Math.min(342,Math.max(207,width*.46)));
    const left = 44, right = width-17, top = 31, bottom = height-27;
    const last = model.lines[0].values.length-1;
    const {low,high,ticks} = verticalScale(current,seed,model);
    const x = i => left+(right-left)*i/last;
    const y = v => bottom-(bottom-top)*(v-low)/(high-low);
    return {x,y,height,left,right,top,bottom,last,ticks};
  }
  function frame() {
    geometry = coordinates();
    const {x,y,height,left,right,top,bottom,last,ticks} = geometry;
    graph = svg('svg',{viewBox:'0 0 '+width+' '+height,role:'img'});
    graph.append(svg('text',{x:0,y:12},model.yLabel));
    for (const v of ticks) {
      graph.append(svg('line',{x1:left,x2:right,y1:y(v),y2:y(v)}),
        svg('text',{x:left-8,y:y(v)+4,'text-anchor':'end'},String(v)));
    }
    if (axis.target) {
      const level = y(axis.target);
      graph.append(svg('line',{x1:left,x2:right,y1:level,y2:level,class:'trace-target'}),
        svg('text',{x:right,y:level+15,'text-anchor':'end',class:'trace-target-label'},axis.target+axis.unit));
    }
    const divisions = width<340 ? 3 : 4;
    for (let i=0;i<=divisions;i++) {
      const index = Math.round(i*last/divisions);
      graph.append(svg('line',{x1:x(index),x2:x(index),y1:top,y2:bottom,class:'vgrid'}),
        svg('text',{x:x(index),y:height-6,'text-anchor':'middle'},tickValue(current,index)));
    }
    curves = model.lines.map((series,i) => {
      const path = svg('path',{class:'trace-line t'+i});
      graph.append(path);
      return path;
    });
    cursor = svg('line',{y1:top-5, y2:bottom+2,class:'trace-guide'});
    graph.append(cursor);
    markers = model.lines.map((series,i)=>{
      const mark = svg('g',{class:'trace-sample t'+i});
      mark.append(svg('circle',{r:10,class:'trace-glow'}),svg('circle',{r:4.6}));
      graph.append(mark);
      return mark;
    });
    chart.replaceChildren(graph);
  }
  function inspectSample(index) {
    const stamp = sampleLabel(current,index);
    const x = geometry.x(index);
    cursor.setAttribute('x1',x);
    cursor.setAttribute('x2',x);
    const labels = [stamp];
    model.lines.forEach(({name,values},i) => {
      const value = values[index];
      const shown = reading(current, value);
      markers[i].setAttribute('transform','translate('+x+' '+geometry.y(value)+')');
      set(readouts[i],shown);
      labels.push(name+' '+shown);
    });
    set($('#trace-value'),stamp);
    scrub.setAttribute('aria-valuetext',labels.join(', '));
  }
  function draw(rebuild=false) {
    if (rebuild || !geometry) frame();
    const {x,y} = geometry;
    graph.setAttribute('aria-label',model.title+'. '+model.yLabel+' by '+axis.axis.toLowerCase()+'. '+model.takeaway);
    model.lines.forEach((line,i) => {
      curves[i].setAttribute('d', linePath(line.values,x,y,axis.stepped));
    });
    inspectSample(scrub.valueAsNumber);
  }
  function setParameter(value) {
    model = studyModel(current,seed,value);
    range.value = model.current;
    const amount = model.current + (model.unit==='%'?'':' ') + model.unit;
    range.setAttribute('aria-valuetext',amount);
    set($('#amount'),amount);
    model.metrics.forEach(({label,value},i)=>{
      set(metrics[i].firstElementChild,label);
      set(metrics[i].lastElementChild,value);
    });
    set($('#finding'),model.takeaway);
    const dynamic = geometry && ['service','throughput'].includes(current) &&
      verticalScale(current,seed,model).high!==geometry.ticks.at(-1);
    draw(dynamic);
  }
  function present(id) {
    if (!studyKinds.includes(id)) id = 'drift';
    player?.destroy();
    current = id;
    axis = axes[current];
    geometry = null;
    model = studyModel(current,seed);
    root.dataset.model = id;
    menu.value = id;
    set($('#question'),model.question);
    set($('#exercise'),(selectable?'Interactive model':model.title)+'  /  Synthetic data');
    set($('#parameter'),model.label);
    set($('#method'),model.method);
    set($('#limits-note'),model.assumptions);
    set($('#xaxis'),axis.axis+(['cycle','sample'].includes(axis.stamp)?'':' ('+axis.stamp+')'));
    for (const key of ['min','max','step']) range[key] = model[key];
    set($('#limits').firstElementChild,String(model.min));
    set($('#limits').lastElementChild,String(model.max));
    button.dataset.subject = model.title.toLowerCase().replace(/^rc /,'RC ');
    scrub.max = model.lines[0].values.length-1;
    scrub.value = axis.focus;
    legend = $('#legend');
    legend.replaceChildren();
    readouts = model.lines.map(({name},i) => {
      const key = document.createElement('div');
      key.className = 't'+i;
      const label = document.createElement('span'), number = document.createElement('strong');
      label.textContent = name;
      key.append(label,number);
      legend.append(key);
      return number;
    });
    root.hidden = false;
    setParameter(model.initial);
    player = attachTracePlayer({input:scrub, surface:chart, button, render:inspectSample, onInspect:inspect,
      valueAt:ratio=>Math.round((ratio*width-geometry.left)*geometry.last/(geometry.right-geometry.left))});
  }
  range.addEventListener('input',e=>{
    player.endIntro();
    player.stop();
    setParameter(range.valueAsNumber);
    inspect(e);
  });
  $('#reset').addEventListener('click',()=>{
    scrub.value = axis.focus;
    player.endIntro();
    player.reset();
    setParameter(model.initial);
    range.focus({preventScroll:true});
  });
  present(kind);
  const resize = typeof ResizeObserver==='function' && new ResizeObserver(()=>{
    if (Math.max(214,Math.floor(chart.clientWidth))!==width) draw(true);
  });
  resize?.observe(chart);
  return {present, destroy(){resize?.disconnect();player.destroy();root.replaceChildren();}};
}
