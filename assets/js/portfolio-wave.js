const DEFAULT_PRIMARY = "#3864ff";
const DEFAULT_SECONDARY = "#96ccff";
const TAU = Math.PI * 2;

function readHex(value, fallback) {
  const match = String(value || "").trim().match(/^#([\da-f]{3}|[\da-f]{6})$/i);
  if (!match) return fallback;
  const raw = match[1];
  const full = raw.length === 3 ? [...raw].map((part) => part + part).join("") : raw;
  return [0, 2, 4].map((index) => parseInt(full.slice(index, index + 2), 16));
}

function rgba(color, alpha) {
  return `rgba(${color[0]}, ${color[1]}, ${color[2]}, ${alpha})`;
}

/** Mount a lightweight, transparent contour-wave illustration in a canvas. */
export function mountWave(canvas) {
  if (!canvas || typeof canvas.getContext !== "function") return () => {};
  const context = canvas.getContext("2d", { alpha: true });
  if (!context) return () => {};

  const root = document.documentElement;
  const reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)");
  let width = 0;
  let height = 300;
  let scale = 1;
  let visible = true;
  let frame = 0;
  let previousFrame = 0;
  let time = 0;
  let destroyed = false;
  let primary = readHex(getComputedStyle(canvas).getPropertyValue("--wave"), readHex(DEFAULT_PRIMARY));
  let secondary = readHex(getComputedStyle(canvas).getPropertyValue("--wave-alt"), readHex(DEFAULT_SECONDARY));

  const motionEnabled = () => !reducedMotion?.matches && !root.classList.contains("motion-off");

  function resize() {
    const bounds = canvas.getBoundingClientRect();
    width = Math.max(1, bounds.width || window.innerWidth || 1);
    height = Math.max(1, bounds.height || 300);
    scale = Math.min(2, Math.max(1, window.devicePixelRatio || 1));
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    context.setTransform(scale, 0, 0, scale, 0, 0);
    paint(time);
    schedule();
  }

  function point(u, ribbon, line, t) {
    const lane = ribbon / 3;
    const position = line / 23;
    const spread = (position - 0.5) * 0.265;
    const phase = [0.42, 2.18, 4.02][ribbon];
    const sweep = TAU * (1.04 * u - 0.06 * Math.sin(TAU * u * 0.42));
    const undulation = Math.sin(sweep + phase + spread * 2.8 + t * 0.34);
    const secondaryWave = Math.sin(TAU * (1.85 * u) - phase * 0.58 + t * 0.2 + spread * 3.4);
    const envelope = 0.72 + 0.28 * Math.sin(Math.PI * u);
    const center = 0.46 + (lane - 0.47) * 0.19;
    const crest = undulation * (0.175 + lane * 0.013) * envelope;
    const detail = secondaryWave * 0.018 + Math.sin(TAU * (0.47 * u) + phase + t * 0.14) * 0.025;
    const lift = spread * (0.9 + 0.23 * Math.cos(sweep + phase + t * 0.3));
    const x = (u * 1.09 - 0.045) * width;
    const y = (center + crest + detail + lift) * height;
    return { x, y };
  }

  function paint(now) {
    if (destroyed) return;
    context.clearRect(0, 0, width, height);
    const motion = motionEnabled();
    const drift = motion ? now : 0;
    const steps = Math.max(100, Math.min(210, Math.round(width / 7)));

    // Three interleaved contour fans read as one broad, folded wave surface.
    for (let ribbon = 0; ribbon < 3; ribbon += 1) {
      for (let line = 0; line < 24; line += 1) {
        const edge = Math.abs((line / 23) * 2 - 1);
        const alpha = 0.32 + (1 - edge) * 0.35;
        const color = (line + ribbon * 3) % 7 < 3 ? primary : secondary;
        context.beginPath();
        for (let step = 0; step <= steps; step += 1) {
          const u = step / steps;
          const p = point(u, ribbon, line, drift);
          if (step === 0) context.moveTo(p.x, p.y);
          else context.lineTo(p.x, p.y);
        }
        context.lineWidth = line % 6 === 0 ? 1.05 : 0.72;
        context.strokeStyle = rgba(color, alpha);
        if (line % 8 === 3) {
          context.shadowColor = rgba(color, 0.75);
          context.shadowBlur = 5;
        } else {
          context.shadowBlur = 0;
        }
        context.stroke();
      }
    }
    context.shadowBlur = 0;

    // The bright points follow each ribbon as it moves.
    for (let index = 0; index < 6; index += 1) {
      const ribbon = index % 3;
      const line = [5, 11, 18, 8, 14, 20][index];
      const u = [0.12, 0.31, 0.49, 0.67, 0.82, 0.94][index];
      const p = point(u, ribbon, line, drift);
      const color = index % 2 ? secondary : primary;
      const pulse = motion ? 0.5 + 0.5 * Math.sin(drift * 1.7 + index * 1.8) : 0.65;
      context.beginPath();
      context.arc(p.x, p.y, 1.2 + pulse * 0.7, 0, TAU);
      context.fillStyle = rgba(color, 0.94);
      context.shadowColor = rgba(color, 0.9);
      context.shadowBlur = 8 + pulse * 4;
      context.fill();
      context.shadowBlur = 0;
    }
  }

  function schedule() {
    if (destroyed || frame || !visible || !motionEnabled()) return;
    frame = window.requestAnimationFrame(tick);
  }

  function tick(timestamp) {
    frame = 0;
    if (destroyed || !visible) return;
    if (timestamp - previousFrame >= 1000 / 24) {
      const delta = previousFrame ? Math.min(0.08, (timestamp - previousFrame) / 1000) : 1 / 24;
      time += delta;
      previousFrame = timestamp;
      paint(time);
    }
    schedule();
  }

  function syncTheme() {
    const styles = getComputedStyle(canvas);
    primary = readHex(styles.getPropertyValue("--wave"), readHex(DEFAULT_PRIMARY));
    secondary = readHex(styles.getPropertyValue("--wave-alt"), readHex(DEFAULT_SECONDARY));
    paint(time);
    if (motionEnabled()) schedule();
    else if (frame) {
      window.cancelAnimationFrame(frame);
      frame = 0;
      previousFrame = 0;
    }
  }

  const themeObserver = new MutationObserver(syncTheme);
  themeObserver.observe(root, { attributes: true, attributeFilter: ["data-theme", "class"] });
  const resizeObserver = typeof ResizeObserver === "function" ? new ResizeObserver(resize) : null;
  resizeObserver?.observe(canvas);
  if (!resizeObserver) window.addEventListener("resize", resize, { passive: true });
  const visibilityObserver = typeof IntersectionObserver === "function"
    ? new IntersectionObserver((entries) => {
      visible = entries.some((entry) => entry.isIntersecting);
      if (visible) {
        paint(time);
        schedule();
      } else if (frame) {
        window.cancelAnimationFrame(frame);
        frame = 0;
        previousFrame = 0;
      }
    })
    : null;
  visibilityObserver?.observe(canvas);
  reducedMotion?.addEventListener?.("change", syncTheme);
  resize();

  return function unmountWave() {
    if (destroyed) return;
    destroyed = true;
    if (frame) window.cancelAnimationFrame(frame);
    themeObserver.disconnect();
    resizeObserver?.disconnect();
    visibilityObserver?.disconnect();
    if (!resizeObserver) window.removeEventListener("resize", resize);
    reducedMotion?.removeEventListener?.("change", syncTheme);
    context.clearRect(0, 0, width, height);
  };
}
