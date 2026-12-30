// The fog of war: a soft bank of cloud that drifts, thins out when squares are cleared and rolls back in when they are covered.
import { html, useLayoutEffect, useRef } from './vendor/preact-htm.js';
import { still } from './motion.js';

const R = 12, M = 4, FADE = 800, DRIFT = 66; // Pixels per square in the fog and in its outline, then milliseconds: to clear a square, and between frames.
const css = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
const sheet = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });

/** Cloud that repeats without a seam: smooth noise at four sizes, stored as see-through mist. */
const clouds = {}; // One for each world, because the colour differs.
function mist() {
  const world = document.documentElement.dataset.world;
  if (clouds[world]) return clouds[world];
  const n = 128, cloud = sheet(n, n), g = cloud.getContext('2d'), px = g.createImageData(n, n), ease = (t) => t * t * (3 - 2 * t);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    let v = 0;
    for (let k = 0, cells = 4, size = 0.5; k < 4; k++, cells *= 2, size /= 2) {
      const a = (x / n) * cells, b = (y / n) * cells, i = Math.floor(a), j = Math.floor(b), u = ease(a - i), w = ease(b - j);
      const at = (p, q) => { const s = Math.sin((p % cells) * 127.1 + (q % cells) * 311.7 + k * 74.7) * 43758.5453; return s - Math.floor(s); };
      v += size * ((at(i, j) * (1 - u) + at(i + 1, j) * u) * (1 - w) + (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * w);
    }
    px.data[(y * n + x) * 4 + 3] = 255 * Math.max(0, Math.min(1, (v - 0.35) * 2.6));
  }
  g.putImageData(px, 0, 0);
  g.globalCompositeOperation = 'source-in';
  g.fillStyle = css('--map-mist');
  g.fillRect(0, 0, n, n);
  return (clouds[world] = cloud);
}

/** wet and layer: brush strokes not saved yet. nudge: a ref that receives a function to call when any of them change. */
export function Fog({ map, dm, wet, layer, nudge }) {
  const canvas = useRef(), latest = useRef();
  latest.current = { map, wet, layer };
  useLayoutEffect(() => {
    const { cols, rows } = map, g = canvas.current.getContext('2d'), outline = sheet((cols + 2) * M, (rows + 2) * M), o = outline.getContext('2d');
    const level = new Float32Array(cols * rows), base = css('--map-fog');
    let frame = 0, last = 0, first = true, cloud = null, pattern = null;

    const paint = (now) => {
      const { map: m, wet: w, layer: l } = latest.current, step = first || still() ? 1 : (now - last) / FADE;
      let changed = first, fading = false, any = false;
      for (let i = 0; i < level.length; i++) {
        const goal = m.fogOn && (l === 'fog' && w.current.has(i) ? w.current.get(i) : m.fog[i]) !== '1' ? 1 : 0;
        if (level[i] !== goal) { level[i] = goal ? Math.min(1, level[i] + step) : Math.max(0, level[i] - step); changed = true; fading ||= level[i] !== goal; }
        any ||= level[i] > 0;
      }
      last = now;
      first = false;
      if (changed) {
        // Each square reaches a little past its own edge. The softness falls on cleared squares, so a covered square never shows through.
        o.clearRect(0, 0, outline.width, outline.height);
        for (let i = 0; i < level.length; i++) {
          if (!level[i]) continue;
          const x = ((i % cols) + 1) * M, y = (Math.floor(i / cols) + 1) * M;
          o.globalAlpha = level[i] * 0.4;
          o.fillRect(x - 1, y - 2, M + 2, M + 4);
          o.fillRect(x - 2, y - 1, M + 4, M + 2);
          o.globalAlpha = level[i];
          o.fillRect(x - 1, y - 1, M + 2, M + 2);
        }
      }
      const W = cols * R, H = rows * R, t = still() ? 0 : now / 1000;
      g.globalCompositeOperation = 'source-over';
      g.clearRect(0, 0, W, H);
      if (any) {
        const bank = (x, y) => g.drawImage(outline, M, M, cols * M, rows * M, x, y, W, H);
        bank(0, 0);
        g.globalAlpha = 0.35;
        bank(Math.sin(t * 0.5) * 3, Math.cos(t * 0.37) * 3);
        bank(Math.sin(t * 0.31 + 2) * -4, Math.cos(t * 0.43 + 1) * 4);
        g.globalAlpha = 1;
        g.globalCompositeOperation = 'source-in';
        g.fillStyle = base;
        g.fillRect(0, 0, W, H);
        g.globalCompositeOperation = 'source-atop';
        // Kept, because Firefox holds on to every pattern: a new one for each frame leaked about 40 MB a minute.
        if (cloud !== mist()) { cloud = mist(); pattern = g.createPattern(cloud, 'repeat'); }
        g.fillStyle = pattern;
        const drift = (k, x, y) => { g.setTransform(k, 0, 0, k, x, y); g.fillRect(-x / k, -y / k, W / k, H / k); g.resetTransform(); };
        drift(1, t * 3, t * 1.2);
        drift(1.6, t * -2, t * 1.7);
      }
      return { fading, any };
    };
    const run = (now) => {
      frame = requestAnimationFrame(run);
      if (now - last < DRIFT && !busy.fading) return;
      after(paint(now));
    };
    let busy = {};
    const after = (state) => {
      busy = state;
      if (still() || !state.any) { cancelAnimationFrame(frame); frame = 0; } else frame ||= requestAnimationFrame(run);
    };
    // Nothing was moving, so the fade starts now and not from the last time the fog was drawn.
    nudge.current = () => { const now = performance.now(); if (!frame) last = now - 16; after(paint(Math.max(now, last))); };
    const flip = () => nudge.current?.();
    nudge.current();
    const device = matchMedia('(prefers-reduced-motion: reduce)');
    device.addEventListener('change', flip);
    return () => { cancelAnimationFrame(frame); device.removeEventListener('change', flip); nudge.current = null; };
  }, []);
  return html`<canvas class=${`fog ${dm ? 'fog--dm' : ''}`} ref=${canvas} width=${map.cols * R} height=${map.rows * R}></canvas>`;
}
