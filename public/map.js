// The battle map: pan, pinch, drag pieces, paint. One canvas for ground and grid, one for fog; pieces are buttons on top.
import { html, useEffect, useLayoutEffect, useRef, useState } from './vendor/preact-htm.js';
import { art, Piece, PropFace, toast } from './ui.js';
import { Cloth, HEM, Wear } from './cloth.js';
import { propNames } from './worlds.js';
import { doorBeside, doorUpright, feet, PROPS, SLOW, slowOn, walk, wayTo } from './rules.js';
import { Fog } from './fog.js';
import { fill, GRAIN, painted, partOf, sheet, sprite, usePainted } from './ground.js';
import { drawClutter, Life } from './life.js';

/** What stairs, traps, messages and pins look like on the map. */
const SPOT_PICS = { trap: 'M6 32h36M10 32l4-14 4 14M20 32l4-18 4 18M30 32l4-14 4 14', stairs: 'M8 36h8v-7h8v-7h8v-7h8', message: 'M9 11h30v19H24l-8 8v-8H9z', pin: 'M24 41C15 30 13 25 13 19a11 11 0 0 1 22 0c0 6-2 11-11 22zM24 15a4 4 0 1 0 .01 0' };
const SPOT_NAMES = { trap: 'Trap', stairs: 'Stairs', message: 'Message', pin: 'Pin' };
/** Where people point, for five seconds each. What was there before this screen opened stays away. */
function usePoints(points) {
  const seen = useRef(null), [shown, setShown] = useState([]);
  useEffect(() => {
    const fresh = seen.current ? (points ?? []).filter((p) => !seen.current.has(p.id)) : [];
    seen.current = new Set((points ?? []).map((p) => p.id));
    if (!fresh.length) return;
    setShown((s) => [...s.filter((p) => !fresh.some((n) => n.who.name === p.who.name)), ...fresh]);
    setTimeout(() => setShown((s) => s.filter((p) => !fresh.includes(p))), 5000);
  }, [points?.map((p) => p.id).join()]);
  return shown;
}

export const CELL = 48;
const css = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
const GROUND = { f: '--map-floor', g: '--map-grass', d: '--map-dirt', w: '--map-water', p: '--map-deep', m: '--map-mud', i: '--map-ice', l: '--map-lava', '#': '--map-wall', W: '--map-wall', D: '--map-floor', O: '--map-floor', t: '--map-grass' };

