// Extra books from Open5e, a free library of open-licence 5E rules. A book is fetched when the Game Master asks for it, and stays in the data folder.
const API = 'https://api.open5e.com/v2';
const OGL = 'Open Game License 1.0a';
// Each notice is the book's own, as Open5e gives it. The licence asks for it with every copy.
// Left out: Tome of Beasts 3 has no attacks on Open5e, and Black Flag's ability scores are wrong there.
export const BOOKS = {
  'a5e-mm': { name: 'Monstrous Menagerie', by: 'EN Publishing', licence: OGL, notice: 'Level Up: Advanced 5th Edition Monstrous Menagerie. Copyright 2021, EN Publishing.', monsters: 586, items: 0 },
  'tob-2023': { name: 'Tome of Beasts 1', by: 'Kobold Press', licence: OGL, notice: 'Tome of Beasts. 2023 Open Design LLC. All rights reserved.', monsters: 408, items: 0 },
  tob2: { name: 'Tome of Beasts 2', by: 'Kobold Press', licence: OGL, notice: 'Tome of Beasts 2. Copyright 2020 Open Design LLC; Authors Wolfgang Baur, Celeste Conowitch, Darrin Drader, James Introcaso, Philip Larwood, Jeff Lee, Kelly Pawlik, Brian Suskind, Mike Welham.', monsters: 383, items: 0 },
  ccdx: { name: 'Creature Codex', by: 'Kobold Press', licence: OGL, notice: 'Creature Codex. © 2018 Open Design LLC; Authors Wolfgang Baur, Dan Dillon, Richard Green, James Haeck, Chris Harris, Jeremy Hochhalter, James Introcaso, Chris Lockey, Shawn Merwin, and Jon Sawatsky.', monsters: 356, items: 0 },
  vom: { name: 'Vault of Magic', by: 'Kobold Press', licence: OGL, notice: 'Vault of Magic. Copyright 2021 Open Design LLC; Authors Phillip Larwood, Jeff Lee, and Christopher Lockey.', monsters: 0, items: 1063 },
  'spells-that-dont-suck': { name: 'Spells That Don’t Suck', by: 'Somanyrobots', licence: 'Creative Commons Attribution 4.0 (CC BY)', link: 'https://www.somanyrobots.com/s/Spells-That-Dont-Suck-compressed.pdf', notice: 'Spells That Don’t Suck by Omega Ankh and somanyrobots, with spells from Kibbles’ Casting Compendium 2.0 by KibblesTasty Homebrew LLC (https://www.kthomebrew.com/krd). DoR shortened the entries.', monsters: 0, items: 0, spells: 180 },
  deepmx: { name: 'Deep Magic Extended', by: 'Kobold Press', licence: OGL, notice: 'Deep Magic Extended. © Open Design LLC.', monsters: 0, items: 0, spells: 61 },
  toh: { name: 'Tome of Heroes', by: 'Kobold Press', licence: OGL, notice: 'Tome of Heroes. Copyright 2022, Open Design; Authors Kelly Pawlik, Ben Mcfarland, and Briand Suskind.', monsters: 0, items: 0, species: 9, backgrounds: 19 },
};
/** What a book holds that heroes are made of. */
export const heroParts = (b) => ({ spells: b.spells ?? {}, species: b.species ?? {}, backgrounds: b.backgrounds ?? {}, traits: b.traits ?? {} });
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
  // Small animals do a flat 1 damage.
  if (!dice.length) dice.push(.../^\s*(\d+) \w+ damage/.exec(hit)?.slice(1) ?? []);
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
// These books have no pictures, so a spell borrows one from a spell that looks alike: first by its damage, then by its school of magic.
const LOOKS = { fire: 'fireball', cold: 'cone-of-cold', lightning: 'call-lightning', acid: 'acid-arrow', poison: 'poison-spray', thunder: 'shatter', force: 'magic-missile', radiant: 'sacred-flame', psychic: 'vicious-mockery', necrotic: 'inflict-wounds' };
const SCHOOLS = { abjuration: 'shield', conjuration: 'misty-step', divination: 'detect-magic', enchantment: 'charm-person', evocation: 'light', illusion: 'minor-illusion', necromancy: 'false-life', transmutation: 'alter-self' };
const SAVES = { strength: 'str', dexterity: 'dex', constitution: 'con', intelligence: 'int', wisdom: 'wis', charisma: 'cha' }, TIMES = { action: 'Action', 'bonus-action': 'Bonus Action', reaction: 'Reaction' };
const CASTERS = ['bard', 'cleric', 'druid', 'paladin', 'ranger', 'sorcerer', 'warlock', 'wizard'];
/** Takes out the marks that make words bold or slanted, the lists' dashes, the lines of tables, and the authors' notes to each other. */
const tidy = (v) => str(v, 8000).replace(/<\/t[dh]>\s*<t[dh][^>]*>/g, ', ').replace(/<\/(?:tr|h\d|p|li)>|<br[^>]*>/g, '\n').replace(/<\/?[a-z][^>]*>/gi, '').split('\n').filter((l) => !/^\s*>|^[\s|:-]+$/.test(l)).map((l) => l.replace(/^\s*\||\|\s*$/g, '').replace(/\s*\|\s*/g, ', ').replace(/^\s*(?:[-*•]|#+)\s+/, '').replace(/\*+|(?<!\w)_+|_+(?!\w)/g, '').replace(/ {2,}/g, ' ').trim()).filter(Boolean).join('\n');
/** One spell, in the shape of srd.json. Null when the book does not say who can learn it. */
export function spellFrom(s, book) {
  const classes = CASTERS.filter((c) => (s.classes ?? []).some((x) => str(x?.key, 60).split('_').at(-1) === c)), level = whole(s.level, 0, 9, 0), name = str(s.name, 60);
  if (!classes.length || !name) return null;
  const text = [tidy(s.desc).replace(/^Deep Magic: \w+\s*/i, ''), tidy(s.higher_level)].filter(Boolean).join('\n'), types = (s.damage_types ?? []).map((t) => str(t?.key ?? t, 20)).filter(Boolean);
  const rolls = /^\d+d\d+(\s*\+\s*\d+d\d+)*$/.test(str(s.damage_roll, 40)) && types.length ? s.damage_roll.replace(/\s/g, '') : null, cap = (t) => t.replace(/^./, (c) => c.toUpperCase());
  const far = str(s.range_text, 60).replace(/\bft\b\.?/, 'feet'), range = /^(self|touch|sight|special|unlimited|\d)/i.test(far) ? cap(far) : 'Special', around = (/^self \((\d+)/i.exec(range) ?? (/^self/i.test(range) && /(\d+)[- ]f(?:oo|ee)t[- ](?:long|cone|cube|line|emanation)/i.exec(text)))?.[1], when = str(s.reaction_condition, 200).replace(/\s+/g, ' ').replace(/^(?!when|which)/i, 'when '), time = str(s.casting_time, 30), lasts = cap(str(s.duration, 120) || 'special');
  return {
    name, level, classes, time: `${TIMES[time] ?? time.replace(/^(\d+)\s*(\w+?)s?$/, (_, n, unit) => `${n} ${unit}${n === '1' ? '' : 's'}`)}${time === 'reaction' && s.reaction_condition ? `, ${when}` : ''}`,
    range, duration: s.concentration ? `up to ${lasts.toLowerCase()}` : lasts, conc: !!s.concentration, attack: !!s.attack_roll,
    // Cantrips grow by whole dice, so they keep to one kind.
    dice: rolls && level === 0 ? rolls.split('+')[0] : rolls, type: !rolls ? null : types.length > 2 ? 'Magic' : cap(types.join(' or ')), save: SAVES[s.saving_throw_ability] ?? null, half: /\bhalf (?:as much|damage|the damage|that damage|of the damage)/i.test(text),
    text, from: BOOKS[book].name, like: LOOKS[types[0]] ?? SCHOOLS[s.school?.key] ?? 'light', ...(around && { reach: Number(around) }),
  };
}
// The peoples DoR takes from Tome of Heroes: a line for the card, and what each kind is called.
// Left out: shade (Open5e has none of its traits) and drow, who are already a kind of elf in the 2024 rules.
const PEOPLES = {
  alseid: ['Half person, half deer, and very fast.'], erina: ['A small, spiny hedgehog person who digs.'], satarre: ['Tall, strange and full of secrets from other worlds.'],
  catfolk: ['A cat person with claws and quiet feet.', { malkin: 'Malkin, the clever cats', pantheran: 'Pantheran, the wild cats' }],
  darakhul: ['Someone who became undead, and is still themselves. Always hungry for meat.', Object.fromEntries([['human', 'humanhalf-elf'], ['elf', 'elfshadow-fey'], 'dwarf', 'halfling', 'gnome', 'dragonborn', 'tiefling', 'drow', 'derro', 'kobold', 'trollkin', ['ravenfolk', null]].map((x) => [x].flat()).map(([name, key = name]) => [key ? `${key}-heritage` : name, `Once ${/^[aeiou]/.test(name) ? 'an' : 'a'} ${name}`]))],
  derro: ['Small cave folk who hear strange voices from another world.', { 'far-touched': 'Far-Touched, who listen to the voices', mutated: 'Mutated, changed by strange powers', uncorrupted: 'Uncorrupted, who shut the voices out' }],
  gearforged: ['A living machine with a soul inside.', { 'dwarf-chassis': 'Built like a dwarf', 'gnome-chassis': 'Built like a gnome', 'human-chassis': 'Built like a human', 'kobold-chassis': 'Built like a kobold' }],
  minotaur: ['Big, strong and horned, and never lost.', { 'bhain-kwai': 'Bhain Kwai, from the marshes', boghaid: 'Boghaid, from the cold hills' }],
  mushroomfolk: ['A walking, talking mushroom.', { 'acid-cap': 'Acid Cap, the guards', favored: 'Favored, the leaders', morel: 'Morel, the scouts' }],
};
// The 2014 rules give a background no ability scores and no feat, and the 2024 rules need both. DoR chose these: [three scores, feat, weapons, things to carry, a line for the card].
const PASTS = {
  'court-servant': [['dex', 'int', 'cha'], 'skilled', [], ["Artisan's Tools", 'Piece of jewellery', 'Clothes, Fine', 'Pipe'], 'You worked in a palace, and nobody noticed you.'],
  'desert-runner': [['dex', 'con', 'wis'], 'alert', [], ["Clothes, Traveler's", 'Herbalism Kit', 'Waterskin'], 'You grew up crossing hot, empty sands.'],
  destined: [['con', 'wis', 'cha'], 'magic-initiate', ['dagger'], ["Clothes, Traveler's", 'Keepsake of your destiny'], 'Somebody foretold that you would matter.'],
  diplomat: [['int', 'wis', 'cha'], 'skilled', [], ['Clothes, Fine', 'Letter of passage'], 'You stopped arguments between important people.'],
  'forest-dweller': [['str', 'dex', 'wis'], 'alert', ['quarterstaff'], ['Hunting Trap', 'Whetstone', "Explorer's Pack"], 'You lived deep in the woods.'],
  'former-adventurer': [['str', 'dex', 'con'], 'savage-attacker', ['dagger'], ['Old souvenir', "Clothes, Traveler's", 'Rope'], 'You have done this before, long ago.'],
  freebooter: [['str', 'dex', 'con'], 'savage-attacker', [], ['Pirate flag', 'Rope', "Clothes, Traveler's"], 'You sailed on a pirate ship.'],
  gamekeeper: [['dex', 'wis', 'cha'], 'skilled', [], ["Leatherworker's Tools", 'Hunting Trap', 'Fishing tackle', "Clothes, Traveler's"], 'You trained hawks and hounds.'],
  innkeeper: [['con', 'wis', 'cha'], 'skilled', ['dagger'], ["Cook's Utensils", "Clothes, Traveler's"], 'You ran an inn, and you know everybody.'],
  'mercenary-company-scion': [['str', 'int', 'cha'], 'savage-attacker', [], ['Backpack', 'Signet ring', 'Musical Instrument', 'Mess kit', "Clothes, Traveler's"], 'Your family leads soldiers for hire.'],
  'mercenary-recruit': [['str', 'con', 'cha'], 'savage-attacker', [], ['Letter from an old teacher', 'Playing cards', "Clothes, Traveler's"], 'You know every story about famous soldiers.'],
  'monstrous-adoptee': [['str', 'con', 'wis'], 'alert', ['spear'], ['Trinket from before', 'Bones and shells', "Clothes, Traveler's"], 'Monsters brought you up.'],
  'mysterious-origins': [['dex', 'con', 'cha'], 'alert', [], ['Mysterious trinket', 'Musical Instrument'], 'You do not remember who you were.'],
  'northern-minstrel': [['dex', 'wis', 'cha'], 'skilled', [], ['Book of songs', 'Snowshoes', 'Musical Instrument', 'Fur-lined cloak'], 'You sang songs in the frozen north.'],
  occultist: [['con', 'int', 'wis'], 'magic-initiate', [], ['Book of strange lore', 'Ink and quill', 'Journal', 'Lantern'], 'You went looking for spooky secrets.'],
  parfumier: [['dex', 'int', 'wis'], 'skilled', [], ['Herbalism Kit', 'Perfume recipes', 'Perfume bottle', 'Clothes, Fine'], 'You made perfumes, and a few stinks.'],
  scoundrel: [['str', 'dex', 'cha'], 'alert', [], ['Bag of ball bearings', 'Pet monkey in a tiny hat'], 'You grew up on city streets, with a monkey.'],
  sentry: [['str', 'con', 'wis'], 'alert', [], ['Playing cards', 'Lantern', 'Signal whistle'], 'You stood guard through the night.'],
  'trophy-hunter': [['str', 'con', 'wis'], 'savage-attacker', [], ['Mule', 'Warm clothes'], 'You tracked big beasts in wild places.'],
};
const slug = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const forTable = (v) => tidy(str(v, 8000).split(/\n+#/)[0]).replace(/\bGM\b/g, 'Game Master');
/** Species, in the shape of srd.json. Their ability scores are left behind, because in the 2024 rules those come from the background. */
export function speciesFrom(list, book) {
  const traits = {}, species = {}, at = (key) => list.find((s) => s.key === `${book}_${key}`);
  const keep = (s) => (s.traits ?? []).filter((t) => !/^(Ability Score Increase|Age|Alignment|Size|Speed|Languages|(Heritage )?Subrace|Race Chassis)$/.test(t.name)).map((t) => { const id = slug(`${s.key}-${t.name}`); traits[id] = { name: str(t.name, 80), text: forTable(t.desc) }; return id; });
  for (const [key, [blurb, kinds = {}]] of Object.entries(PEOPLES)) {
    const s = at(key), found = Object.entries(kinds).filter(([k]) => at(k));
    if (!s || found.length < Object.keys(kinds).length) continue;
    const speed = /(\d+) feet/.exec(s.traits.find((t) => t.name === 'Speed')?.desc)?.[1];
    species[slug(s.key)] = { name: str(s.name, 40), speed: Number(speed ?? 30), traits: keep(s), kinds: Object.fromEntries(found.map(([k, name]) => [slug(at(k).key), { name, traits: keep(at(k)).map((id) => ({ id, level: 1 })) }])), blurb, from: BOOKS[book].name };
  }
  return { species, traits };
}
/** Backgrounds, in the shape of srd.json. When the book lets you choose a skill, DoR takes the last one it names. */
export function backgroundsFrom(list, book) {
  const traits = {}, backgrounds = {};
  for (const [key, [abilities, feat, weapons, gear, blurb]] of Object.entries(PASTS)) {
    const b = list.find((x) => x.key === `${book}_${key}`), part = (type) => b?.benefits?.find((x) => x.type === type), power = part('feature'), id = `${book}-${key}-power`;
    const words = str(part('skill_proficiency')?.desc, 300), known = ['Acrobatics', 'Animal Handling', 'Arcana', 'Athletics', 'Deception', 'History', 'Insight', 'Intimidation', 'Investigation', 'Medicine', 'Nature', 'Perception', 'Performance', 'Persuasion', 'Religion', 'Sleight of Hand', 'Stealth', 'Survival'].filter((k) => words.includes(k)).sort((x, y) => words.indexOf(x) - words.indexOf(y));
    if (!power || known.length < 2) continue;
    traits[id] = { name: str(power.name, 80), text: forTable(power.desc) };
    backgrounds[`${book}-${key}`] = { name: str(b.name, 40), abilities, skills: [known[0], known.at(-1)].map(slug), feat, traits: [id], kit: { weapons, armor: null, shield: false, gear: gear.map((name) => ({ name, qty: 1 })), gold: Number(/(\d+) gp/.exec(part('equipment')?.desc)?.[1] ?? 10) }, blurb, from: BOOKS[book].name };
  }
  return { backgrounds, traits };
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
  const b = BOOKS[key];
  const [creatures, things, magic, folk, pasts] = await Promise.all([b.monsters ? all('creatures', key) : [], b.items ? all('magicitems', key, 500) : [], b.spells ? all('spells', key, 200) : [], b.species ? all('species', key) : [], b.backgrounds ? all('backgrounds', key) : []]);
  const who = speciesFrom(b.species ? folk : [], key), was = backgroundsFrom(b.backgrounds ? pasts : [], key);
  return { format: 'dor-book', key, ...b, from: 'https://open5e.com', monsters: Object.fromEntries(creatures.map((c) => [slug(c.key), monsterFrom(c, key)]).filter(([k, m]) => k && m.name)), magic: itemsFrom(things), spells: Object.fromEntries(magic.map((x) => [slug(x.key), spellFrom(x, key)]).filter(([k, x]) => k && x)), species: who.species, backgrounds: was.backgrounds, traits: { ...who.traits, ...was.traits } };
}
