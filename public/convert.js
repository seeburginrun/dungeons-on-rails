// Turns files from free map makers, and the words of an adventure, into DoR scenes. No drawing and no network here, so it can be tested on its own.
import { MAX_SIDE, SKILL_HELP } from './rules.js';

const MOST = 60, SIDE = MAX_SIDE, clip = (s, n) => (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s), tidy = (s) => String(s ?? '').replace(/\s+/g, ' ').trim();
const plain = (s) => s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
const singular = (w) => w.replace(/wolves$/, 'wolf').replace(/thieves$/, 'thief').replace(/men$/, 'man').replace(/ies$/, 'y').replace(/(sh|ch|x|ss)es$/, '$1').replace(/([^s])s$/, '$1');
export class CannotRead extends Error {}
const cannot = (why) => { throw new CannotRead(why); };

// Older adventures use names the 2024 rules changed.
const OLD = { thug: 'tough', acolyte: 'priest-acolyte', cultist: 'cultist', veteran: 'warrior-veteran', 'cult fanatic': 'cultist-fanatic', 'tribal warrior': 'warrior-infantry', 'flying sword': 'animated-flying-sword', 'rug of smothering': 'animated-rug-of-smothering', shrieker: 'shrieker-fungus', minotaur: 'minotaur-of-baphomet', merfolk: 'merfolk-skirmisher', centaur: 'centaur-trooper', azer: 'azer-sentinel', androsphinx: 'sphinx-of-valor', gynosphinx: 'sphinx-of-lore', quipper: 'piranha', 'swarm of quippers': 'swarm-of-piranhas' };
// These fight alike, but look nothing like each other.
const LIKE = { orc: 'gnoll-warrior', orog: 'berserker' };
/** What kind of creature a name sounds like. Anything else is an odd beast with claws and teeth, never a person. */
const KINDS = [[/ghoul|zombie|skelet|skull|spirit|banshee|ghost|wight|revenant|claw$/, 'undead'], [/fung|spore|myconid|blight|mou?ld|vine|plant/, 'plant'], [/ooze|slime|jelly|pudding/, 'ooze'], [/golem|scarecrow|armou?r|automaton|modron/, 'construct'], [/demon|devil|fiend/, 'fiend'], [/elemental|mephit/, 'elemental'], [/giant|ogre|cyclops/, 'giant'], [/dragon|drake/, 'dragon'], [/\b(orcs?|orc .*|orog|drow|duergar|gith.*|troglodyte|bullywug|kuo.*|grung|goliath|elf|dwarf|gnome|halfling|kenku|.*folk|.*man|warrior|mage|wizard|witch|priest|monk|soldier|captain|chief|leader|cult.*|knight|thief|archer|hunter|noble|slave|slaver)\b/, 'humanoid']];
const SMALL = new Set(['of', 'the', 'a', 'and', 'giant', 'form', 'warrior', 'young', 'adult', 'ancient']);
/** A finder for monsters by name. With a level, something like it stands in for a monster DoR does not have: { id, stand, alike } or null. alike: whether it looks like it too. */
export function finder(book) {
  const ids = new Map();
  for (const [id, m] of Object.entries(book)) if (!ids.has(plain(m.name)) || !m.book) ids.set(plain(m.name), id);
  for (const [n, id] of [...ids]) if (n.endsWith(' warrior') && !ids.has(n.slice(0, -8))) ids.set(n.slice(0, -8), id);
  for (const [n, id] of Object.entries(OLD)) if (book[id] && !ids.has(n)) ids.set(n, id);
  const names = [...ids.keys()].sort((a, b) => b.length - a.length);
  // The same kind of creature, so that a snake never turns up with a mace: one that shares a word, or any beast for a giant animal, or a swarm for a swarm.
  const kin = (one, cr) => {
    const words = one.split(' ').filter((x) => !SMALL.has(x)), of = (n) => book[ids.get(n)], near = (list) => list.map((n) => [Math.abs(of(n).cr - cr) + (of(n).book ? 0.2 : 0), n]).filter((x) => x[0] <= 2.2).sort((a, b) => a[0] - b[0] || a[1].localeCompare(b[1]))[0]?.[1];
    return near(names.filter((n) => n.split(' ').some((x) => words.includes(singular(x))))) ?? (/^swarm /.test(one) ? near(names.filter((n) => /^swarm/.test(of(n).type))) : /^giant ./.test(one) ? near(names.filter((n) => of(n).type === 'beast')) : undefined);
  };
  const find = (said, cr) => {
    const name = plain(said).replace(/\bpoisonous\b/, 'venomous'), one = singular(name), exact = ids.get(name) ?? ids.get(one);
    if (exact) return { id: exact };
    if (cr == null) return null;
    const alike = names.find((n) => ` ${one} `.includes(` ${n} `) && Math.abs(book[ids.get(n)].cr - cr) <= 1) ?? kin(one, cr), was = LIKE[one];
    if (alike) return { id: ids.get(alike), stand: book[ids.get(alike)].name, alike: true };
    if (book[was]) return { id: was, stand: book[was].name };
    const kind = KINDS.find(([re]) => re.test(one))?.[1], fits = (m) => (kind ? m.type.startsWith(kind) : /^(monstrosity|aberration)/.test(m.type) && !/^Were/.test(m.name)), some = names.filter((n) => fits(book[ids.get(n)]));
    const like = (some.length ? some : names).map((n) => [Math.abs(book[ids.get(n)].cr - cr) + (book[ids.get(n)].book ? 0.2 : 0), n]).sort((a, b) => a[0] - b[0] || a[1].localeCompare(b[1]))[0]?.[1];
    return like ? { id: ids.get(like), stand: book[ids.get(like)].name } : null;
  };
  return Object.assign(find, { names, ids });
}

