// Sound effects, made live in the browser like the music. `soundsFor` decides what to play by comparing the game before and after a change, and `momentsFor` finds the big moments the same way.
import { band, effectsBus } from './music.js';
import { HERO_BADGES, heroBadges } from './badges.js';
import { feet, fightWon, storyWords, wayTo } from './rules.js';

const rnd = (a, b) => a + Math.random() * (b - a), times = (n, fn) => { for (let i = 0; i < n; i++) fn(i); };
/** How long the dice tumble on screen, in seconds. What a roll did must not be heard before the dice land. */
export const TUMBLE = 1.15;

// Each one plays from time t. k is the band from music.js. Notes are MIDI numbers.
const ELEMENTS = {
  Fire(k, t) { k.gust(t, 300, 2200, 0.7, 1.1); times(9, (i) => k.crackle(t + 0.15 + i * 0.08, rnd(0.1, 0.3))); },
  Cold(k, t) { [96, 91, 98, 103].forEach((m, i) => k.bell(t + i * 0.07, m, 0.09)); k.gust(t, 6000, 3000, 0.6, 0.12); },
  Lightning(k, t) { times(12, () => k.crackle(t + rnd(0, 0.35), rnd(0.2, 0.5))); k.slide(t, 'sawtooth', 1800, 90, 0.3, 0.12); k.drum(t + 0.3, 0.6, 70); },
  Thunder(k, t) { k.drum(t, 0.9, 80); k.gust(t, 500, 70, 1.3, 0.9); },
  Acid(k, t) { times(8, (i) => k.slide(t + i * 0.07, 'sine', rnd(250, 500), rnd(700, 1100), 0.07, 0.14)); k.gust(t, 5000, 7000, 0.7, 0.1); },
  Poison(k, t) { times(7, (i) => k.slide(t + i * 0.1, 'sine', rnd(120, 220), rnd(300, 480), 0.1, 0.2)); },
  Necrotic(k, t) { for (const m of [45, 46, 51]) k.slide(t, 'sawtooth', 440 * 2 ** ((m - 57) / 12), 60, 1, 0.07); k.gust(t, 900, 120, 1, 0.25); },
  Radiant(k, t) { [72, 76, 79, 84].forEach((m, i) => k.bell(t + i * 0.08, m, 0.11)); k.gust(t, 2500, 7000, 0.6, 0.08); },
  Force(k, t) { k.slide(t, 'triangle', 160, 720, 0.22, 0.3); k.drum(t + 0.22, 0.6, 110); },
  Psychic(k, t) { times(4, (i) => { k.slide(t + i * 0.13, 'sine', 620, 410, 0.18, 0.13); k.slide(t + i * 0.13, 'sine', 655, 380, 0.18, 0.13); }); },
};
export const SOUNDS = {
  ...ELEMENTS,
  // Weapons landing.
  Slashing(k, t) { k.gust(t, 1200, 5000, 0.12, 0.4); for (const m of [93, 98.4, 104.2]) k.bell(t + 0.08, m, 0.07); k.drum(t + 0.08, 0.35, 150); },
  Piercing(k, t) { k.gust(t, 3000, 900, 0.09, 0.4); k.drum(t + 0.06, 0.6, 170); k.tick(t + 0.06, 0.2); },
  Bludgeoning(k, t) { k.drum(t, 0.95, 85); k.gust(t, 700, 150, 0.16, 0.6); },
  // Attacks setting off.
  swing(k, t) { k.gust(t, 500, 2600, 0.24, 1.1); },
  shot(k, t) { k.pluck(t, 41, 0.8); k.gust(t + 0.04, 1800, 4200, 0.25, 0.25); },
  zap(k, t) { k.slide(t, 'sawtooth', 2100, 180, 0.22, 0.26); k.slide(t, 'square', 1400, 120, 0.2, 0.08); },
  growl(k, t) { times(9, (i) => k.slide(t + i * 0.05, 'sawtooth', 105 - i * 4, 62, 0.06, 0.2)); k.gust(t, 700, 250, 0.45, 0.3); },
  cast(k, t) { [67, 71, 74, 78, 83].forEach((m, i) => k.bell(t + i * 0.05, m, 0.06)); k.gust(t, 900, 4500, 0.5, 0.14); },
  // Somebody points at the map, a trap goes off, and a spell runs out.
  point(k, t) { k.bell(t, 88, 0.12); k.bell(t + 0.12, 93, 0.1); },
  trap(k, t) { k.tick(t, 0.5); k.drum(t + 0.05, 0.7, 120); k.gust(t + 0.05, 3000, 600, 0.2, 0.5); },
  fade(k, t) { [78, 74, 69].forEach((m, i) => k.bell(t + i * 0.12, m, 0.05)); },
  miss(k, t) { k.gust(t, 2200, 500, 0.3, 0.7); k.slide(t + 0.2, 'sine', 330, 210, 0.2, 0.08); },
  crit(k, t) { [62, 69, 74].forEach((m, i) => k.brass(t + i * 0.1, i < 2 ? 0.12 : 0.6, m, 0.13)); k.drum(t, 0.6); },
  // Spells with no damage.
  heal(k, t) { [60, 64, 67, 72, 76].forEach((m, i) => k.pluck(t + i * 0.09, m, 0.35)); k.flute(t + 0.45, 0.6, 84, 0.07); },
  shield(k, t) { k.bell(t, 55, 0.2); k.bell(t + 0.05, 62, 0.14); k.gust(t, 400, 3200, 0.5, 0.14); },
  wind(k, t) { k.gust(t, 300, 1600, 0.8, 0.5); k.gust(t + 0.5, 1500, 400, 0.8, 0.35); },
  water(k, t) { k.gust(t, 1400, 300, 0.8, 0.45); times(3, (i) => k.drip(t + 0.2 + i * 0.16, 0.12)); },
  nature(k, t) { times(3, (i) => k.bird(t + i * 0.25, 0.07)); k.gust(t, 2500, 3500, 0.7, 0.1); k.pluck(t, 57, 0.4); k.pluck(t + 0.12, 64, 0.4); },
  light(k, t) { [79, 86, 91].forEach((m, i) => k.bell(t + i * 0.12, m, 0.12)); },
  trick(k, t) { [72, 78, 75, 81, 77].forEach((m, i) => k.flute(t + i * 0.09, 0.08, m, 0.12)); k.gust(t + 0.45, 5000, 800, 0.35, 0.15); },
  mind(k, t) { [76, 72, 69, 65].forEach((m, i) => k.bell(t + i * 0.18, m, 0.1)); },
  portal(k, t) { k.slide(t, 'sine', 110, 900, 0.55, 0.25); k.gust(t, 200, 5000, 0.55, 0.3); k.drum(t + 0.56, 0.6, 120); },
  // Everything else.
  dice(k, t, n = 1) { times(Math.min(n, 5), (d) => [0, 0.09, 0.2, 0.33, 0.5, 0.72, 0.8, 1].forEach((at, i) => k.clack(t + at + d * 0.03 + rnd(0, 0.03), 0.95 - i * 0.08))); },
  steps(k, t, n = 1) { times(Math.min(n, 8), (i) => { k.drum(t + i * 0.17, i % 2 ? 0.28 : 0.36, i % 2 ? 125 : 105); k.gust(t + i * 0.17, 1100, 500, 0.08, 0.5); }); },
  good(k, t) { k.bell(t, 72, 0.14); k.bell(t + 0.12, 79, 0.16); },
  bad(k, t) { k.pluck(t, 55, 0.5); k.pluck(t + 0.17, 51, 0.5); },
  hurt(k, t) { k.drum(t, 0.7, 100); k.slide(t + 0.03, 'triangle', 300, 150, 0.22, 0.22); },
  down(k, t) { [57, 53, 50].forEach((m, i) => k.bell(t + i * 0.28, m, 0.16)); k.drum(t, 0.8, 60); },
  fall(k, t) { k.slide(t, 'sawtooth', 320, 70, 0.4, 0.1); k.drum(t + 0.38, 0.95, 70); k.gust(t + 0.38, 600, 120, 0.3, 0.45); },
  door(k, t) { times(11, (i) => k.slide(t + i * 0.055 + rnd(0, 0.02), 'sawtooth', 190 + i * 14 + rnd(-20, 20), 150 + i * 14, 0.05, 0.09)); k.drum(t + 0.72, 0.8, 75); },
  knock(k, t) { times(3, (i) => { k.drum(t + i * 0.2, 0.8, 190); k.clack(t + i * 0.2, 0.15); }); },
  chest(k, t) { times(5, (i) => k.slide(t + i * 0.06, 'sawtooth', 260 + i * 22, 230 + i * 22, 0.05, 0.07)); [84, 88, 91, 96].forEach((m, i) => k.bell(t + 0.35 + i * 0.07, m, 0.08)); },
  coins(k, t) { times(6, (i) => k.bell(t + i * 0.06 + rnd(0, 0.03), rnd(95, 104), 0.07)); },
  horn(k, t) { k.brass(t, 0.25, 50, 0.2); k.brass(t + 0.3, 0.9, 57, 0.2); k.drum(t, 0.8, 70); k.drum(t + 0.3, 0.9, 70); },
  cheer(k, t) { times(5, (i) => k.clack(t + i * 0.09 + rnd(0, 0.03), 0.5)); [79, 83, 86].forEach((m, i) => k.pluck(t + i * 0.07, m, 0.3)); },
  turn(k, t) { k.bell(t, 76, 0.16); k.bell(t + 0.16, 83, 0.18); },
  levelup(k, t) { [60, 64, 67, 72].forEach((m, i) => k.brass(t + i * 0.13, i < 3 ? 0.13 : 0.9, m, 0.13)); [84, 88, 91, 96].forEach((m, i) => k.bell(t + 0.55 + i * 0.09, m, 0.1)); },
};

