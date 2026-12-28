// Draws a web address as a QR code, so a tablet's camera can open it. Byte mode, error correction L.
import { html } from './vendor/preact-htm.js';

// [data bytes, error correction bytes] for sizes 1 to 5, which all fit in one block.
const SIZES = [[19, 7], [34, 10], [55, 15], [80, 20], [108, 26]];
const EXP = [], LOG = [];
for (let i = 0, x = 1; i < 255; i++) { EXP[i] = x; LOG[x] = i; x = (x << 1) ^ (x > 127 ? 0x11d : 0); }
const times = (a, b) => (a && b ? EXP[(LOG[a] + LOG[b]) % 255] : 0);
function correction(data, n) {
  let gen = [1];
  for (let i = 0; i < n; i++) gen = [...gen, 0].map((v, j) => v ^ (j ? times(gen[j - 1], EXP[i]) : 0));
  const rest = [...data, ...Array(n).fill(0)];
  for (let i = 0; i < data.length; i++) { const k = rest[i]; if (k) gen.forEach((g, j) => { rest[i + j] ^= times(g, k); }); }
  return rest.slice(-n);
}
const MASKS = [(x, y) => (x + y) % 2, (x, y) => y % 2, (x) => x % 3, (x, y) => (x + y) % 3, (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2, (x, y) => ((x * y) % 2) + ((x * y) % 3), (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2, (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2];

/** The code as rows of 0 and 1. Up to 106 bytes. */
export function qr(text) {
  const bytes = [...new TextEncoder().encode(text)], v = SIZES.findIndex(([n]) => bytes.length + 2 <= n) + 1;
  if (!v) throw new Error('That address is too long for a QR code.');
  const [room, extra] = SIZES[v - 1], size = 17 + 4 * v;
  const bits = [0, 1, 0, 0, ...[bytes.length, ...bytes].flatMap((b) => [...b.toString(2).padStart(8, '0')].map(Number)), 0, 0, 0, 0];
  const data = Array.from({ length: bits.length / 8 }, (_, i) => parseInt(bits.slice(i * 8, i * 8 + 8).join(''), 2));
  for (let i = 0; data.length < room; i++) data.push(i % 2 ? 0x11 : 0xec);
  const stream = [...data, ...correction(data, extra)];

  const base = Array.from({ length: size }, () => Array(size).fill(null)), set = (x, y, on) => { if (x >= 0 && y >= 0 && x < size && y < size) base[y][x] = on ? 1 : 0; };
  for (let i = 8; i < size - 8; i++) { set(i, 6, i % 2 === 0); set(6, i, i % 2 === 0); }
  const square = (cx, cy, r, light) => { for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) set(cx + dx, cy + dy, !light.includes(Math.max(Math.abs(dx), Math.abs(dy)))); };
  for (const [x, y] of [[3, 3], [size - 4, 3], [3, size - 4]]) square(x, y, 4, [2, 4]);
  if (v > 1) square(size - 7, size - 7, 2, [1]);
  const format = (grid, mask) => {
    const word = 8 | mask;
    let rest = word;
    for (let i = 0; i < 10; i++) rest = (rest << 1) ^ ((rest >> 9) * 0x537);
    const all = ((word << 10) | rest) ^ 0x5412, bit = (i) => (all >> i) & 1;
    for (let i = 0; i < 15; i++) {
      const [x, y] = i < 6 ? [8, i] : i < 8 ? [8, i + 1] : i === 8 ? [7, 8] : [14 - i, 8], [x2, y2] = i < 8 ? [size - 1 - i, 8] : [8, size - 15 + i];
      grid[y][x] = bit(i);
      grid[y2][x2] = bit(i);
    }
    grid[size - 8][8] = 1;
  };
  format(base, 0); // Keeps those squares free.
  const free = [];
  for (let right = size - 1, up = true; right > 0; right -= 2, up = !up) {
    if (right === 6) right = 5;
    for (let i = 0; i < size; i++) for (const x of [right, right - 1]) { const y = up ? size - 1 - i : i; if (base[y][x] == null) free.push([x, y]); }
  }
  const draw = (mask) => {
    const grid = base.map((row) => [...row]);
    free.forEach(([x, y], i) => { grid[y][x] = (((stream[i >> 3] ?? 0) >> (7 - (i % 8))) & 1) ^ (MASKS[mask](x, y) === 0 ? 1 : 0); });
    format(grid, mask);
    return grid;
  };
  // The mask with the fewest long runs and solid blocks is the easiest to scan.
  const clumps = (grid) => {
    let n = 0;
    for (const at of [(a, b) => grid[a][b], (a, b) => grid[b][a]]) for (let a = 0; a < size; a++) for (let b = 1, run = 1; b < size; b++) { run = at(a, b) === at(a, b - 1) ? run + 1 : 1; n += run === 5 ? 3 : run > 5 ? 1 : 0; }
    for (let y = 1; y < size; y++) for (let x = 1; x < size; x++) if (grid[y][x] === grid[y - 1][x] && grid[y][x] === grid[y][x - 1] && grid[y][x] === grid[y - 1][x - 1]) n += 3;
    return n;
  };
  return MASKS.map((_, mask) => draw(mask)).sort((a, b) => clumps(a) - clumps(b))[0];
}

export const QrCode = ({ text, label }) => { const grid = qr(text), size = grid.length + 8; return html`<svg class="qr" viewBox=${`0 0 ${size} ${size}`} role="img" aria-label=${label} shape-rendering="crispEdges"><rect width=${size} height=${size} /><path d=${grid.flatMap((row, y) => row.flatMap((on, x) => (on ? [`M${x + 4} ${y + 4}h1v1h-1z`] : []))).join('')} /></svg>`; };
