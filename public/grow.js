// Growing into the full game: going up a level, each class's special moves, and the real rule behind a press. Pure functions, shared by the server and the screens.
import * as R from './rules.js';

/** What a hero has done so far. Help gets shorter as these go up, and the rules get longer. */
export const count = (h, what) => { h.done = { ...h.done, [what]: (h.done?.[what] ?? 0) + 1 }; };
/** They have done this enough times that they do not need it explained. */
export const knows = (h, what) => (h.done?.[what] ?? 0) >= 5;
/** Ready to try it all on paper. */
export const seasoned = (h) => (h.done?.turn ?? 0) >= 8 && (h.done?.check ?? 0) >= 5 && !!h.badges?.includes('story');

// How many skills a hero is an expert in from each of these.
const EXPERT = { Expertise: 2, 'Deft Explorer': 1, Scholar: 1 }, SCHOLAR = ['arcana', 'history', 'investigation', 'medicine', 'nature', 'religion'];
export const STYLES = {
  defense: ['Defence', 'You are harder to hit. Adds 1 to your armour while you wear some.'], archery: ['Archery', 'You hit more often with bows and other things that shoot. Adds 2 to the roll.'],
  'great-weapon-fighting': ['Big weapons', 'When you roll damage with a two-handed weapon, count each 1 or 2 as a 3. You do this one yourself.'],
  'two-weapon-fighting': ['Two weapons', 'Your second weapon hits as hard as your first. You do this one yourself.'],
};
/** Feats in plain words: what each one gives. The rest of what a feat does, apart from points, skills, spells and going first, the player does themselves. */
export const FEATS = {
  'ability-score-improvement': ['Get better at what you do', 'Add 2 points to your abilities. The easy choice, and a good one.'],
  alert: ['Alert', 'You go sooner in a fight. You can also swap your place in the order with a friend.'],
  'savage-attacker': ['Savage Attacker', 'Once a turn, when you hit with a weapon, roll the damage twice and keep the better one.'],
  skilled: ['Skilled', 'Pick 3 new skills to be trained in.'],
  'magic-initiate': ['Magic Initiate', 'Learn 2 cantrips and a level 1 spell. You can cast that spell once a day for free.'],
  grappler: ['Grappler', 'When you punch something you can grab it too, and then you hit it more easily. You also get 1 point of Strength or Dexterity.'],
  'boon-of-combat-prowess': ['Boon of Combat Prowess', 'Once a turn, when you miss, say that you hit. You also get 1 ability point.'],
  'boon-of-dimensional-travel': ['Boon of Dimensional Travel', 'After you attack or cast a spell, vanish and appear up to 30 feet away. You also get 1 ability point.'],
  'boon-of-fate': ['Boon of Fate', 'When anyone near you rolls a d20, roll 2d4 and add it or take it away. You get it back after any rest. You also get 1 ability point.'],
  'boon-of-irresistible-offense': ['Boon of Irresistible Offense', 'Nothing can shrug off your weapon hits, and a 20 hits even harder. You also get 1 ability point.'],
  'boon-of-spell-recall': ['Boon of Spell Recall', 'When you cast a spell of level 1 to 4, roll a d4. If it matches the slot, you keep the slot. You also get 1 ability point.'],
  'boon-of-the-night-spirit': ['Boon of the Night Spirit', 'In the dark you can turn invisible, and most things hurt you half as much. You also get 1 ability point.'],
  'boon-of-truesight': ['Boon of Truesight', 'See through the dark, tricks and disguises, up to 60 feet away. You also get 1 ability point.'],
  ...STYLES,
};
/** The feats to show: the one from their background, then the ones they picked. Ways to fight are listed on their own. */
export const featsOf = (h, srd) => [...new Set([srd.backgrounds[h.background].feat, ...(h.feats ?? [])])].filter((k) => srd.feats[k] && !STYLES[k]).map((k) => ({ name: srd.feats[k].name, short: FEATS[k][1], text: srd.feats[k].text }));
const isBoon = (k) => k.startsWith('boon-'), POINTS = 'ability-score-improvement', INITIATE = ['cleric', 'druid', 'wizard'];
/** The feats this hero could take at a level that gives one. */
function featsFor(h, srd, level, features) {
  const cls = srd.classes[h.class], has = (k) => R.hasFeat(h, srd, k), low = Object.values(h.abilities).some((v) => v < 20);
  const usual = [...(low ? [POINTS] : []), ...['alert', 'savage-attacker'].filter((k) => !has(k)), ...(Object.keys(srd.skills).filter((k) => !h.skills.includes(k)).length >= 3 ? ['skilled'] : []), ...(h.initiate ? [] : ['magic-initiate']),
    ...(!has('grappler') && Math.max(h.abilities.str, h.abilities.dex) >= 13 ? ['grappler'] : []), ...(features.some((f) => /Fighting Style$/.test(f.name)) ? Object.keys(STYLES).filter((k) => !h.styles?.includes(k)) : [])];
  return level < 19 ? usual : [...Object.keys(srd.feats).filter((k) => isBoon(k) && !has(k) && (k !== 'boon-of-spell-recall' || cls.casting)), ...usual];
}
/** Everything the next level brings, and how many of each thing there is to choose. Some of it depends on the feat they pick, and on whose magic they learn. */
export function levelGains(h, srd, picks = {}) {
  const cls = srd.classes[h.class], level = h.level + 1, now = cls.levels[level - 1], after = { ...h, level }, has = cls.features.filter((f) => f.level <= level), gift = h.initiate?.spells ?? [];
  const top = now.slots.findLastIndex((n) => n > 0) + 1, spells = Object.entries(srd.spells).filter(([k, s]) => s.classes.includes(h.class) && s.level <= top && !h.spells.includes(k)).map(([k]) => k);
  const isCantrip = (k) => srd.spells[k]?.level === 0, cantrips = spells.filter(isCantrip), bigger = spells.filter((k) => !isCantrip(k)), mine = h.spells.filter((k) => srd.spells[k] && !gift.includes(k)), known = mine.filter(isCantrip).length;
  const skills = h.skills.filter((k) => !h.expertise.includes(k) && (h.class !== 'wizard' || SCHOLAR.includes(k))), styles = Object.keys(STYLES).filter((k) => !h.styles?.includes(k));
  const owed = (n, from) => Math.max(0, Math.min(n, from.length)), points = has.some((f) => f.level === level && f.name === 'Ability Score Improvement'), epic = has.some((f) => f.level === level && f.name === 'Epic Boon');
  const feats = points || epic ? featsFor(h, srd, level, has) : [], feat = picks.feat?.[0] ?? (points && feats.includes(POINTS) ? POINTS : null), most = feat && isBoon(feat) ? 30 : 20;
  const boost = (feat === 'grappler' ? ['str', 'dex'] : Object.keys(R.ABILITIES)).filter((k) => h.abilities[k] < most), room = boost.reduce((n, k) => n + most - h.abilities[k], 0);
  const list = picks.list?.[0], magic = (l) => Object.entries(srd.spells).filter(([k, s]) => s.level === l && s.classes.includes(list) && !s.from && !h.spells.includes(k)).map(([k]) => k);
  return {
    level, top, most, feat, hp: R.maxHp(after, srd) - R.maxHp(h, srd), subclass: level === 3 ? cls.subclass : null, hits: R.heroHits(after, srd) > R.heroHits(h, srd) ? R.heroHits(after, srd) : 0,
    // The choices below have their own questions, so they are not listed twice.
    features: cls.features.filter((f) => f.level === level && !/Subclass$|^Ability Score Improvement$|^Epic Boon$|^Expertise$|^Scholar$|Fighting Style$/.test(f.name)),
    slots: now.slots.map((n, i) => n - R.slots(h, srd)[i]),
    from: { feat: feats, boost, skills: Object.keys(srd.skills).filter((k) => !h.skills.includes(k)), list: INITIATE, minor: magic(0), first: magic(1), expertise: skills, styles: styles.filter((k) => k !== feat), cantrips, spells: bigger },
    need: {
      feat: feats.length ? 1 : 0, boost: Math.min(room, feat === POINTS ? 2 : feat === 'grappler' || (feat && isBoon(feat)) ? 1 : 0), skills: feat === 'skilled' ? 3 : 0, ...(feat === 'magic-initiate' ? { list: 1, minor: 2, first: 1 } : { list: 0, minor: 0, first: 0 }),
      expertise: owed(has.reduce((n, f) => n + (EXPERT[f.name] ?? 0), 0) - h.expertise.length, skills), styles: owed(has.filter((f) => /Fighting Style$/.test(f.name)).length - (h.styles ?? []).filter((k) => !h.feats?.includes(k)).length, styles.filter((k) => k !== feat)),
      cantrips: owed(now.cantrips - known, cantrips), spells: owed(now.prepared - (mine.length - known), bigger),
    },
  };
}
export const LEVEL_WORDS = { feat: 'feat', boost: 'ability points', skills: 'new skills', list: 'kind of magic', minor: 'cantrips for Magic Initiate', first: 'spell for Magic Initiate', expertise: 'skills to be an expert in', styles: 'way to fight', cantrips: 'cantrips', spells: 'spells' };
const ONE_WORD = { boost: 'ability point', skills: 'new skill', minor: 'cantrip for Magic Initiate', expertise: 'skill to be an expert in', cantrips: 'cantrip', spells: 'spell' };
export const NO_PICKS = Object.fromEntries(Object.keys(LEVEL_WORDS).map((k) => [k, []]));
/** What is wrong with these choices, or null. picks: { feat: ['skilled'], skills: [...], ... }, with the same keys as LEVEL_WORDS. No feat means ability points. */
export function levelProblem(h, srd, picks) {
  if (Object.keys(NO_PICKS).some((k) => picks?.[k] != null && !Array.isArray(picks[k]))) return 'You cannot pick that one.';
  const { need, from, feat, most } = levelGains(h, srd, picks), all = { ...NO_PICKS, ...picks, feat: feat ? [feat] : [] };
  for (const [k, n] of Object.entries(need)) {
    const list = all[k];
    if (list.length !== n) return `Pick ${n} ${(n === 1 && ONE_WORD[k]) || LEVEL_WORDS[k]}. You have ${list.length}.`;
    if (!list.every((x) => from[k].includes(x)) || (k !== 'boost' && new Set(list).size !== list.length)) return 'You cannot pick that one.';
  }
  const magic = [...all.minor, ...all.first, ...all.cantrips, ...all.spells];
  if (new Set(magic).size !== magic.length) return 'You picked the same spell twice. Swap one of them.';
  return Object.keys(R.ABILITIES).some((k) => all.boost.includes(k) && h.abilities[k] + all.boost.filter((x) => x === k).length > most) ? `An ability stops at ${most}. Put the other point somewhere else.` : null;
}
/** Good choices for this hero, for anyone who does not want to pick. feat: one they picked already. */
export function readyPicks(h, srd, feat) {
  const first = levelGains(h, srd).from.feat, caster = srd.classes[h.class].casting, liked = first.includes(POINTS) && h.level < 18 ? POINTS : first.find((k) => k === (['paladin', 'ranger'].includes(h.class) || !caster ? 'boon-of-combat-prowess' : 'boon-of-fate')) ?? first[0];
  const chosen = feat ?? liked, by = ['int', 'wis', 'cha'].sort((a, b) => h.abilities[b] - h.abilities[a])[0], list = INITIATE.includes(h.class) ? h.class : by === 'int' ? 'wizard' : 'cleric';
  const { need, from, most } = levelGains(h, srd, { feat: chosen ? [chosen] : [], list: [list] }), keys = Object.keys(R.ABILITIES), best = [...from.boost].sort((a, b) => R.READY_SCORES[h.class][keys.indexOf(b)] - R.READY_SCORES[h.class][keys.indexOf(a)]);
  // Both points go into what the class needs most, until that is full.
  const boost = [], now = { ...h.abilities };
  while (boost.length < need.boost) { const k = best.find((x) => now[x] < most); boost.push(k); now[k]++; }
  const cures = new Set(R.heals({ ...h, level: h.level + 1, spells: [...from.spells, ...from.first], initiate: null, slotsUsed: Array(9).fill(0) }, srd).map((x) => x.id)), worth = (k) => (srd.spells[k].from ? -100 : 0) + srd.spells[k].level * 10 + (srd.spells[k].dice && (srd.spells[k].attack || srd.spells[k].save) ? 6 : 0) + (cures.has(k) ? 7 : 0);
  const top = (options, n) => [...options].sort((a, b) => worth(b) - worth(a) || srd.spells[a].name.localeCompare(srd.spells[b].name)).slice(0, n), bow = h.weapons.some((k) => srd.weapons[k]?.ranged) && h.abilities.dex > h.abilities.str, skilled = (options, n) => [...options].sort((a, b) => R.skillBonus(h, srd, b) - R.skillBonus(h, srd, a)).slice(0, n);
  const minor = top(from.minor, need.minor), gift = [...minor, ...top(from.first, need.first)], rest = (options) => options.filter((k) => !gift.includes(k));
  return {
    feat: need.feat ? [chosen] : [], boost, skills: skilled(from.skills, need.skills), list: need.list ? [list] : [], minor, first: gift.slice(minor.length), expertise: skilled(from.expertise, need.expertise),
    styles: [...from.styles].sort((a, b) => (b === 'archery') * bow - (a === 'archery') * bow).slice(0, need.styles), cantrips: top(rest(from.cantrips), need.cantrips), spells: top(rest(from.spells), need.spells),
  };
}
/** The hero after going up a level with these choices. */
export function levelled(h, some, srd) {
  const picks = { ...NO_PICKS, ...some }, { feat } = levelGains(h, srd, picks), gift = [...picks.minor, ...picks.first], abilities = Object.fromEntries(Object.entries(h.abilities).map(([k, v]) => [k, v + picks.boost.filter((x) => x === k).length]));
  return {
    level: h.level + 1, abilities, skills: [...h.skills, ...picks.skills], expertise: [...h.expertise, ...picks.expertise], spells: [...h.spells, ...picks.cantrips, ...picks.spells, ...gift],
    // A way to fight can be a feat too. It goes in both lists, so it does not use up the one their class gives.
    styles: [...(h.styles ?? []), ...picks.styles, ...(STYLES[feat] ? [feat] : [])], ...(feat && feat !== POINTS && { feats: [...new Set([...(h.feats ?? []), feat])] }),
    ...(feat === 'magic-initiate' && { initiate: { by: ['int', 'wis', 'cha'].sort((a, b) => abilities[b] - abilities[a])[0], spells: gift } }),
  };
}

