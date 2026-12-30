// 5E rules shared by the server and both screens. Pure functions, no imports.
export const ABILITIES = { str: 'Strength', dex: 'Dexterity', con: 'Constitution', int: 'Intelligence', wis: 'Wisdom', cha: 'Charisma' };
export const ABILITY_HELP = { str: 'Lifting, climbing, hitting hard', dex: 'Sneaking, dodging, aiming', con: 'Staying tough and healthy', int: 'Knowing and working things out', wis: 'Noticing things, animals, instincts', cha: 'Charming, bluffing, being bold' };
// The SRD's suggested scores for each class.
export const READY_SCORES = {
  barbarian: [15, 13, 14, 10, 12, 8], bard: [8, 14, 12, 13, 10, 15], cleric: [14, 8, 13, 10, 15, 12], druid: [8, 12, 14, 13, 15, 10],
  fighter: [15, 14, 13, 8, 10, 12], monk: [12, 15, 13, 10, 14, 8], paladin: [15, 10, 13, 8, 12, 14], ranger: [12, 15, 13, 8, 14, 10],
  rogue: [12, 15, 13, 14, 10, 8], sorcerer: [10, 13, 14, 8, 12, 15], warlock: [8, 14, 13, 12, 10, 15], wizard: [8, 12, 13, 15, 14, 10],
};
// Suggested by the SRD for each class at level 1.
export const READY_SPELLS = {
  bard: ['dancing-lights', 'vicious-mockery', 'charm-person', 'color-spray', 'dissonant-whispers', 'healing-word'], cleric: ['guidance', 'sacred-flame', 'thaumaturgy', 'bless', 'cure-wounds', 'guiding-bolt', 'shield-of-faith'],
  druid: ['druidcraft', 'produce-flame', 'animal-friendship', 'cure-wounds', 'faerie-fire', 'thunderwave'], paladin: ['heroism', 'searing-smite'], ranger: ['cure-wounds', 'ensnaring-strike'],
  sorcerer: ['light', 'prestidigitation', 'shocking-grasp', 'sorcerous-burst', 'burning-hands', 'detect-magic'], warlock: ['eldritch-blast', 'prestidigitation', 'charm-person', 'hex'],
  wizard: ['light', 'mage-hand', 'ray-of-frost', 'feather-fall', 'mage-armor', 'magic-missile', 'sleep'],
};
/** The skills a class is best at with these scores, leaving out any the background already gives. */
/** A hero to pick by picture: what each class usually looks like, and what they did before. */
export const READY_LOOK = {
  barbarian: ['goliath', 'soldier'], bard: ['halfling', 'acolyte'], cleric: ['dwarf', 'acolyte'], druid: ['elf', 'sage'], fighter: ['human', 'soldier'], monk: ['orc', 'criminal'],
  paladin: ['dragonborn', 'soldier'], ranger: ['human', 'criminal'], rogue: ['halfling', 'criminal'], sorcerer: ['gnome', 'acolyte'], warlock: ['tiefling', 'acolyte'], wizard: ['elf', 'sage'],
};
export const readyKind = (species, srd) => (species === 'elf' ? 'elven-lineage-high-elf' : Object.keys(srd.species[species].kinds)[0] ?? null);
export const readySkills = (cls, background, scores, srd) => cls.skills.from.filter((k) => !background.skills.includes(k))
  .sort((a, b) => scores[srd.skills[b].ability] - scores[srd.skills[a].ability]).slice(0, cls.skills.choose);