/** Squares keyed "x,y" become rows, with walls round the floor and nothing beyond. shift moves a square of theirs onto the new map. */
function draw(cells) {
  const at = [...cells.keys()].map((k) => k.split(',').map(Number));
  if (!at.length) cannot('There is no floor in that map.');
  const x0 = Math.min(...at.map((p) => p[0])) - 1, y0 = Math.min(...at.map((p) => p[1])) - 1, cols = Math.max(5, Math.max(...at.map((p) => p[0])) - x0 + 2), rows = Math.max(5, Math.max(...at.map((p) => p[1])) - y0 + 2);
  if (cols > SIDE || rows > SIDE) cannot(`That map is ${cols} by ${rows} squares. DoR can show up to ${SIDE} by ${SIDE}. Make a smaller one, and try again.`);
  const near = (x, y) => [-1, 0, 1].some((a) => [-1, 0, 1].some((b) => cells.has(`${x + a},${y + b}`)));
  return { map: Array.from({ length: rows }, (_, y) => Array.from({ length: cols }, (_, x) => cells.get(`${x + x0},${y + y0}`) ?? (near(x + x0, y + y0) ? '#' : '0')).join('')), shift: (x, y) => ({ x: Math.round(x) - x0, y: Math.round(y) - y0 }) };
}
const open = (map, { x, y }) => !!map[y]?.[x] && !'#0D'.includes(map[y][x]);
/** Every open square, nearest first, by walking from one. Doors count as ways through. */
function walk(map, from) {
  const seen = new Set([`${from.x},${from.y}`]), list = [from];
  for (const p of list) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const n = { x: p.x + a, y: p.y + b }, k = `${n.x},${n.y}`;
    if (!seen.has(k) && map[n.y]?.[n.x] && !'#0'.includes(map[n.y][n.x])) { seen.add(k); list.push(n); }
  }
  return list;
}
const firstOpen = (map, want) => { let best = null; map.forEach((row, y) => [...row].forEach((_, x) => { const d = want ? Math.hypot(x - want.x, y - want.y) : 0; if (open(map, { x, y }) && (!best || d < best.d)) best = { d, x, y }; })); return { x: best.x, y: best.y }; };