const MAGIC = [[/shield|armor|ward|protect|sanctuary|resist|barkskin|globe|stoneskin|circle/, 'shield'], [/teleport|dimension|gate|portal|misty|blink|plane|door|passage|knock|summon|conjure|find-/, 'portal'], [/heal|cure|restoration|revivify|resurrect|raise|regenerat|aid|spare|bless|heroism|life/, 'heal'],
  [/wind|gust|fly|feather|levitat|fog|cloud|storm|weather|air|jump|haste|speed/, 'wind'], [/water|rain|tsunami|ice|sleet/, 'water'], [/animal|beast|druid|plant|tree|entangle|spike|berry|nature|vine|goodberry|polymorph|shape/, 'nature'],
  [/illusi|image|invisib|disguise|silence|mislead|trick|prestidig|thaumat|minor|seeming|mirror|hideous|laughter|pass-without/, 'trick'], [/charm|sleep|command|fear|friend|suggest|dominat|mind|hold|confus|detect|thought|hex|tongue|calm|dream|guidance/, 'mind'], [/light|sun|dawn|daylight|flame|faerie|moon/, 'light']];
/** The sound of a spell: its damage if it does any, or what its name is about. `id` keeps its rule-book name in every world. */
export const spellSound = (id, spell) => (Object.hasOwn(ELEMENTS, spell?.type ?? '') ? spell.type : MAGIC.find(([words]) => words.test(id))?.[1] ?? 'cast');
const swingSound = (r) => (Object.hasOwn(ELEMENTS, r.damageType) ? 'cast' : /laser|blast|pistol|rifle|gun|musket|zap/i.test(r.label) ? 'zap' : /bow|sling|dart|javelin|arrow|spit/i.test(r.label) ? 'shot' : /bite|claw|sting|tail|gore|beak|slam|hoo[fv]|talon|ram/i.test(r.label) ? 'growl' : 'swing');

