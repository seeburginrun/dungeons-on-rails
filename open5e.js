// Extra books from Open5e, a free library of open-licence D&D rules. A book is fetched when the Dungeon Master asks for it, and stays in the data folder.
const API = 'https://api.open5e.com/v2';
const OGL = 'Open Game License 1.0a';
// Left out: Tome of Beasts 3 has no attacks on Open5e, and Black Flag's ability scores are wrong there.
export const BOOKS = {
  'a5e-mm': { name: 'Monstrous Menagerie', by: 'EN Publishing', licence: OGL, monsters: 586, items: 0 },
  'tob-2023': { name: 'Tome of Beasts 1', by: 'Kobold Press', licence: OGL, monsters: 408, items: 0 },
  tob2: { name: 'Tome of Beasts 2', by: 'Kobold Press', licence: OGL, monsters: 383, items: 0 },
  ccdx: { name: 'Creature Codex', by: 'Kobold Press', licence: OGL, monsters: 356, items: 0 },
  vom: { name: 'Vault of Magic', by: 'Kobold Press', licence: OGL, monsters: 0, items: 1063 },
};
const RANKS = ['common', 'uncommon', 'rare', 'very-rare', 'legendary', 'artifact'];
const SIZES = { large: 2, huge: 3, gargantuan: 4 }, STATS = ['strength', 'dexterity', 'constitution', 'intelligence', 'wisdom', 'charisma'];
// A drawn face for each kind of creature, because these books come with no pictures.
const ICONS = { aberration: 'del-fish-monster', elemental: 'del-djinn', construct: 'lor-visored-helm', monstrosity: 'lor-direwolf', humanoid: 'dar-hooded-assassin', plant: 'cat-tree-face', fiend: 'lor-imp-laugh', dragon: 'lor-dragon-head', ooze: 'del-slime', fey: 'cat-witch-face', giant: 'del-giant', celestial: 'lor-angel-outfit', undead: 'lor-fanged-skull', beast: 'lor-fox-head' };
const str = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const whole = (v, low, high, or) => (Number.isFinite(v) ? Math.max(low, Math.min(high, Math.round(v))) : or);

/** Attacks, read from the words, because not every book fills in the numbers. */
export function attackFrom(a) {
  const text = str(a.desc, 4000).replace(/[_*]/g, ''), bonus = /([+-]\d+) to hit|Attack(?: Roll)?: ([+-]\d+)/i.exec(text);
  if (!bonus) return null;
  // The damage is in the first sentence after "Hit:", or after the bonus in books that leave that word out.
  const rest = text.slice(bonus.index + bonus[0].length), hit = (/\bHit:(.*)/s.exec(rest)?.[1] ?? rest).split(/\.\s+(?=[A-Z])|\bor \d+ \(/)[0];
  const dice = [...hit.matchAll(/\((\d+d\d+(?:\s*[+-]\s*\d+)?)\)/g)].map((m) => m[1].replace(/\s/g, '')).slice(0, 3);
  if (!dice.length) return null;
  return { name: str(a.name, 60), bonus: Number(bonus[1] ?? bonus[2]), dice: dice.join('+'), type: /(\w+) damage/.exec(hit)?.[1].replace(/^./, (c) => c.toUpperCase()) ?? '' };
}
/** One creature, in the shape of monsters.json. */
export function monsterFrom(c, book) {
  const type = str(c.type?.key, 30) || 'monstrosity', stats = STATS.map((k) => whole(c.ability_scores?.[k], 1, 30, 10)), sp = c.speed ?? {};
  const order = ['ACTION', 'BONUS_ACTION', 'REACTION', 'LEGENDARY_ACTION'], acts = [...(c.actions ?? [])].sort((a, b) => order.indexOf(a.action_type) - order.indexOf(b.action_type) || (a.order_in_statblock ?? 0) - (b.order_in_statblock ?? 0));
  return {
    name: str(c.name, 40), size: SIZES[c.size?.key] ?? 1, type, cr: Number(c.challenge_rating) || 0, ac: whole(c.armor_class, 1, 40, 10), hp: whole(c.hit_points, 1, 2000, 10), dex: Math.floor((stats[1] - 10) / 2),
    speed: ['walk', 'climb', 'fly', 'swim', 'burrow'].filter((k) => sp[k] > 0).map((k) => `${k === 'walk' ? '' : `${k} `}${sp[k]} ft.`).join(', ') || '0 ft.', stats,
    attacks: acts.filter((a) => a.action_type === 'ACTION').map(attackFrom).filter(Boolean).slice(0, 8),
    notes: [...(c.traits ?? []), ...acts].map((a) => ({ name: str(a.name, 80), text: str(a.desc, 4000) })).filter((n) => n.name && n.text),
    icon: ICONS[type] ?? 'lor-imp', tint: null, portrait: null, book, about: `${/^[aeiou]/i.test(type) ? 'An' : 'A'} ${type} from ${BOOKS[book].name}.`,
  };
}
/** Magic items: [name, kind, how rare from 0 to 5, whether it needs bonding, which text]. Many share one text, so each is kept once. */
export function itemsFrom(list) {
  const texts = [], at = new Map();
  const items = list.map((i) => {
    const text = str(i.desc, 6000);
    if (!at.has(text)) { at.set(text, texts.length); texts.push(text); }
    return [str(i.name, 60), str(i.category?.name, 30), Math.max(0, RANKS.indexOf(i.rarity?.key)), i.requires_attunement ? 1 : 0, at.get(text)];
  }).filter((i) => i[0]).sort((a, b) => a[0].localeCompare(b[0]));
  return { texts, items };
}
/** Every page of one list. The addresses are built here, so an answer cannot send DoR anywhere else. */
export async function all(what, book, size = 100) {
  const out = [];
  for (let page = 1; page < 60; page++) {
    const res = await fetch(`${API}/${what}/?limit=${size}&page=${page}&document__key=${book}`, { signal: AbortSignal.timeout(60000), headers: { accept: 'application/json' } });
    if (!res.ok) throw new Error(`Open5e said ${res.status}.`);
    const { results, next } = await res.json();
    out.push(...results);
    if (!next) break;
  }
  return out;
}
export async function fetchBook(key) {
  const b = BOOKS[key], slug = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const [creatures, things] = await Promise.all([b.monsters ? all('creatures', key) : [], b.items ? all('magicitems', key, 500) : []]);
  return { format: 'dor-book', key, ...b, from: 'https://open5e.com', monsters: Object.fromEntries(creatures.map((c) => [slug(c.key), monsterFrom(c, key)]).filter(([k, m]) => k && m.name)), magic: itemsFrom(things) };
}