const step = (level, ...at) => at.reduce((n, [from, to]) => (level >= from ? to : n), 0);
// level: when the class gets it. most: uses before a long rest. short: how many come back on a short rest. bonus: it is the bonus action, one each turn. turn: only on their turn in a fight.
// applied: the app does the work. Without it, the player does what `say` tells them.
const POWERS = {
  barbarian: [{ id: 'rage', name: 'Rage', level: 1, bonus: true, turn: true, applied: true, short: 1, most: (h) => step(h.level, [1, 2], [3, 3], [6, 4], [12, 5], [17, 6]), say: (h) => `Get angry! Until the fight ends, your Strength hits do ${R.rageBonus(h.level)} more damage, and swords, clubs and teeth only hurt you half as much.` }],
  bard: [{ id: 'bardic-inspiration', name: 'Bardic Inspiration', level: 1, bonus: true, short: (h) => (h.level >= 5 ? 99 : 0), most: (h) => Math.max(1, R.mod(h.abilities.cha)), say: (h) => `Sing or shout for a friend. The next time they fail a roll, they can add a d${step(h.level, [1, 6], [5, 8], [10, 10], [15, 12])} to it.` }],
  cleric: [{ id: 'channel-divinity', name: 'Channel Divinity', level: 2, short: 1, action: true, most: (h) => step(h.level, [2, 2], [6, 3], [18, 4]), say: (h) => `Divine Spark: point at someone within 30 feet and roll ${step(h.level, [2, 1], [7, 2], [13, 3], [18, 4])}d8 ${R.signed(R.mod(h.abilities.wis))}. A friend gets that much HP back, or a monster has to resist it.` }],
  druid: [{ id: 'wild-shape', name: 'Wild Shape', level: 2, bonus: true, short: 1, most: (h) => step(h.level, [2, 2], [6, 3], [17, 4]), say: () => 'Turn into an animal. Ask the Dungeon Master which ones you know. A rat can go where a hero cannot.' }],
  fighter: [{ id: 'action-surge', name: 'Action Surge', level: 2, turn: true, applied: true, after: true, short: 99, most: (h) => step(h.level, [2, 1], [17, 2]), say: () => 'Do one more thing this turn. You could attack again.' }],
  monk: [
    { id: 'flurry', name: 'Flurry of Blows', level: 2, bonus: true, turn: true, applied: true, punches: 2, short: 99, most: (h) => h.level, say: () => 'Punch or kick two more times this turn. Costs 1 focus point.' },
    { id: 'martial-arts', name: 'Martial Arts', level: 1, bonus: true, turn: true, applied: true, punches: 1, say: () => 'Punch or kick one more time this turn, for free.' },
  ],
  paladin: [{ id: 'smite', name: 'Divine Smite', level: 2, bonus: true, turn: true, after: true, most: () => 1, say: () => 'Did you just hit with your weapon? Light bursts out: roll 2d8 more damage. The first one each day is free.' }],
  ranger: [{ id: 'hunters-mark', name: 'Hunter’s Mark', level: 1, bonus: true, turn: true, applied: true, most: (h) => step(h.level, [1, 2], [5, 3], [9, 4], [13, 5], [17, 6]), say: () => 'Pick your prey. The next monster you attack is marked, and each hit on it does 1d6 more until the fight ends.' }],
  rogue: [{ id: 'cunning-action', name: 'Cunning Action', level: 2, bonus: true, turn: true, say: () => 'Hide, or slip away without being hit, and still do your one thing. Tell the Dungeon Master which.' }],
  sorcerer: [{ id: 'innate-sorcery', name: 'Innate Sorcery', level: 1, bonus: true, turn: true, most: () => 2, say: () => 'Magic pours out of you until the fight ends. Roll two dice for spell attacks and keep the higher.' }],
  wizard: [{ id: 'arcane-recovery', name: 'Arcane Recovery', level: 1, rest: true, applied: true, most: () => 1, say: () => 'Read your spell book while the others rest, and get some spell slots back. Once a day.' }],
  warlock: [],
};
/** This hero's special moves, and how many uses each has left. No left means as often as they like. */
export const powers = (h) => POWERS[h.class].filter((p) => p.level <= h.level).map((p) => ({ ...p, say: p.say(h), short: typeof p.short === 'function' ? p.short(h) : p.short ?? 0, ...(p.most && { most: p.most(h), left: p.most(h) - (h.used?.[p.id] ?? 0) }) }));
export const sneakDice = (h) => Math.ceil(h.level / 2);
/** Why a rogue's hit on this piece would be a Sneak Attack, or null. pieces: everyone on that map. down: whether a hero is out cold. */
export function sneaks(h, atk, adv, target, pieces, down) {
  if (h.class !== 'rogue' || !atk.sneaky || adv === 'disadvantage') return null;
  if (adv === 'advantage') return { why: 'You had advantage.' };
  const friend = target && pieces.find((t) => t.heroId && t.heroId !== h.id && !down(t.heroId) && R.feet(t, target) <= 5);
  return friend ? { friend, why: 'A friend is right next to it.' } : null;
}
/** The special move to think about now, on this hero's turn: { name, text, power? }. Null when there is none. */
export function special(h, srd, game, piece) {
  const e = game.encounter, list = powers(h), can = (p) => !p.rest && p.left !== 0 && !(p.bonus && e.bonus) && !(p.action && e.did) && !(p.id === 'rage' && (h.raging || heavy(h, srd))) && !(p.id === 'hunters-mark' && h.mark) && (!p.after || (p.id === 'smite' ? e.did === 'attack' : e.did)) && (!p.punches || e.did === 'attack');
  if (h.class === 'rogue' && !e.did) {
    const atk = R.ranked(h, srd).find((a) => a.sneaky), pieces = Object.values(game.map.tokens), foe = atk && pieces.filter((t) => !t.heroId && t.status !== 'Down' && !(t.hp <= 0) && !t.hidden).map((t) => ({ t, s: sneaks(h, atk, 'normal', t, pieces, (id) => game.heroes[id]?.hp <= 0) })).find((x) => x.s);
    if (atk) return { name: 'Sneak Attack', text: foe ? `${game.heroes[foe.s.friend.heroId].name} is next to the ${foe.t.name}. Hit it with your ${atk.name.toLowerCase()} and you roll ${sneakDice(h)}d6 more damage.` : `Attack a monster that has one of your friends next to it, and you roll ${sneakDice(h)}d6 more damage. Is there one you can both reach?` };
  }
  const power = list.find(can);
  if (power) return { name: power.name, text: power.say, power };
  return h.class === 'warlock' && !e.did && R.slots(h, srd).some((n, i) => n > h.slotsUsed[i]) ? { name: 'Pact Magic', text: 'Your magic comes back after a short rest, not only when you sleep. So do not save it: use it.' } : null;
}
export const heavy = (h, srd) => !!srd.armors[h.armor] && !srd.armors[h.armor].dex;