const isClear = (map, x, y) => !map.fogOn || map.fog[y * map.cols + x] === '1', mapOf = (g) => g.map ?? g.maps?.[g.activeMap], isDown = (t) => (t.hp == null ? t.status === 'Down' : t.hp <= 0);
/** What a change in the game sounds like: a list of { name, at (seconds), n }. `mine` is one hero, for a player's own screen. Without it, everything the players can see. */
export function soundsFor(before, after, { mine, spells = {} } = {}) {
  if (!before || before.name !== after.name || before.world !== after.world || !!before.practice !== !!after.practice) return [];
  const out = [], add = (name, at = 0, n) => out.push({ name, at, ...(n && { n }) }), a = mapOf(before), b = mapOf(after), here = a && b && a.id === b.id;
  const known = new Set(before.rolls.map((r) => r.id)), rolls = after.rolls.filter((r) => !known.has(r.id) && !r.secret), myPiece = mine && Object.values(b?.tokens ?? {}).find((t) => t.heroId === mine)?.id;
  // A screen that was asleep catches up in silence.
  if (rolls.length > 3) return [];
  let hit = 0, healed = false;
  for (const r of rolls) {
    const at = !r.manual && r.dice?.length ? TUMBLE : 0, forMe = !mine || r.who.heroId === mine || (r.target?.tokenId && r.target.tokenId === myPiece);
    if (r.kind === 'damage') hit = at + 0.2;
    if (r.kind === 'heal') { hit = at; healed = true; }
    if (!forMe) continue;
    if (at) add('dice', 0, r.dice.length);
    if (r.kind === 'attack') { add(swingSound(r), at); if (r.outcome === 'miss') add('miss', at + 0.15); if (r.crit) add('crit', at + 0.2); }
    if (r.kind === 'damage') add(Object.hasOwn(SOUNDS, r.type) ? r.type : 'Bludgeoning', at);
    if (r.kind === 'heal') add('heal', at);
    if (r.kind === 'cast') add(r.power ? 'cheer' : spellSound(r.spell, spells[r.spell]));
    if (r.kind === 'check') { if (r.kept === 20) add('crit', at); else if (r.outcome && !r.held) add(r.outcome === 'success' ? 'good' : 'bad', at); }
  }
  // The Game Master has just told them how it went.
  const waiting = new Set(before.rolls.filter((r) => r.held).map((r) => r.id)), told = after.rolls.find((r) => waiting.has(r.id) && !r.held && r.outcome && (!mine || r.who.heroId === mine));
  if (told) add(told.outcome === 'success' ? 'good' : 'bad');
  let rested = false;
  for (const h of Object.values(after.heroes)) {
    const was = before.heroes[h.id];
    if (!was || (mine && h.id !== mine)) continue;
    if (h.level > was.level) add('levelup');
    if (h.hp <= 0 && was.hp > 0) add('down', hit);
    else if (h.hp + h.tempHp < was.hp + was.tempHp) add('hurt', hit);
    else if (h.hp > was.hp && !healed && h.level === was.level) rested = true;
    if (h.gold > was.gold) add('coins');
  }
  if (after.ending && !before.ending) add('levelup');
  else if (rested) add('heal');
  if (here) {
    // The Game Master's screen knows about hidden pieces. The room must not hear them.
    const heard = (t) => t.heroId || (!t.hidden && isClear(b, t.x, t.y));
    if (Object.values(b.tokens).some((t) => !t.heroId && !isDown(t) && !t.person && heard(t) && !(a.tokens[t.id] && !a.tokens[t.id].hidden && isClear(a, a.tokens[t.id].x, a.tokens[t.id].y)))) add('growl');
    for (const t of Object.values(b.tokens)) {
      const was = a.tokens[t.id];
      if (!was || !heard(t)) continue;
      const far = Math.max(Math.abs(t.x - was.x), Math.abs(t.y - was.y));
      if (far && (!mine || t.heroId === mine)) add('steps', 0, far);
      if (!t.heroId && isDown(t) && !isDown(was)) add('fall', hit + 0.2);
    }
    for (let i = 0; i < b.terrain.length; i++) if (a.terrain[i] !== b.terrain[i] && 'DO'.includes(a.terrain[i]) && 'DO'.includes(b.terrain[i])) { add('door'); break; }
    if ((b.knocks?.length ?? 0) > (a.knocks?.length ?? 0)) add('knock');
    if (Object.values(b.props ?? {}).some((p) => p.open && !p.hidden && a.props?.[p.id] && !a.props[p.id].open)) add('chest');
  }
  const wonNow = (g) => (g.maps ? fightWon(g) : g.encounter?.won);
  if (wonNow(after) && !wonNow(before)) add('levelup', hit + 0.5);
  if ((after.encounter?.cheers?.length ?? 0) > (before.encounter?.cheers?.length ?? 0)) add('cheer');
  if (after.encounter && !before.encounter) add('horn');
  if (after.points?.at(-1) && after.points.at(-1).id !== before.points?.at(-1)?.id) add('point');
  if (after.requests.some((q) => q.trap && !before.requests.some((p) => p.id === q.id))) add('trap');
  if (after.faded && after.faded.id !== before.faded?.id && (!mine || after.faded.hero === mine)) add('fade');
  if (myPiece && after.encounter?.turn === myPiece && before.encounter?.turn !== myPiece) add('turn', hit && hit + 0.6);
  return out;
}

