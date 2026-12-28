// Rolling dice, drawn as real solid shapes: d4, d6, d8, d10, d12 and d20. They always land on the numbers the game already rolled.
import { html, useEffect, useRef, useState } from './vendor/preact-htm.js';

const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const sub = (a, b) => a.map((v, i) => v - b[i]), unit = (a) => { const n = Math.hypot(...a); return a.map((v) => v / n); }, mean = (list) => [0, 1, 2].map((i) => list.reduce((n, p) => n + p[i], 0) / list.length);
const P = (1 + Math.sqrt(5)) / 2, S = [1, -1], turns = (list) => list.flatMap(([a, b, c]) => [[a, b, c], [c, a, b], [b, c, a]]), cube = S.flatMap((a) => S.flatMap((b) => S.map((c) => [a, b, c]))), LEAN = (1 - Math.cos(Math.PI / 5)) / (1 + Math.cos(Math.PI / 5));
const CORNERS = {
  4: [[1, 1, 1], [1, -1, -1], [-1, 1, -1], [-1, -1, 1]], 6: cube, 8: turns(S.map((a) => [a, 0, 0])),
  10: [...S.map((a) => [0, 0, a]), ...Array.from({ length: 10 }, (_, i) => [Math.cos((i * Math.PI) / 5), Math.sin((i * Math.PI) / 5), i % 2 ? LEAN : -LEAN])],
  12: [...cube, ...turns(S.flatMap((a) => S.map((b) => [0, a / P, b * P])))], 20: turns(S.flatMap((a) => S.map((b) => [0, a, b * P]))),
};
/** Every flat side of a solid: its corners in order, its middle, the way it faces (n), and which way is up (u) and right (r) for its number. */
function solid(corners, sides) {
  const big = Math.max(...corners.map((p) => Math.hypot(...p))), pts = corners.map((p) => p.map((v) => v / big)), faces = [];
  pts.forEach((a, i) => pts.forEach((b, j) => pts.forEach((c, k) => {
    if (!(i < j && j < k)) return;
    let n = unit(cross(sub(b, a), sub(c, a)));
    if (dot(n, a) < 0) n = n.map((v) => -v);
    const far = dot(n, a);
    if (pts.some((p) => dot(n, p) > far + 1e-6) || faces.some((f) => dot(f.n, n) > 1 - 1e-6)) return;
    const own = pts.filter((p) => dot(n, p) > far - 1e-6), mid = mean(own), x = unit(sub(own[0], mid)), y = cross(n, x), at = (p) => Math.atan2(dot(sub(p, mid), y), dot(sub(p, mid), x));
    own.sort((p, q) => at(p) - at(q));
    const tip = sides === 6 ? mean([own[0], own[1]]) : own.reduce((p, q) => (Math.hypot(...sub(q, mid)) > Math.hypot(...sub(p, mid)) + 1e-6 ? q : p)), u = unit(sub(tip, mid));
    faces.push({ pts: own, mid, n, u, r: cross(u, n) });
  })));
  return faces;
}
const made = {}, shape = (sides) => { const s = CORNERS[sides] ? sides : 10; return (made[s] ??= solid(CORNERS[s], s)); };
export const facesOf = (sides) => shape(sides).length;
const spin = ([x, y, z], a) => { const c = Math.cos(a), s = Math.sin(a), t = 1 - c; return [[t * x * x + c, t * x * y - s * z, t * x * z + s * y], [t * x * y + s * z, t * y * y + c, t * y * z - s * x], [t * x * z - s * y, t * y * z + s * x, t * z * z + c]]; };
const turn = (m, v) => m.map((row) => dot(row, v));
const LIGHT = unit([-0.4, 0.7, 0.9]), LETTERS = { 4: 62, 6: 80, 8: 58, 10: 44, 12: 46, 20: 34, 100: 34 }, TIME = 1100, MOST = 20;

/** What to throw for a roll: [{ sides, value, out }]. out marks the die that does not count. Nothing for real dice. */
export function diceOf(r) {
  if (r.manual || !r.dice?.length) return [];
  if (r.kept != null) { const out = r.dice.length > 1 ? r.dice.findIndex((v, i) => v !== r.kept || i === 1) : -1; return r.dice.map((value, i) => ({ sides: 20, value, out: i === out })); }
  return r.sides ? r.dice.slice(0, MOST).map((value, i) => ({ sides: r.sides[i], value })) : [];
}