/** Where the number on a roll comes from. what: { check: 'skill:perception' } or { attack }. */
export function workings(h, srd, { check, attack }) {
  const prof = R.prof(h.level), ability = (k) => [R.ABILITIES[k], R.mod(h.abilities[k])];
  if (attack) {
    const by = ability(attack.by), extra = attack.save ? 0 : attack.bonus - by[1] - prof;
    return { name: attack.name, attack: true, save: attack.save, total: attack.save ? attack.dc : attack.bonus, parts: [...(attack.save ? [['every spell', 8]] : []), by, ['your training', prof], ...(extra ? [['your fighting style', extra]] : [])] };
  }
  const [kind, k] = String(check).split(':'), good = (n) => (n ? [[n > 1 ? 'being an expert' : 'being trained', prof * n]] : []);
  if (check === 'initiative') return { name: 'initiative', of: 'Dexterity', total: R.initiative(h, srd), parts: [ability('dex'), ...(R.hasFeat(h, srd, 'alert') ? [['being Alert', prof]] : [])] };
  if (kind === 'skill') return { name: srd.skills[k].name, of: R.ABILITIES[srd.skills[k].ability], total: R.skillBonus(h, srd, k), parts: [ability(srd.skills[k].ability), ...good(h.expertise.includes(k) ? 2 : h.skills.includes(k) ? 1 : 0)] };
  if (kind === 'save') return { name: `a ${R.ABILITIES[k]} save`, total: R.saveBonus(h, srd, k), parts: [ability(k), ...good(srd.classes[h.class].saves.includes(k) ? 1 : 0)] };
  if (kind === 'ability') return { name: R.ABILITIES[k], total: ability(k)[1], parts: [ability(k)] };
  return null;
}
/** The rule behind a press, in one or two short sentences. It says a little more as they play more. Adults asked for nothing extra, so they get it for the first few rolls only. */
export function ruleText(h, srd, what) {
  const n = h.done?.[what.attack ? 'attack' : 'check'] ?? 0, w = (R.PLAY[h.play]?.help || n < 3) && workings(h, srd, what);
  if (!w) return null;
  const d20 = `d20 ${w.total < 0 ? '−' : '+'} ${Math.abs(w.total)}`, from = w.parts.map(([name, x]) => `${R.signed(x)} from ${name}`).join(', ').replace(/^\+8 from every spell/, '8 to start with').replace(/, ([^,]*)$/, ' and $1');
  if (w.save) return n < 3 ? null : `They need ${w.total} or more on a ${R.ABILITIES[w.save]} save. That is your spell save DC${n < 10 ? '.' : `: ${from}.`}`;
  if (n < 3) return w.total ? `Roll a d20 and ${w.total < 0 ? 'take away' : 'add'} ${Math.abs(w.total)}.` : 'Roll a d20. You have nothing to add.';
  const short = w.attack ? `This is an attack roll: ${d20}. To hit, you need their Armour Class or more.` : `This uses ${w.name}: ${d20}.`;
  return n < 10 ? short : `${w.attack ? `Attack roll: ${d20}` : `This uses ${w.name}${w.of ? `, which comes from ${w.of}` : ''}: ${d20}`}. You get ${from}.`;
}