/** What a line of treasure is worth in gold, and what else is in it: "12 gp, a silver ring (25 gp)". */
function loot(text) {
  const worth = { pp: 10, gp: 1, ep: 0.5, sp: 0.1, cp: 0.01 }, items = [];
  let gold = 0;
  for (const part of tidy(text).split(/[,;](?![^(]*\))/)) {
    const coins = /^\s*([\d,]+)\s*(pp|gp|ep|sp|cp)\s*$/.exec(part);
    if (coins) { gold += Number(coins[1].replaceAll(',', '')) * worth[coins[2]]; continue; }
    const [, n, what] = /^\s*(?:(\d+) x )?(.*?)(?:\s*\((?:[^()]*\bgp|[^()]*\bdmg\b[^()]*|[^()]*(?:common|rare|legendary)[^()]*)\))?\s*$/.exec(part) ?? [];
    if (what && items.length < 20) items.push({ name: clip(what.replace(/^./, (c) => c.toUpperCase()), 60), qty: Math.min(99, Number(n ?? 1)) });
  }
  return { gold: Math.min(99999, Math.round(gold)), items };
}
const HARMS = 'Piercing|Bludgeoning|Slashing|Fire|Cold|Poison|Acid|Lightning|Thunder|Necrotic|Psychic|Force|Radiant';
/** A trap from its line: "Poison Dart: DC 12 to find, DC 10 to disable; DC 13 Dexterity save or take 2d4 piercing damage". null when it is not one. */
export function trapFrom(line) {
  const [, title, find, rest] = /^(.*?): DC (\d+) to find,?(.*)$/.exec(line) ?? [];
  if (!title) return null;
  const save = /DC (\d+)(?: (strength|dexterity|constitution|intelligence|wisdom|charisma))? sav/i.exec(rest), hit = /\+(\d+) to hit/.exec(rest), off = /DC (\d+) to disable/.exec(rest), dice = /(\d{1,2}d\d{1,3}(?:\+\d{1,2})?)/.exec(rest)?.[1] ?? '';
  // An attack that has to beat armour becomes a dodge that is about as hard.
  return { what: 'trap', title: clip(title, 80), find: Number(find), key: save?.[2] ? `save:${ABILITY[save[2].toLowerCase()]}` : /gas|poison cloud|spore/i.test(line) ? 'save:con' : 'save:dex', dc: Math.min(30, Math.max(1, Number(save?.[1] ?? (hit ? 8 + Number(hit[1]) : off?.[1] ?? 12)))), dice, harm: new RegExp(`\\b(${HARMS}) damage`, 'i').exec(rest)?.[1].toLowerCase().replace(/^./, (c) => c.toUpperCase()) ?? 'Piercing', half: /half/i.test(rest), text: clip(tidy(rest.replace(/^[^;]*;?/, '')).replace(/^./, (c) => c.toUpperCase()) || `${title}!`, 1000) };
}
const levelOf = (s) => (s?.includes('/') ? 1 / Number(s.split('/')[1]) : Number(s));

