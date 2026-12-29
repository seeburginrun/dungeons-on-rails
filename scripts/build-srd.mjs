// Turns the open SRD 5.2.1 dataset (5e-bits/5e-database) into the two trimmed files the app ships.
// Usage: node scripts/build-srd.mjs [folder of already downloaded 5e-SRD files]
import { readFile, writeFile } from 'node:fs/promises';

const COMMIT = 'a6212beb4b278917c2cff41c2b04c4ef4f3e0d6f';
const local = process.argv[2];
async function load(name) {
  if (local) return JSON.parse(await readFile(`${local}/${name}.json`, 'utf8'));
  const res = await fetch(`https://raw.githubusercontent.com/5e-bits/5e-database/${COMMIT}/src/2024/en/5e-SRD-${name}.json`);
  if (!res.ok) throw new Error(`${name}: HTTP ${res.status}`);
  return res.json();
}
const names = ['Classes', 'Levels', 'Features', 'Species', 'Subspecies', 'Traits', 'Backgrounds', 'Equipment', 'Spells', 'Monsters', 'Skills', 'Conditions', 'Feats', 'Subclasses'];
const db = Object.fromEntries(await Promise.all(names.map(async (n) => [n, await load(n)])));

// The source text keeps the PDF's line-break hyphens ("ex- pended").
const clean = (t) => (Array.isArray(t) ? t.join('\n') : t ?? '').replace(/([a-z])- (?!and |or |to )([a-z])/g, '$1$2').replace(/\n\s+/g, '\n').trim();
const by = (list, fn) => Object.fromEntries(list.map((x) => [x.index, fn(x)]));
const has = (e, cat) => e.equipment_categories.some((c) => c.index === cat);

const weapons = by(db.Equipment.filter((e) => has(e, 'weapons') && e.damage), (e) => ({
  name: e.name, dice: e.damage.damage_dice, type: e.damage.damage_type.name, ranged: has(e, 'ranged-weapons'), simple: has(e, 'simple-weapons'),
  finesse: !!e.properties?.some((p) => p.index === 'finesse'), light: !!e.properties?.some((p) => p.index === 'light'),
}));
const armors = by(db.Equipment.filter((e) => has(e, 'armor') && e.index !== 'shield'), (e) => ({
  name: e.name, base: e.armor_class.base, dex: e.armor_class.dex_bonus, max: e.armor_class.max_bonus || null,
}));

function kit(options) {
  const first = options?.[0]?.from.options.find((o) => o.option_type === 'multiple')?.items ?? [];
  const out = { weapons: [], armor: null, shield: false, gear: [], gold: 0 };
  for (const it of first) {
    if (it.option_type === 'money') out.gold += it.count;
    if (it.option_type !== 'counted_reference') continue;
    const id = it.of.index;
    if (weapons[id]) out.weapons.push(id);
    else if (armors[id]) out.armor = id;
    else if (id === 'shield') out.shield = true;
    if (!armors[id] && id !== 'shield' && !(weapons[id] && it.count === 1)) out.gear.push({ name: it.of.name, qty: it.count });
  }
  return out;
}
const skillIds = (list) => list.filter((p) => p.index.startsWith('skill-')).map((p) => p.index.slice(6));
const feature = by(db.Features, (f) => ({ name: f.name, text: clean(f.description) }));

