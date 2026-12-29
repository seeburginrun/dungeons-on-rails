// What makes a map feel lived in: small things lying about, torchlight, water, weather, and a creature that runs away.
import { html, useLayoutEffect, useRef } from './vendor/preact-htm.js';
import { still } from './motion.js';
import { sprite } from './ground.js';
import { art } from './ui.js';
import { out } from './rules.js';
import { skyTint } from './sky.js';
import { chance, clutter, indoors } from './clutter.js';

const CELL = 48, FRAME = 50, OPEN = 'fgdO';
const world = () => document.documentElement.dataset.world ?? 'fantasy';

/** Paints the small things onto the ground. */
export function drawClutter(g, map) {
  for (const { kind, x, y, size, flip } of clutter(map)) {
    const img = sprite(kind);
    if (!img) continue;
    g.save();
    g.translate(x * CELL, y * CELL);
    if (flip) g.scale(-1, 1);
    g.imageSmoothingEnabled = !art().pixels;
    g.drawImage(img, (-size * CELL) / 2, (-size * CELL) / 2, size * CELL, size * CELL);
    g.restore();
  }
}

const GLOW = { fantasy: '255,170,70', epic: '255,190,95' }, DARK = { fantasy: '18,8,4', epic: '6,12,30' };
const LIGHTS = { fantasy: ['campfire'], epic: ['campfire'] };
const glow = (g, x, y, r, rgb, a) => { const f = g.createRadialGradient(x, y, 0, x, y, r); f.addColorStop(0, `rgba(${rgb},${a})`); f.addColorStop(1, `rgba(${rgb},0)`); g.fillStyle = f; g.fillRect(x - r, y - r, r * 2, r * 2); };