/** A dungeon from the donjon random dungeon generator, saved as JSON. */
export function fromDonjon(d, find) {
  const b = d.cell_bit, off = Number(d.settings?.bleed ?? 0), cells = new Map(), closed = b.door | b.locked | b.trapped | b.secret | b.portcullis, standIns = new Map(), left = [];
  d.cells.forEach((row, y) => row.forEach((c, x) => { if (c & closed) cells.set(`${x},${y}`, 'D'); else if (c & (b.room | b.corridor | (b.arch ?? b.arched ?? 0) | (b.aperture ?? 0) & ~b.perimeter)) cells.set(`${x},${y}`, 'f'); }));
  const { map, shift } = draw(cells), put = (x, y) => shift(x + off, y + off), rooms = (d.rooms ?? []).filter(Boolean), monsters = [], props = [], rolls = [], notes = [], traps = [];
  const way = d.stairs?.find((s) => s.key === 'up') ?? d.egress?.[0], start = firstOpen(map, way && put(way.col, way.row)), reach = walk(map, start), down = d.stairs?.find((s) => s.key === 'down');
  const exit = down ? firstOpen(map, put(down.col, down.row)) : reach.findLast((p) => open(map, p)) ?? start;
  /** Puts a trap down where a hero can step on it. Two rooms can share a door, so each square gets one. */
  const lay = (line, at) => {
    const t = trapFrom(line), taken = !at || traps.some((p) => p.x === at.x && p.y === at.y) || (at.x === start.x && at.y === start.y);
    if (t && !taken && traps.length < MOST) { const { find: _, ...spot } = t; traps.push({ ...spot, ...at }); }
    return t;
  };
  for (const r of rooms) {
    const more = r.contents?.detail ?? {}, spots = [], a = put(r.west, r.north), z = put(r.east, r.south), mid = { x: (a.x + z.x) / 2, y: (a.y + z.y) / 2 };
    for (let y = a.y; y <= z.y; y++) for (let x = a.x; x <= z.x; x++) if (open(map, { x, y })) spots.push({ x, y });
    spots.sort((p, q) => Math.hypot(p.x - mid.x, p.y - mid.y) - Math.hypot(q.x - mid.x, q.y - mid.y));
    const says = [], lines = (v) => (Array.isArray(v) ? v : v ? [v] : []).map(tidy).filter((x) => x && x !== '--');
    for (const line of lines(more.monster)) {
      if (/^Treasure:/.test(line)) { const t = loot(line.slice(9)); if (spots.length && props.length < MOST) props.push({ kind: 'chest', ...spots.pop(), ...t }); says.push(line); continue; }
      const who = [...line.split(';')[0].matchAll(/(?:^|\band )\s*(?:(\d+) x )?(.+?) \(cr ([\d/]+)[^)]*\)/g)];
      for (const [, n, name, cr] of who) {
        const m = find(name, levelOf(cr));
        if (!m) { left.push(name); continue; }
        if (m.stand) standIns.set(name, m.stand);
        for (let i = 0; i < Number(n ?? 1) && monsters.length < MOST && spots.length; i++) monsters.push({ monster: m.id, name: clip(name, 40), ...(m.stand && !m.alike && { stand: true }), ...spots.shift() });
      }
      says.push(line);
    }
    const secret = lines(more.hidden_treasure);
    if (secret.length) { if (spots.length && props.length < MOST) props.push({ kind: 'chest', ...spots.pop(), hidden: true, ...loot(secret.slice(1).join(', ')) }); says.push(`Hidden: ${secret.join('. ')}`); }
    // A door with a trap goes off on its own square. A trap in the room goes near the middle, where people walk.
    const near = () => { const i = spots.findIndex((p) => p.x !== start.x || p.y !== start.y); return i < 0 ? null : spots.splice(i, 1)[0]; };
    for (const [line, at] of [...lines(more.trap).map((l) => [l, near()]), ...Object.values(r.doors ?? {}).flat().flatMap((x) => lines(x.trap).map((l) => [l, Number.isInteger(x.col) && Number.isInteger(x.row) && map[put(x.col, x.row).y]?.[put(x.col, x.row).x] === 'D' ? put(x.col, x.row) : near()]))]) {
      const t = lay(line, at);
      if (t && rolls.length < 20) rolls.push({ label: `Room ${r.id}: spot the trap`, key: 'skill:perception', dc: t.find, success: `You see it in time: ${t.title.toLowerCase()}!`, fail: 'You do not notice anything.' });
      says.push(`Trap: ${line}`);
    }
    says.push(...lines(more.room_features));
    if (says.length) notes.push(`Room ${r.id} (${Math.round(mid.x) + 1} across, ${Math.round(mid.y) + 1} down): ${says.join('. ')}`);
  }
  for (const f of Object.values(d.corridor_features ?? {})) {
    const at = f.marks?.[0], here = at && put(at.col, at.row);
    if (here && open(map, here)) lay(tidy(f.detail).replace(/^Trap: /, ''), here);
    notes.push(`Corridor: ${tidy(f.detail)}`);
  }
  const name = clip(tidy(d.settings?.name) || 'A dungeon', 40), history = tidy(d.details?.history);
  return { scene: { name, mood: null, map, start, exit, goal: 'Explore, and find the way on.', read: history ? `This is ${name}. ${history}` : `You have found ${name}.`, notes: told([standing(standIns), ...notes, 'Made with the random dungeon generator at donjon.bin.sh.']), rolls, monsters, props, spots: traps }, left };
}

