// Where a spell lands, and how long it lasts. The server and every screen work it out the same way.
import { feet, sees, solidAt } from './rules.js';

const AREA = /(\d+)-foot(?:-(?:long|radius))?,? ?(?:(\d+)-foot-?(?:wide|high|tall) )?(Sphere|Cone|Cube|Line|Emanation|Cylinder)/;
/** The words of these name a shape, but nobody aims it. */
const NOT_AIMED = ['alarm', 'creation', 'dragons-breath', 'druidcraft', 'elementalism', 'fabricate', 'glyph-of-warding', 'hallucinatory-terrain', 'heroes-feast', 'magnificent-mansion', 'programmed-illusion', 'summon-dragon', 'symbol'];
/** The shape a spell fills, as { shape, size, wide, own }, in feet. own: it starts at whoever casts it. null when it has none. */
export function areaOf(id, spell) {
  const m = !NOT_AIMED.includes(id) && AREA.exec(spell?.text ?? '');
  if (!m) return null;
  const shape = m[3] === 'Cylinder' ? 'Sphere' : m[3];
  return { shape, size: Number(m[1]), wide: shape === 'Line' ? Number(m[2] ?? 5) : 0, own: /^self/i.test(spell.range) };
}
/** Where a shape starts, for a spot on the map in squares. A ball starts on a corner between squares, as in the rules. */
const snap = (at) => ({ x: Math.round(at.x), y: Math.round(at.y) });
/** The squares a shape covers, as a list of cell numbers. from: the piece that casts. at: where they point, in squares, with parts of a square. Walls stop it. */
export function covers(map, area, from, at) {
  const { cols, rows, terrain } = map, n = area.size / 5, me = { x: from.x + 0.5, y: from.y + 0.5 }, dx = at.x - me.x, dy = at.y - me.y, long = Math.hypot(dx, dy) || 1, u = [dx / long, dy / long], out = [];
  const inside = (x, y) => x >= 0 && y >= 0 && x < cols && y < rows;
  let holds, start = { x: from.x, y: from.y };
  if (area.shape === 'Emanation') holds = (x, y) => (x !== from.x || y !== from.y) && feet(from, { x, y }) <= area.size;
  else if (area.shape === 'Sphere' || area.shape === 'Cube') {
    const side = Math.abs(dx) >= Math.abs(dy), half = Math.floor(n / 2);
    if (area.shape === 'Sphere') {
      const c = snap(at);
      holds = (x, y) => Math.hypot(x + 0.5 - c.x, y + 0.5 - c.y) <= n + 0.01;
      start = { x: Math.floor(at.x), y: Math.floor(at.y) };
    } else {
      // A cube that comes from the caster sits right next to them, on the side they point to.
      const corner = area.own ? { x: side ? (dx < 0 ? from.x - n : from.x + 1) : from.x - half, y: side ? from.y - half : dy < 0 ? from.y - n : from.y + 1 } : n % 2 ? { x: Math.floor(at.x) - half, y: Math.floor(at.y) - half } : { x: Math.round(at.x) - half, y: Math.round(at.y) - half };
      holds = (x, y) => x >= corner.x && y >= corner.y && x < corner.x + n && y < corner.y + n;
      if (!area.own) start = { x: Math.floor(at.x), y: Math.floor(at.y) };
    }
  } else {
    // A cone is as wide as it is far from the caster. A line keeps its width.
    const wide = (far) => (area.shape === 'Cone' ? far / 2 : area.wide / 10) + 0.01;
    holds = (x, y) => { const a = x + 0.5 - me.x, b = y + 0.5 - me.y, far = a * u[0] + b * u[1]; return far > 0.4 && far <= n + 0.3 && Math.abs(a * u[1] - b * u[0]) <= wide(far); };
  }
  if (!inside(start.x, start.y) || (start.x !== from.x || start.y !== from.y) && solidAt(map, start.y * cols + start.x)) return [];
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) if (holds(x, y) && terrain[y * cols + x] !== '#' && (map.image || terrain[y * cols + x] !== '0') && ((x === start.x && y === start.y) || sees(map, start, { x, y }))) out.push(y * cols + x);
  return out;
}
const SAVES = { Strength: 'str', Dexterity: 'dex', Constitution: 'con', Intelligence: 'int', Wisdom: 'wis', Charisma: 'cha' };
/** What a monster can do to a whole area, such as a dragon's breath. Each one has the shape of areaOf and what it does. Those that only change how somebody feels are left to the Game Master. */
export const breathsOf = (facts) => (facts?.notes ?? []).flatMap(({ name, text }) => {
  const [, save, dc, who, where] = /(\w+) Saving Throw: DC (\d+), each (creature|enemy)([^.]*)/.exec(text) ?? [], m = AREA.exec(where ?? ''), harm = m && /Failure: \d+ \(([\dd+ ]+)\)( \w+)? damage(?: plus \d+ \(([\dd+ ]+)\))?/.exec(text);
  if (!harm || !SAVES[save]) return [];
  const shape = m[3] === 'Cylinder' ? 'Sphere' : m[3], own = shape !== 'Sphere';
  return [{ name, save: SAVES[save], dc: Number(dc), dice: [harm[1], harm[3]].filter(Boolean).join('+').replaceAll(' ', ''), type: (harm[2] ?? '').trim() || 'Fire', half: /Success: Half/.test(text), enemies: who === 'enemy', dying: /when it dies/.test(text), shape, size: Number(m[1]), wide: shape === 'Line' ? Number(m[2] ?? 5) : 0, own, reach: own ? null : Number(/within (\d+) feet/.exec(text)?.[1] ?? 60) }];
});
/** The same as covers, for a piece that may be more than one square wide. It starts at the side nearest to the aim, and never covers its own squares. */
export function coversFrom(map, area, piece, at) {
  const wide = piece.size ?? 1, near = (v, from) => Math.max(from, Math.min(from + wide - 1, Math.floor(v))), mine = (i) => { const x = i % map.cols, y = Math.floor(i / map.cols); return x >= piece.x && y >= piece.y && x < piece.x + wide && y < piece.y + wide; };
  const body = area.shape === 'Emanation' ? Array.from({ length: wide * wide }, (_, i) => ({ x: piece.x + (i % wide), y: piece.y + Math.floor(i / wide) })) : [{ x: near(at.x, piece.x), y: near(at.y, piece.y) }];
  return [...new Set(body.flatMap((from) => covers(map, area, from, at)))].filter((i) => !mine(i)).sort((a, b) => a - b);
}
/** The pieces that stand in these squares and are still up. down: whether a piece is out of it. */
export const caughtIn = (map, cells, down = (t) => t.status === 'Down' || t.hp <= 0) => { const set = new Set(cells); return Object.values(map.tokens).filter((t) => !down(t) && Array.from({ length: t.size * t.size }, (_, i) => (t.y + Math.floor(i / t.size)) * map.cols + t.x + (i % t.size)).some((c) => set.has(c))); };

/** How long a spell lasts: { conc, left, words, rest }. left: rounds to count in a fight. rest: whether a short or a long rest ends it. null when it is over at once. */
export function lasts(spell) {
  const words = (spell?.duration ?? '').replace(/^concentration,? /i, ''), [, n, unit] = /(\d+) (round|minute|hour|day)/i.exec(words) ?? [];
  if (!words || /^(instant|special)/i.test(words)) return null;
  const rounds = unit === 'round' ? Number(n) : unit === 'minute' ? n * 10 : null;
  return { conc: !!spell.conc, left: rounds && rounds <= 10 ? rounds : null, words: words.toLowerCase(), rest: unit === 'round' || unit === 'minute' || (unit === 'hour' && Number(n) === 1) ? 'short' : unit === 'hour' ? 'long' : null };
}
/** "7 rounds left", or how long the rules give it. */
export const leftWords = (x) => (x.left != null ? `${x.left} ${x.left === 1 ? 'round' : 'rounds'} left` : x.words ?? '');
