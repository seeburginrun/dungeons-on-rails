// Worlds: the same rules in different clothes. A world only changes names, descriptions, colours and which monsters come first.
// Heroes, maps and saved games never change, so a table can swap worlds at any time.

/** For each world: names are key: name or [name, description]. Anything left out keeps its fantasy name. */
// plain: true keeps the painted fantasy pictures out of a world that looks different.
export const WORLDS = {
  fantasy: { name: 'Fantasy', about: 'Swords, spells and dragons.', story: 'a storybook fantasy world of villages, dungeons and dragons',
    potion: 'Healing Potion', finds: ['A key with no label', 'Half a treasure map', 'A whistle only dogs can hear', 'A small green gem', 'A ring that is slightly too big', 'A lantern with a blue flame', 'A book of very bad jokes', 'A coil of silky rope', 'A pouch of glittery dust', 'A torch that never drips'] },
  epic: {
    name: 'Epic Quest', about: 'Myths, giants and the fate of the world.', story: 'a grand, snowy myth of giants, old songs and the fate of the world, still fit for children', potion: 'Healing Potion',
    props: { cart: 'Sledge', bookshelf: 'Rune shelf', statue: 'Standing stone', table: 'Feast table' },
    finds: ['A ring of plain iron', 'A gem with a snowflake inside', 'A key made of bone', 'A torch that burns blue', 'A pouch of warm ash', 'A rope of braided giant hair', 'A book of old songs', 'A crystal that never melts', 'A map of the stars', 'A wooden wolf, well loved'],
    classes: {
      barbarian: ['Stormblood', 'Thunder answers when they shout.'], bard: ['Saga-singer', 'Sings the old songs, and the songs wake up.'], cleric: ['Flame-keeper', 'Guards the last holy fire. It heals, and it burns.'], druid: ['Beast-walker', 'Wears the shape of wolf, bear or owl.'], fighter: ['Shield-bearer', 'Stands in the doorway, and does not move.'], monk: ['Wind-dancer', 'Trained on the mountain tops, with no weapon at all.'],
      paladin: ['Oath-knight', 'Made a promise that will be sung for ever.'], ranger: ['Pathfinder', 'Knows the ways through the wild.'], rogue: ['Shadow-foot', 'Stole a giant’s ring once. While he wore it.'], sorcerer: ['Star-born', 'A falling star landed in the cradle.'], warlock: ['Pact-maker', 'Struck a bargain with something under the ice.'], wizard: ['Rune-reader', 'Reads the letters carved before the world began.'],
    },
    species: { dragonborn: ['Wyrmkin', 'Grandchild of a dragon, with its breath.'], dwarf: ['Stonefolk', 'Carved from the mountain, and as stubborn.'], elf: ['Dawnfolk', 'Remembers the first morning.'], gnome: ['Rootling', 'Small, clever, and lives under the great tree.'], goliath: ['Giant-kin', 'Huge and strong, with giants for grandparents.'], halfling: ['Hearthling', 'Little, brave and very lucky.'], human: ['Human', 'Good at a bit of everything.'], orc: ['Iron Clan', 'Powerful and hard to knock down.'], tiefling: ['Ember-touched', 'Horns, a tail and a spark of the old fire.'] },
    backgrounds: { acolyte: ['Shrine Child', 'You grew up tending a holy fire.'], criminal: ['Outcast', 'Your village sent you away. They were wrong.'], sage: ['Lore-keeper', 'You learned the old songs by heart.'], soldier: ['Wall Guard', 'You stood watch on the northern wall.'] },
    skills: { arcana: 'Rune Lore', history: 'Sagas', religion: 'Gods and Fires' },
    weapons: { battleaxe: 'Rune Axe', greataxe: 'Giant-cleaver', greatsword: 'Great Rune Blade', longbow: 'Skybow', longsword: 'Rune Blade', maul: 'Thunder Maul', quarterstaff: 'Ash Staff', warhammer: 'Forge Hammer' },
    spells: { 'sacred-flame': 'Hearth Flame', 'guiding-bolt': 'Falling Star', thunderwave: 'Thunderclap', 'magic-missile': 'Rune Darts', 'eldritch-blast': 'Pact Bolt', 'cure-wounds': 'Mending Touch', 'healing-word': 'Mending Song', bless: 'Song of Courage', 'mage-armor': 'Rune Ward', 'ray-of-frost': 'Winter’s Finger' },
    terrain: { g: 'Snow', d: 'Frozen ground', w: 'Icy water', p: 'Deep icy water', m: 'Slush', i: 'Black ice', t: 'Pine tree' },
    monsters: { skeleton: ['Frozen Warrior', 'Lost in the first winter, and still on guard.'], wolf: ['Frost Wolf', 'White as the snow, and hungrier.'], 'dire-wolf': ['Great Frost Wolf', 'Big enough to ride, if it liked you.'], 'ice-mephit': ['Ice Imp', 'Throws snowballs with stones in.'], ogre: ['Young Giant', 'Only two hundred years old, and in a mood.'], 'hill-giant': ['Hill Giant', 'Knocks before stepping on your house.'], wight: ['Barrow King', 'Wants his crown back.'], shadow: ['Winter Shadow', 'The cold, standing up.'], cultist: ['Winter Follower', 'Thinks spring is a bad idea.'], 'cultist-fanatic': ['Winter Priest', 'Knows that spring is a bad idea.'], 'winter-wolf': ['Winter’s Hound', 'Its breath turns rain to hail.'], harpy: ['Storm Maiden', 'Sings ships onto the rocks, and is sorry about it.'], 'griffon': ['Sky Griffon', 'Carried heroes, in the old days.'] },
  },
};