/** A dungeon from Watabou's One Page Dungeon, saved as JSON. */
export function fromOnePage(o, find) {
  const cells = new Map(), left = [];
  for (const { x, y, w, h, rotunda } of o.rects) for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (!rotunda || Math.hypot(i - (w - 1) / 2, j - (h - 1) / 2) <= Math.max(w, h) / 2) cells.set(`${x + i},${y + j}`, 'f');
  for (const p of o.water ?? []) if (cells.has(`${Math.round(p.x)},${Math.round(p.y)}`)) cells.set(`${Math.round(p.x)},${Math.round(p.y)}`, 'w');
  for (const p of o.doors ?? []) cells.set(`${p.x},${p.y}`, { 1: 'D', 2: 'O', 4: 'D', 5: 'D', 6: 'D', 7: 'D' }[p.type] ?? 'f');
  const { map, shift } = draw(cells), way = o.doors?.find((p) => p.type === 3), start = firstOpen(map, way && shift(way.x, way.y)), last = o.rects.find((r) => r.ending), reach = walk(map, start);
  const exit = last ? firstOpen(map, shift(last.x + (last.w - 1) / 2, last.y + (last.h - 1) / 2)) : reach.findLast((p) => open(map, p)) ?? start;
  const props = [], monsters = [], notes = [], full = new Set([`${exit.x},${exit.y}`]);
  const spot = (p) => { const free = walk(map, firstOpen(map, p)).find((q) => open(map, q) && !full.has(`${q.x},${q.y}`)); if (free) full.add(`${free.x},${free.y}`); return free; };
  for (const c of o.columns ?? []) { const p = shift(c.x, c.y); if (open(map, p) && props.length < 20) { full.add(`${p.x},${p.y}`); props.push({ kind: 'statue', ...p }); } }
  for (const n of o.notes ?? []) {
    const text = tidy(n.text), p = shift(Math.floor(n.pos?.x ?? 0), Math.floor(n.pos?.y ?? 0));
    notes.push(`${n.ref ? `${n.ref}. ` : ''}(${p.x + 1} across, ${p.y + 1} down) ${text}`);
    if (/\b(chest|crate|casket|coffer|box)\b/i.test(text) && props.length < MOST) { const at = spot(p); if (at) props.push({ kind: 'chest', ...at, gold: 0, items: /\bkey\b/i.test(text) ? [{ name: 'Key', qty: 1 }] : [] }); }
    for (const m of mentioned(text, find, true)) for (let i = 0; i < m.count && monsters.length < MOST; i++) { const at = spot(p); if (at) monsters.push({ monster: m.id, name: m.name, ...at }); }
  }
  return { scene: { name: clip(tidy(o.title) || 'A dungeon', 40), mood: null, map, start, exit, goal: 'Explore, and find the last room.', read: clip(tidy(o.story), 2000), notes: told([...notes, 'Made with One Page Dungeon by Watabou.']), rolls: [], monsters, props }, left };
}