// How much a hero's screen shows. The stored sheet is always complete, so this can change at any time.
export const PLAY = {
  8: { name: '8+', about: 'The best bits, in short words', few: true, brief: true, help: true }, 11: { name: '11+', about: 'Everything, with short explanations', brief: true, help: true },
  14: { name: '14+', about: 'The full rules, with reminders', help: true }, adult: { name: 'Adult', about: 'The full rules and nothing extra' },
};
/** Turn tips go to heroes up to the play level the Game Master picked, or to nobody when it is 'off'. */
export const tipsFor = (upTo = 'adult', play = 'adult') => Object.keys(PLAY).indexOf(play) <= Object.keys(PLAY).indexOf(upTo);
/** Words on a screen, as a voice should say them. */
export const spoken = (text) => text.replace(/\b(\d*)d(\d+)\b/g, (_, n, sides) => `${n && `${n} `}dee ${sides}`).replace(/\s*−\s*(?=\d)/g, ' minus ').replace(/(\d) ft\b/g, '$1 feet').split('\n').map((l) => l.trim()).filter(Boolean).map((l) => (/[.!?:,…]$/.test(l) ? l : `${l}.`)).join(' ');
/** Ideas for a hero's name in each world. */
export const NAMES = {
  fantasy: ['Fern', 'Bram', 'Wren', 'Orla', 'Pip', 'Tamsin', 'Rook', 'Isolde', 'Hob', 'Marigold', 'Corin', 'Thistle', 'Garrick', 'Nettle', 'Osric', 'Willa'],
  epic: ['Astra', 'Torvald', 'Ember', 'Leif', 'Sunniva', 'Halvor', 'Iris', 'Bjorn', 'Freya', 'Kestrel', 'Orion', 'Solveig'],
};
const LEGEND = {
  fantasy: ['Moonlit Thunderous Crooked Velvet Whispering Mossy Dread Copper Midnight Reckless Bramble Hollow Laughing Iron Wandering Smoky Silver Grumbling Fearless Tattered Ghostly Golden Sneaky Stormy Cursed Merry Shadow Rusty Savage Twilight Thorny Howling Lucky Gloomy Blazing Quiet Mighty Riddling Ancient Barefoot', 'Badger Lantern Goblet Raven Hammer Wizard Hedgehog Dagger Pilgrim Dragon Turnip Fox Cauldron Knight Owl Gravedigger Wanderer Boot Serpent Bard Toad Falcon Shield Phantom Otter Giant Riddle Wolf Pickle Prophet Moth Anvil Stag Bandit Crow Minstrel Beetle Griffin Hermit Biscuit'],
  epic: ['Frostborn Thunderous Stormforged Iron Ashen Winter Skybound Dread Golden Howling Unbroken Silent Raven Blazing Ancient Icebound Roaring Starlit Fearless Wandering Runed Mighty Grim Silver Northern Seaborn Hollow Shining Savage Fated Oathbound Midnight Stone Laughing Restless Amber', 'Wolf Hammer Bear Oath Saga Spear Raven Giant Shield Ember Stag Drake Seer Anvil Serpent Longship Falcon Axe Warden Skald Mammoth Crown Horn Fox Tempest Walrus Champion Glacier Torch Wanderer Boar Rune Eagle Mountain Goat Beard'],
};
/** A grand name made out of your own. The same name always gives the same answer, and go counts how often you asked for another. */
export function legend(own, world, go = 0) {
  const words = (LEGEND[world] ?? LEGEND.fantasy).map((x) => x.split(' '));
  let n = 7;
  for (const c of own.trim().toLowerCase()) n = (n * 31 + c.codePointAt(0)) % 1000003;
  // Both steps share no factor with the length of a list, so no word comes back until all have had a turn.
  return words.map((list, i) => list[(Math.floor(n / (i ? 211 : 1)) + go * (i ? 13 : 7)) % list.length]).join(' ');
}
/** What makes a hero somebody, with a few to pick from. */
/** A hero to keep or take away. What happened in the last fight stays behind, and the picture travels on its own. */
export const packHero = ({ id, stock, piece, portrait, hp, tempHp, slotsUsed, conditions, used, death, raging, mark, rise, best, ...hero }) => hero;
export const HEART = {
  loves: ['What do they love?', ['Cheese', 'Shiny things', 'Bad jokes', 'Animals', 'Old stories', 'Being first']],
  fears: ['What scares them?', ['The dark', 'Spiders', 'Deep water', 'Being alone', 'Thunder', 'Looking silly']],
  knows: ['How do they know the others?', ['We grew up together', 'They saved my life', 'We are cousins', 'We met yesterday', 'I owe them money', 'We share a secret']],
};
/** What a hero loves and fears, as a sentence or two. */
export const heartWords = (h) => [h.loves && `Loves: ${h.loves}.`, h.fears && `Scared of: ${h.fears}.`, h.knows && `${h.knows}.`].filter(Boolean).join(' ').replace(/([.!?])\.(?= |$)/g, '$1');
export const COLOURS = ['red', 'orange', 'yellow', 'green', 'teal', 'blue', 'plum', 'brown'];
// Music. The names match the songs in music.js.
export const MOODS = {
  calm: ['Campfire', 'Resting, planning and quiet talks.'], tavern: ['Tavern', 'Inns, towns and parties.'], forest: ['Forest', 'Travelling outdoors.'],
  cave: ['Dungeon', 'Caves, cellars and tunnels.'], spooky: ['Spooky', 'Something is not right here.'], storm: ['Storm', 'Bad weather, and bad news.'],
  magic: ['Magic', 'Wonders, fairies and old secrets.'], battle: ['Battle', 'Fights and chases.'], victory: ['Victory', 'They did it!'],
};
/** The mood to play now, or null for silence. 'auto' follows the story. */
export function moodNow({ music, encounter, maps, activeMap }) {
  if (music?.mood !== 'auto') return music?.mood ?? null;
  const map = maps[activeMap];
  if (!map) return 'calm';
  if (encounter?.mapId === map.id) return 'battle';
  return map.scene?.mood ?? ([...map.terrain].filter((c) => c === 'g' || c === 't').length > map.terrain.length / 4 ? 'forest' : 'cave');
}
export const TERRAIN = { 0: 'Nothing', f: 'Floor', g: 'Grass', d: 'Dirt', w: 'Water', p: 'Deep water', m: 'Mud', i: 'Ice', l: 'Lava', '#': 'Wall', W: 'Window', D: 'Shut door', O: 'Open door', t: 'Tree' };
/** Slow ground, which the rules call difficult terrain: every step on it costs two. */
export const SLOW = 'wpmi';
/** What each slow ground does. player: on the hero's screen. dm: why, and what to do with it. roll: what a hero rolls when they step onto it. */
export const SLOW_HELP = {
  w: { player: 'Wading is slow. Each square of water uses two steps.', dm: 'Shallow water is difficult terrain: each square costs two. Put some between the heroes and what they want, and they have a choice to make.' },
  m: { player: 'Mud is slow. Each square of it uses two steps.', dm: 'Mud is difficult terrain: each square costs two. Heroes with bows love it when the monsters are the ones who are stuck.' },
  p: { player: 'Swimming is slow. Each square of deep water uses two steps.', dm: 'Swimming costs two for each square, and heroes roll Athletics when they get in. If they fail, do not drown them. Let the water carry off a boot, or put them down a bit further along.',
    roll: { key: 'skill:athletics', label: 'Swim', success: 'You kick hard and keep your head up.', fail: 'You go under, and come up coughing.' } },
  i: { player: 'Ice is slow. Each square of it uses two steps.', dm: 'Ice is difficult terrain, and slippery. A hero who steps onto it makes a Dexterity save of 10 or more, or falls over. Getting up uses half their steps. Monsters can slip too: roll a d20 for them and add their Dexterity.',
    roll: { key: 'save:dex', label: 'Stay on your feet', success: 'You wobble, and stay up.', fail: 'Your feet slide away. Bump! You are on the floor.' } },
};

export const mod = (score) => Math.floor((score - 10) / 2);
export const signed = (n) => (n < 0 ? `−${-n}` : `+${n}`);
export const prof = (level) => 2 + Math.floor((level - 1) / 4);

export function readyAbilities(cls, background) {
  const keys = Object.keys(ABILITIES);
  return boostAbilities(Object.fromEntries(keys.map((k, i) => [k, READY_SCORES[cls][i]])), background);
}
// The background's +2 goes to the hero's best matching score and +1 to the next.
export function boostAbilities(scores, background) {
  const out = { ...scores };
  const [a, b] = [...background.abilities].sort((x, y) => scores[y] - scores[x]);
  out[a] = Math.min(20, out[a] + 2);
  out[b] = Math.min(20, out[b] + 1);
  return out;
}

export const maxHp = (h, srd) => {
  const die = srd.classes[h.class].hitDie, con = mod(h.abilities.con);
  const tough = srd.species[h.species].traits.includes('dwarven-toughness') || h.kind === 'toh-dwarf-heritage' ? h.level : 0;
  return Math.max(1, die + con + (h.level - 1) * Math.max(1, die / 2 + 1 + con) + tough + h.hpBonus);
};
/** The bonus of the best magic one of these in the bag: "Longsword (+2)" gives 2. */
export const plus = (h, name) => Math.max(0, ...(h.gear ?? []).filter((g) => g.qty > 0 && g.name.replace(/ \(\+[123]\)$/, '') === name).map((g) => Number(/\(\+([123])\)$/.exec(g.name)?.[1] ?? 0)));
export const armorClass = (h, srd) => {
  const dex = mod(h.abilities.dex), a = srd.armors[h.armor];
  let base = 10 + dex;
  if (a) base = a.base + (a.dex ? Math.min(dex, a.max ?? 99) : 0);
  else if (h.class === 'barbarian') base += mod(h.abilities.con);
  else if (h.class === 'monk' && !h.shield) base += mod(h.abilities.wis);
  return base + (h.shield ? 2 + plus(h, 'Shield') : 0) + (a ? plus(h, a.name) : 0) + (a && h.styles?.includes('defense') ? 1 : 0) + h.acBonus;
};
export const saveBonus = (h, srd, key) => mod(h.abilities[key]) + (srd.classes[h.class].saves.includes(key) ? prof(h.level) : 0);
export const skillBonus = (h, srd, key) =>
  mod(h.abilities[srd.skills[key].ability]) + prof(h.level) * (h.expertise.includes(key) ? 2 : h.skills.includes(key) ? 1 : 0);