const srd = {
  skills: by(db.Skills, (s) => ({ name: s.name, ability: s.ability_score.index, text: clean(s.description) })),
  conditions: by(db.Conditions, (c) => ({ name: c.name, text: clean(c.description) })),
  weapons, armors,
  classes: by(db.Classes, (c) => {
    const choice = c.proficiency_choices.find((p) => skillIds(p.from.options?.map((o) => o.item).filter(Boolean) ?? []).length);
    const levels = db.Levels.filter((l) => l.class.index === c.index && !l.subclass).sort((a, b) => a.level - b.level);
    const sub = db.Subclasses.find((s) => s.class.index === c.index);
    return {
      name: c.name, hitDie: c.hit_die, saves: c.saving_throws.map((s) => s.index),
      skills: { choose: choice?.choose ?? 0, from: choice ? skillIds(choice.from.options.map((o) => o.item)) : [] },
      casting: c.spellcasting?.spellcasting_ability.index ?? null,
      // The source gives druids an extra cantrip at two levels and then takes it back. Cantrips never go down.
      levels: levels.map((l, i) => ({
        cantrips: Math.min(...levels.slice(i).map((x) => x.spellcasting?.cantrips_known ?? 0)), prepared: l.spellcasting?.prepared_spells ?? 0,
        slots: Array.from({ length: 9 }, (_, i) => l.spellcasting?.[`spell_slots_level_${i + 1}`] ?? 0),
      })),
      features: [
        ...levels.flatMap((l) => (l.features ?? []).filter((f) => feature[f.index]).map((f) => ({ level: l.level, ...feature[f.index] }))),
        ...(sub?.features ?? []).map((f) => ({ level: f.level, name: f.name, text: clean(f.description) })),
      ],
      subclass: sub?.name ?? null, kit: kit(c.starting_equipment_options),
    };
  }),
  species: by(db.Species, (s) => ({
    name: s.name, speed: s.speed, traits: s.traits.map((t) => t.index),
    kinds: by(db.Subspecies.filter((k) => k.species.index === s.index), (k) => ({ name: k.name, traits: k.traits.map((t) => ({ id: t.index, level: t.level ?? 1 })) })),
  })),
  traits: by(db.Traits, (t) => ({ name: t.name, text: clean(t.description) })),
  feats: by(db.Feats, (f) => ({ name: f.name, text: clean(f.description) })),
  backgrounds: by(db.Backgrounds, (b) => ({
    name: b.name, abilities: b.ability_scores.map((a) => a.index), skills: skillIds(b.proficiencies), feat: b.feat.index, kit: kit(b.equipment_options),
  })),
  spells: by(db.Spells, (s) => {
    const dice = Object.values(s.damage?.damage_at_slot_level ?? {})[0] ?? null;
    return {
      name: s.name, level: s.level, classes: s.classes.map((c) => c.index), time: s.casting_time, range: s.range, duration: s.duration, conc: !!s.concentration,
      attack: !!s.attack_type, dice: /^\d+d\d+/.test(dice) ? dice.replace(/\s/g, '') : null, type: s.damage?.damage_type?.name ?? null,
      save: clean(s.description).match(/(Str|Dex|Con|Int|Wis|Cha)[a-z]+ saving throw/)?.[1].toLowerCase() ?? null,
      text: [clean(s.description), clean(s.higher_level)].filter(Boolean).join('\n'),
    };
  }),
};
const SIZES = { Large: 2, Huge: 3, Gargantuan: 4 };
const monsters = by(db.Monsters, (m) => ({
  name: m.name, size: SIZES[m.size] ?? 1, type: m.type, cr: m.challenge_rating, ac: m.armor_class[0].value, hp: m.hit_points,
  dex: Math.floor((m.dexterity - 10) / 2), speed: Object.entries(m.speed).map(([k, v]) => (k === 'walk' ? v : `${k} ${v}`)).join(', '),
  stats: [m.strength, m.dexterity, m.constitution, m.intelligence, m.wisdom, m.charisma],
  attacks: (m.actions ?? []).flatMap((a) => {
    // Small animals do a flat 1 damage, with no dice to find.
    const flat = /Attack Roll: \+(\d+).*?Hit: (\d+) (\w+) damage/.exec(a.desc);
    if (a.attack_bonus == null || !a.damage?.some((d) => d.damage_dice)) return flat ? [{ name: a.name, bonus: Number(flat[1]), dice: flat[2], type: flat[3] }] : [];
    const extra = /if the attack roll had Advantage/.test(a.desc) ? a.damage.slice(0, 1) : a.damage;
    return [{ name: a.name, bonus: a.attack_bonus, dice: extra.map((d) => d.damage_dice?.replace(/\s/g, '')).filter(Boolean).join('+'), type: a.damage[0].damage_type?.name ?? '' }];
  }),
  notes: ['special_abilities', 'actions', 'bonus_actions', 'reactions', 'legendary_actions'].flatMap((k) => (m[k] ?? []).map((a) => ({ name: a.name, text: clean(a.desc) }))),
}));
await writeFile(new URL('../public/srd.json', import.meta.url), JSON.stringify(srd));
await writeFile(new URL('../monsters.json', import.meta.url), JSON.stringify(monsters));
console.log(`${Object.keys(srd.classes).length} classes, ${Object.keys(srd.spells).length} spells, ${Object.keys(monsters).length} monsters`);