/** The same "random" number every time for a square, so the ground does not shimmer when it is redrawn. */
const chance = (i, k) => { const n = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return n - Math.floor(n); };
/** Pen marks that make each kind of ground look hand drawn. */
function marks(g, c, i, x, y, colour, paints) {
  if (c === 't' && sprite('tree')) return;
  const r = (k) => chance(i, k), at = (k) => 6 + r(k) * (CELL - 12), line = (...pts) => { g.beginPath(); pts.forEach(([a, b], n) => (n ? g.lineTo(x + a, y + b) : g.moveTo(x + a, y + b))); g.stroke(); };
  const wave = (h, w) => { g.beginPath(); g.moveTo(x + w, y + h); g.bezierCurveTo(x + w + 6, y + h - 6, x + w + 10, y + h + 6, x + w + 18, y + h); g.stroke(); };
  g.strokeStyle = g.fillStyle = colour('--map-ink');
  g.lineCap = 'round';
  g.globalAlpha = r(0) * 0.09;
  g.fillRect(x, y, CELL, CELL);
  g.globalAlpha = 0.4;
  g.lineWidth = 1.4;
  // Painted ground has its own detail. Only a tree still needs its shape drawn.
  if (c !== 't' && paints('#W'.includes(c) ? 'wall' : partOf(c))) { g.globalAlpha = 1; return; }
  if (c === 'g') for (let k = 1; k < 4; k++) if (r(k) > 0.45) { const a = at(k + 3), b = at(k + 6); line([a - 4, b - 5], [a - 1, b], [a, b - 7], [a + 1, b], [a + 5, b - 4]); }
  if (c === 'd') for (let k = 1; k < 5; k++) if (r(k) > 0.5) { g.beginPath(); g.ellipse(x + at(k + 4), y + at(k + 8), 1.5 + r(k + 12) * 2, 1.3, 0, 0, 7); g.stroke(); }
  if (c === 'f') { const a = 14 + r(1) * 20, b = 14 + r(2) * 20; g.globalAlpha = 0.28; line([0, b], [CELL, b]); line([a, 0], [a, b]); line([CELL - a, b], [CELL - a, CELL]); }
  if (c === 'w' || c === 'p') { wave(12 + r(1) * 10, 3 + r(2) * 14); wave(30 + r(3) * 10, 8 + r(4) * 16); }
  if (c === 'm') for (let k = 1; k < 4; k++) { g.beginPath(); g.ellipse(x + at(k + 4), y + at(k + 8), 4 + r(k + 12) * 5, 2.4, 0, 0, 7); g.stroke(); }
  if (c === 'i') { const a = at(1), b = at(2); line([a - 9, b + 6], [a, b], [a + 5, b - 9]); line([a, b], [a + 11, b + 5]); }
  if (c === 'l') { g.globalAlpha = 0.85; g.strokeStyle = colour('--map-glow'); g.lineWidth = 2.5; wave(12 + r(1) * 10, 3 + r(2) * 14); wave(30 + r(3) * 10, 8 + r(4) * 16); }
  if (c === '#' && r(1) > 0.4) { const a = at(2), b = 8 + r(3) * 12; line([a - 6, b + 5], [a, b], [a + 7, b + 3]); }
  if (c === 't') {
    const puffs = [0, 1, 2, 3, 4].map((k) => { const a = (k / 5) * 6.283 + r(1); return [x + CELL / 2 + Math.cos(a) * 11, y + CELL / 2 + Math.sin(a) * 10, 10 + r(k + 2) * 3]; });
    if (paints('tree')) { g.globalAlpha = 0.3; g.beginPath(); g.ellipse(x + CELL / 2 + 4, y + CELL / 2 + 6, 23, 21, 0, 0, 7); g.fill(); }
    g.globalAlpha = 1;
    g.lineWidth = 3;
    for (const [a, b, s] of puffs) { g.beginPath(); g.arc(a, b, s, 0, 7); g.stroke(); }
    g.fillStyle = paints('tree') ?? colour('--map-tree');
    for (const [a, b, s] of [...puffs, [x + CELL / 2, y + CELL / 2, 12]]) { g.beginPath(); g.arc(a, b, s, 0, 7); g.fill(); }
    // Painted leaves are close to painted grass, so the lower side gets darker to lift the tree off the ground.
    if (paints('tree')) { const shade = g.createRadialGradient(x + CELL * 0.4, y + CELL * 0.35, 4, x + CELL / 2, y + CELL / 2, CELL / 2); shade.addColorStop(0, 'transparent'); shade.addColorStop(1, colour('--map-ink')); g.fillStyle = shade; g.globalAlpha = 0.65; g.beginPath(); for (const [a, b, s] of puffs) { g.moveTo(a + s, b); g.arc(a, b, s, 0, 7); } g.fill(); }
    g.globalAlpha = 0.5;
    g.lineWidth = 1.5;
    for (const [a, b] of puffs.slice(0, 3)) { g.beginPath(); g.arc(a, b, 5, 3.4, 5.6); g.stroke(); }
  }
  g.globalAlpha = 1;
}
/** Lays the door picture over a door that has just been filled, with an ink edge. */
function wood(g, x, y, w, h, colour) {
  const pic = painted('door');
  if (!pic) { g.strokeStyle = colour('--map-ink'); g.lineWidth = 1.4; g.stroke(); return; }
  const { naturalWidth: a, naturalHeight: b } = pic.img, k = Math.min(a / w, b / h);
  g.save();
  g.clip();
  g.drawImage(pic.img, 0, 0, w * k, h * k, x, y, w, h);
  g.restore();
  g.strokeStyle = colour('--map-ink');
  g.lineWidth = 1.5;
  g.stroke();
}
/** A shut door fills the gap in its wall. An open one has swung back against the side, out of the way. Drawn for a wall that runs across, and turned for one that runs up and down. */
function door(g, x, y, open, upright, colour) {
  const box = open ? [3, 4, CELL * 0.18, CELL - 8] : [5, CELL * 0.3, CELL - 10, CELL * 0.4];
  g.save();
  g.translate(x + CELL / 2, y + CELL / 2);
  if (upright) g.rotate(Math.PI / 2);
  g.translate(-CELL / 2, -CELL / 2);
  g.fillStyle = colour('--map-door');
  g.beginPath();
  g.roundRect(...box, 4);
  g.fill();
  wood(g, ...box, colour);
  g.restore();
}
/** A pane of glass across the wall, with a bar in the middle. */
function glass(g, x, y, upright, colour) {
  g.save();
  g.translate(x + CELL / 2, y + CELL / 2);
  if (upright) g.rotate(Math.PI / 2);
  g.fillStyle = colour('--map-door');
  g.fillRect(-CELL / 2 + 4, -9, CELL - 8, 18);
  g.fillStyle = colour('--map-pane');
  for (const side of [-1, 1]) g.fillRect(side < 0 ? -CELL / 2 + 7 : 2, -6, CELL / 2 - 9, 12);
  g.restore();
}
/** An ink line wherever wall, water, ice or lava meets something else. An open door is part of the floor, so no line crosses the way through. Squares nobody has seen yet get none. */
function shores(g, { cols, rows }, at, colour) {
  const kind = (c) => ('#wil'.includes(c) ? c : 'DW'.includes(c) ? '#' : c === 'p' ? 'w' : '.');
  g.strokeStyle = colour('--map-ink');
  g.lineWidth = 3;
  g.beginPath();
  for (let i = 0; i < cols * rows; i++) {
    const c = at('terrain', i), x = (i % cols) * CELL, y = Math.floor(i / cols) * CELL, right = x < (cols - 1) * CELL && at('terrain', i + 1), below = y < (rows - 1) * CELL && at('terrain', i + cols);
    if (c === '0') continue;
    if (right && right !== '0' && kind(right) !== kind(c)) { g.moveTo(x + CELL, y); g.lineTo(x + CELL, y + CELL); }
    if (below && below !== '0' && kind(below) !== kind(c)) { g.moveTo(x, y + CELL); g.lineTo(x + CELL, y + CELL); }
  }
  g.stroke();
}

/** Sharper than one dot for each pixel, but small enough for an iPad, which refuses canvases over about 16 million dots. */
export const sharp = (map) => Math.min(2, Math.sqrt(16e6 / (map.cols * map.rows * CELL * CELL)));

