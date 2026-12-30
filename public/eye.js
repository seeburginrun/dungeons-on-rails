// A small first-person view of the map, in the style of old dungeon crawlers. It is drawn from the players' map, so it never shows more than they may see.
import { html, useLayoutEffect, useRef, useState } from './vendor/preact-htm.js';
import { Piece } from './ui.js';
import { dot, partOf, usePainted } from './ground.js';

const W = 176, H = 112, F = W / 2, BACK = 0.4; // Pixels, then pixels per square at one square away, then how far behind the middle of the square the eye is.
const WAYS = [['north', 0, -1], ['east', 1, 0], ['south', 0, 1], ['west', -1, 0]];
const chance = (a, b) => { const n = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return n - Math.floor(n); };

const shades = {};
/** A colour token as red, green and blue. */
function rgb(token) {
  const kept = `${document.documentElement.dataset.world} ${token}`;
  if (shades[kept]) return shades[kept];
  const g = Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d');
  g.fillStyle = getComputedStyle(document.documentElement).getPropertyValue(token).trim();
  g.fillRect(0, 0, 1, 1);
  return (shades[kept] = [...g.getImageData(0, 0, 1, 1).data].slice(0, 3));
}
const FLOOR = { f: '--map-floor', O: '--map-floor', g: '--map-grass', t: '--map-grass', d: '--map-dirt', w: '--map-water', p: '--map-deep', m: '--map-mud', i: '--map-ice', l: '--map-lava' };