/** Whether they have this feat, from their background or from a new level. */
export const hasFeat = (h, srd, feat) => !!h.feats?.includes(feat) || srd.backgrounds[h.background]?.feat === feat;
export const initiative = (h, srd) => mod(h.abilities.dex) + (hasFeat(h, srd, 'alert') ? prof(h.level) : 0);
/** What their magic runs on. A fighter with Magic Initiate has some too. */
export const spellAbility = (h, srd) => srd.classes[h.class].casting ?? h.initiate?.by;
export const spellAttack = (h, srd) => prof(h.level) + mod(h.abilities[spellAbility(h, srd)] ?? 10);
export const spellDc = (h, srd) => 8 + spellAttack(h, srd);
/** What rage adds to the damage of a Strength hit. */
export const rageBonus = (level) => (level < 9 ? 2 : level < 16 ? 3 : 4);
export const slots = (h, srd) => srd.classes[h.class].levels[h.level - 1].slots;

export function attacks(h, srd) {
  const out = h.weapons.filter((id) => srd.weapons[id]).map((id) => {
    const w = srd.weapons[id], str = mod(h.abilities.str), dex = mod(h.abilities.dex);
    const nimble = w.finesse || (h.class === 'monk' && w.simple && !w.ranged);
    const by = w.ranged || (nimble && dex > str) ? 'dex' : 'str', m = by === 'dex' ? dex : str, magic = plus(h, w.name);
    return { id, name: magic ? `${w.name} +${magic}` : w.name, by, sneaky: !!(w.finesse || w.ranged), bonus: m + prof(h.level) + (w.ranged && h.styles?.includes('archery') ? 2 : 0) + magic, dice: withBonus(w.dice, m + magic + (h.raging && by === 'str' ? rageBonus(h.level) : 0)), type: w.type };
  });
  if (h.class === 'monk') {
    const m = Math.max(mod(h.abilities.str), mod(h.abilities.dex));
    out.push({ id: 'unarmed', name: 'Punch or kick', by: m === mod(h.abilities.dex) ? 'dex' : 'str', bonus: m + prof(h.level), dice: withBonus(`1d${h.level < 5 ? 6 : h.level < 11 ? 8 : h.level < 17 ? 10 : 12}`, m), type: 'Bludgeoning' });
  }
  for (const id of h.spells) {
    const s = srd.spells[id];
    if (!s?.dice || !(s.attack || s.save) || !spellAbility(h, srd)) continue;
    let dice = s.dice;
    if (s.level === 0 && id !== 'eldritch-blast') {
      const [n, sides] = dice.split('d').map(Number);
      dice = `${n * (h.level < 5 ? 1 : h.level < 11 ? 2 : h.level < 17 ? 3 : 4)}d${sides}`;
    }
    out.push({ id, name: s.name, by: spellAbility(h, srd), spell: true, ...(s.level > 0 && { slot: slotFor(h, srd, s.level, id) }), dice, type: s.type, ...(s.attack ? { bonus: spellAttack(h, srd) } : { save: s.save, dc: spellDc(h, srd), half: s.level > 0 && (s.half ?? /\bhalf\b/i.test(s.text)) }) });
  }
  return out;
}
const withBonus = (dice, m) => (m ? `${dice}${m > 0 ? '+' : ''}${m}` : dice);