const both = (v) => (Array.isArray(v) ? { name: v[0], blurb: v[1] } : { name: v });
const rename = (table, names = {}) => Object.fromEntries(Object.entries(table).map(([k, x]) => [k, Object.hasOwn(names, k) ? { ...x, ...both(names[k]) } : x]));
const kit = (table, gear) => Object.fromEntries(Object.entries(table).map(([k, x]) => [k, { ...x, kit: { ...x.kit, gear: x.kit.gear.map((g) => ({ ...g, name: gear[g.name] ?? g.name })) } }]));
const once = (make) => {
  const kept = new WeakMap();
  return (table, world) => {
    if (!table || !WORLDS[world] || world === 'fantasy') return table;
    if (!kept.has(table)) kept.set(table, {});
    return (kept.get(table)[world] ??= make(table, WORLDS[world], world));
  };
};
/** Space and Neon City were taken out for now. Games and stories from them play as fantasy. */
export const worldOf = (world) => (!world || ['space', 'cyber'].includes(world) ? 'fantasy' : world);
/** The rules data with this world's names. */
export const dress = once((srd, w) => ({
  ...srd, skills: rename(srd.skills, w.skills), weapons: rename(srd.weapons, w.weapons), armors: rename(srd.armors, w.armors), spells: rename(srd.spells, w.spells),
  classes: kit(rename(srd.classes, w.classes), w.gear ?? {}), backgrounds: kit(rename(srd.backgrounds, w.backgrounds), w.gear ?? {}),
  species: Object.fromEntries(Object.entries(rename(srd.species, w.species)).map(([k, x]) => [k, { ...x, kinds: rename(x.kinds, w.kinds) }])),
}));
/** The monster book for this world. Its own monsters are marked local. plain worlds use drawn faces, because the painted ones are fantasy. */
export const dressMonsters = once((book, w, world) => Object.fromEntries(Object.entries(book).map(([k, m]) => {
  const [name, about, icon] = w.monsters[k] ?? [], own = m.portraits?.[world];
  return [k, name ? { ...m, name, about, icon: icon ?? m.icon, portrait: own ?? (w.plain ? null : m.portrait), local: true } : m];
})));
/** What the things on a map are called in this world. */
export const propNames = (names, world) => ({ ...names, ...WORLDS[world]?.props });
export const terrainNames = (names, world) => ({ ...names, ...WORLDS[world]?.terrain });

/** Turns maps into an adventure file, in the order given. Heroes, fog that has been cleared and lost HP are left behind. */
export function toAdventure(maps, { name, about, levels, world }) {
  return { format: 'dor-adventure', v: 1, world, name, about, levels, scenes: maps.map((m) => {
    const { mood = null, goal = '', read = '', out = '', teaser = '', notes = '', rolls = [], ideas = [], letters = [], paper } = m.scene ?? {};
    return {
      name: m.name, mood, start: m.start ?? { x: 1, y: 1 }, fog: m.fogOn, ...(m.dark && { dark: true }), map: Array.from({ length: m.rows }, (_, y) => m.terrain.slice(y * m.cols, (y + 1) * m.cols)), goal, read, out, ...(teaser && { teaser }), ...(m.exit && { exit: m.exit }), notes, rolls, ideas, letters, ...(paper && { paper }),
      // Stairs to a map that is not in this file lead nowhere yet.
      ...(Object.keys(m.spots ?? {}).length && { spots: Object.values(m.spots).map(({ id, done, to, ...p }) => ({ ...p, ...(p.what === 'trap' && { seen: false }), ...(maps.some((x) => x.id === to) && { to: maps.findIndex((x) => x.id === to) }) })) }),
      props: Object.values(m.props ?? {}).map((p) => ({ kind: p.kind, x: p.x, y: p.y, ...p.full, ...(p.hidden && { hidden: true }) })),
      monsters: [...Object.values(m.tokens), ...(m.spare ?? [])].filter((t) => !t.heroId && !t.person).map((t) => ({ ...(t.monster && { monster: t.monster }), ...(t.stand && { stand: true }), name: t.base ?? t.name, ac: t.ac, hp: t.was?.maxHp ?? t.maxHp, x: t.x, y: t.y, ...(t.hidden && { hidden: true }) })),
    };
  }) };
}