const plain = (name) => name.replace(/ \d+$/, '');
/** What just happened that everyone should look up for: [{ title, text, who, wait (seconds) }]. Both games are what the players may see. */
export function momentsFor(before, after) {
  if (!before || before.name !== after.name || before.world !== after.world || !!before.practice !== !!after.practice) return [];
  const known = new Set(before.rolls.map((r) => r.id)), rolls = after.rolls.filter((r) => !known.has(r.id)), out = [];
  // A screen that was asleep does not replay old news.
  if (rolls.length > 3) return [];
  const wait = (r) => (r && !r.manual && r.dice?.length ? TUMBLE : 0), hero = (r) => ({ ...after.heroes[r.who.heroId], ...r.who }), won = after.encounter?.won && !before.encounter?.won;
  for (const r of rolls) if (r.kept === 20 && after.heroes[r.who.heroId]) out.push({ title: 'Natural 20!', text: `${r.who.name}: ${r.label}`, who: hero(r), acted: true, wait: wait(r) });
  if (won && !Object.values(after.map?.tokens ?? {}).some((t) => t.friend && !before.map?.tokens[t.id]?.friend)) {
    const blow = rolls.findLast((r) => r.kind === 'damage' && after.heroes[r.who.heroId]);
    out.push(blow ? { title: `${blow.who.name} wins the fight!`, text: `The last blow: ${blow.label}.`, who: hero(blow), acted: true, wait: wait(blow) + 0.4 } : { title: 'The fight is won!', text: 'Well played, everyone.', wait: 0 });
  }
  for (const [k, x] of Object.entries(after.heroes)) if (x.star && before.heroes[k] && !before.heroes[k].star) out.push({ title: `A star for ${x.name}!`, text: 'It buys one more go at a bad roll.', who: x, wait: 0 });
  if (after.find && after.find.id !== before.find?.id && after.heroes[after.find.hero]) out.push({ title: `${after.heroes[after.find.hero].name} found something!`, text: `${after.find.item}. What could it be for?`, who: after.heroes[after.find.hero], wait: 0 });
  const pals = Object.values(after.map?.tokens ?? {}).filter((t) => t.friend && !t.person && before.map?.tokens[t.id] && !before.map.tokens[t.id].friend);
  if (pals.length) out.push({ title: pals.length > 1 ? 'New friends!' : 'A new friend!', text: `${[...new Set(pals.map((t) => plain(t.name)))].join(' and ')} will not fight you now.`, who: pals[0], party: true, wait: 0 });
  const lost = Object.values(after.map?.tokens ?? {}).filter((t) => !t.friend && !t.heroId && before.map?.tokens[t.id]?.friend);
  if (lost.length) out.push({ title: 'Not a friend any more', text: `${lost.map((t) => plain(t.name)).join(' and ')} ${lost.length > 1 ? 'feel' : 'feels'} hurt, and will fight you now.`, who: lost[0], wait: 0 });
  // The table already makes a fuss of some of these, so there the badge stays quiet.
  for (const h of Object.values(after.heroes)) {
    const was = before.heroes[h.id], fresh = was ? HERO_BADGES.filter(([k]) => heroBadges(h).includes(k) && !heroBadges(was).includes(k) && !['level', 'story'].includes(k)) : [];
    if (fresh.length) out.push({ badge: h.id, quiet: fresh.every(([k]) => ['twenty', 'star', 'friend', 'find'].includes(k)), title: fresh.length > 1 ? `${fresh.length} new badges!` : `New badge: ${fresh[0][1]}!`, text: `${fresh.length > 1 ? `${fresh.map((b) => b[1]).join(', ')}. ` : ''}Well done, ${h.name}!`, who: h, acted: true, wait: wait(rolls.findLast((r) => r.who.heroId === h.id)) });
  }
  if (after.story?.done && !before.story?.done && before.map?.id === after.map?.id) out.push({ story: true, party: true, title: after.story.of > 1 ? `Part ${after.story.at} of ${after.story.of} is finished!` : 'This place is finished!', text: storyWords(after.story, null, after.kidsMove), wait: 0 });
  // Like the title page of a chapter.
  if (after.map && before.map?.id !== after.map.id && after.story?.name && !after.story.done) out.push({ story: true, title: after.story.name, text: `${after.story.of > 1 ? `Part ${after.story.at} of ${after.story.of}. ` : ''}${storyWords(after.story)}`, wait: 0 });
  if (before.map && after.map && before.map.id === after.map.id) {
    const all = Object.values(after.map.tokens).filter((t) => !t.heroId && t.status !== 'Down' && !before.map.tokens[t.id]), met = all.find((t) => t.person), fresh = all.filter((t) => !t.person), names = [...new Set(fresh.map((t) => plain(t.name)))];
    if (met) out.push({ title: `You meet ${met.name}`, text: 'What do you say?', who: met, wait: 0 });
    if (names.length) out.push({ title: names.length > 2 ? `${fresh.length} monsters!` : `${names.map((n) => { const many = fresh.filter((t) => plain(t.name) === n).length; return many > 1 ? `${n} x ${many}` : n; }).join(' and ')}!`, text: 'What do you do?', who: fresh[0], wait: 0 });
  }
  return out;
}