/** "1d8+3+2d6" becomes { dice: [[1,8],[2,6]], bonus: 3 }. Returns null when it is not a dice expression. */
// Healing spells. more: extra dice for each slot level above the spell's own. many: how many it can reach. action: it is their one thing for the turn.
const HEALING = {
  'cure-wounds': { n: 2, d: 8, more: 2, many: 1, action: true }, 'healing-word': { n: 2, d: 4, more: 2, many: 1 }, 'mass-healing-word': { n: 2, d: 4, more: 1, many: 6 },
  'prayer-of-healing': { n: 2, d: 8, more: 1, many: 5, flat: true, slow: true }, 'mass-cure-wounds': { n: 5, d: 8, more: 1, many: 6, action: true },
};
/** Every way this hero can heal. slots: the spell slots they could use now. self: only themselves. slow: too long for a fight. left: uses, or HP in the pool, before a long rest. resting: a short rest is on, so they can roll hit dice. */
const WORDS = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6 };
/** How many times this hero may attack in one turn. */
export const heroHits = (h, srd) => Math.max(1, ...srd.classes[h.class].features.filter((f) => f.level <= h.level).map((f) => ({ 'Extra Attack': 2, 'Two Extra Attacks': 3, 'Three Extra Attacks': 4 })[f.name] ?? 1));
/** The same for a monster: "one Bite attack and two Claw attacks" is three. facts is its page in the monster list. */
export const monsterHits = (facts) => {
  const [first] = (facts?.notes?.find((n) => n.name === 'Multiattack')?.text ?? '').split(/\.|,? or it makes/);
  return [...first.matchAll(/\b(one|two|three|four|five|six)\b(?= [\w ]*?attacks?\b)/g)].reduce((n, m) => n + WORDS[m[1]], 0) || 1;
};
export const monsterSpeed = (t, facts) => (t.hp <= 0 || t.conditions.some((c) => NO_MOVE.includes(c)) ? 0 : Math.max(...[...(facts?.speed ?? '30').matchAll(/(?:^|fly )(\d+)/g)].map((m) => Number(m[1]))));
/** Slow ground that does not slow this monster down: it flies over, or swims. */
export const easyFor = (facts) => (/fly/.test(facts?.speed) ? SLOW : /swim/.test(facts?.speed) ? 'wp' : '');
/** What is left of this turn, in squares and attacks. did is what they used their one thing on, if it was not an attack. */
export function turnLeft(e, map, piece, reach, most, easy) {
  const gone = walk(map, walkStart(map, piece, e.from), easy)[piece.y * map.cols + piece.x], other = e.did && e.did !== 'attack' ? e.did : null;
  return { steps: Math.max(0, Math.floor((reach - gone) / 5)), mostSteps: reach / 5, hits: other ? 0 : Math.max(0, most - (e.did ? e.hits ?? 1 : 0)), mostHits: most, did: other };
}
/** The maps of one story in order, from the first to the last. */
export function chain(maps, map) {
  const list = [map], before = (m) => Object.values(maps).find((x) => x.next === m.id && !list.includes(x));
  for (let m = before(map); m; m = before(m)) list.unshift(m);
  for (let m = maps[map.next]; m && !list.includes(m); m = maps[m.next]) list.push(m);
  return list;
}
/** Out of the fight: beaten, or a friend now. */
export const out = (t) => !!t.friend || (t.hp == null ? t.status === 'Down' : t.hp <= 0);
/** Somebody to talk to. They never count as a foe, until a hero attacks them. */
export const guest = (t) => !!(t.person && t.friend);
/** How far along one map is. Treasure is extra: a map is finished without it. */
export function progress({ maps, encounter }, map) {
  const foes = Object.values(map.tokens).filter((t) => !t.heroId && !guest(t) && !(t.hidden && map.skipped?.includes('hiding'))), loot = Object.values(map.props ?? {}).filter((p) => p.by || p.gold > 0 || p.items.length), beaten = foes.filter(out).length, told = !!map.told || !map.scene?.read;
  const list = chain(maps, map);
  return { at: list.indexOf(map) + 1, of: list.length, list, told, foes: foes.length, beaten, loot: loot.length, opened: loot.filter((p) => p.open).length, done: (!!map.finished || (told && beaten === foes.length && foes.length > 0)) && encounter?.mapId !== map.id };
}
/** What the players may know about where they are in the story. The flag marks the goal, and then the way on. The next place stays secret until this one is finished. */
export function storyFor(s, map) {
  const { at, of, done, list, told } = progress(s, map), next = done && list[at];
  // The goal waits until the Game Master has told the start of the story.
  if (!done && !told) return { at, of, done, wait: true, name: map.scene.goal ? map.name : null, goal: null, next: null, exit: null };
  return { at, of, done, name: map.scene ? map.name : null, goal: map.scene?.goal || null, next: next ? next.name : null, exit: (!(done && !next) && map.exit) || null };
}
/** One or two sentences on what to do now. from is the player's own piece, when there is one. walk is whether players move themselves. */
export function storyWords(story, from, walk) {
  const x = from && story.exit ? story.exit.x - from.x : 0, y = from && story.exit ? story.exit.y - from.y : 0, side = [Math.abs(y) > 1 && (y > 0 ? 'down' : 'up'), Math.abs(x) > 1 && (x > 0 ? 'to the right' : 'to the left')].filter(Boolean).join(' and ');
  if (!story.done) return story.goal ? `Your goal: ${story.goal}${story.exit ? ` ${from && !side ? 'You are at the gold flag, so look around.' : `Look for the gold flag${side ? `, ${side}` : ''}.`}` : ''}` : '';
  if (!story.next) return 'You did it! Look around for anything you missed. The Game Master will tell you how it ends.';
  if (!story.exit || !walk) return `You did it! Next: ${story.next}. Tell the Game Master when you are ready to go.`;
  return `You did it! Next: ${story.next}. ${from && !side ? 'You are at the gold flag, so tell the Game Master you are ready.' : `Walk to the gold flag${side ? `, ${side}` : ''}.`}`;
}
export const NO_DEED = 'Was there from start to finish';
/** True when nothing in this fight is left standing against the heroes. */
export const fightWon = ({ encounter: e, maps }) => { const foes = e ? e.order.map((o) => maps[e.mapId].tokens[o.tokenId]).filter((t) => t && !t.heroId) : []; return foes.length > 0 && foes.every(out); };
/** Something real to do while somebody else is playing. NAME is who. It changes every turn. */
export const JOBS = ['Plan your turn: where will you stand, and what will you do?', 'You are the lookout. Which monster looks the most hurt? Tell the others.', 'You are the storyteller. When NAME is done, say what it looked like.', 'You are the scout. What on the map could help? A door, a table, some water?', 'You are the healer’s friend. Ask everyone how many HP they have left. Who needs help?'];
const MISSES = ['It ducks just in time.', 'It jumps back.', 'So much noise, but no harm done.', 'It hits the ground beside it.'];
/** Why a roll did not work, so that a miss is a story too. Empty when the number needed is secret. */
export function missText(r) {
  const need = r.kind === 'attack' ? r.need ?? r.ac : r.dc;
  if (r.kind === 'attack' && r.kept === 1) return 'A 1 always misses. It happens to every hero.';
  if (need == null || r.total == null) return '';
  const close = need - r.total <= 2;
  return `You needed ${need}. ${close ? 'So close!' : r.kind === 'attack' ? MISSES[r.kept % MISSES.length] : 'It was a hard one.'}`;
}
/** How far a spell gets, in feet. Many that say Self still throw something, or fill a cone from the caster. */
export function spellReach({ range, attack, text = '', reach }) {
  if (reach) return reach;
  const plain = /^(\d+) feet/.exec(range), own = !plain && /^self/i.test(range) && (attack ? /ranged spell attack/i.test(text) && /within (\d+) feet/i.exec(text) : /(\d+)-foot(?:-long| Cone| Cube| Emanation)/i.exec(text));
  return Number((plain || own)?.[1] ?? 5);
}
/** Attacks with the best first. best marks the one to reach for: the most harm on a usual turn, free to use all day. far means it does not need to be next to them. */
export function ranked(h, srd) {
  const usual = (a) => { const d = parseDice(a.dice); return d.dice.reduce((n, [c, sides]) => n + (c * (sides + 1)) / 2, d.bonus) * Math.min(0.95, (a.save ? a.dc - 2 : a.bonus + 8) / 20); };
  const list = attacks(h, srd).map((a) => ({ ...a, reach: a.spell ? spellReach(srd.spells[a.id]) : srd.weapons[a.id]?.ranged ? 80 : 5, usual: usual(a) })).map((a) => ({ ...a, far: a.reach > 15 })).sort((a, b) => (a.slot !== undefined) - (b.slot !== undefined) || b.usual - a.usual);
  if (list.length > 1 && list[0].slot === undefined) list[0].best = true;
  return list;
}
/** The spell from Magic Initiate is free once a day. */
export const freeCast = (h, id) => !!id && h.initiate?.spells.at(-1) === id && !h.used?.['magic-initiate'];
/** The smallest free slot for a spell of this level. 0 when it needs none, null when none is left. */
export const slotFor = (h, srd, level, id) => (level && !freeCast(h, id) ? slots(h, srd).findIndex((n, i) => i + 1 >= level && n > h.slotsUsed[i]) + 1 || null : 0);
export function heals(h, srd, resting) {
  const free = slots(h, srd).flatMap((n, i) => (n > h.slotsUsed[i] ? [i + 1] : []));
  const out = h.spells.filter((id) => HEALING[id] && srd.spells[id]).map((id) => ({ ...HEALING[id], id, name: srd.spells[id].name, slots: [...(freeCast(h, id) ? [0] : []), ...free.filter((l) => l >= srd.spells[id].level)] }));
  const used = (k) => h.used?.[k] ?? 0;
  if (resting) out.unshift({ id: 'hit-die', name: 'Rest and heal', many: 1, self: true, left: h.level - used('hit-die') });
  if (h.class === 'fighter') out.push({ id: 'second-wind', name: 'Second Wind', many: 1, self: true, left: (h.level < 4 ? 2 : h.level < 10 ? 3 : 4) - used('second-wind') });
  // A pool of HP to hand out in any amounts, with no dice.
  if (h.class === 'paladin') out.push({ id: 'lay-on-hands', name: 'Lay On Hands', many: 1, pool: true, left: 5 * h.level - used('lay-on-hands') });
  const potion = h.gear.find((g) => g.qty > 0 && /healing potion|potions? of healing|med patch/i.test(g.name));
  if (potion) out.push({ id: 'potion', name: potion.name, many: 1, item: potion.name });
  return out;
}
export function healDice(h, srd, heal, at) {
  // Slot 0 is the free one, which counts as the spell's own level.
  const slot = at || srd.spells[heal.id]?.level;
  if (heal.id === 'hit-die') return `1d${srd.classes[h.class].hitDie}${signed(mod(h.abilities.con))}`;
  if (heal.id === 'second-wind') return `1d10+${h.level}`;
  if (heal.id === 'potion') return '2d4+2';
  if (heal.pool) return `${heal.left} HP left`;
  const disciple = srd.classes[h.class].features.some((f) => f.level <= h.level && f.name === 'Disciple of Life') ? 2 + slot : 0;
  return `${heal.n + heal.more * (slot - srd.spells[heal.id].level)}d${heal.d}${signed((heal.flat ? 0 : mod(h.abilities[spellAbility(h, srd)])) + disciple)}`;
}

