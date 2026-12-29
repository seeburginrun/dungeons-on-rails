// The painted ground for drawn maps. Each picture covers a few squares, then repeats.
import { useLayoutEffect, useState } from './vendor/preact-htm.js';
import { art } from './ui.js';

const PART = { f: 'floor', O: 'floor', D: 'floor', g: 'grass', t: 'grass', d: 'dirt', w: 'water', p: 'deep', m: 'mud', i: 'ice', l: 'lava' }, SPAN = { bricks: 2, tree: 1.5 }, LOOSE = ['grass', 'dirt', 'water', 'deep', 'mud', 'ice', 'lava', 'tree'], DOT = 128;
/** How many big pixels go across one square of ground. */
export const GRAIN = 32;
const kept = new Map(), waiting = new Set();

/** The picture for a part such as "floor", or null when there is none or it is still loading. */
export function painted(part) {
  const pic = load(art().ground?.[part]);
  return pic && art().pixels ? (pic.chunky ??= { img: chunky(pic.img, Math.round((SPAN[part] ?? 4) * GRAIN)) }) : pic;
}
/** The same picture in big square pixels and fewer colours, to match the characters that stand on it. */
function chunky(img, n) {
  const small = Object.assign(sheet(n, n), { naturalWidth: n, naturalHeight: n }), g = small.getContext('2d');
  g.imageSmoothingQuality = 'high';
  g.drawImage(img, 0, 0, n, n);
  // Quieter than the pictures that stand on it: each dot moves part of the way to the middle colour.
  const dots = g.getImageData(0, 0, n, n), { data } = dots, middle = [0, 0, 0];
  for (let i = 0; i < data.length; i++) if (i % 4 < 3) middle[i % 4] += data[i] / (n * n);
  for (let i = 0; i < data.length; i++) if (i % 4 < 3) data[i] = Math.round((data[i] * 0.65 + middle[i % 4] * 0.35) / 12) * 12;
  g.putImageData(dots, 0, 0);
  return small;
}
/** A small thing to stand on the map, such as "rug". */
export const sprite = (name) => load(art().decor?.[name])?.img;
function load(url) {
  if (!url) return null;
  if (!kept.has(url)) {
    const img = new Image();
    kept.set(url, null);
    img.onload = () => { kept.set(url, { img }); waiting.forEach((fn) => fn()); };
    img.src = `/uploads/${url}`;
  }
  return kept.get(url);
}
export const partOf = (c) => PART[c];

/** A number that changes when another picture has loaded, so a map knows to draw itself again. */
export function usePainted() {
  const [n, bump] = useState(0);
  // Before anything draws: pictures already in the browser's store can arrive before a normal effect has run.
  useLayoutEffect(() => { const fn = () => bump((k) => k + 1); waiting.add(fn); return () => waiting.delete(fn); }, []);
  return n;
}

export const sheet = (width, height) => Object.assign(document.createElement('canvas'), { width, height });
/** Stones and planks: every other copy is flipped, so the joins always line up. */
function flipped(img, w, h) {
  const tile = sheet(w * 2, h * 2), t = tile.getContext('2d');
  for (const [x, y] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) { t.setTransform(x, 0, 0, y, x < 0 ? w * 2 : 0, y < 0 ? h * 2 : 0); t.drawImage(img, 0, 0); }
  return tile;
}
/** Water, grass and other loose ground: one edge melts into the other, because a flip would show as a pattern. */
function melted(img, w, h) {
  const over = Math.round(w / 4);
  let from = img;
  for (const [dx, dy] of [[1, 0], [0, 1]]) {
    const W = w - over * dx, H = h - over * dy, tile = sheet(W, H), strip = sheet(dx ? over : W, dx ? H : over), t = tile.getContext('2d'), s = strip.getContext('2d'), fade = s.createLinearGradient(0, 0, over * dx, over * dy);
    fade.addColorStop(0, '#000');
    fade.addColorStop(1, 'transparent');
    s.drawImage(from, -W * dx, -H * dy);
    s.globalCompositeOperation = 'destination-in';
    s.fillStyle = fade;
    s.fillRect(0, 0, strip.width, strip.height);
    t.drawImage(from, 0, 0);
    t.drawImage(strip, 0, 0);
    [from, w, h] = [tile, W, H];
  }
  return from;
}

/** A fill for a canvas where one square is cell wide. */
export function fill(g, part, cell) {
  const pic = painted(part);
  if (!pic) return null;
  const { img } = pic, w = img.naturalWidth, h = img.naturalHeight;
  pic.tile ??= (LOOSE.includes(part) ? melted : flipped)(img, w, h);
  g.imageSmoothingEnabled = !art().pixels;
  const p = g.createPattern(pic.tile, 'repeat'), k = (cell * (SPAN[part] ?? 4)) / w;
  p.setTransform(new DOMMatrix([k, 0, 0, k, 0, 0]));
  return p;
}

/** Reads one dot of a picture for the first-person view: x and y are in pictures, and repeat with a flip. Returns [red, green, blue] or null. */
export function dot(part, x, y) {
  const pic = painted(part);
  if (!pic) return null;
  if (!pic.dots) {
    const g = Object.assign(document.createElement('canvas'), { width: DOT, height: DOT }).getContext('2d', { willReadFrequently: true });
    g.drawImage(pic.img, 0, 0, DOT, DOT);
    pic.dots = g.getImageData(0, 0, DOT, DOT).data;
  }
  const at = (n) => { const f = Math.abs(n) % 2; return Math.min(DOT - 1, Math.floor((f > 1 ? 2 - f : f) * DOT)); }, i = (at(y) * DOT + at(x)) * 4;
  return [pic.dots[i], pic.dots[i + 1], pic.dots[i + 2]];
}