/** A picture map in the Universal VTT format, from Dungeondraft and other map makers. The picture is sent on its own. */
export function fromVtt(v, fileName) {
  const size = v.resolution?.map_size, cols = Math.round(size?.x), rows = Math.round(size?.y);
  if (!(cols > 0 && rows > 0) || typeof v.image !== 'string') cannot('That map file has no picture in it.');
  if (cols > SIDE || rows > SIDE) cannot(`That map is ${cols} by ${rows} squares. DoR can show up to ${SIDE} by ${SIDE}. Save it in smaller parts, and try again.`);
  const data = v.image.replace(/^data:[^,]*,/, ''), type = data.startsWith('iVBOR') ? 'image/png' : data.startsWith('/9j/') ? 'image/jpeg' : data.startsWith('UklGR') ? 'image/webp' : cannot('The picture in that map file is a kind DoR cannot show.');
  const w = Math.max(5, cols), h = Math.max(5, rows), off = v.resolution.map_origin ?? { x: 0, y: 0 }, at = (p) => [p?.x - (off.x || 0), p?.y - (off.y || 0)].map((n) => Math.round(n * 1000) / 1000), good = (p) => p.every(Number.isFinite);
  const walls = [...(v.line_of_sight ?? []), ...(v.objects_line_of_sight ?? [])].flatMap((line) => (Array.isArray(line) ? line.slice(1).map((p, i) => [...at(line[i]), ...at(p)]) : [])).filter((p) => good(p) && (p[0] !== p[2] || p[1] !== p[3]));
  if (walls.length > 5000) walls.length = 0;
  const cells = Array.from({ length: h }, () => Array(w).fill('0'));
  // Their doors stand between two squares. Ours fill one, so it goes on the square to the right or below.
  let doors = 0;
  if (walls.length) for (const p of v.portals ?? []) {
    const [a, b] = (p.bounds ?? []).map(at);
    if (!a || !b || !good([...a, ...b]) || p.closed === false) continue;
    const tall = Math.abs(b[1] - a[1]) >= Math.abs(b[0] - a[0]), line = Math.round(tall ? (a[0] + b[0]) / 2 : (a[1] + b[1]) / 2), from = Math.round(Math.min(tall ? a[1] : a[0], tall ? b[1] : b[0])), long = Math.max(1, Math.round(Math.abs(tall ? b[1] - a[1] : b[0] - a[0])));
    for (let i = 0; i < Math.min(long, 4); i++) { const x = tall ? line : from + i, y = tall ? from + i : line; if (cells[y]?.[x]) { cells[y][x] = 'D'; doors++; } }
  }
  const notes = walls.length ? `The walls in this file stop heroes, and hide what is behind them.${doors ? ' Press a door to open or shut it. A window in the file is a door here.' : ''} If somebody gets stuck, drag them through, or clear Walls in Map tools.` : 'The walls are part of the picture, so heroes can walk through them. Uncover the fog as they explore.';
  return { scene: { name: clip(fileName, 40), mood: null, map: cells.map((r) => r.join('')), start: { x: Math.floor(w / 2), y: h - 1 }, goal: '', read: '', notes, rolls: [], monsters: [], props: [], ...(walls.length && { walls }) }, picture: { data, type }, left: [] };
}