/** A picture in duller, darker colours, so it stays solid but behind the characters. */
function dulled(pic, tint) {
  const c = sheet(pic.naturalWidth, pic.naturalHeight), g = c.getContext('2d');
  g.drawImage(pic, 0, 0);
  g.globalCompositeOperation = 'source-atop';
  for (const [colour, much] of [[tint, 0.28], ['#14160e', 0.2]]) { g.globalAlpha = much; g.fillStyle = colour; g.fillRect(0, 0, c.width, c.height); }
  return c;
}

export function draw(canvas, map, wet, layer) {
  const known = {}, fills = {}, colour = (name) => (known[name] ??= css(name));
  // Pixel ground is drawn small, then made bigger, so trees, doors and edges turn into the same big pixels.
  const { cols, rows } = map, small = art().pixels && sheet(cols * GRAIN, rows * GRAIN), g = canvas.getContext('2d'), low = small ? small.getContext('2d') : g, k = sharp(map), paints = (part) => (fills[part] ??= fill(low, part, CELL));
  g.setTransform(1, 0, 0, 1, 0, 0);
  const at = (which, i) => (layer === which && wet.has(i) ? wet.get(i) : map[which][i]);
  g.clearRect(0, 0, canvas.width, canvas.height);
  if (!map.image) { g.fillStyle = css('--map-void'); g.fillRect(0, 0, canvas.width, canvas.height); }
  g.scale(k, k);
  if (small) low.scale(GRAIN / CELL, GRAIN / CELL);
  for (let i = 0; i < cols * rows; i++) {
    const c = at('terrain', i), x = (i % cols) * CELL, y = Math.floor(i / cols) * CELL;
    if (c === '0') continue;
    low.fillStyle = paints('#W'.includes(c) ? 'bricks' : partOf(c)) ?? colour(GROUND[c]);
    low.fillRect(x, y, CELL, CELL);
    if ('#W'.includes(c)) { low.fillStyle = paints('wall') ?? colour('--map-wall-top'); low.fillRect(x, y, CELL, i + cols >= cols * rows || '#W'.includes(at('terrain', i + cols)) ? CELL : CELL * 0.62); }
    marks(low, c, i, x, y, colour, paints);
    if (c === 'W') glass(low, x, y, doorUpright((n) => at('terrain', n), cols, rows, i), colour);
    if ('DO'.includes(c)) door(low, x, y, c === 'O', map.walls ? doorBeside(map.walls, i % cols, Math.floor(i / cols)) : doorUpright((n) => at('terrain', n), cols, rows, i), colour);
  }
  shores(low, map, at, colour);
  if (small) { g.imageSmoothingEnabled = false; g.drawImage(small, 0, 0, cols * CELL, rows * CELL); }
  drawClutter(g, layer === 'terrain' && wet.size ? { ...map, terrain: [...map.terrain].map((_, i) => at('terrain', i)).join('') } : map);
  // Trees with a picture stand on the bottom of their square and reach a little over the one above.
  if (sprite('tree')) for (let i = 0; i < cols * rows; i++) if (at('terrain', i) === 't') {
    const pic = sprite(`tree${['', '-2', '-3', '-4'][Math.floor(chance(i, 5) * 4)]}`) ?? sprite('tree'), x = ((i % cols) + 0.5) * CELL, y = (Math.floor(i / cols) + 1) * CELL, big = CELL * (i < cols ? 1.1 : 1.35);
    g.fillStyle = 'rgba(0,0,0,.32)'; g.beginPath(); g.ellipse(x, y - 5, CELL * 0.36, CELL * 0.13, 0, 0, 7); g.fill();
    g.drawImage(pic.dull ??= dulled(pic, colour('--map-tree')), x - big / 2, y - big * 0.96, big, big);
  }
  g.strokeStyle = css('--map-line');
  g.lineWidth = 1;
  g.beginPath();
  for (let x = 0; x <= cols; x++) { g.moveTo(x * CELL, 0); g.lineTo(x * CELL, rows * CELL); }
  for (let y = 0; y <= rows; y++) { g.moveTo(0, y * CELL); g.lineTo(cols * CELL, y * CELL); }
  g.stroke();
  // Painted ground is busier, so the squares need a stronger line to be counted.
  if (!map.image && paints('floor')) { g.lineWidth = 1.5; g.stroke(); g.stroke(); }
}

/** The part of the map the kids can see: cleared fog, the pieces and the gold flag, with a square of space around it. */
function seen(map, flag) {
  const xs = Object.values(map.tokens).flatMap((t) => [t.x, t.x + t.size - 1]), ys = Object.values(map.tokens).flatMap((t) => [t.y, t.y + t.size - 1]);
  if (!map.fogOn) return { x: 0, y: 0, w: map.cols, h: map.rows };
  for (let i = 0; i < map.fog.length; i++) if (map.fog[i] === '1') { xs.push(i % map.cols); ys.push(Math.floor(i / map.cols)); }
  if (!xs.length) return { x: 0, y: 0, w: map.cols, h: map.rows };
  if (flag) { xs.push(flag.x); ys.push(flag.y); }
  const x = Math.min(...xs) - 1, y = Math.min(...ys) - 1;
  return { x, y, w: Math.max(...xs) + 2 - x, h: Math.max(...ys) + 2 - y };
}