/** Paints the scene, and returns how far away the nearest solid thing is in each column. */
function paint(g, map, at, [, dx, dy]) {
  const { cols, rows } = map, img = g.createImageData(W, H), px = img.data, depth = new Float32Array(W);
  const x0 = at.x + 0.5 - dx * BACK, y0 = at.y + 0.5 - dy * BACK, outside = /[gt]/.test(map.terrain);
  const cell = (x, y) => (x < 0 || y < 0 || x >= cols || y >= rows || (map.fogOn && map.fog[y * cols + x] !== '1') ? '?' : map.terrain[y * cols + x]);
  const put = (x, y, token, light) => { const c = rgb(token), i = (y * W + x) * 4; for (let k = 0; k < 3; k++) px[i + k] = c[k] * light; px[i + 3] = 255; };
  const daub = (x, y, c, light) => { const i = (y * W + x) * 4; for (let k = 0; k < 3; k++) px[i + k] = c[k] * light; px[i + 3] = 255; };
  const dim = (d) => 1 / (1 + d * 0.16), lamp = (x, y) => (map.dark ? [0.05, 0.38, 0.65, 1][map.glow?.[y * cols + x] ?? 0] ?? 1 : 1);

  for (let x = 0; x < W; x++) {
    const side = (2 * (x + 0.5)) / W - 1, rx = dx - dy * side, ry = dy + dx * side;
    let cx = Math.floor(x0), cy = Math.floor(y0), flat = false, far = 0, what = '';
    const sx = Math.sign(rx) || 1, sy = Math.sign(ry) || 1, ax = Math.abs(1 / rx), ay = Math.abs(1 / ry);
    let nx = (sx > 0 ? cx + 1 - x0 : x0 - cx) * ax, ny = (sy > 0 ? cy + 1 - y0 : y0 - cy) * ay;
    while (!'#WD?'.includes(what = cell(cx, cy)) || !far) {
      if (nx < ny) { far = nx; nx += ax; cx += sx; flat = false; } else { far = ny; ny += ay; cy += sy; flat = true; }
    }
    depth[x] = far;
    const tall = F / far, top = H / 2 - tall / 2, u = flat ? x0 + rx * far - cx : y0 + ry * far - cy, light = dim(far) * (flat ? 1 : 0.8) * lamp(cx, cy);
    for (let y = 0; y < H; y++) {
      const v = (y + 0.5 - top) / tall;
      if (v >= 0 && v < 1) {
        if (what === '?') { put(x, y, '--map-fog', 0.75 + 0.25 * chance(x >> 3, y >> 3)); continue; }
        if (what === 'W' && v > 0.25 && v < 0.65 && u > 0.18 && u < 0.82) { put(x, y, Math.abs(u - 0.5) < 0.03 || Math.abs(v - 0.45) < 0.02 ? '--map-ink' : '--map-pane', dim(far)); continue; }
        const pic = what === 'D' ? dot('door', u, v) : dot('bricks', cx + cy + u, v);
        if (pic) { daub(x, y, pic, light * 1.15); continue; }
        const row = Math.floor(v * 4), along = u * 2 + (row % 2) / 2, brick = Math.floor(along);
        if (what === 'D' && u > 0.1 && u < 0.9 && v > 0.1) {
          const knob = Math.abs(u - 0.78) < 0.04 && Math.abs(v - 0.56) < 0.04, iron = Math.abs(v - 0.3) < 0.03 || Math.abs(v - 0.8) < 0.03 || (u * 6) % 1 < 0.1;
          put(x, y, knob ? '--map-glow' : iron ? '--map-ink' : '--map-door', light);
        } else put(x, y, (v * 4) % 1 < 0.1 || along % 1 < 0.06 ? '--map-ink' : '--map-wall-top', light * (0.85 + 0.3 * chance(cx * 31 + cy * 17 + brick, row)));
        continue;
      }
      const down = v >= 1, d = F / 2 / Math.abs(y + 0.5 - H / 2), wx = x0 + rx * d, wy = y0 + ry * d;
      if (!down && outside) { put(x, y, '--view-sky', (0.7 + (y / H) * 0.6) * (map.dark ? 0.2 : 1)); continue; }
      const a = wx - Math.floor(wx), b = wy - Math.floor(wy), line = a < 0.04 || b < 0.04;
      if (!down) { put(x, y, '--map-wall', dim(d) * (line ? 0.6 : 0.9) * lamp(Math.floor(wx), Math.floor(wy))); continue; }
      const c = cell(Math.floor(wx), Math.floor(wy)), pic = dot(partOf(c) ?? 'floor', wx / 4, wy / 4);
      if (pic) { daub(x, y, pic, dim(d) * lamp(Math.floor(wx), Math.floor(wy))); continue; }
      const wave = 'wpl'.includes(c) && Math.sin(wx * 9 + Math.sin(wy * 7)) > 0.7;
      put(x, y, FLOOR[c] ?? '--map-floor', dim(d) * lamp(Math.floor(wx), Math.floor(wy)) * (wave ? 1.15 : line && !'gtwpmil'.includes(c) ? 0.7 : 0.85 + 0.15 * chance(Math.floor(wx * 6), Math.floor(wy * 6))));
    }
  }

  // Trees, far ones first. They count as solid for whatever stands behind them.
  const trees = [];
  for (let i = 0; i < map.terrain.length; i++) if (map.terrain[i] === 't') { const s = spot(i % cols + 0.5, Math.floor(i / cols) + 0.5, at, dx, dy); if (s.depth > 0.5 && s.depth < 12) trees.push(s); }
  for (const { x: mid, depth: d } of trees.sort((a, b) => b.depth - a.depth)) {
    const tall = (F / d) * 1.3, foot = H / 2 + F / d / 2;
    for (let x = Math.max(0, Math.floor(mid - tall / 2)); x < Math.min(W, mid + tall / 2); x++) {
      if (depth[x] < d) continue;
      const u = (x + 0.5 - mid) / tall;
      for (let y = Math.max(0, Math.floor(foot - tall)); y < Math.min(H, foot); y++) {
        const v = (foot - y - 0.5) / tall, leaf = Math.hypot(u, v - 0.62) < 0.34 + 0.05 * Math.sin(Math.atan2(v - 0.62, u) * 7);
        const pic = leaf && dot('tree', u * 1.2 + 1, v * 1.2);
        if (pic) daub(x, y, pic, dim(d));
        else if (leaf) put(x, y, '--map-tree', dim(d) * (0.8 + 0.35 * chance(Math.floor(u * 14), Math.floor(v * 14))));
        else if (v < 0.4 && Math.abs(u) < 0.05) put(x, y, '--map-door', dim(d) * 0.8);
      }
      if (Math.abs(u) < 0.25) depth[x] = d;
    }
  }
  g.putImageData(img, 0, 0);
  return depth;
}
/** Where a point on the map lands in the picture. */
function spot(x, y, at, dx, dy) {
  const rx = x - (at.x + 0.5 - dx * BACK), ry = y - (at.y + 0.5 - dy * BACK), depth = rx * dx + ry * dy;
  return { depth, x: W / 2 + ((ry * dx - rx * dy) / depth) * F };
}

