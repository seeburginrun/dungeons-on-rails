// D&D rules shared by the server and both screens. Pure functions, no imports.
export const ABILITIES = { str: 'Strength', dex: 'Dexterity', con: 'Constitution', int: 'Intelligence', wis: 'Wisdom', cha: 'Charisma' };
export const ABILITY_HELP = { str: 'Lifting, climbing, hitting hard', dex: 'Sneaking, dodging, aiming', con: 'Staying tough and healthy', int: 'Knowing and working things out', wis: 'Noticing things, animals, instincts', cha: 'Charming, bluffing, being bold' };
// The SRD's suggested scores for each class.
export const READY_SCORES = {
  barbarian: [15, 13, 14, 10, 12, 8], bard: [8, 14, 12, 13, 10, 15], cleric: [14, 8, 13, 10, 15, 12], druid: [8, 12, 14, 13, 15, 10],
  fighter: [15, 14, 13, 8, 10, 12], monk: [12, 15, 13, 10, 14, 8], paladin: [15, 10, 13, 8, 12, 14], ranger: [12, 15, 13, 8, 14, 10],
  rogue: [12, 15, 13, 14, 10, 8], sorcerer: [10, 13, 14, 8, 12, 15], warlock: [8, 14, 13, 12, 10, 15], wizard: [8, 12, 13, 15, 14, 10],
};
export const COLOURS = ['red', 'orange', 'yellow', 'green', 'teal', 'blue', 'plum', 'brown'];
export const TERRAIN = { 0: 'Nothing', f: 'Floor', g: 'Grass', d: 'Dirt', w: 'Water', l: 'Lava', '#': 'Wall', D: 'Door', t: 'Tree' };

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
  const tough = srd.species[h.species].traits.includes('dwarven-toughness') ? h.level : 0;
  return Math.max(1, die + con + (h.level - 1) * Math.max(1, die / 2 + 1 + con) + tough + h.hpBonus);
};
export const armorClass = (h, srd) => {
  const dex = mod(h.abilities.dex), a = srd.armors[h.armor];
  let base = 10 + dex;
  if (a) base = a.base + (a.dex ? Math.min(dex, a.max ?? 99) : 0);
  else if (h.class === 'barbarian') base += mod(h.abilities.con);
  else if (h.class === 'monk' && !h.shield) base += mod(h.abilities.wis);
  return base + (h.shield ? 2 : 0) + h.acBonus;
};
export const saveBonus = (h, srd, key) => mod(h.abilities[key]) + (srd.classes[h.class].saves.includes(key) ? prof(h.level) : 0);
export const skillBonus = (h, srd, key) =>
  mod(h.abilities[srd.skills[key].ability]) + prof(h.level) * (h.expertise.includes(key) ? 2 : h.skills.includes(key) ? 1 : 0);
export const spellAbility = (h, srd) => srd.classes[h.class].casting;
export const spellAttack = (h, srd) => prof(h.level) + mod(h.abilities[spellAbility(h, srd)] ?? 10);
export const spellDc = (h, srd) => 8 + spellAttack(h, srd);
export const slots = (h, srd) => srd.classes[h.class].levels[h.level - 1].slots;

export function attacks(h, srd) {
  const out = h.weapons.filter((id) => srd.weapons[id]).map((id) => {
    const w = srd.weapons[id], str = mod(h.abilities.str), dex = mod(h.abilities.dex);
    const nimble = w.finesse || (h.class === 'monk' && w.simple && !w.ranged);
    const m = w.ranged ? dex : nimble ? Math.max(str, dex) : str;
    return { id, name: w.name, bonus: m + prof(h.level), dice: withBonus(w.dice, m), type: w.type };
  });
  if (h.class === 'monk') {
    const m = Math.max(mod(h.abilities.str), mod(h.abilities.dex));
    out.push({ id: 'unarmed', name: 'Punch or kick', bonus: m + prof(h.level), dice: withBonus(`1d${h.level < 5 ? 6 : h.level < 11 ? 8 : h.level < 17 ? 10 : 12}`, m), type: 'Bludgeoning' });
  }
  for (const id of h.spells) {
    const s = srd.spells[id];
    if (!s?.dice || !(s.attack || s.save) || !spellAbility(h, srd)) continue;
    let dice = s.dice;
    if (s.level === 0 && id !== 'eldritch-blast') {
      const [n, sides] = dice.split('d').map(Number);
      dice = `${n * (h.level < 5 ? 1 : h.level < 11 ? 2 : h.level < 17 ? 3 : 4)}d${sides}`;
    }
    out.push({ id, name: s.name, spell: true, dice, type: s.type, ...(s.attack ? { bonus: spellAttack(h, srd) } : { save: s.save, dc: spellDc(h, srd) }) });
  }
  return out;
}
const withBonus = (dice, m) => (m ? `${dice}${m > 0 ? '+' : ''}${m}` : dice);

/** "1d8+3+2d6" becomes { dice: [[1,8],[2,6]], bonus: 3 }. Returns null when it is not a dice expression. */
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
export const feet = (a, b) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y)) * 5;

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