/** What became of damage that can be dodged, or null while nobody has rolled for it. */
export const dodged = (r) => (!r?.save || !r.applied?.length ? null : r.took === 0 ? `${r.target.name} dodged! No damage.` : r.took < r.total ? `${r.target.name} dodged part of it: ${r.took} damage.` : `${r.target.name} did not dodge: ${r.took} damage.`);

export function parseDice(expr) {
  const text = String(expr).replace(/\s/g, '').replace(/−/g, '-');
  if (!/^[+-]?\d+(d\d+)?([+-]\d+(d\d+)?)*$/i.test(text) || /-\d+d/i.test(text)) return null;
  const out = { dice: [], bonus: 0 };
  for (const part of text.match(/[+-]?\d+(d\d+)?/gi)) {
    if (/d/i.test(part)) out.dice.push(part.replace('+', '').toLowerCase().split('d').map(Number));
    else out.bonus += Number(part);
  }
  const ok = out.dice.every(([n, s]) => n >= 1 && n <= 40 && s >= 2 && s <= 100) && out.dice.length <= 6 && Math.abs(out.bonus) <= 999;
  return ok ? out : null;
}
export const diceText = (d, crit) => d.dice.map(([n, s]) => `${crit ? n * 2 : n}d${s}`).join(' + ');

export const heroStatus = (hp, max) => (hp <= 0 ? 'Down' : hp <= max / 2 ? 'Badly hurt' : hp < max ? 'Hurt' : 'Fine');
// SRD "XP Budget per Character": low, moderate and high for each level. Then the XP each challenge rating is worth.
const BUDGET = [[50, 75, 100], [100, 150, 200], [150, 225, 400], [250, 375, 500], [500, 750, 1100], [600, 1000, 1400], [750, 1300, 1700], [1000, 1700, 2100], [1300, 2000, 2600], [1600, 2300, 3100],
  [1900, 2900, 4100], [2200, 3700, 4700], [2600, 4200, 5400], [2900, 4900, 6200], [3300, 5400, 7800], [3800, 6100, 9800], [4500, 7200, 11700], [5000, 8700, 14200], [5500, 10700, 17200], [6400, 13200, 22000]];
const XP = { 0: 10, 0.125: 25, 0.25: 50, 0.5: 100, 1: 200, 2: 450, 3: 700, 4: 1100, 5: 1800, 6: 2300, 7: 2900, 8: 3900, 9: 5000, 10: 5900, 11: 7200, 12: 8400, 13: 10000, 14: 11500, 15: 13000, 16: 15000, 17: 18000, 18: 20000, 19: 22000, 20: 25000, 21: 33000, 22: 41000, 23: 50000, 24: 62000, 25: 75000, 26: 90000, 27: 105000, 28: 120000, 29: 135000, 30: 155000 };
/** How hard a fight is, from the heroes' levels and the monsters' challenge ratings. */
export function fightLevel(levels, ratings) {
  const xp = ratings.reduce((n, cr) => n + XP[cr], 0), [low, moderate, high] = [0, 1, 2].map((i) => levels.reduce((n, l) => n + BUDGET[l - 1][i], 0));
  return { xp, high, word: xp <= low ? 'Easy' : xp <= moderate ? 'Medium' : xp <= high ? 'Hard' : 'Too hard' };
}
/** When a scene's roll fits. No value means any time. */
export const WHEN = { before: 'Before they meet the monsters', meet: 'When they meet the monsters', after: 'After the monsters are gone' };
/** The heroes on a map, or every hero when none are on it yet. */
export const partyOn = (game, map) => { const here = Object.values(map.tokens).filter((t) => t.heroId).map((t) => game.heroes[t.heroId]); return here.length ? here : Object.values(game.heroes); };
/** The monsters that would fight now: the ones in the open, or the hidden ones when nobody else is left. */
export const wave = (map) => { const up = Object.values(map.tokens).filter((t) => !t.heroId && !out(t)), open = up.filter((t) => !t.hidden); return open.length ? open : up; };
/** Monsters to set aside so a fight suits the party, weakest first. Small heroes are swamped when there are more monsters than heroes, whatever the XP says. */
export function tooMany(levels, foes, list) {
  if (!levels.length) return [];
  const xp = (t) => XP[list?.[t.monster]?.cr] ?? 0, stay = [...foes].sort((a, b) => xp(a) - xp(b)), out = [], most = levels.length * (Math.max(...levels) <= 2 ? 1 : 2), budget = levels.reduce((n, l) => n + BUDGET[l - 1][1], 0);
  while (stay.length > 1 && (stay.length > most || stay.reduce((n, t) => n + xp(t), 0) > budget)) out.push(stay.shift());
  return out;
}
/** How strong a monster that is far too much for this party should be, as a share. 1 when it is fine as it is. One that was made weaker already stays that way. */
export function softBy(levels, foes, list) {
  const aside = tooMany(levels, foes, list), stay = foes.filter((t) => !aside.includes(t)), xp = stay.reduce((n, t) => n + (XP[list?.[t.monster]?.cr] ?? 0), 0), budget = levels.reduce((n, l) => n + BUDGET[l - 1][1], 0);
  return !levels.length || xp <= budget || stay.some((t) => t.was) ? 1 : Math.max(0.4, budget / xp);
}
/** Damage dice for a weaker monster: half of every kind of dice, and always one of the first. 2d6+2+1d6 becomes 1d6+2. */
export const softDice = (dice) => dice.split('+').flatMap((part, i) => { const [, n, d] = /^(\d+)d(\d+)$/.exec(part) ?? []; if (!d) return [part]; const half = Math.floor(n / 2) || (i ? 0 : 1); return half ? [`${half}d${d}`] : []; }).join('+');
/** The shut doors on the way from these heroes to the nearest enemy in the open, the heroes' end first. Empty when somebody can already get to somebody, or when opening doors would not help. */
export function doorsBetween(map, heroes) {
  const foes = Object.values(map.tokens).filter((t) => !t.heroId && !t.hidden && !out(t)), at = (c) => c.y * map.cols + c.x;
  if (!foes.length || heroes.some((h) => { const far = walk(map, h); return foes.some((t) => far[at(t)] < Infinity); })) return [];
  const open = { ...map, terrain: map.terrain.replaceAll('D', 'O') }, ways = heroes.flatMap((h) => { const far = walk(open, h); return foes.map((t) => ({ h, t, far: far[at(t)] })); }), best = ways.reduce((a, b) => (b.far < (a?.far ?? Infinity) ? b : a), null);
  return best ? wayTo(open, best.h, best.t).reverse().map(at).filter((i) => map.terrain[i] === 'D') : [];
}
/** What the Game Master said to this hero's idea, or null. Several ideas can be answered at once. */
export const replyTo = (game, hero) => { const r = game?.reply; return !r ? null : r.hero === hero ? r : (r.also ?? []).filter((x) => x.hero === hero).map((x) => ({ ...x, how: r.how }))[0] ?? null; };
/** Whether a hero who is down has finished rolling death saves: safe, or lost. */
export const deathDone = (h) => h.hp <= 0 && (h.death?.good >= 3 || h.death?.bad >= 3);
/** The most squares a map can have on one side. A big dungeon from donjon needs about 110. */
export const MAX_SIDE = 120;
export const feet = (a, b) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y)) * 5;