function Dice({ dice, onLand }) {
  const ref = useRef(), stop = useRef();
  useEffect(() => {
    const c = ref.current, wide = c.parentElement.clientWidth, cols = Math.min(dice.length, wide < 420 ? 4 : 5), rows = Math.ceil(dice.length / cols), size = Math.min(132, wide / cols), k = Math.min(devicePixelRatio || 1, 2), g = c.getContext('2d');
    c.width = cols * size * k; c.height = rows * size * 1.1 * k; c.style.width = `${cols * size}px`;
    const css = (n) => getComputedStyle(c).getPropertyValue(n).trim(), gold = css('--color-accent'), dark = css('--color-accent-ink'), font = css('--font-body');
    const all = dice.map((d, i) => {
      const faces = shape(d.sides), f = faces[0], pool = Array.from({ length: d.sides }, (_, n) => n + 1).filter((n) => n !== d.value).sort(() => Math.random() - 0.5);
      return { ...d, faces, numbers: [d.value, ...pool], rest: [f.r, f.u, f.n], axis: unit([Math.random() - 0.3, Math.random() + 0.3, Math.random() - 0.5]), laps: (2 + Math.random() * 1.5) * Math.PI * 2, x: ((i % cols) + 0.5) * size, y: (Math.floor(i / cols) + 0.58) * size * 1.1, late: i * 0.025 };
    });
    const tilt = spin(unit([1, -0.7, 0]), 0.32);
    const draw = (time) => {
      g.setTransform(k, 0, 0, k, 0, 0);
      g.clearRect(0, 0, c.width, c.height);
      for (const d of all) {
        const t = Math.max(0, Math.min(1, (time - d.late) / (1 - all.at(-1).late))), left = (1 - t) ** 3, roll = spin(d.axis, d.laps * left), R = size * 0.42, x = d.x - left * size * 1.6, y = d.y - Math.abs(Math.sin(t * Math.PI * 3)) * (1 - t) ** 2 * size * 0.9;
        const put = (v) => turn(roll, turn(tilt, turn(d.rest, v)));
        g.globalAlpha = d.out && t === 1 ? 0.4 : 1;
        d.faces.forEach((f, i) => {
          const n = put(f.n);
          if (n[2] <= 0.01) return;
          const mid = put(f.mid), u = put(f.u), r = put(f.r), light = Math.max(0, dot(n, LIGHT));
          g.beginPath();
          for (const p of f.pts) { const q = put(p); g.lineTo(x + q[0] * R, y - q[1] * R); }
          g.closePath();
          g.fillStyle = gold; g.fill();
          g.fillStyle = `rgb(0 0 0 / ${(0.42 * (1 - light)).toFixed(2)})`; g.fill();
          g.strokeStyle = dark; g.lineWidth = 1.5; g.lineJoin = 'round'; g.stroke();
          g.save();
          g.transform((r[0] * R) / 100, (-r[1] * R) / 100, (-u[0] * R) / 100, (u[1] * R) / 100, x + mid[0] * R, y - mid[1] * R);
          g.fillStyle = dark; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `900 ${LETTERS[d.sides] ?? 40}px ${font}`;
          const word = String(d.numbers[i]);
          g.fillText(word, 0, 0);
          // A line tells a 6 from a 9.
          if ((word === '6' || word === '9') && d.sides > 8) g.fillRect(-12, (LETTERS[d.sides] ?? 40) * 0.42, 24, 4);
          g.restore();
        });
      }
      g.globalAlpha = 1;
    };
    let frame, done = false;
    const land = () => { if (done) return; done = true; cancelAnimationFrame(frame); draw(1); onLand(); }, began = performance.now();
    stop.current = land;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { land(); return; }
    const step = (now) => { const t = (now - began) / TIME; if (t >= 1) return land(); draw(Math.max(0, t)); frame = requestAnimationFrame(step); };
    frame = requestAnimationFrame(step);
    // A screen that is not showing gets no frames, but the roll must still finish.
    const late = setTimeout(land, TIME + 300);
    return () => { done = true; cancelAnimationFrame(frame); clearTimeout(late); };
  }, []);
  return html`<canvas class="dice" ref=${ref} aria-hidden="true" onClick=${() => stop.current?.()}></canvas>`;
}

/** Throws the dice of one roll, then shows what is inside. Press the dice to skip ahead. Give it the roll's id as its key. */
export function Rolled({ roll, box = '', after, children }) {
  const dice = useRef(diceOf(roll)).current, [landed, setLanded] = useState(!dice.length);
  return html`<div class=${`result ${landed ? box : ''} ${dice.length ? 'result--dice' : ''}`}>${dice.length > 0 && html`<${Dice} dice=${dice} onLand=${() => setLanded(true)} />`}<div class="result-words" role="status">${landed && children}</div></div>${landed && after}`;
}