/** The moving layer. It sits on the ground and under the fog. poke: a ref that receives (x, y) in squares when somebody presses the map. */
export function Life({ map, dm, poke }) {
  const canvas = useRef(), latest = useRef(map), kick = useRef();
  latest.current = map;
  const k = Math.min(1, 1600 / (Math.max(map.cols, map.rows) * CELL));
  useLayoutEffect(() => {
    const { cols, rows } = map, W = cols * CELL, H = rows * CELL, g = canvas.current.getContext('2d'), w = world(), rgb = GLOW[w] ?? GLOW.fantasy, rnd = Math.random;
    let frame = 0, last = 0, bits = [], pets = [], motes = null, was = {}, made = null, scene = null;
    const clear = (m, i) => m.terrain[i] !== '0' && (!m.fogOn || m.fog[i] === '1'), cell = (x, y) => (x < 0 || y < 0 || x >= cols || y >= rows ? -1 : Math.floor(y) * cols + Math.floor(x));
    const spawn = (n, make) => { for (let j = 0; j < n && bits.length < 220; j++) bits.push({ age: 0, ...make(j) }); };

    // What is on this map now. Worked out again only when the ground, the fog or the furniture changes.
    const look = (m) => {
      const key = `${m.dark}${m.terrain}${m.fogOn && m.fog}${Object.values(m.props ?? {}).map((p) => `${p.kind}${p.x},${p.y}`)}`;
      if (key === made) return;
      made = key;
      const all = [...m.terrain].map((_, i) => i).filter((i) => clear(m, i)), of = (c) => all.filter((i) => c.includes(m.terrain[i]));
      scene = { all, inside: indoors(m.terrain), water: of('wp'), lava: of('l'), panes: of('W').map((i) => ({ x: (i % cols) + 0.5, y: Math.floor(i / cols) + 0.5 })), open: of(OPEN), grass: of('gt'),
        fires: [...clutter(m).filter((f) => f.kind === 'light' && (clear(m, f.i) || clear(m, f.i + cols))).map((f) => ({ x: f.x, y: f.y - 0.12, r: 2.7 })), ...Object.values(m.props ?? {}).filter((p) => (LIGHTS[w] ?? []).includes(p.kind)).map((p) => ({ x: p.x + 0.5, y: p.y + 0.45, r: p.kind === 'campfire' ? 3.4 : 1.8, big: p.kind === 'campfire' }))] };
      // One creature for each few rooms of open ground.
      const want = Math.min(3, Math.floor(scene.open.length / 22));
      while (pets.length < want) { const i = scene.open[Math.floor(rnd() * scene.open.length)]; pets.push({ x: (i % cols) + 0.5, y: Math.floor(i / cols) + 0.5, way: [], wait: 1 + rnd() * 3, left: false, hop: 0 }); }
    };
    const flee = (pet, from) => {
      // Up to six squares, each one further from whatever scared it, or anywhere when nothing did.
      let at = { x: Math.floor(pet.x), y: Math.floor(pet.y) };
      pet.way = [];
      for (let n = 0; n < (from ? 6 : 1 + Math.floor(rnd() * 4)); n++) {
        const m = latest.current, next = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([a, b]) => ({ x: at.x + a, y: at.y + b })).filter((c) => { const i = cell(c.x, c.y); return i >= 0 && clear(m, i) && OPEN.includes(m.terrain[i]) && !pet.way.some((p) => p.x === c.x && p.y === c.y); });
        if (!next.length) break;
        const far = (c) => (from ? Math.hypot(c.x - from.x, c.y - from.y) : 0) + rnd();
        at = next.reduce((a, b) => (far(b) > far(a) ? b : a));
        pet.way.push(at);
      }
      pet.fast = !!from;
      pet.wait = 0;
    };
    const splash = (x, y, c) => {
      const water = c === 'w' || c === 'p', lava = c === 'l', grass = c && 'gt'.includes(c);
      if (water || lava) spawn(2, (j) => ({ kind: 'ring', x, y, life: 1 + j * 0.4, rgb: lava ? '255,200,80' : '235,250,255' }));
      spawn(water || lava ? 9 : grass ? 8 : 7, () => { const a = rnd() * 6.28, v = 0.5 + rnd() * 1.3; return { kind: grass ? 'leaf' : 'dot', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - (water || lava ? 1.4 : 0.6), fall: water || lava ? 4 : 1.2, life: 0.5 + rnd() * 0.5, size: 1.5 + rnd() * 2.5, rgb: water ? '215,240,255' : lava ? '255,150,40' : grass ? (rnd() > 0.5 ? '170,200,80' : '235,200,90') : '215,195,160' }; });
    };
    if (poke) poke.current = (x, y) => {
      const m = latest.current, i = cell(x, y);
      if (still() || i < 0 || !clear(m, i)) return;
      splash(x, y, m.terrain[i]);
      const fire = scene?.fires.find((f) => Math.hypot(f.x - x, f.y - y) < 0.7);
      if (fire) { fire.flare = 1; spawn(14, () => ({ kind: 'dot', x: fire.x, y: fire.y, vx: (rnd() - 0.5) * 1.6, vy: -1 - rnd() * 1.8, life: 0.6 + rnd() * 0.7, size: 1.5 + rnd() * 2, rgb })); }
      for (const p of pets) if (Math.hypot(p.x - x, p.y - y) < 1.6) { flee(p, { x, y }); p.shock = 0.8; }
    };

    const paint = (now) => {
      const m = latest.current, calm = still(), t = calm ? 0 : now / 1000, dt = calm ? 0 : Math.min(0.1, (now - last) / 1000);
      last = now;
      look(m);
      const s = scene, wave = (n) => 0.5 + 0.5 * Math.sin(n);
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.globalCompositeOperation = 'source-over';
      g.globalAlpha = 1;
      g.clearRect(0, 0, canvas.current.width, canvas.current.height);
      g.scale(k, k);
      // Water glitters and rings spread on it. Lava breathes and spits.
      g.lineCap = 'round';
      for (const i of s.water) {
        const x = (i % cols) * CELL, y = Math.floor(i / cols) * CELL;
        for (let j = 0; j < 2; j++) { const a = wave(t * (0.9 + chance(i, j) * 0.8) + chance(i, j + 4) * 6.28), px = x + 8 + chance(i, j + 8) * 26 + Math.sin(t * 0.6 + i) * 5, py = y + 9 + chance(i, j + 12) * 30; g.strokeStyle = `rgba(240,252,255,${0.08 + a * 0.42})`; g.lineWidth = 1.6; g.beginPath(); g.moveTo(px, py); g.quadraticCurveTo(px + 5, py - 3 - a * 2, px + 11, py); g.stroke(); }
        if (!calm && rnd() < 0.0012) spawn(1, () => ({ kind: 'ring', x: (i % cols) + rnd(), y: Math.floor(i / cols) + rnd(), life: 1.8, rgb: '235,250,255' }));
      }
      for (const i of s.lava) { const x = (i % cols) + 0.5, y = Math.floor(i / cols) + 0.5; glow(g, x * CELL, y * CELL, CELL * 0.95, '255,190,60', 0.1 + wave(t * 1.4 + chance(i, 2) * 6.28) * 0.26); if (!calm && rnd() < 0.012) spawn(1, () => ({ kind: 'dot', x: x + rnd() - 0.5, y, vx: (rnd() - 0.5) * 0.3, vy: -0.6 - rnd() * 0.6, life: 1.4, size: 1.5 + rnd() * 2, rgb: '255,190,70' })); }
      // Creatures.
      const pieces = Object.values(m.tokens), img = sprite('critter');
      for (const p of pets) {
        const scare = !calm && !p.way.length && pieces.find((o) => !out(o) && Math.hypot(o.x + 0.5 - p.x, o.y + 0.5 - p.y) < 1.5);
        if (scare) flee(p, { x: scare.x + 0.5, y: scare.y + 0.5 });
        if (p.way.length) {
          const to = { x: p.way[0].x + 0.5, y: p.way[0].y + 0.5 }, d = Math.hypot(to.x - p.x, to.y - p.y), step = dt * (p.fast ? 5 : 1.8);
          if (Math.abs(to.x - p.x) > 0.05) p.left = to.x < p.x;
          if (d <= step) { Object.assign(p, to); p.way.shift(); if (!p.way.length) p.wait = 1.5 + rnd() * 5; } else { p.x += ((to.x - p.x) / d) * step; p.y += ((to.y - p.y) / d) * step; }
          p.hop += dt * (p.fast ? 26 : 13);
        } else if ((p.wait -= dt) <= 0 && !calm) flee(p);
        if (!img || !clear(m, cell(p.x, p.y))) continue;
        const up = p.way.length ? Math.abs(Math.sin(p.hop)) * 4 : wave(t * 3) * 0.8, big = CELL * 0.52;
        g.fillStyle = 'rgba(0,0,0,.28)'; g.beginPath(); g.ellipse(p.x * CELL, p.y * CELL + big * 0.36, big * 0.34, big * 0.11, 0, 0, 7); g.fill();
        g.save(); g.translate(p.x * CELL, p.y * CELL - up); if (p.left) g.scale(-1, 1); g.drawImage(img, -big / 2, -big / 2, big, big); g.restore();
        if (p.shock > 0) { p.shock -= dt; g.fillStyle = '#fff'; g.strokeStyle = '#222'; g.lineWidth = 4; g.font = '900 20px sans-serif'; g.textAlign = 'center'; g.strokeText('!', p.x * CELL, p.y * CELL - 18); g.fillText('!', p.x * CELL, p.y * CELL - 18); }
      }
      // Dust or splashes where a piece set off from.
      for (const o of pieces) { const before = was[o.id], here = `${o.x},${o.y}`; if (before && before.here !== here && !calm) splash(before.x + 0.5, before.y + 0.75, m.terrain[before.y * cols + before.x]); was[o.id] = { here, x: o.x, y: o.y }; }
      // Indoors it is dim, apart from round the torches and the heroes.
      const heroes = pieces.filter((o) => o.heroId), flick = (f, n) => 0.92 + 0.08 * Math.sin(t * 1.5 + n * 2.1) * Math.sin(t * 0.9 + n) + (f.flare ?? 0) * 0.5;
      if (!m.dark && !s.inside && document.documentElement.dataset.sky === 'on') {
        const [r, gr, b, a] = skyTint(new Date());
        g.fillStyle = `rgba(${r},${gr},${b},${dm ? a / 2 : a})`;
        for (const i of s.all) g.fillRect((i % cols) * CELL, Math.floor(i / cols) * CELL, CELL, CELL);
      }
      if (m.dark) {
        // One dot for each square, stretched over the map, so the edges of the light are soft.
        const d = (paint.night ??= Object.assign(document.createElement('canvas'), { width: cols, height: rows })), q = d.getContext('2d'), dots = q.createImageData(cols, rows), black = (DARK[w] ?? DARK.fantasy).split(',').map(Number);
        for (let i = 0; i < cols * rows; i++) { const v = m.glow?.[i] ?? '0'; dots.data.set(v === '0' ? [...black, dm ? 170 : 245] : v === '1' ? [12, 18, 44, dm ? 120 : 178] : v === '2' ? [...black, dm ? 70 : 128] : [...black, 12], i * 4); }
        q.putImageData(dots, 0, 0);
        g.imageSmoothingEnabled = true;
        g.drawImage(d, 0, 0, W, H);
      } else if (s.inside && !m.image) {
        // On a layer of its own, so the light cuts only the dark.
        const d = (paint.dark ??= Object.assign(document.createElement('canvas'), { width: Math.ceil(W / 4), height: Math.ceil(H / 4) })), q = d.getContext('2d');
        q.globalCompositeOperation = 'source-over';
        q.clearRect(0, 0, d.width, d.height);
        q.fillStyle = `rgba(${DARK[w] ?? DARK.fantasy},${dm ? 0.22 : 0.46})`;
        q.fillRect(0, 0, d.width, d.height);
        q.globalCompositeOperation = 'destination-out';
        s.fires.forEach((f, n) => glow(q, f.x * 12, f.y * 12, f.r * 13 * flick(f, n), '0,0,0', 0.95));
        for (const p of s.panes) glow(q, p.x * 12, p.y * 12, 36, '0,0,0', 0.8);
        for (const h of heroes) glow(q, (h.x + 0.5) * 12, (h.y + 0.5) * 12, 40, '0,0,0', 0.9);
        for (const i of s.lava) glow(q, ((i % cols) + 0.5) * 12, (Math.floor(i / cols) + 0.5) * 12, 22, '0,0,0', 0.5);
        g.drawImage(d, 0, 0, W, H);
      }
      g.globalCompositeOperation = 'lighter';
      if (s.inside || m.dark) for (const p of s.panes) glow(g, p.x * CELL, p.y * CELL, CELL * 2.6, '170,205,255', 0.22);
      if (m.dark) heroes.filter((o) => o.lit).forEach((o, n) => { const a = flick({}, n + 5); glow(g, (o.x + 0.5) * CELL, (o.y + 0.5) * CELL, CELL * 4 * a, rgb, 0.2); glow(g, (o.x + 0.85) * CELL, (o.y + 0.35) * CELL, CELL * 0.4 * a, rgb, 0.7); });
      s.fires.forEach((f, n) => {
        const a = flick(f, n);
        glow(g, f.x * CELL, f.y * CELL, f.r * CELL * 0.8 * a, rgb, s.inside ? 0.26 : 0.14);
        glow(g, f.x * CELL, f.y * CELL, CELL * (f.big ? 0.6 : 0.36) * a, rgb, 0.55);
        if (f.flare > 0) f.flare = Math.max(0, f.flare - dt * 1.5);
        if (!calm && (w === 'fantasy' || w === 'epic') && rnd() < (f.big ? 0.22 : 0.05)) spawn(1, () => ({ kind: 'dot', x: f.x + (rnd() - 0.5) * 0.25, y: f.y - 0.1, vx: (rnd() - 0.5) * 0.3, vy: -0.5 - rnd() * 0.7, life: 0.8 + rnd() * 0.8, size: 1 + rnd() * 1.6, rgb }));
      });
      // The air: snow, rain, drifting leaves and fireflies outside, dust in the light inside.
      const sky = s.inside ? 'dust' : { epic: 'snow' }[w] ?? 'leaf', many = { dust: 0.09, rain: 0.35, snow: 0.3, spore: 0.12, leaf: 0.045 }[sky];
      if (motes?.sky !== sky) motes = { sky, list: Array.from({ length: Math.min(180, Math.round(cols * rows * many)) }, (_, n) => ({ x: rnd() * cols, y: rnd() * rows, n, v: 0.5 + rnd() })) };
      g.globalCompositeOperation = sky === 'dust' || sky === 'spore' ? 'lighter' : 'source-over';
      for (const o of motes.list) {
        const speed = { dust: [0.05, -0.04], rain: [-1.6, 13], snow: [0.25, 0.9], spore: [0.1, -0.12], leaf: [0.5, 0.35] }[sky];
        o.x = (o.x + (speed[0] * o.v + (sky === 'rain' ? 0 : Math.sin(t * 0.9 + o.n) * 0.25)) * dt + cols) % cols;
        o.y = (o.y + speed[1] * o.v * dt + rows) % rows;
        if (!clear(m, cell(o.x, o.y))) continue;
        const x = o.x * CELL, y = o.y * CELL;
        if (sky === 'rain') { g.strokeStyle = 'rgba(200,220,255,.34)'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 2, y - 15); g.stroke(); } else if (sky === 'leaf') {
          // One butterfly or two on a map. The rest are leaves.
          if (o.n % 11 === 5) { const flap = Math.abs(Math.sin(t * 9 + o.n)); g.fillStyle = ['#f6d25a', '#f2f2ea', '#e58a4e'][o.n % 3]; for (const side of [-1, 1]) { g.beginPath(); g.ellipse(x + side * 3 * flap, y, 3.6 * flap + 0.6, 4.6, side * 0.4, 0, 7); g.fill(); } } else { g.save(); g.translate(x, y); g.rotate(t * o.v + o.n); g.fillStyle = 'rgba(190,140,60,.85)'; g.beginPath(); g.ellipse(0, 0, 5, 2.4, 0, 0, 7); g.fill(); g.restore(); }
        } else { g.fillStyle = sky === 'snow' ? 'rgba(255,255,255,.85)' : `rgba(${rgb},${0.15 + wave(t * 1.3 + o.n) * (sky === 'spore' ? 0.7 : 0.4)})`; g.beginPath(); g.arc(x, y, sky === 'snow' ? 1.3 + o.v : 1 + o.v * 0.8, 0, 7); g.fill(); }
      }
      // Bits thrown up by a press, a step or a flame.
      g.globalCompositeOperation = 'source-over';
      bits = bits.filter((b) => (b.age += dt) < b.life);
      for (const b of bits) {
        const left = 1 - b.age / b.life;
        if (b.kind === 'ring') { g.strokeStyle = `rgba(${b.rgb},${left * 0.7})`; g.lineWidth = 2; g.beginPath(); g.ellipse(b.x * CELL, b.y * CELL, (1 - left) * 24 + 2, (1 - left) * 15 + 1, 0, 0, 7); g.stroke(); continue; }
        b.vy += (b.fall ?? 0) * dt; b.x += b.vx * dt; b.y += b.vy * dt;
        g.fillStyle = `rgba(${b.rgb},${left})`;
        g.beginPath();
        if (b.kind === 'leaf') g.ellipse(b.x * CELL, b.y * CELL, b.size + 2, b.size * 0.7, b.age * 7, 0, 7); else g.arc(b.x * CELL, b.y * CELL, b.size, 0, 7);
        g.fill();
      }
      // Something small to find. It twinkles even on a screen that keeps still.
      for (const i of m.sparks ?? []) {
        const x = ((i % cols) + 0.5) * CELL, y = (Math.floor(i / cols) + 0.5) * CELL, a = calm ? 1 : 0.55 + wave(t * 3 + i) * 0.45, r = 11 * a;
        g.globalAlpha = dm ? 0.6 : 1;
        glow(g, x, y, 20, '255,235,150', 0.55 * a);
        g.fillStyle = '#fffbe0'; g.strokeStyle = 'rgba(120,80,0,.7)'; g.lineWidth = 1; g.beginPath();
        for (let n = 0; n < 8; n++) { const q = (n / 8) * 6.283 + t * 0.4, z = n % 2 ? r * 0.28 : r; g[n ? 'lineTo' : 'moveTo'](x + Math.cos(q) * z, y + Math.sin(q) * z); }
        g.closePath(); g.fill(); g.stroke(); g.globalAlpha = 1;
      }
    };
    const loop = (now) => { frame = requestAnimationFrame(loop); if (now - last >= FRAME && !still()) paint(now); };
    kick.current = () => paint(performance.now());
    kick.current();
    frame = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frame);
  }, [map.id, map.cols, map.rows]);
  // A still screen is drawn again only when something changes.
  useLayoutEffect(() => { if (still()) kick.current(); });
  return html`<canvas class="life" aria-hidden="true" ref=${canvas} width=${Math.floor(map.cols * CELL * k)} height=${Math.floor(map.rows * CELL * k)}></canvas>`;
}
