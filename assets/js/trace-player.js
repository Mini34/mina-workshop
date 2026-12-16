// One moving cursor per document. Readers can always inspect the static graph.
let active;
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

export function sampleAt(fraction, min, max, step) {
  const raw = clamp(fraction, 0, 1) * (max - min);
  return clamp(min + Math.round(raw / step) * step, min, max);
}

export function motionLimited() {
  return document.documentElement.classList.contains('motion-off') ||
    new URLSearchParams(location.search).get('motion') === 'off' ||
    matchMedia('(prefers-reduced-motion: reduce)').matches;
}

// Reveal the plotted lines once as they enter the viewport. Axes, numbers
// and controls stay available, and any interaction ends the introduction.
export function revealTraces(surface) {
  let observer;
  let cancelled = false;
  function cancel() {
    if (cancelled) return;
    cancelled = true;
    observer?.disconnect();
    surface.removeEventListener('animationend',cancel);
    surface.classList.remove('trace-intro');
  }
  if (typeof IntersectionObserver === 'function' && !motionLimited() && surface.querySelector('path')) {
    observer = new IntersectionObserver(entries=>{
      if (cancelled || !entries.some(entry=>entry.intersectionRatio>=.25)) return;
      observer.disconnect();
      if (document.hidden || motionLimited()) return;
      surface.classList.add('trace-intro');
      surface.addEventListener('animationend',cancel,{once:true});
    },{threshold:.25});
    observer.observe(surface);
  }
  return cancel;
}

export function playControl(subject) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'trace-play';
  button.dataset.subject = subject;
  const label = document.createElement('span');
  label.dataset.playLabel = '';
  label.textContent = 'Play';
  button.append(label);
  return button;
}

export function attachTracePlayer({input, surface, button, render, valueAt, duration = 5200,
                                   scrub = true, onInspect}) {
  const life = new AbortController();
  const listen = (target, type, action, options) => target.addEventListener(type, action, { ...options, signal: life.signal });
  const media = matchMedia('(prefers-reduced-motion: reduce)');
  let frame = 0, lastPaint = 0, playing = false, paused = false, pointer = null;
  let origin, started, completed = false;
  const endIntro = revealTraces(surface);
  const label = button.querySelector('[data-play-label]') ?? button;
  const min = () => Number(input.min || 0);
  const max = () => Number(input.max || 100);
  const step = () => Number(input.step) || 1;
  const at = ratio => sampleAt(ratio, min(), max(), step());
  function controls() {
    const next = playing ? 'Pause' : paused ? 'Resume' : completed ? 'Replay' : 'Play';
    button.dataset.playing = String(playing);
    label.textContent = next;
    button.setAttribute('aria-label', next + ' ' + (button.dataset.subject || 'graph'));
  }
  function stop() {
    if (!playing) return;
    playing = false;
    paused = input.valueAsNumber < max();
    cancelAnimationFrame(frame);
    frame = 0;
    if (active === stop) active = null;
    completed = !paused;
    controls();
    render(input.valueAsNumber, false);
  }
  function reset() {
    stop();
    paused = completed = false;
    controls();
  }
  function tick(now) {
    if (!playing) return;
    if (document.hidden || !surface.isConnected) return stop();
    if (started === undefined) started = now;
    // Use elapsed time so playback lasts the same on different displays.
    const position = origin + (now - started) / duration;
    if (position >= 1 || now - lastPaint >= 1000 / 30) {
      lastPaint = now;
      const next = at(position);
      if (next !== input.valueAsNumber) {
        input.valueAsNumber = next;
        render(input.valueAsNumber, true);
      }
      if (position >= 1) return stop();
    }
    if (playing) frame = requestAnimationFrame(tick);
  }
  function start() {
    if (playing || max() <= min() || document.hidden) return;
    endIntro();
    active?.();
    active = stop;
    if (!paused || input.valueAsNumber >= max()) input.valueAsNumber = min();
    origin = (input.valueAsNumber - min()) / (max() - min());
    started = undefined;
    lastPaint = 0;
    playing = true;
    controls();
    render(input.valueAsNumber, true);
    frame = requestAnimationFrame(tick);
  }
  function inspect(event) {
    endIntro();
    stop();
    completed = false;
    paused = input.valueAsNumber > min() && input.valueAsNumber < max();
    controls();
    render(input.valueAsNumber, false);
    if (event.isTrusted) onInspect?.(event);
  }
  function move(event) {
    const rect = surface.getBoundingClientRect();
    if (!rect.width) return;
    const fraction = clamp((event.clientX - rect.left) / rect.width, 0, 1);
    const value = valueAt ? valueAt(fraction) : at(fraction);
    if (!Number.isFinite(value)) return;
    input.valueAsNumber = clamp(value, min(), max());
    inspect(event);
  }
  const release = e => { if (e.pointerId === pointer) pointer = null; };
  if (scrub) {
    surface.classList.add('trace-surface');
    listen(surface, 'pointerdown', e => {
      if (e.button !== 0 || !e.isPrimary || pointer !== null) return;
      surface.setPointerCapture(e.pointerId);
      pointer = e.pointerId;
      move(e);
    });
    listen(surface, 'pointermove', e => { if (pointer === e.pointerId) move(e); });
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) listen(surface, type, release);
  }
  listen(input, 'input', inspect);
  listen(input, 'pointerdown', stop);
  listen(button, 'click', e => {
    if (playing) stop();
    else start();
    if (e.isTrusted) onInspect?.(e);
  });
  listen(document, 'visibilitychange', () => { if (document.hidden) stop(); });
  listen(window, 'pagehide', stop);
  listen(media, 'change', () => { if (media.matches) stop(); });
  listen(document, 'studio-motion', e => { if (!e.detail) stop(); });
  const observer = typeof IntersectionObserver === 'function' ? new IntersectionObserver(entries => {
    if (!entries.at(-1).isIntersecting) stop();
  }) : null;
  observer?.observe(surface);
  controls();
  return {stop, reset, endIntro, destroy() {
    endIntro();
    stop();
    life.abort();
    observer?.disconnect();
    if (scrub) surface.classList.remove('trace-surface');
  }};
}