const COUNTS = ['a', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
/** Monsters named in some words: "two goblins", "**an owlbear**". An ordinary word such as guard counts only with a number, a or an in front, or in bold. loose allows one word between, as in "a dying cultist". */
export function mentioned(text, find, loose) {
  const out = new Map(), seen = [], number = `(?:(\\d{1,2})|(an?|${COUNTS.slice(1).join('|')}))`, low = text.toLowerCase();
  for (const name of find.names) {
    const word = name.replace(/ /g, '[ -]').replace(/y$/, '(?:y|ie)').replace(/f$/, '(?:f|ve)').replace(/man$/, 'm[ae]n');
    if (!new RegExp(word).test(low)) continue;
    for (const m of low.matchAll(new RegExp(`(?:\\b${number}\\s+(?:x\\s+)?${loose ? '(?:[a-z-]+\\s+)?' : ''}|(\\*\\*|__))(?:\\*\\*|__)?(?:${number}\\s+)?${word}(?:e?s)?(?![a-z])`, 'g'))) {
      if (seen.some(([a, b]) => m.index < b && m.index + m[0].length > a)) continue;
      seen.push([m.index, m.index + m[0].length]);
      const count = Number(m[1] ?? m[4]) || COUNTS.indexOf((m[2] ?? m[5] ?? 'a').replace(/^an$/, 'a')) + 1 || 1;
      out.set(name, Math.max(out.get(name) ?? 0, Math.min(12, count)));
    }
  }
  return [...out].map(([name, count]) => ({ id: find.ids.get(name), count, name: name.replace(/\b[a-z]/g, (c) => c.toUpperCase()) }));
}

const ABILITY = { strength: 'str', dexterity: 'dex', constitution: 'con', intelligence: 'int', wisdom: 'wis', charisma: 'cha' };
/** Rolls an adventure asks for: "a DC 15 Wisdom (Perception) check". */
export function rollsIn(text) {
  const out = new Map(), skills = Object.keys(SKILL_HELP).join('|').replaceAll('-', '[ -]');
  for (const m of text.matchAll(new RegExp(`\\bDC (\\d{1,2}) (?:(${Object.keys(ABILITY).join('|')})\\b ?)?(?:\\(?(${skills})\\b\\)?)?( ?saving throw| ?save)?`, 'gi'))) {
    const [, dc, ability, skill, save] = m, key = skill ? `skill:${skill.toLowerCase().replaceAll(' ', '-')}` : ability ? `${save ? 'save' : 'ability'}:${ABILITY[ability.toLowerCase()]}` : null;
    if (!key || dc < 1 || dc > 40 || out.has(key + dc) || out.size >= 20) continue;
    // The sentence it came from shows what the roll is for.
    const from = Math.max(text.lastIndexOf('. ', m.index) + 2, text.lastIndexOf('\n', m.index) + 1, 0), to = text.slice(m.index).search(/\.\s|\n|$/) + m.index;
    out.set(key + dc, { label: '', key, dc: Number(dc), about: clip(tidy(text.slice(from, to + 1).replace(/[*_]/g, '')), 300) });
  }
  return [...out.values()];
}

/** An adventure as words, in Markdown or copied from a document. Each chapter becomes a scene. Words marked with > are for reading out. */
export function fromWords(words, find, fileName) {
  const lines = words.replaceAll('\r', '').split('\n'), heads = [];
  lines.forEach((raw, i) => {
    const line = raw.trim(), hash = /^(#{1,6})\s+(.+?)\s*#*$/.exec(line), named = !hash && line.length <= 70 && /^(?:\*\*)?((?:chapter|part|scene|act|area|room|encounter|location)\s+[\divxlc]+\b.*?|\d{1,2}[.)]\s+[A-Z][^.!?]*)(?:\*\*)?$/i.exec(line);
    if (hash) heads.push({ i, level: hash[1].length, text: hash[2].replace(/[*_]/g, '') });
    else if (named) heads.push({ i, level: /^(chapter|part|act)/i.test(named[1]) ? 7 : 8, text: named[1] });
  });
  // The biggest heading used more than once splits the scenes. One on its own is the title.
  const level = [1, 2, 3, 4, 5, 6, 7, 8].find((n) => heads.filter((h) => h.level === n).length > 1), cuts = level ? heads.filter((h) => h.level === level) : [], title = heads.find((h) => !cuts.includes(h) && (!cuts.length || h.i < cuts[0].i));
  const name = clip(title?.text ?? fileName, 60), parts = cuts.length ? cuts.map((h, n) => ({ name: h.text, text: lines.slice(h.i + 1, cuts[n + 1]?.i).join('\n') })) : [{ name, text: lines.filter((_, i) => i !== title?.i).join('\n') }];
  const real = parts.filter((p) => p.text.trim().length > 20), left = [];
  if (!real.length) cannot('There are not enough words there to make a story.');
  if (real.length > 20) left.push(`${real.length - 20} more parts after ${real[19].name}`);
  const before = tidy(cuts.length ? lines.slice(0, cuts[0].i).filter((l) => !l.trim().startsWith('#')).join(' ') : '');
  const scenes = real.slice(0, 20).map((p, n) => {
    const read = [], rest = [];
    let box = false;
    for (const l of p.text.split('\n')) { if (/^\s*(\{\{|:{2,})\s*(descriptive|read|box)/i.test(l)) { box = true; continue; } if (box && /^\s*(\}\}|:{2,}\s*$)/.test(l)) { box = false; continue; } const q = /^\s*>+\s?(.*)$/.exec(l); if (q || box) read.push((q ? q[1] : l).replace(/^#+\s*/, '')); else rest.push(l); }
    const text = rest.join('\n'), rolls = rollsIn(text), monsters = [], gold = /\b([\d,]{1,7}) ?gp\b/i.exec(text), who = mentioned(text, find);
    who.flatMap((m) => Array(m.count).fill(m)).slice(0, 40).forEach((m, i) => monsters.push({ monster: m.id, name: m.name, x: 12 + (i % 6), y: 2 + ((i * 2) % 11), hidden: true }));
    return {
      name: clip(tidy(p.name), 40), mood: null, fog: false, map: ['#'.repeat(22), ...Array.from({ length: 13 }, () => `#${'f'.repeat(20)}#`), '#'.repeat(22)], start: { x: 2, y: 7 }, exit: { x: 19, y: 7 }, goal: '',
      read: clip(read.join('\n').replace(/[*_]{1,3}/g, '').replace(/\n{2,}/g, '\n').trim(), 2000), notes: clip([n === 0 && before, text.replace(/\n{3,}/g, '\n\n').trim()].filter(Boolean).join('\n\n'), 5000),
      rolls: rolls.map(({ about, ...q }) => ({ ...q, success: '', fail: '' })), monsters, props: gold ? [{ kind: 'chest', x: 18, y: 12, hidden: true, gold: Math.min(99999, Number(gold[1].replaceAll(',', ''))), items: [] }] : [],
    };
  });
  return { name, scenes, left };
}

export const standing = (list) => (list.size ? `Standing in, because DoR does not have them: ${[...list].map(([a, b]) => `${a} uses the numbers of ${b}`).join(', ')}.` : '');
const told = (list) => { const [last, ...rest] = [...list].reverse().filter(Boolean); let out = ''; for (const l of rest.reverse()) { if (out.length + l.length + last.length > 4900) { out += 'There is more in the file than fits here.\n'; break; } out += `${l}\n`; } return out + last; };

/** One file, whatever it is: { name, scenes, picture, left }. left: what could not be brought in. */
export function convert(text, fileName, find) {
  const called = tidy(fileName.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').replace(/^\s*\d+[ .]+(?=\S)/, '')) || 'A map', start = text.trimStart()[0];
  if (start !== '{') return fromWords(text, find, called);
  let j;
  try { j = JSON.parse(text); } catch { cannot('That file is damaged, or only part of it arrived.'); }
  if (j.format === 'dor-adventure') return { name: j.name, scenes: j.scenes, world: j.world, left: [] };
  const one = Array.isArray(j.cells) && j.cell_bit ? fromDonjon(j, find) : Array.isArray(j.rects) ? fromOnePage(j, find) : j.resolution ? fromVtt(j, called) : cannot('DoR does not know that kind of file. Try one from the list above.');
  return { name: one.scene.name, scenes: [one.scene], picture: one.picture, left: one.left };
}
