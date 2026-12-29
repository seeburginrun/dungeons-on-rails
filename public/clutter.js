// Where the small things on a map go. No drawing here, so it can be tested on its own.
/** The same "random" number every time for a square, so things stay where they were. */
export const chance = (i, k) => { const n = Math.sin(i * 91.7 + k * 217.3) * 43758.5453; return n - Math.floor(n); };
/** Mostly walls means indoors, where the light comes from torches. */
export const indoors = (terrain) => { const t = [...terrain].filter((c) => c !== '0'); return t.filter((c) => '#W'.includes(c)).length > t.length * 0.2; };

/** The small things on a drawn map: [{ kind, i, x, y, size, flip }], with x and y in squares. They only look nice, and nobody trips over them. */
export function clutter(map) {
  if (map.image) return [];
  const { cols, rows, terrain } = map, list = [], at = (x, y) => (x < 0 || y < 0 || x >= cols || y >= rows ? '0' : terrain[y * cols + x]);
  const taken = new Set([...Object.values(map.props ?? {}), ...(map.exit ? [map.exit] : [])].map((p) => p.y * cols + p.x));
  for (let i = 0; i < terrain.length; i++) {
    const x = i % cols, y = Math.floor(i / cols), c = terrain[i], r = chance(i, 1), add = (kind, size, dx = 0, dy = 0) => list.push({ kind, i, x: x + 0.5 + dx, y: y + 0.5 + dy, size, flip: kind !== 'web' && chance(i, 9) > 0.5 });
    const shift = () => (chance(i, 7) - 0.5) * 0.3;
    if ('#W'.includes(c)) { if (c === '#' && !map.dark && 'fdgw'.includes(at(x, y + 1)) && (x + Math.floor(chance(y, 5) * 4)) % 4 === 0) add('light', 0.62, 0, 0.2); continue; }
    if (!'fgd'.includes(c) || taken.has(i)) continue;
    const near = [at(x, y - 1), at(x - 1, y), at(x + 1, y), at(x, y + 1)];
    if (near.some((n) => 'DO'.includes(n))) continue;
    if (c === 'g') { if (r < 0.13) add('flowers', 0.62, shift(), shift()); else if (r < 0.18) add('growth', 0.62, shift(), shift()); else if (r < 0.215) add('rocks', 0.6, shift(), shift()); continue; }
    if (near[0] === '#' && near[1] === '#' && r < 0.6) { add('web', 0.72, -0.14, -0.14); continue; }
    if (near.includes('#')) { if (r < 0.26) add(['pots', 'relic', 'rocks', 'growth'][Math.floor(chance(i, 3) * 4)], 0.56, near[1] === '#' ? -0.16 : near[2] === '#' ? 0.16 : shift(), near[0] === '#' ? -0.12 : near[3] === '#' ? 0.14 : 0); continue; }
    if (c === 'f' && x % 5 === 2 && y % 4 === 1 && chance(i, 4) < 0.6 && [-1, 0, 1].every((a) => [-1, 0, 1].every((b) => at(x + a, y + b) === 'f'))) add('rug', 1.9);
    else if (c === 'd' && r < 0.12) add(r < 0.04 ? 'relic' : 'rocks', 0.55, shift(), shift());
  }
  // A rug goes under everything else.
  return list.sort((a, b) => (b.kind === 'rug') - (a.kind === 'rug'));
}
