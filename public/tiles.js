// Cutting a map into pages for the printer. No drawing here, so it can be tested on its own.

/** Which squares are worth ink: not empty space, not the middle of a thick wall, and with `found` only what the players have seen. */
export function shown({ cols, rows, terrain, image, fog, fogOn }, found) {
  const solid = (x, y) => x < 0 || y < 0 || x >= cols || y >= rows || '#0'.includes(terrain[y * cols + x]);
  return Array.from({ length: cols * rows }, (_, i) => {
    if (found && fogOn && fog[i] !== '1') return false;
    if (image) return true;
    const x = i % cols, y = Math.floor(i / cols);
    return terrain[i] !== '0' && [-1, 0, 1].some((a) => [-1, 0, 1].some((b) => !solid(x + a, y + b)));
  });
}

/**
 * The pages that cover every shown square: { sideways, tiles: [{ x, y, w, h, row, col }] }.
 * A page holds short by long squares. The map lies whichever way needs less paper, and pages with nothing on them are left out.
 */
export function pagesFor(cols, show, short = 7, long = 10) {
  const cells = show.flatMap((on, i) => (on ? [[i % cols, Math.floor(i / cols)]] : []));
  if (!cells.length) return { sideways: false, tiles: [] };
  const xs = cells.map((c) => c[0]), ys = cells.map((c) => c[1]), left = Math.min(...xs), top = Math.min(...ys), right = Math.max(...xs) + 1, bottom = Math.max(...ys) + 1;
  const cut = (w, h) => {
    const tiles = [];
    for (let y = top, row = 1; y < bottom; y += h, row++) for (let x = left, col = 1; x < right; x += w, col++) {
      const t = { x, y, w: Math.min(w, right - x), h: Math.min(h, bottom - y), row, col };
      if (cells.some(([a, b]) => a >= x && b >= y && a < x + t.w && b < y + t.h)) tiles.push(t);
    }
    return tiles;
  };
  const up = cut(short, long), side = cut(long, short);
  return side.length < up.length ? { sideways: true, tiles: side } : { sideways: false, tiles: up };
}

/** The monsters and people on a map, numbered for the Dungeon Master's page and the paper pieces. */
export const numbered = (map) => Object.values(map.tokens).filter((t) => !t.heroId && (t.hp ?? 1) > 0 && t.status !== 'Down').map((token, i) => ({ n: i + 1, token, name: token.name.replace(/ \d+$/, '') }));
