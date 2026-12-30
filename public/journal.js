// The story so far. DoR writes most of it down, and the players add the rest. Pure functions.

/** What people can write down by hand, each with an example. DoR adds places, goals, fights and the rest. */
export const KINDS = {
  person: 'Marta, who runs the inn. She counts everything twice.',
  clue: 'The footprints were wet, and went up the wall.',
  note: 'We promised to bring the bell back.',
};
export const WRITTEN = Object.keys(KINDS);
/** What a recap keeps when there is too much to say, the best first. The next-time line and the goal always stay. */
const FIRST = ['goal', 'friend', 'fight', 'place', 'moment', 'road', 'clue', 'treasure', 'idea', 'note', 'level'], MOST = 7;
/** Three hours without anything new means the players went home. */
const GAP = 3 * 60 * 60 * 1000;

export const sentence = (text) => (/[.!?…"”]$/.test(text) ? text : `${text}.`);
export const list = (names) => (names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`);
const many = (n) => (/(s|x|ch|sh)$/.test(n) ? `${n}es` : /(wol|el|dwar)f$/i.test(n) ? n.replace(/f$/, 'ves') : /[^aeiou]y$/.test(n) ? n.replace(/y$/, 'ies') : /man$/.test(n) ? n.replace(/man$/, 'men') : `${n}s`);
/** "2 Wolves, an Ogre and Old Grim", from their pieces. One that goes by its own name gets no "a". */
export function count(tokens) {
  const name = (t) => t.base ?? t.name, plain = (t) => name(t).toLowerCase().replace(/[^a-z]+/g, '-') === t.monster;
  return list([...new Set(tokens.map(name))].map((n) => { const same = tokens.filter((t) => name(t) === n); return same.length > 1 ? `${same.length} ${many(n)}` : plain(same[0]) ? `${/^[aeiou]/i.test(n) ? 'an' : 'a'} ${n}` : n; }));
}

/** What somebody typed about an evening, cut into lines the journal can hold: 200 letters at most, and never in the middle of a word. */
export const linesOf = (text) => text.split('\n').flatMap((l) => l.trim().match(/\S(?:.{0,198}\S)?(?=\s|$)|\S{1,200}/g) ?? []);
/** "Silver key, 2 torches" as things for a bag. */
export const thingsOf = (text) => text.split(/[,;\n]/).map((x) => x.trim()).filter(Boolean).map((x) => { const [, n, what] = /^(\d{1,3})\s*(?:x\s+|\s)(.+)$/.exec(x) ?? [null, 1, x]; return { name: what.slice(0, 60).trim(), qty: Number(n) }; });
/** The journal cut into evenings at the table, oldest first. */
export function sittings(journal = []) {
  const out = [];
  for (const e of journal) { const now = out.at(-1); if (now && e.t - now.at(-1).t < GAP) now.push(e); else out.push([e]); }
  return out;
}
/** The last evening that is over, or null when they are still on their first one. */
export const lastTime = (journal, now = Date.now()) => sittings(journal).findLast((s) => now - s.at(-1).t >= GAP) ?? null;
/** Whether the players have come back and nobody has told them yet what happened. */
export const recapDue = (game, now) => { const last = lastTime(game.journal, now); return !!last && last.at(-1).id !== game.recapped; };
/** Words to read out: the big things from one evening in the order they happened, then where they stand now. */
export function recapWords(entries, goal) {
  const next = entries.findLast((e) => e.kind === 'next'), met = entries.filter((e) => e.kind === 'person'), rest = entries.filter((e) => !['next', 'person'].includes(e.kind));
  const kept = new Set([...rest].sort((a, b) => FIRST.indexOf(a.kind) - FIRST.indexOf(b.kind)).slice(0, MOST));
  return [rest.filter((e) => kept.has(e)).map((e) => sentence(e.text)).join(' '), met.length > 0 && `You met: ${met.slice(-3).map((e) => sentence(e.text)).join(' ')}`, next && sentence(next.text), goal && `Your goal now: ${sentence(goal)}`].filter(Boolean).join('\n');
}

/** When this table last did something, or 0. */
export const lastPlayed = (game) => Math.max(0, game.journal?.at(-1)?.t ?? 0, game.rolls?.at(-1)?.t ?? 0);
/** Whether to offer it: a story has begun, and nobody has played for three hours. */
export const awayLong = (game, now = Date.now()) => !game.practice && !!game.maps[game.activeMap] && lastPlayed(game) > 0 && now - lastPlayed(game) > 3 * 36e5;
/** "yesterday", "5 days ago", or the date when it is longer. */
export function since(then, now = Date.now()) {
  const midnight = (t) => new Date(t).setHours(0, 0, 0, 0), days = Math.round((midnight(now) - midnight(then)) / (864e5));
  return days < 1 ? 'earlier today' : days === 1 ? 'yesterday' : days < 14 ? `${days} days ago` : new Date(then).toLocaleDateString(undefined, { day: 'numeric', month: 'long' });
}