/** piece: whose eyes these are. onWalk(x, y): one step forward, or null when they may not move. onFlip: called when it opens or shuts. */
export function Eye({ map, piece, heroes, onWalk, onFlip }) {
  const canvas = useRef(), was = useRef(piece), [way, setWay] = useState(0), [depth, setDepth] = useState(null), [open, setOpen] = useState(() => localStorage.getItem('dor.eye') !== 'off');
  const [name, dx, dy] = WAYS[way], painted = usePainted();
  // Look the way they walked.
  useLayoutEffect(() => {
    const x = piece.x - was.current.x, y = piece.y - was.current.y;
    was.current = piece;
    if (x || y) setWay(Math.abs(x) > Math.abs(y) ? (x > 0 ? 1 : 3) : y > 0 ? 2 : 0);
  }, [piece.x, piece.y]);
  useLayoutEffect(() => { if (open) setDepth(paint(canvas.current.getContext('2d'), map, piece, WAYS[way])); }, [open, way, piece.x, piece.y, map.id, map.terrain, map.fog, map.fogOn, map.glow, map.dark, painted]);
  const flip = () => { localStorage.setItem('dor.eye', open ? 'off' : 'on'); setOpen(!open); onFlip(); };
  if (!open) return html`<button type="button" class="btn eye-open" data-tip="See the map through your hero’s eyes." onClick=${flip}>My view</button>`;

  const others = !depth ? [] : Object.values(map.tokens).filter((t) => t.id !== piece.id).flatMap((t) => {
    const s = spot(t.x + t.size / 2, t.y + t.size / 2, piece, dx, dy), size = (F / s.depth) * Math.min(1.1, 0.6 + t.size * 0.1), left = s.x - size / 2;
    if (s.depth < 0.5) return [];
    let from = null, to = null;
    for (let x = Math.max(0, Math.floor(left)); x < Math.min(W, left + size); x++) if (depth[x] > s.depth) { from ??= x; to = x + 1; }
    if (from === null) return [];
    const cut = (n) => `${Math.max(0, Math.min(100, (n / size) * 100))}%`;
    return [{ t, far: s.depth, style: { left: `${(left / W) * 100}%`, top: `${((H / 2 + F / s.depth / 2 - size) / H) * 100}%`, width: `${(size / W) * 100}%`, height: `${(size / H) * 100}%`, clipPath: `inset(0 ${cut(left + size - to)} 0 ${cut(from - left)})` } }];
  }).sort((a, b) => b.far - a.far);
  const arrow = (d) => html`<svg viewBox="0 0 24 24" aria-hidden="true"><path d=${d} /></svg>`;
  return html`<section class="eye" aria-label="My view" data-help="What your hero sees. Turn left or right, or walk forward one square.">
    <div class="eye-view"><canvas ref=${canvas} width=${W} height=${H} role="img" aria-label=${`Looking ${name}`}></canvas>
      ${others.map(({ t, style }) => html`<span class=${`eye-one ${t.status === 'Down' || heroes[t.heroId]?.hp <= 0 ? 'is-down' : ''}`} key=${t.id} style=${style}><${Piece} who=${heroes[t.heroId] ?? t} /></span>`)}
      <button type="button" class="eye-hide" onClick=${flip}>Hide</button></div>
    <div class="eye-keys"><button type="button" class="btn" aria-label="Turn left" onClick=${() => setWay((way + 3) % 4)}>${arrow('M20 19v-6a4 4 0 0 0-4-4H5M10 4 5 9l5 5')}</button>
      <button type="button" class="btn" aria-label="Walk forward" disabled=${!onWalk || piece.x + dx < 0 || piece.y + dy < 0 || piece.x + dx >= map.cols || piece.y + dy >= map.rows} onClick=${() => onWalk(piece.x + dx, piece.y + dy)}>${arrow('M12 20V5M6 11l6-6 6 6')}</button>
      <button type="button" class="btn" aria-label="Turn right" onClick=${() => setWay((way + 1) % 4)}>${arrow('M4 19v-6a4 4 0 0 1 4-4h11M14 4l5 5-5 5')}</button></div></section>`;
}