/**
 * tool: null to move about, or { layer, value, size } to paint.
 * guide: for a piece that has to walk, gives { from, reach, show }. Walls and shut doors stop it, and so does reach, in feet, when there is one. show marks the squares it can get to.
 * walker: the piece this screen may walk by pressing a square. A line shows the way, with a number for each step.
 * onPick: gets the piece that was pressed or null, and the square.
 * flip: turned half way round, names and all, for somebody across the table.
 * exit: the gold flag, as { x, y, name }. It marks the goal, or the way to the place called name. An arrow at the edge points to it when it is out of view.
 * focus: the part to keep in view, as { x, y, w, h } in squares. The map follows it when it moves.
 * own: the piece of the hero on this screen. It stays clear of My view. peek: changes when My view opens or shuts.
 * points: where people point now. onPoint: gets the square somebody holds a finger on.
 * shades: squares to colour in, as [{ id, cells, tone, label }].
 * onAim: while somebody aims a spell, gets the spot they press or drag to, in squares.
 * centre: a ref that receives a function returning the cell in the middle of the view.
 */
export function MapView({ map, heroes, dm, tool, canMove, onMove, onPaint, onPick, guide, walker, picked, turn, centre, focus, own, peek, exit, flip, points, onPoint, shades = [], onAim }) {
  const port = useRef(), world = useRef(), canvas = useRef(), mist = useRef(), arrow = useRef(), look = useRef(), hold = useRef(), pointed = usePoints(points), latest = pointed.at(-1), view = useRef({ x: 0, y: 0, s: 1, touched: false });
  const pointers = useRef(new Map()), gesture = useRef(null), wet = useRef(new Map()), poke = useRef();
  const [drag, setDrag] = useState(null), [goal, setGoal] = useState(null), paint = usePainted();

  /** Where a finger is, as if the map had not been turned round. */
  const spun = useRef(flip);
  spun.current = flip;
  const where = (e) => { const b = port.current.getBoundingClientRect(); return spun.current ? { x: b.left + b.right - e.clientX, y: b.top + b.bottom - e.clientY } : { x: e.clientX, y: e.clientY }; };
  const place = () => { const v = view.current; const box = port.current.getBoundingClientRect(); world.current.style.transform = `${flip ? `translate(${box.width}px, ${box.height}px) rotate(180deg) ` : ''}translate(${v.x}px, ${v.y}px) scale(${v.s})`; world.current.style.setProperty('--unzoom', Math.max(1, 1 / v.s)); point(); };
  const point = () => {
    aimArrow(arrow.current, exit);
    aimArrow(look.current, latest);
  };
  /** An arrow at the edge, towards something that is out of view. */
  const aimArrow = (el, exit) => {
    if (!el || !exit) return;
    const v = view.current, box = port.current.getBoundingClientRect(), far = (n, size) => (flip ? size - n : n), x = far(v.x + (exit.x + 0.5) * CELL * v.s, box.width), y = far(v.y + (exit.y + 0.5) * CELL * v.s, box.height), edge = 34, to = (n, max) => Math.max(edge, Math.min(max - edge, n)), ax = to(x, box.width), ay = to(y, box.height);
    el.hidden = x > 0 && y > 0 && x < box.width && y < box.height;
    el.style.transform = `translate(${ax - 24}px, ${ay - 24}px)`;
    el.firstElementChild.style.transform = `rotate(${Math.atan2(y - ay, x - ax)}rad)`;
  };
  // Where to put the map to see the middle of a box, without showing empty space past its sides or top.
  // The bottom may show a gap: the buttons and My view sit there, and would cover a hero in the last row.
  // Room for the torn edge of the cloth, and a little of the table.
  const GAP = 4;
  const over = (a, s, box) => {
    const rim = GAP + HEM * s;
    const w = map.cols * CELL * s, h = map.rows * CELL * s, x = box.width / 2 - (a.x + a.w / 2) * CELL * s, y = box.height / 2 - (a.y + a.h / 2) * CELL * s;
    if (!focus) return { x, y };
    const to = { x: w > box.width - 2 * rim ? Math.min(rim, Math.max(box.width - w - rim, x)) : (box.width - w) / 2, y: Math.min(Math.max(rim, (box.height - h) / 2), y) };
    // My view covers a corner. Slide the map up until their piece, and the squares round it, are clear.
    const eye = own && a === focus && port.current.parentElement.querySelector('.eye')?.getBoundingClientRect();
    if (eye && to.x + (own.x - 1) * CELL * s < eye.right - box.left) to.y -= Math.max(0, to.y + Math.min(map.rows, own.y + own.size + 1) * CELL * s - (eye.top - box.top));
    return to;
  };
  const fit = (all) => {
    const box = port.current.getBoundingClientRect(), a = dm ? { x: 0, y: 0, w: map.cols, h: map.rows } : (all !== true && focus) || seen(map, exit), s = Math.min(focus ? 2.4 : 1.6, (box.width - 2 * GAP) / (a.w * CELL + 2 * HEM), (box.height - 2 * GAP) / (a.h * CELL + 2 * HEM));
    if (!box.width) return;
    view.current = { s, ...over(a, s, box), touched: false };
    place();
  };
  const zoom = (k, px, py) => {
    const v = view.current, box = port.current.getBoundingClientRect(), cx = px ?? box.width / 2, cy = py ?? box.height / 2, s = Math.max(0.1, Math.min(4, v.s * k));
    view.current = { s, x: cx - ((cx - v.x) * s) / v.s, y: cy - ((cy - v.y) * s) / v.s, touched: true };
    place();
  };
  const redraw = () => { draw(canvas.current, map, wet.current, tool?.layer); mist.current?.(); };

  const latestFit = useRef(fit);
  latestFit.current = fit;
  useLayoutEffect(() => { fit(); }, [map.id, map.cols, map.rows, flip]);
  useLayoutEffect(() => { if (!dm && !view.current.touched) fit(); }, [map.fog, map.fogOn]);
  useLayoutEffect(() => { point(); });
  // Follow the action. A view somebody zoomed keeps its size, and only slides along.
  useLayoutEffect(() => {
    if (!focus || pointers.current.size) return;
    const v = view.current, box = port.current.getBoundingClientRect();
    world.current.style.transition = 'transform 350ms ease-out';
    if (v.touched) { Object.assign(v, over(focus, v.s, box)); place(); } else fit();
    const el = world.current, timer = setTimeout(() => { el.style.transition = ''; }, 400);
    return () => { clearTimeout(timer); el.style.transition = ''; };
  }, [focus && Object.values(focus).join(), peek]);
  useLayoutEffect(() => { redraw(); }, [map.id, map.terrain, map.fog, map.fogOn, map.image, map.props, paint, art().pixels]);
  useEffect(() => {
    const el = port.current, ro = new ResizeObserver(() => { if (!view.current.touched) latestFit.current(); });
    ro.observe(el);
    const wheel = (e) => { e.preventDefault(); const b = el.getBoundingClientRect(), p = where(e); zoom(Math.exp(-e.deltaY * 0.0015), p.x - b.left, p.y - b.top); };
    el.addEventListener('wheel', wheel, { passive: false });
    return () => { ro.disconnect(); el.removeEventListener('wheel', wheel); };
  }, [map.id, map.cols, map.rows]);
  if (centre) centre.current = () => { const b = port.current.getBoundingClientRect(), v = view.current, c = (n, max) => Math.max(0, Math.min(max - 1, Math.floor(n / v.s / CELL))); return { x: c(b.width / 2 - v.x, map.cols), y: c(b.height / 2 - v.y, map.rows) }; };

  const toMap = (e) => { const b = port.current.getBoundingClientRect(), v = view.current, p = where(e); return { x: (p.x - b.left - v.x) / v.s / CELL, y: (p.y - b.top - v.y) / v.s / CELL }; };
  const brush = (e) => {
    const end = toMap(e), g = gesture.current, from = g.last ?? end, steps = Math.max(1, Math.ceil(Math.max(Math.abs(end.x - from.x), Math.abs(end.y - from.y)) * 2));
    g.last = end;
    // Fill in between pointer events, so a quick stroke leaves no gaps.
    for (let i = 1; i <= steps; i++) dab({ x: from.x + ((end.x - from.x) * i) / steps, y: from.y + ((end.y - from.y) * i) / steps });
    redraw();
  };
  const dab = (p) => {
    const r = (tool.size - 1) / 2;
    for (let dy = 0; dy < tool.size; dy++) for (let dx = 0; dx < tool.size; dx++) {
      const x = Math.floor(p.x - r) + dx, y = Math.floor(p.y - r) + dy;
      if (x >= 0 && y >= 0 && x < map.cols && y < map.rows) wet.current.set(y * map.cols + x, tool.value);
    }
  };
  const spread = () => { const [a, b] = [...pointers.current.values()]; return { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; };
  const settle = async (t, x, y) => {
    setDrag({ id: t.id, x, y });
    await onMove(t, x, y);
    // The live update lands a moment after the reply; waiting stops the piece jumping back.
    setTimeout(() => setDrag((d) => (d?.id === t.id && d.x === x && d.y === y ? null : d)), 200);
  };

  // Pressing a square walks there. Too far, and the line shows where the steps run out.
  const stroll = (c) => {
    const i = c.y * map.cols + c.x, rule = guide(walker), far = walk(map, rule.from)[i];
    if (c.x < 0 || c.y < 0 || c.x >= map.cols || c.y >= map.rows || map.terrain[i] === 'D' || (c.x === walker.x && c.y === walker.y)) return;
    if (map.fogOn && map.fog[i] !== '1') return toast('Nobody has seen that part yet. Walk closer first.');
    if (map.terrain[i] === '#') return toast('That is a wall.');
    if (map.terrain[i] === 'W') return toast('That is a window. Want to climb through? Ask the Game Master.');
    if (map.terrain[i] === '0') return toast('There is nothing there.');
    if (far <= (rule.reach ?? 1e9)) { setGoal(null); settle(walker, c.x, c.y); return; }
    setGoal(c);
    setTimeout(() => setGoal((g) => (g === c ? null : g)), 2500);
    toast(far === Infinity ? 'There is no way through from here.' : `That is ${far / 5} steps${slowOn(map, rule.from, c) ? ', because slow ground counts twice' : ''}. You can go ${rule.reach / 5} this turn.`);
  };
  const down = (e) => {
    if (e.target.closest('.map-tools') || e.button > 1) return;
    port.current.setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId, where(e));
    clearTimeout(hold.current);
    if (pointers.current.size === 2) {
      wet.current.clear();
      redraw();
      setDrag(null);
      gesture.current = { kind: 'pinch', ...spread() };
      return;
    }
    if (pointers.current.size > 2) return;
    // Grabbing a piece moves it, whichever tool is on.
    const el = e.target.closest('[data-token]'), token = el && (map.tokens[el.dataset.token] ?? map.props?.[el.dataset.token] ?? map.spots?.[el.dataset.token]);
    if (onAim && e.button === 0) { gesture.current = { kind: 'aim' }; aimAt(e); return; }
    if (tool && !token && e.button === 0) { gesture.current = { kind: 'paint' }; brush(e); return; }
    gesture.current = { kind: token && canMove(token) ? 'token' : 'pan', token, ...where(e), from: toMap(e), moved: false };
    // A finger that stays still points at the square, on every screen.
    const g = gesture.current, c = { x: Math.floor(g.from.x), y: Math.floor(g.from.y) };
    if (onPoint && e.button === 0 && inMap(c)) hold.current = setTimeout(() => { if (gesture.current !== g || g.moved) return; g.held = true; navigator.vibrate?.(30); onPoint(c.x, c.y); }, 550);
  };
  const inMap = (c) => c.x >= 0 && c.y >= 0 && c.x < map.cols && c.y < map.rows;
  const aimAt = (e) => { const p = toMap(e), keep = (n, max) => Math.max(0, Math.min(max - 0.01, n)); onAim({ x: keep(p.x, map.cols), y: keep(p.y, map.rows) }); };
  const move = (e) => {
    const g = gesture.current, last = pointers.current.get(e.pointerId);
    if (!g && walker && e.pointerType === 'mouse') { const p = toMap(e), x = Math.floor(p.x), y = Math.floor(p.y); setGoal((c) => (c?.x === x && c.y === y ? c : { x, y })); }
    if (!g || !last) return;
    const p = where(e);
    pointers.current.set(e.pointerId, p);
    if (g.kind === 'pinch') {
      if (pointers.current.size < 2) return;
      const now = spread(), b = port.current.getBoundingClientRect();
      view.current.x += now.x - g.x;
      view.current.y += now.y - g.y;
      zoom(now.d / g.d, now.x - b.left, now.y - b.top);
      Object.assign(g, now);
      return;
    }
    if (g.kind === 'paint') return brush(e);
    if (g.kind === 'aim') return onAim && aimAt(e);
    if (!g.moved && Math.hypot(p.x - g.x, p.y - g.y) < 6) return;
    g.moved = true;
    clearTimeout(hold.current);
    if (g.kind === 'pan') {
      view.current.x += p.x - last.x;
      view.current.y += p.y - last.y;
      view.current.touched = true;
      place();
    } else {
      const p = toMap(e), clamp = (n, max) => Math.max(0, Math.min(max - 1, n));
      const aim = { x: clamp(Math.round(g.token.x + p.x - g.from.x), map.cols), y: clamp(Math.round(g.token.y + p.y - g.from.y), map.rows) }, rule = guide?.(g.token);
      if (!rule) g.to = aim;
      else {
        // Go to the open square nearest the finger. A long way round means there is a wall between, so the piece waits on this side.
        const last = g.to ?? g.token, near = walk(map, last, SLOW), far = walk(map, rule.from), at = (c) => c.y * map.cols + c.x;
        let best = Infinity;
        for (let i = 0; i < near.length; i++) {
          const c = { x: i % map.cols, y: Math.floor(i / map.cols) }, gap = Math.hypot(c.x - aim.x, c.y - aim.y);
          if (gap < best && near[i] <= feet(last, c) + 10 && !(far[i] > rule.reach)) { best = gap; g.to = c; }
        }
        g.to ??= { x: last.x, y: last.y };
        const steps = far[at(g.to)] / 5;
        setGoal(far[at(aim)] < Infinity ? aim : g.to);
        g.says = `${steps}${rule.reach == null ? '' : ` of ${rule.reach / 5}`} ${steps === 1 && rule.reach == null ? 'step' : 'steps'}${best ? (far[at(aim)] > rule.reach && far[at(aim)] < Infinity ? ', no further' : ', blocked') : ''}`;
        if (best) { setDrag({ id: g.token.id, ...g.to, live: true, says: g.says }); return; }
      }
      setDrag({ id: g.token.id, x: g.token.x + p.x - g.from.x, y: g.token.y + p.y - g.from.y, live: true, says: g.says ?? `${feet(g.token, g.to)} feet` });
    }
  };
  const up = async (e) => {
    const g = gesture.current;
    clearTimeout(hold.current);
    if (!pointers.current.delete(e.pointerId) || !g) return;
    if (g.kind === 'pinch' && pointers.current.size) return;
    if (pointers.current.size) return;
    gesture.current = null;
    if (g.kind === 'token') setGoal(null);
    const cancelled = e.type === 'pointercancel';
    if (g.kind === 'aim' || (g.held && !g.moved)) return;
    if (g.kind === 'paint') {
      const cells = [...wet.current.keys()];
      if (cells.length && !cancelled) await onPaint(tool, cells);
      setTimeout(() => { for (const c of cells) wet.current.delete(c); if (canvas.current) redrawLatest.current(); }, 200);
    } else if (!g.moved) { if (!cancelled && g.kind !== 'pinch' && g.from) poke.current?.(g.from.x, g.from.y); if (!cancelled && g.kind !== 'pinch' && (!g.token || g.token.what === 'stairs' || g.token.done) && walker && g.from) stroll({ x: Math.floor(g.from.x), y: Math.floor(g.from.y) }); if (!cancelled && g.kind !== 'pinch') onPick?.(g.token ?? null, g.from && Math.floor(g.from.y) * map.cols + Math.floor(g.from.x)); } else if (g.kind === 'token') {
      if (cancelled || (g.to.x === g.token.x && g.to.y === g.token.y)) setDrag(null);
      else { port.current.dataset.dropped = g.token.id; settle(g.token, g.to.x, g.to.y); }
    }
  };
  const redrawLatest = useRef(redraw);
  redrawLatest.current = redraw;
  const keys = (e, t) => {
    if (e.key === 'p' && onPoint) { onPoint(t.x, t.y); return; }
    const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (!d || !canMove(t)) return;
    e.preventDefault();
    const way = flip ? -1 : 1, x = t.x + way * d[0], y = t.y + way * d[1];
    if (x >= 0 && y >= 0 && x < map.cols && y < map.rows) onMove(t, x, y);
  };

  const now = map.tokens[turn], rule = now && guide?.(now), spots = rule?.show && rule.reach != null ? walk(map, rule.from).flatMap((d, i) => (d <= rule.reach && (!map.fogOn || map.fog[i] === '1') ? [`M${(i % map.cols) * CELL} ${Math.floor(i / map.cols) * CELL}h${CELL}v${CELL}h${-CELL}z`] : [])) : [];
  // The way to where they point, or the way they have come this turn.
  const free = walker && guide(walker), to = free && (goal && !(map.fogOn && map.fog[goal.y * map.cols + goal.x] !== '1') ? goal : free.reach == null ? null : walker), cost = to && walk(map, free.from), far = to && cost[to.y * map.cols + to.x];
  const steps = (c) => cost[c.y * map.cols + c.x] / 5;
  const way = far > 0 && far < Infinity ? [free.from, ...wayTo(map, free.from, to).reverse(), to] : [], most = way.slice(1).filter((c) => steps(c) * 5 <= (free.reach ?? 1e9)).length, mid = (c) => `${(c.x + 0.5) * CELL} ${(c.y + 0.5) * CELL}`, line = (list) => list.length > 1 && `M${list.map(mid).join('L')}`;
  return html`<div class=${`map ${tool ? 'is-painting' : ''}`} ref=${port} role="region" aria-label="Map" data-help=${dm ? 'The map. Drag a piece to move it, or press it to see more. Press a door to open or shut it. Drag an empty spot to look around. Hold your finger still to point at a square on every screen.' : 'The map. Drag your own hero to move. Drag an empty spot to look around, and pinch to zoom. Hold your finger still to point at something: everyone sees it.'} onPointerDown=${down} onPointerMove=${move} onPointerUp=${up} onPointerCancel=${up} onContextMenu=${(e) => e.preventDefault()} onPointerLeave=${() => gesture.current || setGoal(null)}>
    <div class="world" ref=${world} style=${{ width: `${map.cols * CELL}px`, height: `${map.rows * CELL}px` }}>
      <${Cloth} w=${map.cols * CELL} h=${map.rows * CELL} id=${map.id} />
      ${map.image && html`<img class="map-img" src=${`/uploads/${map.image}`} alt="" width=${map.cols * CELL} height=${map.rows * CELL} draggable=${false} />`}
      <canvas ref=${canvas} width=${Math.floor(map.cols * CELL * sharp(map))} height=${Math.floor(map.rows * CELL * sharp(map))}></canvas>
      <${Life} key=${`life ${map.id} ${map.cols} ${map.rows}`} map=${map} dm=${dm} poke=${poke} />
      <${Fog} key=${`${map.id} ${map.cols} ${map.rows}`} map=${map} dm=${dm} wet=${wet} layer=${tool?.layer} nudge=${mist} />
      <${Wear} w=${map.cols * CELL} h=${map.rows * CELL} id=${map.id} />
      ${spots.length > 0 && html`<svg class="reach" width=${map.cols * CELL} height=${map.rows * CELL} aria-hidden="true"><path class="reach-out" d=${`M0 0H${map.cols * CELL}V${map.rows * CELL}H0z${spots.join('')}`} /><path d=${spots.join('')} /></svg>`}
      ${way.length > 1 && html`<svg class="way" width=${map.cols * CELL} height=${map.rows * CELL} aria-hidden="true"><path class="way-ok" d=${line(way.slice(0, most + 1)) || ''} /><path class="way-far" d=${line(way.slice(most)) || ''} />${way.slice(1).map((c, i) => html`<g key=${i} class=${i >= most ? 'is-far' : ''}><circle cx=${(c.x + 0.5) * CELL} cy=${(c.y + 0.5) * CELL} r="10" /><text x=${(c.x + 0.5) * CELL} y=${(c.y + 0.5) * CELL}>${steps(c)}</text></g>`)}</svg>`}
      ${shades.filter((s) => s.cells.length).map((s) => { const xs = s.cells.map((c) => c % map.cols), ys = s.cells.map((c) => Math.floor(c / map.cols)); return html`<svg key=${s.id} class=${`shade shade--${s.tone}`} width=${map.cols * CELL} height=${map.rows * CELL} aria-hidden="true"><path d=${s.cells.map((c) => `M${(c % map.cols) * CELL} ${Math.floor(c / map.cols) * CELL}h${CELL}v${CELL}h${-CELL}z`).join('')} />${s.label && html`<text x=${((Math.min(...xs) + Math.max(...xs) + 1) / 2) * CELL} y=${Math.min(...ys) * CELL + 16}>${s.label}</text>`}</svg>`; })}
      ${exit && html`<div class=${`way-out ${exit.x > map.cols - 4 ? 'at-right' : exit.x < 3 ? 'at-left' : ''}`} style=${{ width: `${CELL}px`, height: `${CELL}px`, transform: `translate(${exit.x * CELL}px, ${exit.y * CELL}px)` }}><svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="21" /><path d="M17 38V10l18 7-18 8" /></svg><span class="token-name">${exit.name ? `To ${exit.name}` : 'Goal'}</span></div>`}
      ${Object.values(map.spots ?? {}).map((p) => {
        const at = drag?.id === p.id ? drag : p, name = `${SPOT_NAMES[p.what]}${p.title ? `: ${p.title}` : ''}${p.done ? ', gone off' : ''}`;
        return html`<button type="button" key=${p.id} data-token=${p.id} class=${`token spot spot--${p.what} ${p.done ? 'is-done' : ''} ${dm && !p.seen ? 'is-secret' : ''} ${picked === p.id ? 'is-picked' : ''}`} style=${{ width: `${p.size * CELL}px`, height: `${p.size * CELL}px`, transform: `translate(${at.x * CELL}px, ${at.y * CELL}px)` }} aria-label=${name} onClick=${(e) => e.detail === 0 && onPick?.(p)} onKeyDown=${(e) => keys(e, p)}><svg viewBox="0 0 48 48" aria-hidden="true"><path d=${SPOT_PICS[p.what]} /></svg></button>`;
      })}
      ${Object.values(map.props ?? {}).map((p) => {
        const at = drag?.id === p.id ? drag : p, name = propNames(PROPS, document.documentElement.dataset.world)[p.kind];
        return html`<button type="button" key=${p.id} data-token=${p.id} class=${`token prop ${drag?.id === p.id && drag.live ? 'is-held' : ''} ${picked === p.id ? 'is-picked' : ''} ${p.hidden ? 'is-hidden' : ''}`} style=${{ width: `${CELL}px`, height: `${CELL}px`, transform: `translate(${at.x * CELL}px, ${at.y * CELL}px)` }}
          aria-label=${`${name}${p.open ? ', open' : ''}${p.hidden ? ', hidden from kids' : ''}`} onClick=${(e) => e.detail === 0 && onPick?.(p)} onKeyDown=${(e) => keys(e, p)}><${PropFace} kind=${p.kind} open=${p.open} name=${name} /></button>`;
      })}
      ${Object.values(map.tokens).map((t) => {
        const hero = heroes[t.heroId], at = drag?.id === t.id ? drag : t, name = hero?.name ?? t.name;
        // Lots of the same monster stand close together, so a number says which is which.
        const number = !hero && / (\d+)$/.exec(name)?.[1];
        const state = t.heroId ? '' : t.status ?? '', down = hero ? hero.hp <= 0 : (t.hp ?? 1) <= 0 || t.status === 'Down';
        return html`<button type="button" key=${t.id} data-token=${t.id} class=${`token ${drag?.id === t.id && drag.live ? 'is-held' : ''} ${picked === t.id ? 'is-picked' : ''} ${turn === t.id ? 'is-turn' : ''} ${walker?.id === t.id ? 'is-mine' : ''} ${down ? 'is-down' : ''} ${t.hidden ? 'is-hidden' : ''} ${t.friend ? 'is-friend' : ''}`}
          style=${{ zIndex: drag?.id === t.id ? map.rows + 1 : Math.max(1, map.rows - at.y), width: `${t.size * CELL}px`, height: `${t.size * CELL}px`, transform: `translate(${at.x * CELL}px, ${at.y * CELL}px)` }}
          aria-label=${`${name}${state ? `, ${state}` : ''}${t.friend ? ', a friend' : ''}${t.hidden ? ', hidden from kids' : ''}`} onClick=${(e) => e.detail === 0 && onPick?.(t)} onKeyDown=${(e) => keys(e, t)}>
          <${Piece} who=${hero ?? { ...t, name }} /><span class=${`token-name ${number ? 'token-name--number' : ''}`}>${drag?.id === t.id && drag.live ? drag.says : `${number || name}${down ? ' (down)' : t.hidden ? ' (hidden)' : t.friend ? ' (friend)' : ''}`}</span></button>`;
      })}
      ${pointed.map((p) => html`<div key=${p.id} class="point" style=${{ zIndex: map.rows + 2, '--point': p.who.colour ? `var(--hero-${p.who.colour})` : 'var(--gilt)', transform: `translate(${p.x * CELL}px, ${p.y * CELL}px)` }}><i></i><i></i><svg viewBox="0 0 48 48" aria-hidden="true"><path d="M24 40L12 20h7V4h10v16h7z" /></svg><span class="token-name">${p.who.name}</span></div>`)}
      <div class="fx" aria-hidden="true" style=${{ zIndex: map.rows + 2 }}></div>
    </div>
    ${exit && html`<div class="way-arrow" ref=${arrow} hidden><svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="20" /><path d="M13 24h20M25 15l9 9-9 9" /></svg><span class="token-name">${exit.name ? 'This way' : 'Goal'}</span></div>`}
    ${latest && html`<div class="way-arrow" ref=${look} hidden><svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="20" /><path d="M13 24h20M25 15l9 9-9 9" /></svg><span class="token-name">${latest.who.name}</span></div>`}<p class="visually-hidden" role="status">${latest ? `${latest.who.name} is pointing at the map.` : ''}</p>
    <div class="map-tools"><button type="button" class="btn" aria-label="Zoom in" onClick=${() => zoom(1.3)}>+</button><button type="button" class="btn" aria-label="Zoom out" onClick=${() => zoom(1 / 1.3)}>−</button><button type="button" class="btn" data-tip=${focus ? 'Everything you have seen. Press again to go back to the action.' : 'Show the whole map.'} onClick=${() => { const all = !!focus && !view.current.touched; fit(all); view.current.touched = all; }}>${focus ? 'See it all' : 'Fit'}</button></div>
  </div>`;
}