/** Conditions that stop a hero from moving. */
export const NO_MOVE = ['grappled', 'paralyzed', 'petrified', 'restrained', 'unconscious'];
/** What comes with being this species, and with what they did before. */
export const traitsOf = (h, srd) => [...srd.species[h.species].traits, ...(srd.species[h.species].kinds[h.kind]?.traits.filter((t) => t.level <= h.level).map((t) => t.id) ?? []), ...(srd.backgrounds[h.background].traits ?? [])].map((k) => srd.traits[k]).filter(Boolean);
export const speedNow = (h, srd) => (h.hp <= 0 || h.conditions.some((c) => NO_MOVE.includes(c)) ? 0 : srd.species[h.species].speed);
/** How far they can go this turn, in feet. Running is one more go at moving, and so is running before an Action Surge. Getting up off the floor uses half their speed. */
export const reachNow = (h, srd, e) => Math.max(0, speedNow(h, srd) * (1 + (e?.did === 'dash') + !!e?.dash) - (e?.stood || h.conditions.includes('prone') ? Math.floor(speedNow(h, srd) / 10) * 5 : 0));
/** Things that can stand on a map. Any of them can have treasure inside. */
export const PROPS = { chest: 'Treasure chest', barrel: 'Barrel', table: 'Table', campfire: 'Campfire', bookshelf: 'Bookshelf', bed: 'Bed', statue: 'Statue', cart: 'Cart' };
/** The part of a map to show: every square the players can see within room of these points, with one square of space. Null when there are no points. */
export function frame(map, points, room) {
  if (!points.length) return null;
  const xs = points.map((p) => p.x), ys = points.map((p) => p.y);
  for (let i = 0; i < map.cols * map.rows; i++) {
    const c = { x: i % map.cols, y: Math.floor(i / map.cols) };
    if ((!map.fogOn || map.fog[i] === '1') && points.some((p) => feet(p, c) <= room * 5)) { xs.push(c.x); ys.push(c.y); }
  }
  const x = Math.min(...xs) - 1, y = Math.min(...ys) - 1;
  return { x, y, w: Math.max(...xs) + 2 - x, h: Math.max(...ys) + 2 - y };
}
/** Whether someone at a can put a hand on b: the next square, with no wall between. */
export const inReach = (map, a, b) => feet(a, b) <= 5 && sees(map, a, b);
/** Treasure for one chest: some gold for each hero, one odd thing, and now and then something that heals. chance gives a number from 0 to 1. */
export function treasure({ level, heroes, finds, potion }, chance = Math.random) {
  const pick = (n) => Math.min(n - 1, Math.floor(chance() * n));
  return { gold: Math.max(1, heroes) * (5 * level + pick(5 * level + 1)), items: [{ name: finds[pick(finds.length)], qty: 1 }, ...(chance() < 0.5 ? [{ name: potion, qty: 1 }] : [])] };
}

export const RARITY = ['Common', 'Uncommon', 'Rare', 'Very rare', 'Legendary', 'Artifact'];
/** A magic item that suits heroes of this level. Items that share a text, such as every +1 weapon, count as one, so nothing crowds the others out. */
export function magicFor(level, magic, chance = Math.random) {
  const pick = (list) => list[Math.min(list.length - 1, Math.floor(chance() * list.length))], top = level < 5 ? 1 : level < 11 ? 2 : level < 17 ? 3 : 4;
  const groups = new Map();
  for (const i of magic) if (i.rare <= top) groups.set(i.text, [...(groups.get(i.text) ?? []), i]);
  return groups.size ? pick(pick([...groups.values()])) : null;
}