/** What to act out: [{ kind, at (seconds), ... }]. Pieces are named by their token. Both games are what the players may see. */
export function playsFor(before, after) {
  const a = before?.map, b = after.map;
  if (!a || !b || a.id !== b.id || before.name !== after.name || before.world !== after.world) return [];
  const known = new Map(before.rolls.map((r) => [r.id, r])), fresh = after.rolls.filter((r) => !known.has(r.id)), out = [];
  // A screen that was asleep does not replay old news.
  if (fresh.length > 3) return [];
  const all = Object.values(b.tokens), of = (who) => (who.heroId ? all.find((t) => t.heroId === who.heroId) : b.tokens[who.tokenId]), wait = (r) => (!r.manual && r.dice?.length ? TUMBLE : 0);
  let hit = 0, type = null;
  const strike = (r, at) => {
    const from = of(r.who), to = b.tokens[r.target?.tokenId];
    if (!from || !to || from === to) return;
    const far = feet(from, to) > 10, sound = swingSound(r), how = sound === 'cast' ? 'bolt' : far || sound === 'zap' || sound === 'shot' ? 'dart' : 'lunge';
    out.push({ kind: 'strike', from: from.id, to: to.id, how, type: r.damageType ?? r.type, at });
    hit = Math.max(hit, at + 0.3);
  };
  for (const r of fresh) {
    const at = wait(r);
    if (r.kind === 'attack') { strike(r, at); if (r.outcome === 'miss' && b.tokens[r.target?.tokenId]) out.push({ kind: 'miss', on: r.target.tokenId, at: at + 0.3 }); }
    if (r.kind === 'cast' && of(r.who)) out.push({ kind: 'glow', on: of(r.who).id, at: 0 });
    if (r.kind === 'damage' && r.save) strike(r, at);
    if (r.kind === 'heal') hit = Math.max(hit, at);
  }
  // Damage lands when it is taken off, which can be later than the roll.
  for (const r of after.rolls) for (const id of r.applied ?? []) {
    if (known.get(r.id)?.applied?.includes(id) || !b.tokens[id]) continue;
    const at = Math.max(hit, known.has(r.id) ? 0 : wait(r));
    type = r.type;
    hit = at;
    if (!b.tokens[id].heroId) out.push({ kind: 'hurt', on: id, n: (r.caught ? r.took?.[id] : r.took) ?? r.total, type: r.type, crit: !!r.crit, at });
  }
  for (const t of all) {
    const was = a.tokens[t.id], h = after.heroes[t.heroId], old = before.heroes[t.heroId];
    if (!was) { out.push({ kind: 'arrive', on: t.id, at: 0 }); continue; }
    if (h && old && h.level === old.level) {
      const n = h.hp + h.tempHp - old.hp - old.tempHp;
      if (n < 0) out.push({ kind: 'hurt', on: t.id, n: -n, type, at: hit });
      if (h.hp > old.hp) out.push({ kind: 'heal', on: t.id, n: h.hp - old.hp, at: hit });
    }
    if (h && old ? h.hp <= 0 && old.hp > 0 : isDown(t) && !isDown(was)) out.push({ kind: 'fall', on: t.id, at: hit + 0.25 });
    if (t.x !== was.x || t.y !== was.y) {
      const steps = wayTo(b, was, t).reverse();
      out.push({ kind: 'walk', on: t.id, path: [was, ...steps, t].map(({ x, y }) => ({ x, y })), at: 0 });
    }
  }
  if (after.encounter?.won && !before.encounter?.won) for (const t of all) if (t.heroId && after.heroes[t.heroId]?.hp > 0) out.push({ kind: 'cheer', on: t.id, at: hit + 0.7 });
  return out;
}

const bands = new WeakMap();
/** Plays a list from soundsFor on this device, once somebody has touched the page and sounds are on. */
export function playSounds(list) {
  const out = effectsBus();
  if (!out || !list.length) return;
  if (!bands.has(out.ctx)) bands.set(out.ctx, band(out.ctx, out.bus));
  for (const { name, at, n } of list) SOUNDS[name](bands.get(out.ctx), out.ctx.currentTime + 0.02 + at, n);
}