// Things that look alike share a picture. Words here have no s at the end.
const LIKE = [['amulet', ['periapt', 'talisman', 'medallion', 'necklace', 'scarab', 'brooch', 'pendant', 'locket']], ['glove', ['gauntlet', 'bracer']], ['boot', ['slipper', 'shoe', 'sandal']], ['cloak', ['cape', 'mantle']], ['book', ['manual', 'tome', 'grimoire']], ['arrow', ['ammunition']], ['crown', ['circlet', 'headband', 'diadem', 'tiara']], ['bottle', ['flask', 'decanter', 'jug']], ['potion', ['philter', 'elixir']], ['bag', ['haversack', 'satchel']], ['goggle', ['eye', 'spectacle', 'lense']], ['helm', ['helmet']], ['figurine', ['statuette', 'idol']], ['stone', ['luckstone', 'rock']], ['wing', ['winged']]];
/** The picture that fits what someone typed: "2 silver keys" finds key. Every word of the id must be there, and the longest id wins. */
export function itemPicture(name, ids) {
  const words = (s) => s.toLowerCase().replace(/['’]/g, '').split(/[^a-z0-9]+/).filter(Boolean).map((w) => w.replace(/s$/, '')), said = new Set(words(name));
  for (const [like, others] of LIKE) if (others.some((o) => said.has(o))) said.add(like);
  return ids.filter((id) => words(id).every((w) => said.has(w))).sort((a, b) => words(b).length - words(a).length || b.length - a.length)[0] ?? null;
}
/** Whether nobody can stand here: a wall, a shut door, or a gap in a drawn map. The players' map marks squares they have not seen as gaps too, so those count as open. */
export const solidAt = (map, i) => '#WD'.includes(map.terrain[i]) || (map.terrain[i] === '0' && !map.image && !(map.unseen && map.fog[i] !== '1'));
/** Whether a door sits in a wall that runs up and down the map, so people go through it sideways. at(i) gives the ground of a square. Squares nobody has seen count for neither side. */
export function doorUpright(at, cols, rows, i) {
  const x = i % cols, y = Math.floor(i / cols), wall = (a, b) => { const c = a < 0 || b < 0 || a >= cols || b >= rows ? '#' : at(b * cols + a); return c === '0' ? 0 : '#WDO'.includes(c) ? 1 : -1; };
  return wall(x, y - 1) + wall(x, y + 1) > wall(x - 1, y) + wall(x + 1, y);
}
/** The same for a picture map with its own walls: a wall that runs up and down ends beside the door. */
export function doorBeside(walls, x, y) {
  const near = (a, b) => Math.abs(a - b) < 0.3, ends = (a, from, to) => near(from, a) || near(from, a + 1) || near(to, a) || near(to, a + 1), count = (fits) => walls.filter(fits).length;
  return count(([a, b, c, d]) => near(a, c) && (near(a, x) || near(a, x + 1)) && ends(y, b, d)) > count(([a, b, c, d]) => near(b, d) && (near(b, y) || near(b, y + 1)) && ends(x, a, c));
}
/** Whether the line from a to b touches a wall between two squares. Points are in squares, with parts of a square. */
const hits = (ax, ay, bx, by, [x1, y1, x2, y2]) => {
  const d = (bx - ax) * (y2 - y1) - (by - ay) * (x2 - x1);
  if (Math.abs(d) < 1e-9) return false;
  const t = ((x1 - ax) * (y2 - y1) - (y1 - ay) * (x2 - x1)) / d, u = ((x1 - ax) * (by - ay) - (y1 - ay) * (bx - ax)) / d;
  return t > 1e-6 && t < 1 - 1e-6 && u > -1e-6 && u < 1 + 1e-6;
};
const STEPS = [[1, 0], [0, 1]], stops = new WeakMap();
/** For a picture map with walls: 1 for each square with a wall on its right side, plus 2 for one below it. Worked out once for each set of walls. */
function stopped({ walls, cols, rows }) {
  if (stops.has(walls)) return stops.get(walls);
  const out = new Uint8Array(cols * rows);
  for (const w of walls) for (let y = Math.max(0, Math.floor(Math.min(w[1], w[3])) - 1); y <= Math.min(rows - 1, Math.max(w[1], w[3])); y++) for (let x = Math.max(0, Math.floor(Math.min(w[0], w[2])) - 1); x <= Math.min(cols - 1, Math.max(w[0], w[2])); x++) STEPS.forEach(([a, b], i) => { if (hits(x + 0.5, y + 0.5, x + 0.5 + a, y + 0.5 + b, w)) out[y * cols + x] |= 1 << i; });
  stops.set(walls, out);
  return out;
}
/** Whether a wall of a picture map is in the way of one step. A slanted step needs both ways round to be free. */
function wallStops(map, x, y, dx, dy) {
  const edge = stopped(map), side = (px, py, d) => edge[py * map.cols + (d < 0 ? px - 1 : px)] & 1, down = (px, py, d) => edge[(d < 0 ? py - 1 : py) * map.cols + px] & 2;
  if (dx && side(x, y, dx) || dy && down(x, y, dy)) return true;
  return !!(dx && dy && (side(x, y + dy, dx) || down(x + dx, y, dy)));
}
/** Walls cut into short pieces, and only the ones next to a square somebody has seen. */
export const knownWalls = ({ walls, fogOn, fog, cols, rows }) => (!fogOn ? walls : walls.flatMap(([x1, y1, x2, y2]) => {
  const n = Math.max(1, Math.ceil(Math.max(Math.abs(x2 - x1), Math.abs(y2 - y1)))), at = (k) => [x1 + ((x2 - x1) * k) / n, y1 + ((y2 - y1) * k) / n].map((v) => Math.round(v * 100) / 100);
  return Array.from({ length: n }, (_, k) => [...at(k), ...at(k + 1)]).filter(([a, b, c, d]) => { const x = (a + c) / 2, y = (b + d) / 2; return [-0.1, 0.1].some((i) => [-0.1, 0.1].some((j) => { const px = Math.floor(x + i), py = Math.floor(y + j); return px >= 0 && py >= 0 && px < cols && py < rows && fog[py * cols + px] === '1'; })); });
}));
/** What it costs to step onto a square, in feet. easy: slow ground that does not slow them. */
const stepCost = (map, i, easy = '') => (SLOW.includes(map.terrain[i]) && !easy.includes(map.terrain[i]) ? 10 : 5);
/** Feet to walk from one square to every other, round walls and shut doors. Slow ground costs double. Infinity where there is no way. Nobody cuts the corner of a wall. */
export function walk(map, from, easy, most = Infinity) {
  const { cols, rows } = map, out = Array(cols * rows).fill(Infinity), start = from.y * cols + from.x, solid = (x, y) => solidAt(map, y * cols + x);
  // Squares wait in a list for each distance, so the nearest always goes next.
  const lists = [[start]];
  out[start] = 0;
  // Someone inside a wall steps out to the nearest open squares.
  if (solid(from.x, from.y)) {
    const gap = (i) => Math.max(Math.abs((i % cols) - from.x), Math.abs(Math.floor(i / cols) - from.y)), open = out.flatMap((_, i) => (solid(i % cols, Math.floor(i / cols)) ? [] : [i])), near = open.reduce((n, i) => Math.min(n, gap(i)), Infinity);
    lists[0] = [];
    for (const i of open) if (gap(i) === near) { out[i] = near * 5; (lists[near] ??= []).push(i); }
  }
  for (let n = 0; n < lists.length && n <= most; n++) for (const i of lists[n] ?? []) {
    if (out[i] < n * 5) continue;
    const x = i % cols, y = Math.floor(i / cols);
    for (let dy = -1; dy < 2; dy++) for (let dx = -1; dx < 2; dx++) {
      const a = x + dx, b = y + dy, j = b * cols + a;
      if (a < 0 || b < 0 || a >= cols || b >= rows || solid(a, b) || (dx && dy && (solid(a, y) || solid(x, b))) || (map.walls && (dx || dy) && wallStops(map, x, y, dx, dy))) continue;
      const far = n * 5 + stepCost(map, j, easy);
      if (far < out[j]) { out[j] = far; (lists[far / 5] ??= []).push(j); }
    }
  }
  return out;
}
/** Whether there is a clear line between two squares. Walls and shut doors in between block it. */
export function sees(map, a, b) {
  const n = Math.max(Math.abs(b.x - a.x), Math.abs(b.y - a.y)) * 4;
  if (n && map.walls?.some((w) => hits(a.x + 0.5, a.y + 0.5, b.x + 0.5, b.y + 0.5, w))) return false;
  for (let k = 1; k < n; k++) {
    const x = Math.round(a.x + ((b.x - a.x) * k) / n), y = Math.round(a.y + ((b.y - a.y) * k) / n);
    if ((x !== a.x || y !== a.y) && (x !== b.x || y !== b.y) && '#D'.includes(map.terrain[y * map.cols + x])) return false;
  }
  return true;
}
/** How far this hero sees in the dark, in squares. Most people cannot. */
export const nightEyes = (h, srd) => Math.max(0, ...traitsOf(h, srd).map((t) => Number(/Darkvision with a range of (\d+)/.exec(t.text)?.[1] ?? 0))) / 5;
/** How far light reaches, in squares. A torch lights 20 feet well and 20 more dimly. */
export const LIGHT = { torch: 8, campfire: 8, W: 5, l: 3 };
/** Who sees what in a dark place, one letter for each square: 3 is bright, 2 is dim light, 1 is what somebody makes out without a light, and 0 is black. eyes: the heroes, as { x, y, see, lit }. */
export function glow(map, eyes) {
  const { cols, rows, terrain } = map, n = cols * rows, lit = new Uint8Array(n), at = (i) => ({ x: i % cols, y: Math.floor(i / cols) }), gap = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const lights = [...eyes.filter((e) => e.lit).map((e) => [e, LIGHT.torch]), ...Object.values(map.props ?? {}).filter((p) => p.kind === 'campfire').map((p) => [p, LIGHT.campfire]), ...[...terrain].flatMap((c, i) => ('Wl'.includes(c) ? [[at(i), LIGHT[c]]] : []))];
  for (const [from, far] of lights) for (let y = Math.max(0, from.y - far); y <= Math.min(rows - 1, from.y + far); y++) for (let x = Math.max(0, from.x - far); x <= Math.min(cols - 1, from.x + far); x++) {
    const i = y * cols + x, d = gap(from, { x, y }), much = d <= far / 2 ? 2 : d <= far + 0.5 ? 1 : 0;
    if (much > lit[i] && sees(map, from, { x, y })) lit[i] = much;
  }
  // Everybody can feel their way to the next square.
  return Array.from(lit, (on, i) => (eyes.length ? eyes.some((e) => (on || gap(e, at(i)) <= Math.max(1.5, e.see ?? 0)) && sees(map, e, at(i))) : on) ? 1 + on : 0).join('');
}
/** Whether it is too dark for the players to see what stands here. */
export const tooDark = (map, t) => !!map.dark && map.glow?.[t.y * map.cols + t.x] === '0';
/** The squares walked through on the shortest way, last one first. */
export function wayTo(map, from, to) {
  const { cols, rows } = map, far = walk(map, from), out = [];
  for (let at = to; far[at.y * cols + at.x] < Infinity;) {
    const here = at.y * cols + at.x, left = far[here] - stepCost(map, here);
    if (left <= 0) break;
    const back = walk(map, at, SLOW, 0), off = (j) => Math.hypot((j % cols) - from.x, Math.floor(j / cols) - from.y);
    // Of the ways that are as short, the straightest.
    let i = -1;
    for (let y = Math.max(0, at.y - 1); y <= Math.min(rows - 1, at.y + 1); y++) for (let x = Math.max(0, at.x - 1); x <= Math.min(cols - 1, at.x + 1); x++) { const j = y * cols + x; if (back[j] === 5 && far[j] === left && (i < 0 || off(j) < off(i))) i = j; }
    if (i < 0) break;
    out.push((at = { x: i % cols, y: Math.floor(i / cols) }));
  }
  return out;
}
/** The first slow ground on the way from one square to another, or undefined. */
export const slowOn = (map, from, to) => [to, ...wayTo(map, from, to)].reverse().map((c) => map.terrain[c.y * map.cols + c.x]).find((c) => SLOW.includes(c));
/** Where this turn's walking is counted from. If the Game Master put the hero somewhere cut off, counting starts again there. */
export const walkStart = (map, piece, from) => (from && Number.isFinite(walk(map, from)[piece.y * map.cols + piece.x]) ? from : { x: piece.x, y: piece.y });
/** What a hero can do on their turn. about: for the player. dm: what it means for the Game Master. check: the roll it needs. */
export const ACTIONS = {
  attack: { name: 'Attack', plain: 'Attack', dm: 'Let them finish their rolls.' },
  cast: { name: 'Cast a spell', plain: 'Cast a spell', dm: 'Ask which spell, and what it looks like.' },
  dash: { name: 'Dash', plain: 'Run', about: 'Move twice as far this turn.', dm: 'They can move twice as far this turn.' },
  disengage: { name: 'Disengage', plain: 'Slip away', about: 'Baddies cannot hit you as you move away.', dm: 'Monsters cannot hit them for moving away this turn.' },
  dodge: { name: 'Dodge', plain: 'Dodge', about: 'You are harder to hit until your next turn.', dm: 'Attacks against them use two dice and keep the lower, until their next turn.' },
  help: { name: 'Help', plain: 'Help a friend', about: 'A friend rolls two dice and keeps the higher.', dm: 'The friend they help gets advantage on their next roll for it.' },
  hide: { name: 'Hide', plain: 'Hide', about: 'Roll Stealth. You need somewhere to hide.', dm: 'They need something to hide behind, and 15 or more on Stealth.', check: 'skill:stealth' },
  search: { name: 'Search', plain: 'Look around', about: 'Roll Perception to spot something.', dm: 'Tell them what their roll finds.', check: 'skill:perception' },
  use: { name: 'Use something', plain: 'Use something', about: 'Pull a lever, light a torch, or try your own idea. Tell the Game Master.', dm: 'Ask what they do. If it is tricky, ask for a roll.' },
};

export const SKILL_HELP = {
  acrobatics: 'Balancing, flipping and landing on your feet.', 'animal-handling': 'Calming, training and riding animals.', arcana: 'Knowing about magic.', athletics: 'Climbing, jumping and swimming.',
  deception: 'Telling a good fib.', history: 'Knowing about things from long ago.', insight: 'Telling how someone really feels.', intimidation: 'Being scary to get your way.', investigation: 'Searching for clues and solving puzzles.',
  medicine: 'Working out what is wrong with someone.', nature: 'Knowing about plants, animals and weather.', perception: 'Spotting, hearing and smelling things.', performance: 'Singing, dancing and telling stories.',
  persuasion: 'Being kind and convincing.', religion: 'Knowing about gods and holy places.', 'sleight-of-hand': 'Quick fingers, tricks and picking pockets.', stealth: 'Sneaking and hiding.', survival: 'Following tracks and finding food outdoors.',
};
export const CONDITION_HELP = {
  blinded: 'You cannot see. It is hard to hit things, and easy to hit you.', charmed: 'You think someone is your friend. You cannot attack them.', deafened: 'You cannot hear anything.',
  exhaustion: 'You are worn out. You move slower and your d20 rolls are lower.', frightened: 'You are scared. While you can see what scares you, your rolls are worse and you cannot go closer.',
  grappled: 'Something is holding you. You cannot move away.', incapacitated: 'You cannot do anything on your turn except move.', invisible: 'Nobody can see you. You are hard to hit, and it is easier for you to hit.',
  paralyzed: 'You cannot move, speak or do anything. Hits from close up are extra strong.', petrified: 'You have turned to stone.', poisoned: 'You feel sick. Attacks and ability rolls use the lower of two dice.',
  prone: 'You are on the floor. You can crawl, or use half your move to stand up.', restrained: 'You are stuck. You cannot move, and you are easier to hit.', stunned: 'You are dazed. You cannot move or do anything.',
  unconscious: 'You are out cold on the floor. A friend needs to help.',
};
export const CLASS_BLURB = {
  barbarian: 'A wild warrior who gets angry and gets even stronger.', bard: 'A musician whose songs are magic.', cleric: 'A holy helper who heals friends and smites baddies.',
  druid: 'A friend of nature who can turn into animals.', fighter: 'A master of swords, shields and never giving up.', monk: 'A super-fast fighter who needs no weapon.',
  paladin: 'A knight with a promise to keep.', ranger: 'An explorer and archer who can track anything.', rogue: 'A sneaky trickster who opens every lock.',
  sorcerer: 'Born with magic fizzing inside.', warlock: 'Made a deal with something mysterious.', wizard: 'Learned magic from a big book of spells.',
};
export const SPECIES_BLURB = {
  dragonborn: 'Part dragon, with a breath weapon.', dwarf: 'Tough, sturdy and happy underground.', elf: 'Graceful, magical and sharp-eyed.', gnome: 'Small, clever and curious.',
  goliath: 'Huge and strong, with giant ancestors.', halfling: 'Little, brave and very lucky.', human: 'Good at a bit of everything.', orc: 'Powerful and hard to knock down.',
  tiefling: 'Horns, a tail and a spark of dark magic.',
};
export const BACKGROUND_BLURB = {
  acolyte: 'You grew up helping in a temple.', criminal: 'You used to sneak about and break rules.', sage: 'You spent years reading in libraries.', soldier: 'You trained to fight in an army.',
};
