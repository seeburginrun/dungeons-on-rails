// The whole game as plain data: act() changes the state, viewFor() decides who sees what.
import { randomInt, randomUUID } from 'node:crypto';
import { look } from './monsters.js';
import * as R from './public/rules.js';
import { areaOf, breathsOf, caughtIn, covers, coversFrom, lasts } from './public/spells.js';
import * as G from './public/grow.js';
import { STYLES } from './public/practice.js';
import { DM_BADGES, HERO_BADGES } from './public/badges.js';
import { CONCEPTS } from './public/concepts.js';
import { LESSONS } from './public/lessons.js';
import { dress, dressMonsters, propNames, WORLDS, worldOf } from './public/worlds.js';
import { FACES, seenAs, TONES } from './public/people.js';
import { dayLine, JOBS, PACES } from './public/road.js';
import { standing } from './public/convert.js';
import { count, lastTime, list, sentence, sittings, WRITTEN } from './public/journal.js';

export class Refused extends Error {}
const refuse = (msg) => { throw new Refused(msg); };

export const newState = () => ({ v: 1, world: 'fantasy', name: 'Our adventure', auth: null, sessions: [], heroes: {}, maps: {}, activeMap: null, kidsMove: true, tips: 'adult', requests: [], rolls: [], encounter: null, notes: '', music: { mood: null, volume: 0.6 }, letters: [], journal: [], resting: false, gentle: true });

// The letter matters: objects list all-digit keys first, which would shuffle maps and heroes.
const id = () => `i${randomUUID().slice(0, 8)}`;
const rollDie = (sides) => randomInt(1, sides + 1);

// Input checks. Everything a tablet sends goes through one of these.
const int = (v, min, max, what = 'number') => (Number.isInteger(v) && v >= min && v <= max ? v : refuse(`That ${what} should be from ${min} to ${max}.`));
const str = (v, max, what = 'text') => (typeof v === 'string' && v.length <= max ? v.trim() : refuse(`That ${what} is too long.`));
const name = (v) => str(v, 40, 'name') || refuse('A name is needed.');
const own = (obj, key, what) => (typeof key === 'string' && Object.hasOwn(obj, key) ? obj[key] : refuse(`That ${what} is not here any more.`));
const oneOf = (v, list, what) => (list.includes(v) ? v : refuse(`Pick a ${what} from the list.`));
const ids = (v, table, max, what) => (Array.isArray(v) && v.length <= max && v.every((k) => typeof k === 'string' && Object.hasOwn(table, k)) ? [...new Set(v)] : refuse(`Pick each ${what} from the list.`));
const file = (v) => (v === null || (typeof v === 'string' && /^[0-9a-f-]{36}\.(png|jpg|webp)$/.test(v)) ? v : refuse('That picture did not upload.'));
// Two lots of the same thing become one row with a bigger number.
const gearList = (v) => {
  if (!Array.isArray(v) || v.length > 100) refuse('That is too much to carry.');
  const bag = new Map();
  for (const g of v) { const n = str(g?.name, 60, 'name') || refuse('A name is needed.'); bag.set(n, (bag.get(n) ?? 0) + int(g?.qty, 0, 9999)); }
  return [...bag].map(([n, qty]) => ({ name: n, qty }));
};

const findToken = (s, tid) => {
  for (const map of Object.values(s.maps)) if (typeof tid === 'string' && Object.hasOwn(map.tokens, tid)) return { map, token: map.tokens[tid] };
  return refuse('That piece is not on the map any more.');
};
/** A chest, barrel or other thing on a map. */
const findProp = (s, pid) => {
  for (const map of Object.values(s.maps)) if (typeof pid === 'string' && Object.hasOwn(map.props ?? {}, pid)) return { map, prop: map.props[pid] };
  return refuse('That is not on the map any more.');
};
/** The same for a player: their hero must be on the map the players see, and the thing must be in sight. */
const propFor = (s, a, dm) => {
  const { map, prop } = findProp(s, a.prop), h = a.hero ? actingHero(s, a) : dm ? null : refuse('Pick a hero first.'), me = h && Object.values(map.tokens).find((t) => t.heroId === h.id);
  if (!dm && (map.id !== s.activeMap || !visible(map, prop))) refuse('That is not on the map any more.');
  if (h && !me) refuse(`${h.name} is not on this map.`);
  return { map, prop, h, me };
};
const lootOf = (a) => ({ gold: int(a.gold ?? 0, 0, 99999, 'gold'), items: gearList(Array.isArray(a.items) && a.items.length > 20 ? refuse('That is too much for one place.') : a.items ?? []).filter((g) => g.qty > 0) });
/** Puts things in a hero's bag. A weapon, magic or not, goes straight into their hands too. */
function give(h, items, srd) {
  h.gear = gearList([...h.gear, ...items]);
  for (const { name: n } of items) {
    const weapon = Object.keys(srd.weapons).find((k) => srd.weapons[k].name.toLowerCase() === n.replace(/ \(\+[123]\)$/, '').toLowerCase());
    if (weapon && !h.weapons.includes(weapon) && h.weapons.length < 20) h.weapons = [...h.weapons, weapon];
  }
}
const tokenName = (s, t) => (t.heroId ? s.heroes[t.heroId].name : t.name);
/** What a piece looks like. A monster that only borrows the numbers of another never borrows its face. */
export const faceOf = (t, m) => (t.stand ? look(null) : look(m));
/** Gives the monsters on a map from donjon their right names, faces and numbers, when an older DoR brought it in. find: a finder for names. */
export function putRight(map, monsters, find) {
  if (!/donjon\.bin\.sh/.test(map.scene?.notes ?? '')) return;
  const now = new Map();
  for (const t of [...Object.values(map.tokens), ...(map.spare ?? [])]) {
    const was = monsters[t.monster], got = !t.heroId && was && t.stand === undefined && plainName(t.base) !== plainName(was.name) && find(t.base, was.cr);
    if (got?.stand) now.set(t.base, got.stand);
    if (!got) continue;
    t.stand = !!got.stand && !got.alike;
    const m = monsters[got.id], share = t.was ? t.maxHp / t.was.maxHp : 1, whole = t.hp === t.maxHp;
    // One that is hurt already keeps its numbers.
    if (got.id !== t.monster && whole) {
      delete t.was;
      Object.assign(t, { ac: m.ac, hp: m.hp, maxHp: m.hp, dex: m.dex, attacks: m.attacks, size: Math.min(t.size, m.size) });
      if (share < 1) soften(t, share);
    }
    Object.assign(t, { monster: got.id, ...faceOf(t, m) });
  }
  if (now.size) map.scene.notes = map.scene.notes.replace(/^Standing in, because.*\n/, '').replace(/^/, `${standing(now)}\n`).slice(0, 5000);
}
const plainName = (s) => String(s ?? '').toLowerCase();
const visible = (map, t) => !!t.heroId || (!t.hidden && !R.tooDark(map, t) && (!map.fogOn || map.fog[t.y * map.cols + t.x] === '1'));

function d20(adv, dice) {
  const n = adv === 'normal' ? 1 : 2;
  if (dice != null && !(Array.isArray(dice) && dice.length === n)) refuse(n === 2 ? 'Roll two dice for this one.' : 'Roll one die for this one.');
  const got = dice ? dice.map((d) => int(d, 1, 20, 'd20 roll')) : Array.from({ length: n }, () => rollDie(20));
  return { dice: got, kept: adv === 'disadvantage' ? Math.min(...got) : Math.max(...got), manual: !!dice };
}
function rollDice(expr, total, crit) {
  const d = R.parseDice(expr) ?? refuse('Write dice like 2d6+3.');
  // Manual totals are not capped at the dice maximum: a spell cast with a bigger slot rolls more dice.
  if (total != null) return { dice: [int(total, 0, 999, 'dice total')], bonus: d.bonus, total: Math.max(0, total + d.bonus), manual: true };
  const dice = d.dice.flatMap(([n, sides]) => Array.from({ length: crit ? n * 2 : n }, () => rollDie(sides)));
  return { dice, sides: d.dice.flatMap(([n, sides]) => Array(crit ? n * 2 : n).fill(sides)), bonus: d.bonus, total: Math.max(0, dice.reduce((a, b) => a + b, 0) + d.bonus), manual: false };
}
const table = (list) => Object.fromEntries(list.map(([k]) => [k, true])), IDEAS = table(CONCEPTS), PATH = table([['run'], ['change'], ['write']]);
/** Badges for things a hero did. Those for learning are worked out from what they learned. */
const earn = (h, badge) => { if (h && !(h.badges ??= []).includes(badge)) h.badges.push(badge); };
/** The same for the Game Master. A practice does not count. */
const did = (s, badge) => { if (!s.practice && !((s.coach ??= {}).deeds ??= []).includes(badge)) s.coach.deeds.push(badge); };
function log(s, entry) {
  const full = { id: id(), t: Date.now(), ...entry };
  if (full.manual) earn(s.heroes[full.who.heroId], 'dice');
  if (full.kept === 20) earn(s.heroes[full.who.heroId], 'twenty');
  s.rolls.push(full);
  s.rolls.splice(0, s.rolls.length - 100);
  return full;
}
/** Writes one line in the journal, which every player can read. So nothing secret goes in. */
function jot(s, kind, text, more) {
  const j = (s.journal ??= []);
  if (j.slice(-20).some((e) => e.kind === kind && e.text === text)) return;
  j.push({ id: id(), t: Date.now(), kind, text, ...more });
  // A long campaign lets go of its oldest lines, but keeps what somebody wrote by hand for as long as it can.
  if (j.length > 300) j.splice(Math.max(0, j.findIndex((e) => !WRITTEN.includes(e.kind))), 1);
}
/** The places they reach and the goals they finish, once the players know about them. */
/** Remembers the round in which each hero in this fight fell, for as long as they are down. */
function fallen(s) {
  const e = s.encounter;
  if (!e) return;
  const was = e.down ?? {};
  e.down = Object.fromEntries(e.order.flatMap((o) => { const k = s.maps[e.mapId].tokens[o.tokenId]?.heroId; return s.heroes[k]?.hp <= 0 ? [[k, was[k] ?? { round: e.round }]] : []; }));
}
/** Makes a monster weaker: fewer HP, and half its damage dice. What it was is kept, so it can come back. */
function soften(t, share) {
  t.was ??= { maxHp: t.maxHp, attacks: t.attacks };
  t.hp = t.maxHp = Math.max(1, Math.ceil(t.hp * share));
  t.attacks = t.was.attacks.map((a) => ({ ...a, dice: R.softDice(a.dice) }));
}
function follow(s) {
  const map = s.maps[s.activeMap], story = map?.scene && heroSpots(map).length && R.storyFor(s, map), last = (s.journal ?? []).findLast((e) => e.kind === 'place');
  if (!story || !R.progress(s, map).told) return;
  if (last?.map !== map.id) jot(s, 'place', `The heroes came to ${map.name}.`, { map: map.id });
  if (story.done && story.goal && !map.jotted) { map.jotted = true; jot(s, 'goal', `They did it: ${sentence(story.goal)}`); }
}
/** Remembers the best thing each hero did, for the end of the story. */
const deed = (s, heroId, score, text) => { const h = s.heroes[heroId]; if (h && score > (h.best?.score ?? 0)) h.best = { score, text }; };
/** Monsters that would rather be friends. They leave the fight, and count as beaten. */
function befriend(s, tokens, heroId) {
  const found = [tokens].flat().map((t) => findToken(s, t)).filter(({ token }) => !token.heroId && token.hp > 0);
  for (const { token } of found) token.friend = true;
  if (found.length) deed(s, heroId, 50, `Made friends with ${[...new Set(found.map(({ token }) => token.base ?? token.name))].join(' and ')}`);
  if (found.length) { earn(s.heroes[heroId], 'friend'); did(s, 'peace'); jot(s, 'friend', `${s.heroes[heroId]?.name ?? 'The heroes'} made friends with ${count(found.map(({ token }) => token))}.`); }
  if (found.some(({ token }) => s.encounter?.turn === token.id)) nextTurn(s);
}
const pieceOf = (s, heroId) => Object.values(s.maps[s.activeMap]?.tokens ?? {}).find((t) => t.heroId === heroId);
/** Takes some of the spells and conditions that last off the list, and tells the screens why. Gives what it took. */
function endLasting(s, which, why) {
  const gone = (s.lasting ?? []).filter(which);
  if (!gone.length) return gone;
  s.lasting = s.lasting.filter((x) => !gone.includes(x));
  for (const x of gone) {
    const h = s.heroes[x.hero];
    if (x.spell === 'hunters-mark' && h) delete h.mark;
    if (x.condition) { const t = Object.values(s.maps).map((m) => m.tokens[x.token]).find(Boolean), who = t?.heroId ? s.heroes[t.heroId] : t; if (who) who.conditions = who.conditions.filter((c) => c !== x.condition); }
  }
  const { id: was, name: called, hero, token } = gone.at(-1);
  if (why) s.faded = { id: was, name: called, why, ...(hero && { hero }), ...(token && { token }) };
  return gone;
}
/** Keeps track of a spell that lasts. A new one that needs concentration ends the old one. */
function startLasting(s, h, key, srd, more) {
  const spell = srd.spells[key], d = lasts(spell);
  if (!d) return;
  endLasting(s, (x) => x.hero === h.id && x.spell === key);
  if (d.conc) endLasting(s, (x) => x.hero === h.id && x.conc, 'only one spell at a time can have all your attention');
  s.lasting = [...(s.lasting ?? []), { id: id(), hero: h.id, spell: key, name: spell.name, ...d, ...more }].slice(-40);
}
/** Being hurt can break a spell that needs concentration: a Constitution save, 10 or half the damage. */
function shaken(s, h, amount) {
  const spell = (s.lasting ?? []).find((x) => x.hero === h.id && x.conc);
  if (!spell || amount <= 0 || h.hp <= 0 || s.requests.length >= 20) return;
  s.requests.push({ id: id(), heroIds: [h.id], key: 'save:con', label: `Hold on to ${spell.name}`, dc: Math.min(30, Math.max(10, Math.floor(amount / 2))), showDc: true, adv: 'normal', success: `It hurts, but ${spell.name} keeps going.`, fail: `You lose your grip, and ${spell.name} is gone.`, results: {}, keep: spell.id });
}
/** One more round has gone by for what this piece started, or what it suffers from. */
function countDown(s, mine) {
  for (const x of s.lasting ?? []) if (x.left != null && mine(x)) x.left--;
  endLasting(s, (x) => x.left != null && x.left <= 0, 'its time is up');
}
/** The squares and pieces a spell reaches, when they aimed it on the map. */
function aimed(s, h, key, at, srd) {
  const map = s.maps[s.activeMap], from = pieceOf(s, h.id), area = areaOf(key, srd.spells[key]);
  if (!at || !from || !area) return null;
  if (![at.x, at.y].every((n) => Number.isFinite(n) && n >= 0) || at.x > map.cols || at.y > map.rows) refuse('Aim at a spot on the map.');
  const cells = covers(map, area, from, at);
  return { map: map.id, cells, caught: caughtIn(map, cells, (t) => (t.heroId ? s.heroes[t.heroId].hp : t.hp) <= 0).map((t) => t.id) };
}
/** The same for a monster's breath. It gets the attack, and the squares and pieces in it. */
function breath(s, map, token, key, at, monsters) {
  const b = breathsOf(monsters[token.monster]).find((x) => x.name === key) ?? refuse('That monster cannot do that.');
  if ((token.hp <= 0) !== b.dying) refuse(b.dying ? 'That happens when it goes down.' : `${token.name} is down.`);
  const to = at ?? { x: token.x, y: token.y };
  if (![to.x, to.y].every((n) => Number.isFinite(n) && n >= 0) || to.x > map.cols || to.y > map.rows) refuse('Aim at a spot on the map.');
  if (b.reach && R.feet(token, { x: Math.floor(to.x), y: Math.floor(to.y) }) > b.reach) refuse('That is too far away.');
  const cells = coversFrom(map, b, token, to);
  token.spent = [...new Set([...(token.spent ?? []), b.name])];
  return { atk: { ...b, dice: token.was ? R.softDice(b.dice) : b.dice }, area: { map: map.id, cells, caught: caughtIn(map, cells, (t) => (t.heroId ? s.heroes[t.heroId].hp : t.hp) <= 0).filter((t) => t.id !== token.id && (!b.enemies || t.heroId || t.friend)).map((t) => t.id) } };
}
/** A trap goes off on somebody: all of it, or half when they got out of the way. */
function trapHurts(s, trap, heroId, half, ctx) {
  const token = pieceOf(s, heroId);
  if (!trap.dice || !token || s.heroes[heroId].hp <= 0) return null;
  const r = rollDice(trap.dice), roll = log(s, { kind: 'damage', who: { name: trap.title }, label: trap.title, target: { tokenId: token.id, name: tokenName(s, token) }, type: trap.type, ...r, outcome: null, applied: [] });
  dmOnly.applyDamage(s, { roll: roll.id, target: token.id, half }, ctx);
  return roll.took;
}
/** What happens by itself when a roll does not work: a hero falls over on the ice, a spell ends or a trap hurts. */
function itFailed(s, r, heroId, ctx) {
  const h = s.heroes[heroId];
  if (r.keep) r.lost = endLasting(s, (x) => x.id === r.keep, 'it hurt too much to hold on')[0];
  if (r.trap && h) r.hurt = trapHurts(s, r.trap, heroId, false, ctx);
  if (r.slow === 'i' && h && !h.conditions.includes('prone')) h.conditions.push('prone');
}
/** A hero who steps onto ice or into deep water rolls for it: once a turn in a fight, and otherwise until they have managed it on this map. way: the squares they crossed, in order. */
function footing(s, map, token, was, way) {
  const h = s.heroes[token.heroId], e = s.encounter?.turn === token.id ? s.encounter : null;
  let last = was;
  for (const c of way) {
    const ground = map.terrain[c.y * map.cols + c.x], { roll } = R.SLOW_HELP[ground] ?? {}, fresh = ground !== last;
    last = ground;
    if (!roll || !fresh || h.hp <= 0 || s.requests.length >= 20 || (e ? e.slid : token.sure?.includes(ground)) || s.requests.some((q) => q.slow && q.heroIds.includes(h.id) && !q.results[h.id])) continue;
    if (e) e.slid = true;
    s.requests.push({ id: id(), heroIds: [h.id], ...roll, dc: 10, showDc: true, adv: 'normal', results: {}, slow: ground });
    return;
  }
}
/** What happens by itself when a roll works: a door opens, or a monster makes friends. */
function itWorked(s, r, heroId, ctx) {
  if (r.lost) { s.lasting.push(r.lost); delete r.lost; }
  if (r.trap && s.heroes[heroId]) {
    // A star turned a hit into a dodge, so some of the HP comes back.
    if (r.hurt) hurt(s.heroes[heroId], R.maxHp(s.heroes[heroId], ctx.srd), r.trap.half ? Math.ceil(r.hurt / 2) : r.hurt);
    else if (r.trap.half) trapHurts(s, r.trap, heroId, true, ctx);
    delete r.trap;
  }
  if (r.slow) {
    const token = pieceOf(s, heroId), h = s.heroes[heroId];
    if (token) token.sure = [...new Set([...(token.sure ?? []), r.slow])];
    // A star turned a fall into a save.
    if (h && r.slow === 'i' && r.again) h.conditions = h.conditions.filter((c) => c !== 'prone');
  }
  if (r.door && s.maps[r.door.map]?.terrain[r.door.cell] === 'D') dmOnly.door(s, r.door);
  if (r.friend) befriend(s, r.friend.filter((k) => Object.values(s.maps).some((m) => m.tokens[k])), heroId);
}
const heroWho = (h) => ({ heroId: h.id, name: h.name, colour: h.colour });

function checkBonus(h, srd, key) {
  if (key === 'none') return { label: 'Dice', mod: 0 };
  if (key === 'death') return { label: 'Death save', mod: 0 };
  if (key === 'initiative') return { label: 'Initiative', mod: R.initiative(h, srd) };
  const [kind, k] = String(key).split(':');
  if (kind === 'skill' && Object.hasOwn(srd.skills, k)) return { label: srd.skills[k].name, mod: R.skillBonus(h, srd, k) };
  if (kind === 'save' && Object.hasOwn(R.ABILITIES, k)) return { label: `${R.ABILITIES[k]} save`, mod: R.saveBonus(h, srd, k) };
  if (kind === 'ability' && Object.hasOwn(R.ABILITIES, k)) return { label: R.ABILITIES[k], mod: R.mod(h.abilities[k]) };
  return refuse('Pick something to roll.');
}
export const keyLabel = (key, srd) => checkBonus({ abilities: {}, skills: [], expertise: [], level: 1, class: 'fighter' }, srd, key).label;

function hurt(target, max, delta) {
  if (delta < 0 && target.tempHp) {
    const soaked = Math.min(target.tempHp, -delta);
    target.tempHp -= soaked;
    delta += soaked;
  }
  target.hp = Math.max(0, Math.min(max, target.hp + delta));
  if (target.hp > 0) delete target.death;
}
/** Counts one death save. Three good ones and the hero is stable, three bad ones and they are lost. Gives the words to show. */
function deathSave(h, kept) {
  if (kept === 20) { hurt(h, 1, 1); earn(h, 'back'); return 'A 20! You wake up with 1 HP.'; }
  const d = (h.death = { good: 0, bad: 0, ...h.death });
  if (kept >= 10) d.good++; else d.bad = Math.min(3, d.bad + (kept === 1 ? 2 : 1));
  if (d.bad >= 3) return 'That is three bad rolls. Look at the Game Master: this is a big moment.';
  if (d.good >= 3) return 'Three good rolls. You are safe now, and fast asleep.';
  return kept >= 10 ? `You hold on. Good rolls: ${d.good} of 3.` : `${kept === 1 ? 'A 1 counts twice. ' : 'You slip a little. '}Bad rolls: ${d.bad} of 3.`;
}
/** Uses up a spell slot, or the free cast from Magic Initiate. */
const spend = (h, slot, spell) => { if (slot) h.slotsUsed[slot - 1]++; else if (R.freeCast(h, spell)) h.used = { ...h.used, 'magic-initiate': 1 }; };
const sortTurns = (e) => e.order.sort((a, b) => (b.init ?? -99) - (a.init ?? -99) || b.dex - a.dex);
const turnEntry = (s, t, srd) => {
  const dex = t.heroId ? R.mod(s.heroes[t.heroId].abilities.dex) : t.dex;
  return { tokenId: t.id, dex, init: t.heroId ? null : rollDie(20) + dex };
};
function addTurns(s, tokens, srd) {
  const e = s.encounter, fresh = tokens.filter((t) => !e.order.some((o) => o.tokenId === t.id));
  e.order.push(...fresh.map((t) => turnEntry(s, t, srd)));
  sortTurns(e);
  const heroIds = fresh.filter((t) => t.heroId).map((t) => t.heroId);
  if (heroIds.length) s.requests.push({ id: id(), heroIds, key: 'initiative', label: 'Initiative', dc: null, showDc: false, adv: 'normal', success: '', fail: '', results: {} });
}
function dropToken(s, map, tid) {
  const e = s.encounter;
  if (!map.tokens[tid]?.heroId) endLasting(s, (x) => x.token === tid);
  if (e?.turn === tid) nextTurn(s);
  delete map.tokens[tid];
  if (!e) return;
  e.order = e.order.filter((o) => o.tokenId !== tid);
  if (!e.order.length) s.encounter = null;
  else if (e.turn === tid) e.turn = null;
}
/** Sets monsters aside, and weakens the rest, until the fight on a map suits heroes of these levels. False when it did already. */
function fit(map, levels, monsters) {
  const foes = R.wave(map), extra = R.tooMany(levels, foes, monsters), soft = R.softBy(levels, foes, monsters);
  if (!extra.length && soft === 1) return false;
  if (soft < 1) for (const t of foes) if (!extra.includes(t)) soften(t, soft);
  map.spare = [...(map.spare ?? []), ...extra];
  for (const t of extra) delete map.tokens[t.id];
  return true;
}
function nextTurn(s) {
  const was = Object.values(s.maps[s.encounter.mapId]?.tokens ?? {}).find((t) => t.id === s.encounter.turn), round = s.encounter.round, up = s.heroes[was?.heroId], start = s.encounter.from;
  if (up?.hp > 0) { G.count(up, 'turn'); if (start && (start.x !== was.x || start.y !== was.y)) G.count(up, 'move'); }
  if (was) countDown(s, (x) => x.token === was.id);
  const e = s.encounter, at = e.order.findIndex((o) => o.tokenId === e.turn);
  for (let step = 1; step <= e.order.length; step++) {
    const i = (at + step) % e.order.length;
    if (at >= 0 && i === 0) e.round++;
    const { token } = findToken(s, e.order[i].tokenId);
    const h = s.heroes[token.heroId];
    if (h ? R.deathDone(h) : R.out(token)) continue;
    Object.assign(e, { turn: token.id, from: { x: token.x, y: token.y }, did: null, hits: 0, cheers: [], bonus: false, free: 0, sneak: false, dash: false, stood: false, slid: false, hurry: false });
    // A spell runs until its caster's turn comes round. One whose caster is not in the fight counts whole rounds.
    const here = new Set(e.order.map((o) => findToken(s, o.tokenId).token.heroId));
    if (was || e.round > 1) countDown(s, (x) => !x.token && (x.hero === h?.id || (e.round > round && !here.has(x.hero))));
    if (h?.hp <= 0) askDeath(s, [h.id]);
    // Breath takes a while to come back: on a 5 or 6, at the start of its turn.
    if (token.spent && rollDie(6) > 4) delete token.spent;
    return;
  }
}
function askDeath(s, heroIds) {
  s.requests = s.requests.filter((q) => q.key !== 'death');
  s.requests.push({ id: id(), heroIds, key: 'death', label: 'Death save', dc: 10, showDc: true, adv: 'normal', success: '', fail: '', results: {} });
}
/** Two to four small things to find on a drawn map, each on open ground away from where the heroes start. */
function layFinds(map) {
  if (map.sparks || map.image) return;
  const full = new Set([...Object.values(map.props ?? {}), ...Object.values(map.tokens), ...(map.exit ? [map.exit] : [])].map((p) => p.y * map.cols + p.x)), start = map.start ?? { x: 1, y: 1 };
  const open = [...map.terrain].flatMap((c, i) => ('fgd'.includes(c) && !full.has(i) && R.feet(start, { x: i % map.cols, y: Math.floor(i / map.cols) }) > 15 ? [i] : []));
  map.sparks = Array.from({ length: Math.min(4, Math.floor(open.length / 25)) }, () => open.splice(randomInt(open.length), 1)[0]);
}
/** A hero who stops on something small picks it up. */
function pickUp(s, map, token) {
  const h = s.heroes[token.heroId], cell = token.y * map.cols + token.x;
  if (!h || s.finds === false) return;
  layFinds(map);
  if (!map.sparks?.includes(cell)) return;
  map.sparks = map.sparks.filter((c) => c !== cell);
  const { finds } = WORLDS[s.world ?? 'fantasy'], item = finds[randomInt(finds.length)];
  h.gear = gearList([...h.gear, { name: item, qty: 1 }]);
  (s.found ??= { gold: 0, items: [] }).items.push(item);
  s.find = { id: id(), hero: h.id, item };
  earn(h, 'find');
}
/** Stairs, traps, messages and the Game Master's own pins. A patch may name only some of the fields. */
function spotFields(s, map, a, was = {}) {
  const has = (k) => a[k] !== undefined, out = { ...was };
  if (has('title')) out.title = str(a.title, 80, 'title');
  if (has('text')) out.text = str(a.text, 1000, 'text');
  if (has('x')) out.x = int(a.x, 0, map.cols - 1);
  if (has('y')) out.y = int(a.y, 0, map.rows - 1);
  if (has('size')) out.size = int(a.size, 1, 5, 'size');
  if (has('key')) out.key = oneOf(a.key, Object.keys(R.ABILITIES).map((k) => `save:${k}`), 'save');
  if (has('dc')) out.dc = int(a.dc, 1, 30, 'target number');
  if (has('dice')) { out.dice = str(a.dice, 20, 'dice'); if (out.dice && !R.parseDice(out.dice)) refuse('Write the dice like this: 2d6.'); }
  if (has('harm')) out.harm = str(a.harm, 20);
  if (has('to')) out.to = a.to === null ? null : own(s.maps, a.to, 'map').id;
  for (const k of ['half', 'only', 'again', 'seen', 'done']) if (has(k)) out[k] = !!a[k];
  return out;
}
const SPOTS = { pin: {}, message: { only: false, again: false }, trap: { key: 'save:dex', dc: 12, dice: '1d6', harm: 'Piercing', half: true, again: false }, stairs: { to: null, seen: true } };
const findSpot = (s, sid) => {
  for (const map of Object.values(s.maps)) if (typeof sid === 'string' && Object.hasOwn(map.spots ?? {}, sid)) return { map, spot: map.spots[sid] };
  return refuse('That is not on the map any more.');
};
/** Something on the floor goes off under a hero. */
function spring(s, map, p, h) {
  if (p.what === 'stairs' && (s.sprung ?? []).some((x) => x.spot === p.id)) return;
  if (!p.again) p.done = p.what !== 'stairs';
  s.sprung = [...(s.sprung ?? []), { id: id(), spot: p.id, map: map.id, what: p.what, hero: h.id, title: p.title, text: p.text }].slice(-10);
  if (p.what === 'message' && p.text) dmOnly.sendLetter(s, { title: p.title || 'You notice something', text: p.text, heroIds: p.only ? [h.id] : null });
  if (p.what !== 'trap') return;
  p.seen = true;
  if (s.requests.length < 20) s.requests.push({ id: id(), heroIds: [h.id], key: p.key, label: p.title || 'A trap!', dc: p.dc, showDc: true, adv: 'normal', success: p.half && p.dice ? 'You jump clear of the worst of it.' : 'You get out of the way just in time.', fail: 'It gets you!', results: {}, trap: { title: p.title || 'A trap', dice: p.dice, type: p.harm, half: p.half } });
}
/** The first square of the way that has a trap waiting in it. They stop there. */
const trapOn = (map, way) => way.findIndex((c) => Object.values(map.spots ?? {}).some((p) => p.what === 'trap' && !p.done && on(p, c)));
const on = (p, c) => c.x >= p.x && c.y >= p.y && c.x < p.x + p.size && c.y < p.y + p.size;
/** Sets off what lies on the squares a hero crossed. Stairs count only where they stop. */
function stepOn(s, map, h, was, way) {
  for (const p of Object.values(map.spots ?? {})) {
    if (p.what === 'pin' || p.done || on(p, was)) continue;
    if (p.what === 'stairs' ? on(p, way.at(-1)) : way.some((c) => on(p, c))) spring(s, map, p, h);
  }
}
const heart = (a) => Object.fromEntries(Object.keys(R.HEART).map((k) => [k, str(a[k] ?? '', 80)]));
const grid = (cols, rows, ch) => ch.repeat(cols * rows);
const actingHero = (s, a, dm) => own(s.heroes, a.hero, 'hero');

// Anyone at the table. Tablets are trusted to say which hero they are: this is a family game on a home network.
const onTurn = (s, h) => !!s.encounter?.turn && findToken(s, s.encounter.turn).token.heroId === h.id;

/** Changes a hero, and keeps their HP and spell slots in step. */
function changeHero(h, next, srd) {
  const before = R.maxHp(h, srd);
  Object.assign(h, next);
  const after = R.maxHp(h, srd);
  h.hp = Math.max(0, Math.min(after, h.hp + Math.max(0, after - before)));
  h.slotsUsed = h.slotsUsed.map((n, i) => Math.min(n, R.slots(h, srd)[i]));
}
/** How each part of a hero sheet is checked: what anyone can change, then what only the Game Master can. */
function heroFields(h, srd) {
  const fields = {
    name, player: (v) => str(v, 40), colour: (v) => oneOf(v, R.COLOURS, 'colour'), portrait: file, notes: (v) => str(v, 5000, 'note'), ...Object.fromEntries(Object.keys(R.HEART).map((k) => [k, (v) => str(v, 80)])),
    gear: gearList, gold: (v) => int(v, 0, 999999, 'gold'), tempHp: (v) => int(v, 0, 500),
    weapons: (v) => ids(v, srd.weapons, 20, 'weapon'), armor: (v) => (v === null ? null : (own(srd.armors, v, 'armour'), v)), shield: (v) => !!v,
    // A spell from a book that was taken off the shelf stays on the sheet, out of sight, until the book comes back.
    spells: (v) => ids(v, { ...Object.fromEntries((h.spells ?? []).map((k) => [k, true])), ...srd.spells }, 60, 'spell'),
    slotsUsed: (v) => (Array.isArray(v) && v.length === 9 ? v.map((n, i) => int(n, 0, R.slots(h, srd)[i])) : refuse('Those spell slots do not add up.')),
  };
  const dmFields = {
    play: (v) => oneOf(v, Object.keys(R.PLAY), 'play level'), level: (v) => int(v, 1, 20, 'level'), acBonus: (v) => int(v, -10, 20), hpBonus: (v) => int(v, -200, 500),
    skills: (v) => ids(v, srd.skills, 18, 'skill'), expertise: (v) => ids(v, srd.skills, 18, 'skill'), conditions: (v) => ids(v, srd.conditions, 15, 'condition'),
    abilities: (v) => Object.fromEntries(Object.keys(R.ABILITIES).map((k) => [k, int(v?.[k], 1, 30, 'score')])),
  };
  return [fields, dmFields];
}
/** Rage and marks end with the fight. */
const calm = (s) => { endLasting(s, (x) => x.left != null || x.spell === 'hunters-mark'); for (const h of Object.values(s.heroes)) { delete h.raging; delete h.mark; } };

const everyone = {
  createHero(s, a, { srd }) {
    if (Object.keys(s.heroes).length >= 20) refuse('The table is full.');
    const cls = own(srd.classes, a.class, 'class'), species = own(srd.species, a.species, 'species'), bg = own(srd.backgrounds, a.background, 'background');
    const kinds = Object.keys(species.kinds);
    const abilities = {};
    for (const k of Object.keys(R.ABILITIES)) abilities[k] = int(a.abilities?.[k], 3, 18, 'score');
    const picked = ids(a.skills, srd.skills, cls.skills.choose, 'skill');
    if (!picked.every((k) => cls.skills.from.includes(k))) refuse('Pick skills your class can learn.');
    const spells = ids(a.spells ?? [], srd.spells, 40, 'spell');
    if (!spells.every((k) => srd.spells[k].classes.includes(a.class))) refuse('Pick spells your class can learn.');
    const h = {
      id: id(), name: name(a.name), player: str(a.player ?? '', 40, 'name'), species: a.species, kind: kinds.length ? oneOf(a.kind, kinds, 'kind') : null, class: a.class, background: a.background, level: 1, play: oneOf(a.play ?? 'adult', Object.keys(R.PLAY), 'play level'),
      abilities: R.boostAbilities(abilities, bg), skills: [...new Set([...picked, ...bg.skills])], expertise: [], colour: oneOf(a.colour, R.COLOURS, 'colour'), portrait: file(a.portrait ?? null),
      ...heart(a), hp: 1, tempHp: 0, hpBonus: 0, acBonus: 0, slotsUsed: Array(9).fill(0), conditions: [], notes: '',
      weapons: [...new Set([...cls.kit.weapons, ...bg.kit.weapons])], armor: cls.kit.armor, shield: cls.kit.shield, spells,
      gear: gearList([...cls.kit.gear, ...bg.kit.gear]), gold: cls.kit.gold + bg.kit.gold,
    };
    h.hp = R.maxHp(h, srd);
    s.heroes[h.id] = h;
    return { hero: h.id };
  },
  /** Adds a hero from a file somebody saved. They arrive rested, with everything they own. The picture is sent first, on its own. */
  bringHero(s, a, { srd }) {
    const f = a.file?.format === 'dor-hero' && a.file.hero ? a.file.hero : refuse('That is not a DoR hero file.');
    if (Object.keys(s.heroes).length >= 20) refuse('The table is full.');
    if ([[f.species, srd.species], [f.background, srd.backgrounds]].some(([k, known]) => /^toh-/.test(k) && !Object.hasOwn(known, k))) refuse('This hero comes from Tome of Heroes. Add it under More from Open5e, on the Monsters tab, then try again.');
    own(srd.classes, f.class, 'class'); own(srd.backgrounds, f.background, 'background');
    const kinds = Object.keys(own(srd.species, f.species, 'species').kinds);
    const h = { id: id(), species: f.species, kind: kinds.length ? oneOf(f.kind, kinds, 'kind') : null, class: f.class, background: f.background, hp: 1, tempHp: 0, hpBonus: 0, acBonus: 0, slotsUsed: Array(9).fill(0), conditions: [], notes: '', player: '', play: 'adult', portrait: file(a.portrait ?? null), styles: ids(f.styles ?? [], G.STYLES, 10, 'fighting style') };
    if (Array.isArray(f.spells) && f.spells.some((k) => /^(spells-that-dont-suck|deepmx)-/.test(k) && !Object.hasOwn(srd.spells, k))) refuse('This hero knows spells from an extra book. Add it under More from Open5e, on the Monsters tab, then try again.');
    const check = Object.assign({}, ...heroFields(h, srd));
    for (const k of ['name', 'level', 'abilities', 'skills', 'expertise', 'colour', 'gear', 'gold', 'weapons', 'armor', 'shield', 'spells']) h[k] = check[k](f[k]);
    for (const k of ['player', 'play', 'notes', 'acBonus', 'hpBonus', ...Object.keys(R.HEART)]) if (f[k] != null) h[k] = check[k](f[k]);
    if (f.feats) h.feats = ids(f.feats, srd.feats, 30, 'feat');
    if (f.initiate) { const list = ids(f.initiate.spells, srd.spells, 3, 'spell'); h.initiate = { by: oneOf(f.initiate.by, ['int', 'wis', 'cha'], 'ability'), spells: list.length === 3 ? list : refuse('Pick each spell from the list.') }; }
    if (f.star) h.star = true;
    if (f.learned) h.learned = ids(f.learned, IDEAS, 100, 'idea');
    if (f.badges) h.badges = ids(f.badges, table(HERO_BADGES), 100, 'badge');
    h.hp = R.maxHp(h, srd);
    s.heroes[h.id] = h;
    return { hero: h.id };
  },
  updateHero(s, a, { srd, dm }) {
    const h = actingHero(s, a), p = a.patch ?? {}, next = {};
    const [fields, dmFields] = heroFields(h, srd);
    for (const [k, v] of Object.entries(p)) {
      if (Object.hasOwn(fields, k)) next[k] = fields[k](v);
      else if (dm && Object.hasOwn(dmFields, k)) next[k] = dmFields[k](v);
      else refuse('Only the Game Master can change that.');
    }
    changeHero(h, next, srd);
    // A level set by hand is instead of the one they were about to choose.
    if ('level' in next) delete h.rise;
  },
  /** Goes up a level, once the Game Master has said so. picks are the player's own choices. ready takes good ones for them. */
  levelUp(s, a, { srd }) {
    const h = actingHero(s, a);
    if (!h.rise) refuse('The Game Master says when it is time to go up a level.');
    if (s.encounter) refuse('Finish the fight first.');
    const picks = a.ready ? G.readyPicks(h, srd) : a.picks ?? {}, problem = G.levelProblem(h, srd, picks);
    if (problem) refuse(problem);
    changeHero(h, G.levelled(h, picks, srd), srd);
    delete h.rise;
    earn(h, 'level');
    jot(s, 'level', `${h.name} reached level ${h.level}.`);
  },
  /** A line in the journal: from a player as their hero, or from the Game Master. */
  write(s, a, { dm }) {
    const h = a.hero ? actingHero(s, a) : dm ? null : refuse('Pick a hero first.');
    jot(s, oneOf(a.kind, WRITTEN, 'kind of note'), str(a.text, 200, 'note') || refuse('Write something first.'), h && { hero: h.id, by: h.name });
  },
  /** Players rub out what their own hero wrote. The Game Master can rub out anything. */
  rubOut(s, a, { dm }) {
    const e = (s.journal ?? []).find((x) => x.id === a.entry) ?? refuse('That is gone already.');
    if (!dm && (!e.hero || e.hero !== a.hero)) refuse('Only the Game Master can rub that out.');
    s.journal = s.journal.filter((x) => x !== e);
  },
  /** A hero's day on the road: the job they do, and what they notice. */
  trek(s, a) {
    const h = actingHero(s, a), r = s.road ?? refuse('You are not on the road any more.');
    if ('job' in a) r.jobs[h.id] = oneOf(a.job, Object.keys(JOBS), 'job');
    if ('saw' in a) r.saw[h.id] = str(a.saw, 140) || refuse('Write something first.');
  },
  /** What a hero does when the story is over. It goes on every screen, and into the story they keep. */
  epilogue(s, a) {
    const h = actingHero(s, a), text = str(a.text, 200).replace(/^(and |then |after that,? )/i, '') || refuse('Write something first.'), tale = s.tales?.at(-1);
    if (!s.ending?.done || tale?.id !== s.ending.id) refuse('That story is closed already.');
    for (const list of [s.ending.heroes, tale.heroes]) for (const x of list) if (x.id === h.id) x.after = text;
  },
  /** Anybody can stop the game for a moment. Nothing here says who did, and nobody has to say why. */
  pause(s) { s.paused ??= id(); },
  /** Something a player does not want in the story. Only the Game Master sees it, and nothing here says who asked. */
  limit(s, a) {
    const text = str(a.text, 200) || refuse('Write something first.');
    if ((s.limits ??= []).length >= 50) refuse('That list is full. Tell the Game Master.');
    if (!s.limits.some((l) => l.text === text)) s.limits.push({ id: id(), text });
  },
  /** Lights a torch, or puts it out. */
  light(s, a) {
    const h = actingHero(s, a), t = pieceOf(s, h.id), map = s.maps[s.activeMap];
    if (h.hp <= 0) refuse('You are down. A friend has to help you.');
    h.lit = !!a.on;
    if (t) { t.lit = h.lit; lookAround(map, heroSpots(map)); }
  },
  /** Big ideas of the game this player has met, and pressed Got it on. */
  learn(s, a) {
    const h = actingHero(s, a);
    h.learned = [...new Set([...(h.learned ?? []), ...ids(a.keys, IDEAS, 100, 'idea')])];
    if (h.learned.length >= 5) did(s, 'teach-5');
    if (h.learned.length === CONCEPTS.length) did(s, 'teach-all');
  },
  /** One of the class's special moves. The app does the ones it can, and the player says the rest. */
  power(s, a, { srd }) {
    const h = actingHero(s, a), p = G.powers(h).find((x) => x.id === a.power) ?? refuse('That is not on the sheet any more.'), mine = onTurn(s, h), e = s.encounter;
    if (h.hp <= 0) refuse('You are down. A friend has to help you.');
    if (p.turn && !mine) refuse('Save it for your turn in a fight.');
    if (p.rest && !s.resting) refuse('You can do this while everyone takes a short rest.');
    if (p.left <= 0) refuse('That is used up until you rest.');
    if (p.bonus && mine && e.bonus) refuse('You have already used your bonus action this turn.');
    if (p.action && mine && e.did) refuse('You have already done your one thing this turn.');
    if (p.id === 'rage') {
      if (h.raging) refuse('You are already raging.');
      if (G.heavy(h, srd)) refuse('Your armour is too heavy to rage in.');
      h.raging = true;
    }
    if (p.id === 'hunters-mark') { startLasting(s, h, p.id, srd); h.mark = 'next'; }
    if (p.after && !e.did) refuse('Do your one thing first.');
    if (p.id === 'action-surge') Object.assign(e, { dash: e.did === 'dash', did: null, hits: 0 });
    if (p.punches) {
      if (e.did !== 'attack') refuse('Attack first. Then you can do this.');
      e.free = (e.free ?? 0) + p.punches;
    }
    if (p.id === 'arcane-recovery') {
      if (!h.slotsUsed.some(Boolean)) refuse('You have all your spell slots already.');
      // The biggest slots first, up to half the wizard's level, and never above level 5.
      for (let left = Math.ceil(h.level / 2), l = 5; l > 0; l--) while (l <= left && h.slotsUsed[l - 1]) { h.slotsUsed[l - 1]--; left -= l; }
    }
    if (p.most) h.used = { ...h.used, [p.id]: (h.used?.[p.id] ?? 0) + 1 };
    if (p.bonus && mine) e.bonus = true;
    if (p.action && mine) e.did = 'cast';
    log(s, { kind: 'cast', who: heroWho(h), label: p.name, power: p.id, dice: [], total: null, outcome: null });
  },
  hp(s, a, { srd }) {
    const h = actingHero(s, a);
    hurt(h, R.maxHp(h, srd), int(a.delta, -500, 500));
    shaken(s, h, -a.delta);
  },
  /** A roll the hero chose to make: a skill, save or ability. */
  check(s, a, { srd }) {
    const h = actingHero(s, a), { label, mod } = checkBonus(h, srd, a.key), adv = oneOf(a.adv ?? 'normal', ['normal', 'advantage', 'disadvantage'], 'way to roll');
    if (a.key === 'death') refuse('The Game Master asks for this one.');
    const r = d20(adv, a.dice);
    G.count(h, 'check');
    return { roll: log(s, { kind: 'check', who: heroWho(h), label, adv, ...r, mod, total: r.kept + mod, outcome: null }).id };
  },
  dice(s, a, { dm }) {
    const h = a.hero ? actingHero(s, a) : dm ? null : refuse('Pick a hero first.');
    const expr = str(a.dice, 40, 'roll'), r = rollDice(expr, a.total);
    return { roll: log(s, { kind: 'dice', who: h ? heroWho(h) : { name: 'Game Master' }, label: expr, ...r, secret: !h && !!a.secret, outcome: null }).id };
  },
  attack(s, a, ctx) {
    const { srd, dm } = ctx, adv = oneOf(a.adv ?? 'normal', ['normal', 'advantage', 'disadvantage'], 'way to roll');
    let who, atk, blown = null, secret = false;
    if (s.encounter) s.encounter.blow = s.encounter.round;
    if (a.token) {
      if (!dm) refuse('Only the Game Master can attack with monsters.');
      const { map, token } = findToken(s, a.token);
      who = { name: token.name, tokenId: token.id, ...look(token) };
      if (a.breath) ({ atk, area: blown } = breath(s, map, token, a.breath, a.at, ctx.monsters)); else atk = token.attacks?.[a.attack];
      // Whoever attacks gives away where they are. Without this, the players cannot hit back at an archer in the fog.
      if (atk && map.fogOn && !token.hidden && s.encounter?.mapId === map.id) map.fog = [...map.fog].map((f, i) => { const x = i % map.cols, y = Math.floor(i / map.cols); return x >= token.x - 1 && x <= token.x + token.size && y >= token.y - 1 && y <= token.y + token.size ? '1' : f; }).join('');
      secret = !visible(map, token);
      if (atk && s.encounter?.turn === token.id) Object.assign(s.encounter, { did: 'attack', hits: blown ? 99 : (s.encounter.hits ?? 0) + 1 });
    } else {
      const h = actingHero(s, a);
      who = heroWho(h);
      atk = R.attacks(h, srd).find((x) => x.id === a.attack);
      // A monk's bonus punches are on top of the turn's attacks.
      if (atk?.slot !== null && atk && onTurn(s, h)) { if (atk.id === 'unarmed' && s.encounter.free > 0) s.encounter.free--; else { s.encounter.did ??= 'attack'; s.encounter.hits = (s.encounter.hits ?? 0) + 1; } }
    }
    if (!atk) refuse('That attack is not on the sheet any more.');
    if (atk.slot === null) refuse('You have no spell slot left for that.');
    const h = s.heroes[who.heroId];
    let target = null, ac = null, piece = null, pieces = [];
    if (a.target) {
      const { map, token } = findToken(s, a.target);
      piece = token;
      pieces = Object.values(map.tokens);
      if (!dm && !visible(map, token)) refuse('That piece is not on the map any more.');
      target = { tokenId: token.id, name: tokenName(s, token) };
      ac = token.heroId ? R.armorClass(s.heroes[token.heroId], srd) : token.ac;
    }
    const area = blown ?? (atk.spell && h ? aimed(s, h, atk.id, a.at, srd) : null);
    if (area) target = null;
    if (atk.spell) spend(h, atk.slot, atk.id);
    if (h) G.count(h, 'attack');
    if (h?.mark === 'next' && piece && !piece.heroId) h.mark = piece.id;
    const base = { kind: 'attack', who, label: atk.name, target, secret, damage: atk.dice, damageType: atk.type, damageDone: false, ...area }, last = () => atk.spell && startLasting(s, h, atk.id, srd, area ? { map: area.map, cells: area.cells } : target && { to: target.name });
    if (atk.save) last();
    if (atk.save) return { roll: log(s, { ...base, save: atk.save, saveDc: atk.dc, half: !!atk.half, dice: [], outcome: null, crit: false }).id };
    const r = d20(adv, a.dice), total = r.kept + atk.bonus, crit = r.kept === 20;
    const outcome = crit ? 'hit' : r.kept === 1 ? 'miss' : ac == null ? null : total >= ac ? 'hit' : 'miss';
    if (crit && who.heroId) deed(s, who.heroId, 40, `Rolled a natural 20 with ${atk.name}`);
    if (outcome !== 'miss') last();
    // Extra dice from the class. A Sneak Attack comes once each turn, a mark every time.
    const extra = [], mine = h && onTurn(s, h), sneak = h && outcome !== 'miss' && !(mine && s.encounter.sneak) && G.sneaks(h, atk, adv, piece?.heroId ? null : piece, pieces, (k) => s.heroes[k]?.hp <= 0);
    if (sneak) { extra.push({ name: 'Sneak Attack', dice: `${G.sneakDice(h)}d6`, why: sneak.why }); if (mine) s.encounter.sneak = true; }
    if (h?.mark && h.mark === piece?.id && !atk.spell && outcome !== 'miss') extra.push({ name: 'Hunter’s Mark', dice: '1d6', why: 'This is your prey.' });
    return { roll: log(s, { ...base, damage: [atk.dice, ...extra.map((x) => x.dice)].join('+'), ...(extra.length && { extra }), adv, ...r, mod: atk.bonus, total, outcome, crit, ac }).id };
  },
  /** A spell with nothing to roll. Those that hit or heal go through attack and heal. */
  castSpell(s, a, { srd }) {
    const h = actingHero(s, a), spell = own(srd.spells, a.spell, 'spell'), slot = R.slotFor(h, srd, spell.level), action = /^Action/.test(spell.time) && onTurn(s, h);
    if (!h.spells.includes(a.spell)) refuse('That spell is not on the sheet any more.');
    if (h.hp <= 0) refuse('You are down. A friend has to help you.');
    if (slot === null) refuse('You have no spell slot left for that.');
    if (action && s.encounter.did) refuse('You have already done your one thing this turn.');
    spend(h, slot, a.spell);
    G.count(h, 'cast');
    if (action) s.encounter.did = 'cast';
    const area = aimed(s, h, a.spell, a.at, srd);
    startLasting(s, h, a.spell, srd, area && { map: area.map, cells: area.cells });
    log(s, { kind: 'cast', who: heroWho(h), label: spell.name, spell: a.spell, dice: [], total: null, outcome: null, ...area });
  },
  heal(s, a, { srd }) {
    const h = actingHero(s, a), heal = R.heals(h, srd, s.resting).find((x) => x.id === a.heal) ?? refuse('That is not on the sheet any more.');
    if (h.hp <= 0) refuse('You are down. A friend has to help you.');
    if (heal.slots && !heal.slots.includes(a.slot)) refuse('You have no spell slot left for that.');
    if (heal.left <= 0) refuse('That is used up until the next long rest.');
    const who = heal.self ? [h.id] : ids(a.heroIds, s.heroes, heal.many, 'hero');
    if (!who.length) refuse('Pick who to heal.');
    const r = heal.pool ? rollDice('0', int(a.total, 1, heal.left, 'amount')) : rollDice(R.healDice(h, srd, heal, a.slot), a.total);
    // Even a bad rest gives 1 HP back.
    if (heal.id === 'hit-die') r.total = Math.max(1, r.total);
    if (heal.left) h.used = { ...h.used, [heal.id]: (h.used?.[heal.id] ?? 0) + (heal.pool ? r.total : 1) };
    const woke = who.filter((k) => s.heroes[k].hp <= 0).map((k) => s.heroes[k].name);
    for (const k of who) hurt(s.heroes[k], R.maxHp(s.heroes[k], srd), r.total);
    if (who.some((k) => k !== h.id)) earn(h, 'healer');
    for (const k of who) if (woke.includes(s.heroes[k].name)) earn(s.heroes[k], 'back');
    if (woke.length) deed(s, h.id, 60, `Saved ${woke.join(' and ')}`);
    else if (who.some((k) => k !== h.id)) deed(s, h.id, 12 + r.total, `Healed ${who.map((k) => s.heroes[k].name).join(' and ')} for ${r.total} HP`);
    if (heal.slots) { spend(h, a.slot, heal.id); G.count(h, 'cast'); startLasting(s, h, heal.id, srd, { to: who.map((k) => s.heroes[k].name).join(', ') }); }
    if (heal.item) h.gear = h.gear.map((g) => (g.name === heal.item ? { ...g, qty: g.qty - 1 } : g)).filter((g) => g.qty > 0);
    if (heal.action && onTurn(s, h)) s.encounter.did ??= 'cast';
    return { roll: log(s, { kind: 'heal', who: heroWho(h), label: heal.name, target: { name: who.map((k) => s.heroes[k].name).join(', ') }, ...r, outcome: null }).id };
  },
  /** Looks inside a chest, barrel or other thing. After that everyone sees what is there. */
  openProp(s, a, { dm }) {
    const { map, prop, h, me } = propFor(s, a, dm);
    if (h) {
      if (h.hp <= 0) refuse('You are down. A friend has to help you.');
      if (!R.inReach(map, me, prop)) refuse('Move next to it first.');
      if (s.encounter?.turn && s.encounter.mapId === map.id && s.encounter.turn !== me.id) refuse('Wait for your turn.');
    }
    if (!prop.open) {
      Object.assign(prop, { open: true, by: h?.name ?? null });
      earn(h, 'chest');
      const inside = [...(prop.gold ? [`${prop.gold} gold`] : []), ...prop.items.map((g) => (g.qty > 1 ? `${g.name} (${g.qty})` : g.name))];
      if (inside.length && visible(map, prop)) jot(s, 'treasure', `${h?.name ?? 'The heroes'} opened the ${propNames(R.PROPS, s.world)[prop.kind].toLowerCase()} and found ${list(inside)}.`);
    }
  },
  /** Moves one thing out of an open chest and into a hero's bag. */
  takeLoot(s, a, { dm, srd }) {
    const { prop, h } = propFor(s, a, dm), item = prop.open && prop.items.find((g) => g.name === a.item);
    if (!h) refuse('Pick a hero first.');
    if (!item) refuse('Somebody already took that.');
    give(h, [{ name: item.name, qty: 1 }], srd);
    (s.found ??= { gold: 0, items: [] }).items.push(item.name);
    prop.items = prop.items.map((g) => (g === item ? { ...g, qty: g.qty - 1 } : g)).filter((g) => g.qty > 0);
  },
  /** Buys one thing from the shop that is open. */
  buy(s, a, { srd }) {
    const h = actingHero(s, a), shop = s.shop?.open ? s.shop : refuse('The shop is shut.'), good = shop.goods.find((g) => g.name === a.good) ?? refuse('The shop does not sell that any more.');
    if (s.encounter) refuse('Finish the fight first.');
    if (!good.qty) refuse('That is sold out.');
    if (h.gold < good.price) refuse(`That costs ${good.price} gold, and ${h.name} has ${h.gold}.`);
    h.gold -= good.price;
    good.qty--;
    give(h, [{ name: good.name, qty: 1 }], srd);
  },
  /** Splits the gold in an open chest between the heroes on that map. */
  shareGold(s, a, { dm }) {
    const { map, prop } = propFor(s, a, dm), heroes = heroSpots(map).map((t) => s.heroes[t.heroId]);
    if (!prop.open || !prop.gold) refuse('The gold is already shared.');
    if (!heroes.length) refuse('Put the heroes on the map first.');
    heroes.forEach((h, i) => { h.gold = Math.min(999999, h.gold + Math.floor(prop.gold / heroes.length) + (i < prop.gold % heroes.length ? 1 : 0)); });
    (s.found ??= { gold: 0, items: [] }).gold += prop.gold;
    prop.gold = 0;
  },
  /** Anyone waiting can cheer the one who is playing, once each turn. */
  cheer(s, a) {
    const h = actingHero(s, a), e = s.encounter;
    if (!e?.turn) refuse('There is no fight right now.');
    if (onTurn(s, h)) refuse('It is your turn!');
    if (!(e.cheers ??= []).includes(h.id)) e.cheers.push(h.id);
    earn(h, 'cheer');
  },
  /** A hero who is down can shout to one friend, once each time they fall. The friend gets a star. */
  shout(s, a) {
    const h = actingHero(s, a), to = own(s.heroes, a.to, 'hero'), fell = s.encounter?.down?.[h.id] ?? refuse('This is for a hero who is down in a fight.');
    if (fell.shout) refuse('They heard you already.');
    if (to.hp <= 0) refuse(`${to.name} is down too.`);
    if (to.star) refuse(`${to.name} has a star already.`);
    fell.shout = to.id;
    dmOnly.giveStar(s, { hero: to.id });
  },
  /** What a hero does with their turn, when it is not an attack. */
  turnAction(s, a) {
    const h = actingHero(s, a);
    if (!onTurn(s, h)) refuse('It is not your turn yet.');
    s.encounter.did = oneOf(a.what, Object.keys(R.ACTIONS), 'thing to do');
  },
  damage(s, a, ctx) {
    const { dm } = ctx;
    const from = s.rolls.find((r) => r.id === a.roll && r.kind === 'attack') ?? refuse('That attack has gone from the list.');
    if (!dm && from.who.heroId !== a.hero) refuse('That is not your attack.');
    if (from.damageDone) refuse('Damage is already rolled for that attack.');
    if (from.outcome === 'miss') refuse('That attack missed.');
    const r = rollDice(from.damage, a.total, from.crit);
    from.damageDone = true;
    const { id: roll } = log(s, { kind: 'damage', who: from.who, label: from.label, target: from.target, secret: from.secret, type: from.damageType, save: from.save, saveDc: from.saveDc, half: from.half, crit: from.crit, ...r, outcome: null, applied: [], ...(from.caught && { map: from.map, cells: from.cells, caught: from.caught, took: {} }) });
    // A hit counts at once. Damage that can be dodged waits for the Game Master.
    const target = from.outcome === 'hit' && from.target?.tokenId, piece = target && Object.values(s.maps).map((m) => m.tokens[target]).find(Boolean);
    if (piece) dmOnly.applyDamage(s, { roll, target }, ctx);
    return { roll };
  },
  answer(s, a, ctx) {
    const { srd } = ctx;
    const h = actingHero(s, a), q = s.requests.find((r) => r.id === a.request) ?? refuse('The Game Master closed that roll.');
    if (!q.heroIds.includes(h.id)) refuse('That roll is not for this hero.');
    if (q.results[h.id]) refuse('You already rolled this one.');
    const { label, mod } = checkBonus(h, srd, q.key), r = d20(q.adv, a.dice), total = r.kept + mod;
    const outcome = q.dc == null ? null : total >= q.dc ? 'success' : 'fail';
    const entry = log(s, { kind: 'check', who: heroWho(h), label: q.label || label, adv: q.adv, ...r, mod, total, outcome, dc: q.dc, showDc: q.showDc, text: outcome ? q[outcome] : '', ...(outcome && { words: { success: q.success, fail: q.fail } }), ...(q.slow && { slow: q.slow }), ...(q.keep && { keep: q.keep }), ...(q.trap && { trap: q.trap }) });
    // The Game Master tells the story first. Then the screens say it too.
    if (outcome && q.key !== 'death' && s.reveal !== false) Object.assign(entry, { held: true, ...(q.key.startsWith('save:') && { each: true }), ...(q.door && { door: q.door }), ...(q.friend && { friend: q.friend }) });
    if (outcome === 'success' && q.key !== 'death') deed(s, h.id, r.kept === 20 ? 38 : q.dc + 5, `Rolled ${total} for ${entry.label}`);
    q.results[h.id] = entry.id;
    if (q.key !== 'death') G.count(h, 'check');
    if (q.key === 'death') entry.text = [deathSave(h, r.kept), entry.text].filter(Boolean).join(' ');
    if (outcome === 'success' && !entry.held) itWorked(s, entry.keep || entry.trap ? entry : q, h.id, ctx);
    if (outcome === 'fail' && !entry.held) itFailed(s, entry.keep || entry.trap ? entry : q, h.id, ctx);
    if (q.key === 'initiative' && s.encounter) {
      for (const o of s.encounter.order) if (findToken(s, o.tokenId).token.heroId === h.id) o.init = total;
      sortTurns(s.encounter);
    }
    if (q.heroIds.every((hid) => q.results[hid])) s.requests = s.requests.filter((r2) => r2 !== q);
    return { roll: entry.id };
  },
  moveToken(s, a, { dm, srd }) {
    // The players' screens name the hero. Their rules hold there even in a browser where the Game Master is signed in.
    const { map, token } = findToken(s, a.token), walking = !dm || !!a.hero;
    if (walking) {
      if (s.heroes[a.hero]?.hp <= 0) refuse('You are down. A friend has to help you.');
      if (!s.kidsMove) refuse('The Game Master is moving the pieces right now.');
      if (!token.heroId || token.heroId !== a.hero || s.activeMap !== map.id) refuse('You can only move your own hero.');
      if (s.encounter?.turn && s.encounter.turn !== token.id && !R.fightWon(s)) refuse('Wait for your turn to move.');
    }
    let x = int(a.x, 0, map.cols - 1), y = int(a.y, 0, map.rows - 1), to = y * map.cols + x;
    if (walking) {
      if (map.terrain[to] === 'D') refuse('That door is shut. Stand next to it, then press it to ask.');
      if (R.walk(map, token)[to] === Infinity) refuse('There is no way through from here.');
      if (s.encounter?.turn === token.id && !R.fightWon(s)) {
        const reach = R.reachNow(s.heroes[token.heroId], srd, s.encounter);
        if (R.walk(map, R.walkStart(map, token, s.encounter.from))[to] > reach) refuse(reach ? `You can go ${reach} feet this turn, and that is further.` : 'You cannot move right now.');
      }
    }
    let steps = walking ? R.wayTo(map, token, { x, y }) : [];
    const was = token.y * map.cols + token.x, before = { x: token.x, y: token.y }, counts = token.heroId && to !== was && (walking || !s.kidsMove);
    // A trap stops them where it is, unless somebody else stands there.
    const whole = [...[...steps].reverse(), { x, y }], stop = counts ? trapOn(map, whole) : -1, spot = whole[stop];
    if (spot && !on({ ...before, size: 1 }, spot) && !Object.values(map.tokens).some((t) => t !== token && on(t, spot))) { ({ x, y } = spot); to = y * map.cols + x; whole.length = stop + 1; steps = whole.slice(0, -1).reverse(); }
    token.x = x;
    token.y = y;
    if (walking && to !== was) {
      // Nobody walks lying down: they get up first, which uses half their steps in a fight.
      const h = s.heroes[token.heroId];
      if (h.conditions.includes('prone')) { h.conditions = h.conditions.filter((c) => c !== 'prone'); if (s.encounter?.turn === token.id) s.encounter.stood = true; }
    }
    // When the Game Master moves the pieces for the players, the ground still counts.
    if (counts) footing(s, map, token, map.terrain[was], [...[...steps].reverse(), { x, y }]);
    if (token.heroId) { lookAround(map, [...steps.map((c) => ({ ...token, ...c })), token]); pickUp(s, map, token); }
    if (counts) stepOn(s, map, s.heroes[token.heroId], before, whole);
  },
  /** Somebody holds a finger on the map, and every screen shows where. */
  point(s, a, { dm }) {
    const h = a.hero ? actingHero(s, a) : null, map = s.maps[s.activeMap] ?? refuse('There is no map yet.');
    if (dm && a.map && a.map !== map.id) refuse('The players are on another map, so they cannot see where you point.');
    const who = h ? heroWho(h) : { name: dm ? 'Game Master' : 'The table' }, x = int(a.x, 0, map.cols - 1), y = int(a.y, 0, map.rows - 1);
    s.points = [...(s.points ?? []).filter((p) => p.map === map.id && p.who.name !== who.name), { id: id(), map: map.id, x, y, who }].slice(-8);
  },
  /** A spell that lasts is over, because its caster says so. The Game Master can end anything. */
  endSpell(s, a, { dm }) {
    const x = (s.lasting ?? []).find((l) => l.id === a.spell) ?? refuse('That is over already.');
    if (!dm && x.hero !== a.hero) refuse('That is not your spell.');
    endLasting(s, (l) => l === x);
  },
  /** A player presses a shut door. The Game Master decides what happens. */
  knock(s, a) {
    const h = actingHero(s, a), map = own(s.maps, s.activeMap, 'map'), me = heroSpots(map).find((t) => t.heroId === h.id) ?? refuse('Your hero is not on this map.');
    const cell = int(a.cell, 0, map.terrain.length - 1), at = { x: cell % map.cols, y: Math.floor(cell / map.cols) };
    if (map.terrain[cell] !== 'D' || (map.fogOn && map.fog[cell] !== '1')) refuse('There is no shut door there.');
    if (h.hp <= 0) refuse('You are down. A friend has to help you.');
    if (!R.inReach(map, me, at)) refuse('Walk up to the door first.');
    if (s.encounter?.turn && s.encounter.mapId === map.id && s.encounter.turn !== me.id) refuse('Wait for your turn.');
    map.knocks = [...(map.knocks ?? []).filter((k) => k.hero !== h.id), { hero: h.id, cell }];
  },
  /** A player's own idea. key is the skill that fits, when it came from one of the app's ideas. */
  tryIt(s, a, { srd }) {
    const h = actingHero(s, a), text = str(a.text, 120, 'idea').trim() || refuse('Say what you want to try.');
    if (h.hp <= 0) refuse('You are down. A friend has to help you.');
    if (a.key) keyLabel(a.key, srd);
    s.tries = [...(s.tries ?? []).filter((t) => t.hero !== h.id), { id: id(), hero: h.id, text, key: a.key ?? null }];
    if (R.replyTo(s, h.id)) s.reply = null;
  },
  /** Heroic Inspiration: roll the last d20 again, and keep the new one. */
  useStar(s, a, ctx) {
    const h = actingHero(s, a), old = s.rolls.findLast((r) => r.who.heroId === h.id);
    if (!h.star) refuse('You have no star to use.');
    if (!old || old.id !== a.roll || !['check', 'attack'].includes(old.kind) || !old.dice.length || ['Initiative', 'Death save'].includes(old.label)) refuse('You can only roll your last d20 again.');
    if (!old.held && ['success', 'hit'].includes(old.outcome)) refuse('That one worked. Keep your star.');
    // One die is rolled again: the lower of two.
    const dice = [...old.dice];
    dice[dice.indexOf(Math.min(...dice))] = a.die == null ? rollDie(20) : int(a.die, 1, 20, 'd20 roll');
    const kept = old.adv === 'disadvantage' ? Math.min(...dice) : Math.max(...dice), total = kept + old.mod, crit = old.kind === 'attack' && kept === 20;
    // shortcut: extra dice such as Sneak Attack are not worked out again for a miss that becomes a hit; add them if a rogue asks.
    const outcome = old.kind === 'attack' ? (crit ? 'hit' : kept === 1 ? 'miss' : old.ac == null ? null : total >= old.ac ? 'hit' : 'miss') : old.dc == null ? null : total >= old.dc ? 'success' : 'fail';
    h.star = false;
    s.rolls = s.rolls.filter((r) => r !== old);
    const { id: was, t, held, ...rest } = old, fresh = log(s, { ...rest, dice, kept, manual: a.die != null, total, outcome, ...(old.kind === 'attack' && { crit }), ...(rest.words && { text: rest.words[outcome] ?? '' }), again: true, ...(outcome && old.kind === 'check' && s.reveal !== false && { held: true }) });
    for (const q of s.requests) if (q.results[h.id] === was) q.results[h.id] = fresh.id;
    if (outcome === 'success' && !fresh.held) itWorked(s, fresh, h.id, ctx);
    return { roll: fresh.id };
  },
  endTurn(s, a, { dm }) {
    if (!s.encounter) refuse('There is no fight right now.');
    if (!dm && (!s.encounter.turn || findToken(s, s.encounter.turn).token.heroId !== a.hero)) refuse('It is not your turn yet.');
    nextTurn(s);
  },
};

const dmOnly = {
  carryOn(s) { delete s.paused; },
  /** Every screen goes face down for one short scene on paper. */
  screensDown(s, a) {
    if (s.encounter) refuse('End the fight in DoR first.');
    s.away = { id: id(), map: own(s.maps, a.map, 'map').id };
  },
  screensUp(s) {
    const map = s.maps[s.away?.map];
    delete s.away;
    if (map) map.skipped = [...new Set([...(map.skipped ?? []), 'paper'])];
  },
  /** Asks the player whose turn it is if they are finished, before the Game Master moves on. */
  hurry(s) {
    const h = s.encounter?.turn && s.heroes[findToken(s, s.encounter.turn).token.heroId];
    if (!h) refuse('It is not a player\'s turn.');
    s.encounter.hurry = true;
  },
  /** The answer to a player's idea, when no roll is needed. */
  answerTry(s, a) {
    const t = (s.tries ?? []).find((x) => x.id === a.id) ?? refuse('That idea has gone.'), how = oneOf(a.how, ['yes', 'but', 'no'], 'answer');
    s.tries = s.tries.filter((x) => x !== t);
    s.reply = { id: t.id, hero: t.hero, text: t.text, how };
    earn(s.heroes[t.hero], 'idea');
    if (how !== 'no') { jot(s, 'idea', `${s.heroes[t.hero].name} had an idea: ${sentence(t.text)}`); did(s, 'yes'); deed(s, t.hero, 14, `Had an idea: ${t.text}`); if (a.friend) befriend(s, a.friend, t.hero); }
  },
  /** One answer for every idea that is waiting: yes to all of them, or a roll for each. */
  answerAll(s, a, ctx) {
    if (!s.tries?.length) refuse('Nobody is waiting for an answer.');
    if (a.rolls) { for (const q of Array.isArray(a.rolls) ? a.rolls.slice(0, 20) : refuse('Those rolls do not look right.')) dmOnly.askRoll(s, q, ctx); return; }
    const all = s.tries.map(({ id, hero, text }) => ({ id, hero, text }));
    for (const t of all) dmOnly.answerTry(s, { id: t.id, how: 'yes' });
    s.reply.also = all.slice(0, -1);
  },
  giveStar(s, a) { const h = actingHero(s, a); h.star = a.on !== false; if (h.star) { earn(h, 'star'); did(s, 'star'); } },
  befriend(s, a) {
    if (a.on === false) { const { token } = findToken(s, a.tokens[0]); delete token.friend; return; }
    befriend(s, a.tokens, a.hero);
  },
  /** The story of how the fight ended has been told. */
  celebrated(s) { s.victory = null; },
  deleteHero(s, a) {
    const h = actingHero(s, a);
    for (const map of Object.values(s.maps)) for (const t of Object.values(map.tokens)) if (t.heroId === h.id) dropToken(s, map, t.id);
    for (const q of s.requests) q.heroIds = q.heroIds.filter((x) => x !== h.id);
    s.requests = s.requests.filter((q) => q.heroIds.some((x) => !q.results[x]));
    s.tries = (s.tries ?? []).filter((x) => x.hero !== h.id);
    if (s.reply?.hero === h.id) s.reply = null;
    if (s.victory?.hero === h.id) s.victory = null;
    delete s.heroes[h.id];
  },
  settings(s, a) {
    if ('name' in a) s.name = name(a.name);
    if ('world' in a) s.world = oneOf(a.world, Object.keys(WORLDS), 'world');
    if ('kidsMove' in a) s.kidsMove = !!a.kidsMove;
    if ('pixels' in a) s.pixels = !!a.pixels;
    if ('clock' in a) s.clock = !!a.clock;
    if ('gentle' in a) s.gentle = !!a.gentle;
    if ('finds' in a) s.finds = !!a.finds;
    if ('reveal' in a) { s.reveal = !!a.reveal; if (!s.reveal) dmOnly.tell(s); }
    if ('tips' in a) s.tips = oneOf(a.tips, ['off', ...Object.keys(R.PLAY)], 'choice of tips');
    if ('notes' in a) s.notes = str(a.notes, 50000, 'note');
  },
  /** Shows the players how their rolls went, after the Game Master has said it out loud. */
  tell(s, a, ctx) {
    for (const r of s.rolls) if (r.held) {
      delete r.held;
      delete r.each;
      // A star may still turn a bad roll round, so what it was for is kept until it works.
      if (r.outcome !== 'success') { if (r.outcome === 'fail') itFailed(s, r, r.who.heroId, ctx); continue; }
      itWorked(s, r, r.who.heroId, ctx);
      delete r.door;
      delete r.friend;
    }
  },
  /** Ends the story, or today's part of it: everyone sees each hero's best moment, what they found and what comes next. */
  endStory(s, a, { srd }) {
    if (s.encounter) refuse('Finish the fight first.');
    const heroes = Object.values(s.heroes);
    if (!heroes.length) refuse('There are no heroes yet.');
    if (a.up) dmOnly.offerLevel(s, { on: true });
    if (a.done) { for (const h of heroes) earn(h, 'story'); did(s, 'story'); }
    s.ending = { id: id(), done: !!a.done, next: str(a.next ?? '', 300), ...(s.found ?? { gold: 0, items: [] }), heroes: heroes.map((h) => ({ id: h.id, name: h.name, text: str(a.best?.[h.id] ?? '', 160) || h.best?.text || R.NO_DEED })) };
    if (a.done) {
      const at = s.tales?.at(-1)?.t ?? 0, map = s.maps[s.activeMap], lines = (s.journal ?? []).filter((e) => e.t > at && !['next', 'moment', 'level', 'idea'].includes(e.kind) && !e.tie).map((e) => e.text).slice(-40);
      const about = (h) => `${srd.species[h.species].name} ${srd.classes[h.class].name.toLowerCase()}`;
      s.ending.title = str(a.title ?? '', 80, 'title') || map?.from || s.name;
      s.tales = [...(s.tales ?? []), { ...s.ending, t: Date.now(), lines, heroes: s.ending.heroes.map((h) => ({ ...h, about: about(s.heroes[h.id]) })) }].slice(-30);
    }
    delete s.found;
    delete s.recap;
    delete s.road;
    for (const h of heroes) if (a.best?.[h.id]?.trim() && a.best[h.id].trim() !== h.best?.text) jot(s, 'moment', `${h.name}’s best moment: ${sentence(a.best[h.id].trim())}`);
    if (s.ending.next) jot(s, 'next', s.ending.next);
    for (const h of heroes) delete h.best;
    dmOnly.longRest(s, {}, { srd });
  },
  /** Travel days. start: how many. pace, sky: change today. next: the day is over. stop: forget the journey. */
  road(s, a, ctx) {
    if (s.encounter) refuse('Finish the fight first.');
    if ('start' in a) { s.road = { day: 1, days: int(a.start, 1, 5, 'number of days'), pace: 'normal', sky: rollDie(6) - 1, jobs: {}, saw: {} }; return; }
    const r = s.road ?? refuse('They are not on the road.');
    if ('pace' in a) r.pace = oneOf(a.pace, Object.keys(PACES), 'speed');
    if (a.sky) r.sky = (r.sky + rollDie(5)) % 6;
    if (a.next) {
      jot(s, 'road', dayLine(r, s.heroes, s.world));
      s.requests = s.requests.filter((q) => !Object.values(JOBS).some(([label]) => label === q.label));
      if (r.day === r.days) { delete s.road; return; }
      Object.assign(r, { day: r.day + 1, sky: rollDie(6) - 1, saw: {} });
      dmOnly.longRest(s, {}, ctx);
    }
    if (a.stop) delete s.road;
  },
  /** They played with paper and dice, and no screens. This is what DoR is for. */
  offRails(s) { for (const h of Object.values(s.heroes)) earn(h, 'rails'); did(s, 'rails'); },
  /** What changed in an evening on paper. heroes: { id: { hp, gold, items } }. lines: what happened, for the journal. rails: whether every screen was off. */
  evening(s, a, { srd }) {
    if (s.encounter) refuse('End the fight in DoR first.');
    const lines = Array.isArray(a.lines) && a.lines.length <= 30 ? a.lines.map((l) => str(l, 200, 'line')).filter(Boolean) : refuse('That is too much to write down at once.');
    for (const text of lines) jot(s, 'note', text);
    for (const [k, p] of Object.entries(a.heroes ?? {})) {
      const h = own(s.heroes, k, 'hero'), items = gearList(p?.items ?? []).filter((g) => g.qty > 0);
      h.hp = int(p.hp, 0, R.maxHp(h, srd), 'HP');
      if (h.hp > 0) delete h.death;
      h.gold = int(p.gold, 0, 999999, 'gold');
      give(h, items, srd);
      if (items.length) jot(s, 'treasure', `${h.name} found ${list(items.map((g) => (g.qty > 1 ? `${g.name} (${g.qty})` : g.name)))}.`);
    }
    if (a.rails) dmOnly.offRails(s);
  },
  /** The shop. goods: things to put on the shelf, or to change. drop: the name of one to take off. */
  shop(s, a) {
    const shop = (s.shop ??= { name: 'The shop', goods: [], open: false });
    if ('name' in a) shop.name = name(a.name);
    if ('open' in a) shop.open = !!a.open;
    if ('drop' in a) shop.goods = shop.goods.filter((g) => g.name !== a.drop);
    for (const g of Array.isArray(a.goods) ? a.goods.slice(0, 50) : []) {
      const next = { name: str(g?.name, 60, 'name') || refuse('A name is needed.'), price: int(g.price, 0, 999999, 'price'), qty: int(g.qty, 0, 99) }, old = shop.goods.find((x) => x.name === next.name);
      if (old) Object.assign(old, next); else shop.goods.push(next);
    }
    if (shop.goods.length > 50) refuse('50 things is a lot for one shop. Take one off first.');
  },
  closeStory(s) { delete s.ending; },
  /** Lets heroes go up a level. Each player picks what they get. No hero means everyone. on: false takes it back. */
  offerLevel(s, a) {
    for (const h of a.hero ? [actingHero(s, a)] : Object.values(s.heroes)) if (a.on && h.level < 20) h.rise = true; else delete h.rise;
  },
  music(s, a) {
    s.music ??= newState().music;
    if ('mood' in a) s.music.mood = a.mood === null ? null : oneOf(a.mood, ['auto', ...Object.keys(R.MOODS)], 'mood');
    if ('volume' in a) s.music.volume = typeof a.volume === 'number' && a.volume >= 0 && a.volume <= 1 ? a.volume : refuse('The volume goes from 0 to 1.');
    if ('effects' in a) s.music.effects = typeof a.effects === 'number' && a.effects >= 0 && a.effects <= 1 ? a.effects : refuse('The volume goes from 0 to 1.');
  },
  longRest(s, a, { srd }) {
    for (const h of Object.values(s.heroes)) { Object.assign(h, { hp: R.maxHp(h, srd), tempHp: 0, slotsUsed: Array(9).fill(0), used: {} }); delete h.death; }
    endLasting(s, (x) => x.rest);
    calm(s);
    s.resting = false;
  },
  /** An hour's break. Each hero can roll hit dice until the rest is over. */
  shortRest(s) {
    if (s.encounter) refuse('Nobody can rest in the middle of a fight.');
    if (s.resting) refuse('They are already resting.');
    s.resting = true;
    for (const h of Object.values(s.heroes)) {
      if (h.class === 'warlock') h.slotsUsed = Array(9).fill(0);
      if (h.used?.['second-wind']) h.used = { ...h.used, 'second-wind': h.used['second-wind'] - 1 };
      for (const p of G.powers(h)) if (p.short && h.used?.[p.id]) h.used = { ...h.used, [p.id]: Math.max(0, h.used[p.id] - p.short) };
    }
  },
  endRest(s) { s.resting = false; endLasting(s, (x) => x.rest === 'short', 'the rest took longer than that'); },
  /** A letter, clue or picture that opens on the players' screens. No heroIds means everyone. */
  sendLetter(s, a) {
    const heroIds = a.heroIds == null ? null : ids(a.heroIds, s.heroes, 20, 'hero'), text = str(a.text ?? '', 2000, 'letter'), image = file(a.image ?? null);
    if (heroIds && !heroIds.length) refuse('Pick at least one hero.');
    if (!text && !image) refuse('Write something, or add a picture.');
    s.letters = [...(s.letters ?? []), { id: id(), title: str(a.title ?? '', 80, 'title') || 'A letter', text, image, heroIds }].slice(-50);
    did(s, 'letter');
    // What only some of them got stays between them.
    if (!heroIds) jot(s, 'clue', `They got something to read: ${sentence(s.letters.at(-1).title)}`);
  },
  /** What happened last time, on every screen. Without words it only remembers that they have been told. */
  recap(s, a) {
    const text = str(a.text ?? '', 2000);
    s.recapped = (lastTime(s.journal) ?? sittings(s.journal).at(-1))?.at(-1).id ?? null;
    if (text) s.recap = { id: id(), text }; else delete s.recap;
  },
  seenLimit(s, a) { ((s.limits ?? []).find((l) => l.id === a.limit) ?? refuse('That is gone already.')).seen = true; },
  /** The family's own rules, for every campaign. add: the words. drop: the id of one to take away. */
  house(s, a) {
    const list = s.house ?? [], text = str(a.add ?? '', 200).trim();
    if (a.drop) { s.house = list.filter((r) => r.id !== a.drop); return; }
    if (!text) refuse('Write the rule first.');
    if (list.length >= 30) refuse('30 rules is a lot. Take one away first.');
    if (!list.some((r) => r.text === text)) s.house = [...list, { id: id(), text }];
  },
  dropLimit(s, a) { s.limits = (s.limits ?? []).filter((l) => l.id !== a.limit); },
  /** Keeps somebody the Game Master made up. meet: the players learn the name and the habit. map: also puts them there, as a friend. */
  savePerson(s, a, ctx) {
    const p = a.person ?? {}, all = (s.people ??= []), old = p.id && (all.find((x) => x.id === p.id) ?? refuse('That person is gone already.'));
    const next = { id: old?.id ?? id(), name: name(p.name), job: str(p.job ?? '', 60), habit: str(p.habit ?? '', 120), want: str(p.want ?? '', 160), secret: str(p.secret ?? '', 160), face: oneOf(p.face, FACES, 'face'), met: !!(old?.met || a.meet) };
    if (!old && all.length >= 100) refuse('That is a lot of people. Take somebody out first.');
    if (old) all[all.indexOf(old)] = next; else all.push(next);
    if (a.meet && !old?.met) jot(s, 'person', seenAs(next));
    if (!a.map) return;
    const map = own(s.maps, a.map, 'map'), at = heroSpots(map)[0] ?? map.start ?? {}, before = new Set(Object.keys(map.tokens));
    dmOnly.addMonster(s, { map: map.id, monster: Object.hasOwn(ctx.monsters, next.face) ? next.face : null, name: next.name, x: at.x, y: at.y }, ctx);
    for (const t of Object.values(map.tokens)) if (!before.has(t.id)) Object.assign(t, { person: next.id, friend: true });
  },
  dropPerson(s, a) { s.people = (s.people ?? []).filter((p) => p.id !== a.person); },
  /** What everybody agreed before the first night. */
  talk(s, a) {
    const t = a.talk ?? {}, [out, soft, rules] = ['out', 'soft', 'rules'].map((k) => str(t[k] ?? '', 200)), ties = {};
    for (const h of Object.values(s.heroes)) { const text = str(t.ties?.[h.id] ?? '', 150); if (text) ties[h.id] = text; }
    // Talking again replaces the old reasons.
    s.journal = (s.journal ?? []).filter((e) => !e.tie);
    for (const [h, text] of Object.entries(ties)) jot(s, 'note', `${s.heroes[h].name} ${text}`, { hero: h, tie: true });
    s.talk = { done: true, tone: t.tone ? oneOf(t.tone, TONES.map(([k]) => k), 'kind of story') : '', out, soft, rules, ties };
  },
  deleteLetter(s, a) { s.letters = (s.letters ?? []).filter((x) => x.id !== a.letter); },
  addProp(s, a) {
    const map = own(s.maps, a.map, 'map'), kind = oneOf(a.kind, Object.keys(R.PROPS), 'thing');
    map.props ??= {};
    if (Object.keys(map.props).length >= 60) refuse('That map is full.');
    const loot = lootOf(a), p = { id: id(), kind, size: 1, ...freeCell(map, int(a.x ?? Math.floor(map.cols / 2), 0, map.cols - 1), int(a.y ?? Math.floor(map.rows / 2), 0, map.rows - 1), 1), hidden: !!a.hidden, open: false, ...loot, full: loot };
    map.props[p.id] = p;
    return { prop: p.id };
  },
  updateProp(s, a) {
    const { map, prop } = findProp(s, a.prop);
    if ('hidden' in a) prop.hidden = !!a.hidden;
    if ('open' in a) prop.open = !!a.open;
    if ('x' in a) Object.assign(prop, { x: int(a.x, 0, map.cols - 1), y: int(a.y, 0, map.rows - 1) });
    // full is what an adventure made from this map will have inside, even after the players emptied it.
    if ('items' in a || 'gold' in a) { const loot = lootOf({ gold: prop.gold, items: prop.items, ...a }); Object.assign(prop, loot, { full: loot }); }
  },
  removeProp(s, a) { const { map, prop } = findProp(s, a.prop); delete map.props[prop.id]; },
  /** Something on the floor: stairs, a trap, a message or a private pin. */
  addSpot(s, a) {
    const map = own(s.maps, a.map, 'map'), what = oneOf(a.what, Object.keys(SPOTS), 'kind');
    if (Object.keys((map.spots ??= {})).length >= 60) refuse('That map is full.');
    const p = { id: id(), what, title: '', text: '', x: Math.floor(map.cols / 2), y: Math.floor(map.rows / 2), size: 1, ...spotFields(s, map, a, SPOTS[what]) };
    map.spots[p.id] = p;
    return { spot: p.id };
  },
  updateSpot(s, a) { const { map, spot } = findSpot(s, a.spot); map.spots[spot.id] = spotFields(s, map, a, spot); },
  removeSpot(s, a) { const { map, spot } = findSpot(s, a.spot); delete map.spots[spot.id]; s.sprung = (s.sprung ?? []).filter((x) => x.spot !== spot.id); },
  /** Sets one off by hand, for a hero whose player has no screen. */
  springSpot(s, a) { const { map, spot } = findSpot(s, a.spot); if (spot.what === 'pin') refuse('A pin is only for you.'); spring(s, map, spot, actingHero(s, a)); },
  sprungDone(s, a) { s.sprung = (s.sprung ?? []).filter((x) => x.id !== a.id); },
  /** Everybody goes up or down. They come out by the stairs that lead back here, or where that map begins. */
  takeStairs(s, a, ctx) {
    const { map, spot } = findSpot(s, a.spot), to = s.maps[spot.to] ?? refuse('Choose where these stairs lead first.');
    if (s.encounter) refuse('Finish the fight first.');
    const back = Object.values(to.spots ?? {}).find((p) => p.what === 'stairs' && p.to === map.id);
    for (const t of heroSpots(to)) delete to.tokens[t.id];
    Object.assign(s, { tries: [], reply: null, victory: null, sprung: [] });
    dmOnly.showMap(s, { map: to.id });
    const at = back ?? to.start;
    dmOnly.addHeroes(s, { map: to.id, ...(at && { x: at.x, y: at.y }) }, ctx);
    return { map: to.id };
  },
  /** Gives a piece a condition that ends by itself. rounds: how many of its own turns, or null for until somebody takes it off. */
  timeCondition(s, a, { srd }) {
    const { token } = findToken(s, a.token), who = token.heroId ? s.heroes[token.heroId] : token, c = own(srd.conditions, a.condition, 'condition'), rounds = a.rounds == null ? null : int(a.rounds, 1, 100, 'number of rounds');
    s.lasting = (s.lasting ?? []).filter((x) => x.token !== token.id || x.condition !== a.condition);
    if (!who.conditions.includes(a.condition)) who.conditions.push(a.condition);
    // On its own turn, this turn does not count.
    if (rounds) s.lasting.push({ id: id(), token: token.id, condition: a.condition, name: c.name, to: tokenName(s, token), left: rounds + (s.encounter?.turn === token.id) });
  },
  /** Everybody a spell caught rolls to get out of the way, and takes what is left. */
  blast(s, a, ctx) {
    const r = s.rolls.find((x) => x.id === a.roll && x.kind === 'damage') ?? refuse('That damage has gone from the list.');
    for (const k of r.caught ?? []) if (!r.applied.includes(k) && Object.values(s.maps).some((m) => m.tokens[k])) dmOnly.applyDamage(s, { roll: r.id, target: k, dodge: !!r.save }, ctx);
  },
  /** A monster's breath, rolled in one press. Then everybody in it rolls to get out of the way. */
  breathe(s, a, ctx) { return everyone.damage(s, { roll: everyone.attack(s, { token: a.token, breath: str(a.breath, 80), at: a.at }, ctx).roll }, ctx); },
  addMap(s, a) {
    if (Object.keys(s.maps).length >= 100) refuse('Delete an old map first.');
    const cols = int(a.cols, 5, R.MAX_SIDE, 'width'), rows = int(a.rows, 5, R.MAX_SIDE, 'height'), image = file(a.image ?? null);
    const map = { id: id(), name: name(a.name), cols, rows, image, terrain: grid(cols, rows, image ? '0' : 'f'), fog: grid(cols, rows, '0'), fogOn: !!a.fogOn, tokens: {} };
    s.maps[map.id] = map;
    s.activeMap ??= map.id;
    return { map: map.id };
  },
  /** Adds every scene of an adventure file as a map with its monsters. Existing maps are left alone. */
  importAdventure(s, a, ctx) {
    const adv = a.adventure, list = (v, max, what) => (Array.isArray(v) && v.length <= max ? v : refuse(`That adventure has a problem with its ${what}.`));
    if (adv?.format !== 'dor-adventure' || adv.v !== 1) refuse('That is not a DoR adventure file.');
    s.world = oneOf(adv.world && worldOf(adv.world), Object.keys(WORLDS), 'world');
    delete s.ending;
    delete s.road;
    ctx = { ...ctx, srd: dress(ctx.srd, s.world), monsters: dressMonsters(ctx.book, s.world) };
    const made = list(adv.scenes, 20, 'scenes').map((scene) => {
      const rows = list(scene?.map, R.MAX_SIDE, 'map'), cols = rows[0]?.length;
      if (!rows.every((r) => typeof r === 'string' && r.length === cols && [...r].every((c) => Object.hasOwn(R.TERRAIN, c)))) refuse('That adventure has a problem with its map.');
      const { map: mapId } = dmOnly.addMap(s, { name: scene.name, cols, rows: rows.length, fogOn: scene.fog ?? true, image: scene.image ?? null }), map = s.maps[mapId];
      const start = { x: int(scene.start?.x, 0, cols - 1, 'start'), y: int(scene.start?.y, 0, rows.length - 1, 'start') };
      Object.assign(map, { terrain: rows.join(''), start, ...(scene.dark && { dark: true }), ...(scene.walls?.length && { walls: list(scene.walls, 5000, 'walls').map((w) => (Array.isArray(w) && w.length === 4 && w.every((v) => Number.isFinite(v) && Math.abs(v) <= 1000) ? w : refuse('That adventure has a problem with its walls.'))) }), from: str(adv.name ?? '', 80), scene: story(scene, ctx.srd), ...(scene.exit && { exit: { x: int(scene.exit.x, 0, cols - 1, 'way out'), y: int(scene.exit.y, 0, rows.length - 1, 'way out') } }) });
      // The kids can see where they come in.
      map.fog = [...map.fog].map((c, i) => (R.feet(start, { x: i % cols, y: Math.floor(i / cols) }) <= 10 ? '1' : c)).join('');
      for (const { monster, name: called, ac, hp, x, y, hidden, stand } of list(scene.monsters ?? [], 60, 'monsters')) dmOnly.addMonster(s, { map: mapId, monster, name: called, ac, hp, x, y, hidden, stand }, ctx);
      for (const { kind, x, y, hidden, gold, items } of list(scene.props ?? [], 60, 'things')) dmOnly.addProp(s, { map: mapId, kind, x, y, hidden, gold, items });
      return mapId;
    });
    // Stairs name the place they lead to by its number, so they wait until every map is there.
    adv.scenes.forEach((scene, i) => { for (const { to, ...p } of list(scene.spots ?? [], 60, 'surprises')) dmOnly.addSpot(s, { ...p, map: made[i], ...(to != null && { to: made[to] ?? refuse('That adventure has a problem with its stairs.') }) }); });
    made.forEach((m, i) => { s.maps[m].next = made[i + 1] ?? null; });
    // players: how many are at the table. Heroes who are not made yet count as the level the story is for.
    if (a.players != null) {
      const have = Object.values(s.heroes).map((h) => h.level), level = Math.min(20, Math.max(1, Number(/\d+/.exec(adv.levels)?.[0] ?? 1))), levels = Array.from({ length: int(a.players, 1, 8, 'number of players') }, (_, i) => have[i] ?? level);
      for (const m of made) fit(s.maps[m], levels, ctx.monsters);
    }
    return { map: made[0] ?? refuse('That adventure has no scenes.') };
  },
  /** Writes the story of one map: what to read out, notes, rolls, ideas, where heroes start and which map comes next. */
  updateScene(s, a, { srd }) {
    const map = own(s.maps, a.map, 'map');
    map.scene = story(a.scene, srd);
    if ('next' in a) map.next = a.next === null ? null : a.next === map.id ? refuse('A map cannot lead to itself.') : own(s.maps, a.next, 'map').id;
    if ('start' in a) map.start = { x: int(a.start?.x, 0, map.cols - 1, 'start'), y: int(a.start?.y, 0, map.rows - 1, 'start') };
    if ('exit' in a) map.exit = { x: int(a.exit?.x, 0, map.cols - 1, 'way out'), y: int(a.exit?.y, 0, map.rows - 1, 'way out') };
  },
  /** Each campaign has its own heroes, maps and notes. The ones not being played wait on the shelf. */
  newCampaign(s, a) {
    if (Object.keys(s.shelf ?? {}).length >= 20) refuse('Delete an old campaign first.');
    const fresh = { ...newState(), name: name(a.name), world: oneOf(a.world, Object.keys(WORLDS), 'world') };
    if (a.heroes) fresh.heroes = structuredClone(s.heroes);
    swapCampaign(s, fresh);
  },
  openCampaign(s, a, { book }) {
    const next = own(s.shelf ?? {}, a.campaign, 'campaign');
    delete s.shelf[a.campaign];
    swapCampaign(s, next);
    for (const map of Object.values(s.maps)) for (const t of Object.values(map.tokens)) if (Object.hasOwn(book, t.monster ?? '')) Object.assign(t, faceOf(t, dressMonsters(book, s.world)[t.monster]));
  },
  deleteCampaign(s, a) { own(s.shelf ?? {}, a.campaign, 'campaign'); delete s.shelf[a.campaign]; },
  updateMap(s, a) {
    const map = own(s.maps, a.map, 'map');
    if ('name' in a) map.name = name(a.name);
    if ('told' in a) map.told = !!a.told;
    // For when the heroes reach their goal without beating every monster.
    if ('finished' in a) map.finished = !!a.finished;
    // Steps the Game Master did not want. The guide leaves them out from now on.
    if ('skip' in a) map.skipped = [...new Set([...(map.skipped ?? []), str(a.skip, 120)])].slice(-100);
    if ('fogOn' in a) { map.fogOn = !!a.fogOn; lookAround(map, heroSpots(map)); }
    // The walls of a picture map can be put aside, when the file had them wrong.
    if ('walls' in a && (a.walls ? map.noWalls : map.walls)) { if (a.walls) { map.walls = map.noWalls; delete map.noWalls; } else { map.noWalls = map.walls; delete map.walls; } }
    if ('dark' in a) { map.dark = !!a.dark; delete map.glow; }
    if ('fogAll' in a) map.fog = grid(map.cols, map.rows, a.fogAll ? '1' : '0');
  },
  deleteMap(s, a) {
    const map = own(s.maps, a.map, 'map');
    for (const tid of Object.keys(map.tokens)) dropToken(s, map, tid);
    delete s.maps[map.id];
    if (s.activeMap === map.id) s.activeMap = Object.keys(s.maps)[0] ?? null;
  },
  showMap(s, a) { s.activeMap = own(s.maps, a.map, 'map').id; },
  paint(s, a) {
    const map = own(s.maps, a.map, 'map'), layer = oneOf(a.layer, ['fog', 'terrain'], 'layer');
    const ch = oneOf(a.value, layer === 'fog' ? ['0', '1'] : Object.keys(R.TERRAIN), 'brush'), cells = [...map[layer]];
    if (!Array.isArray(a.cells) || a.cells.length > cells.length) refuse('That is too much paint.');
    for (const c of a.cells) cells[int(c, 0, cells.length - 1)] = ch;
    map[layer] = cells.join('');
  },
  /** Whose go it is outside a fight. Anybody may still join in. */
  spotlight(s, a) { s.spot = own(s.heroes, a.hero, 'hero').id; },
  /** On to the next part: the map they leave is finished, and every hero arrives on the new one. */
  travel(s, a, ctx) {
    const map = own(s.maps, a.map, 'map'), from = s.maps[s.activeMap];
    if (s.encounter) refuse('Finish the fight first.');
    if (from && from !== map && from.next === map.id) from.finished = true;
    delete s.road;
    Object.assign(s, { tries: [], reply: null, victory: null });
    delete s.recap;
    dmOnly.showMap(s, { map: map.id });
    const here = heroSpots(map).map((t) => t.heroId);
    if (Object.keys(s.heroes).some((h) => !here.includes(h))) dmOnly.addHeroes(s, { map: map.id, ...map.start }, ctx);
  },
  addHeroes(s, a, { srd }) {
    layFinds(own(s.maps, a.map, 'map'));
    const map = own(s.maps, a.map, 'map'), here = new Set(Object.values(map.tokens).map((t) => t.heroId));
    let n = 0;
    for (const h of Object.values(s.heroes)) {
      if (here.has(h.id)) continue;
      const t = { id: id(), heroId: h.id, size: 1, ...freeCell(map, int(a.x ?? 1, 0, map.cols - 1), int(a.y ?? 1, 0, map.rows - 1), 1) };
      map.tokens[t.id] = t;
      n++;
    }
    // Where the heroes go, every screen goes too, unless a fight still holds them on another map.
    const moves = map.id !== s.activeMap && !(s.encounter && s.encounter.mapId !== map.id);
    if (!n && !moves) refuse('Every hero is already on this map.');
    if (moves) s.activeMap = map.id;
    eyes(s, srd);
    lookAround(map, heroSpots(map));
  },
  addMonster(s, a, { monsters }) {
    const map = own(s.maps, a.map, 'map'), m = a.monster ? own(monsters, a.monster, 'monster') : null, count = int(a.count ?? 1, 1, 12, 'count');
    if (Object.keys(map.tokens).length + count > 150) refuse('That map is full.');
    const base = a.name ? name(a.name) : m?.name ?? refuse('A name is needed.');
    // The first one gets its number when a second one turns up.
    const same = Object.values(map.tokens).filter((t) => t.base === base), top = Math.max(0, ...same.map((t) => Number(/ (\d+)$/.exec(t.name)?.[1] ?? 1)));
    if (same.length === 1 && same[0].name === base) same[0].name = `${base} 1`;
    for (let i = 0; i < count; i++) {
      const hp = int(a.hp ?? m?.hp ?? 10, 1, 2000, 'HP');
      const t = {
        id: id(), base, name: count > 1 || same.length ? `${base} ${top + i + 1}` : base, monster: a.monster ?? null, ...(a.stand && { stand: true }), ...faceOf(a, m), size: m?.size ?? 1, ac: int(a.ac ?? m?.ac ?? 10, 1, 40, 'armour class'),
        hp, maxHp: hp, dex: m?.dex ?? 0, attacks: m?.attacks ?? [], conditions: [], hidden: !!a.hidden, ...freeCell(map, int(a.x ?? Math.floor(map.cols / 2), 0, map.cols - 1), int(a.y ?? Math.floor(map.rows / 2), 0, map.rows - 1), m?.size ?? 1),
      };
      map.tokens[t.id] = t;
    }
  },
  updateToken(s, a, { srd }) {
    const { token } = findToken(s, a.token);
    if (token.heroId) refuse('Change heroes on their sheet.');
    if ('hidden' in a) {
      token.hidden = !!a.hidden;
      // One that jumps out in the middle of a fight takes part from now on.
      if (!token.hidden && token.hp > 0 && s.encounter && s.maps[s.encounter.mapId].tokens[token.id]) addTurns(s, [token], srd);
    }
    if ('name' in a) token.name = name(a.name);
    if ('delta' in a) hurt(token, token.maxHp, int(a.delta, -2000, 2000));
    if ('conditions' in a) token.conditions = ids(a.conditions, srd.conditions, 15, 'condition');
  },
  door(s, a) {
    const map = own(s.maps, a.map, 'map'), i = int(a.cell, 0, map.terrain.length - 1), now = map.terrain[i];
    if (!'DO'.includes(now)) refuse('There is no door there.');
    map.terrain = map.terrain.slice(0, i) + (now === 'D' ? 'O' : 'D') + map.terrain.slice(i + 1);
    if (now === 'D') lookAround(map, heroSpots(map));
    map.knocks = (map.knocks ?? []).filter((k) => k.cell !== i);
  },
  /** The answer to a knock when the door stays shut for now. */
  leaveDoor(s, a) { const map = own(s.maps, a.map, 'map'); map.knocks = (map.knocks ?? []).filter((k) => k.cell !== a.cell); },
  /** Sets monsters aside when there are too many for this party, or brings them back. */
  fitFight(s, a, { monsters }) {
    const map = own(s.maps, a.map, 'map');
    if (s.encounter?.mapId === map.id) refuse('Finish the fight first.');
    if (a.back) {
      for (const t of map.spare ?? []) map.tokens[t.id] = { ...t, ...freeCell(map, t.x, t.y, t.size) };
      map.spare = [];
      for (const t of Object.values(map.tokens)) if (t.was) { Object.assign(t, t.was, t.hp > 0 && { hp: t.was.maxHp }); delete t.was; }
      return;
    }
    if (!fit(map, R.partyOn(s, map).map((h) => h.level), monsters)) refuse('This fight already fits your heroes.');
  },
  /** Practice runs on a copy. The real game waits in practice.saved and comes back untouched at the end. */
  startPractice(s, a, ctx) {
    if (s.practice) refuse('You are already practising.');
    const { auth, sessions, shelf, coach, limits, house, ...saved } = structuredClone(s), party = oneOf(a.party, ['mine', 'ready'], 'party');
    if (party === 'mine' && !Object.keys(s.heroes).length) refuse('Make a hero first, or use the ready-made ones.');
    if (party === 'ready') {
      s.heroes = {};
      for (const m of Object.values(s.maps)) for (const t of Object.values(m.tokens)) if (t.heroId) delete m.tokens[t.id];
      Object.assign(s, { encounter: null, requests: [], rolls: [] });
      for (const [called, cls, species, background, colour] of READY_PARTY) {
        const c = ctx.srd.classes[cls], bg = ctx.srd.backgrounds[background], abilities = Object.fromEntries(Object.keys(R.ABILITIES).map((k, n) => [k, R.READY_SCORES[cls][n]]));
        everyone.createHero(s, { name: called, class: cls, species, kind: Object.keys(ctx.srd.species[species].kinds)[0], background, colour, abilities, skills: R.readySkills(c, bg, abilities, ctx.srd), spells: R.READY_SPELLS[cls] ?? [] }, ctx);
      }
    }
    const styles = Object.keys(STYLES).filter((k) => k !== 'me');
    s.practice = { saved, styles: Object.fromEntries(Object.keys(s.heroes).map((h, n) => [h, styles[n % styles.length]])) };
  },
  practiceStyle(s, a) {
    if (!s.practice) refuse('There is no practice running.');
    s.practice.styles[own(s.heroes, a.hero, 'hero').id] = oneOf(a.style, Object.keys(STYLES), 'style');
  },
  /** How much help the Game Master wants, the lessons they finished, and how far they are from running a story to writing one. */
  coach(s, a) {
    const c = (s.coach ??= {});
    if ('off' in a) c.off = !!a.off;
    // Finished lessons can be shown again. The badges for reading them stay.
    if ('done' in a) { c.done = ids(a.done, LESSONS, 100, 'lesson'); c.read = [...new Set([...(c.read ?? []), ...c.done])]; }
    if ('path' in a) c.path = ids(a.path, PATH, 3, 'step');
    // first: they choose what a monster does, or how to answer an idea, before they see what DoR would do.
    if ('first' in a) c.first = !!a.first;
  },
  /** Which local model speaks for the pretend players. No model means the built-in ones. */
  ai(s, a) {
    const url = str(a.url, 200, 'address'), at = URL.canParse(url) ? new URL(url) : null;
    if (!at || !/^https?:$/.test(at.protocol) || at.username || at.password) refuse('Write the address like http://localhost:11434.');
    s.ai = { url: at.origin, model: a.model ? str(a.model, 100, 'model') : null };
  },
  endPractice(s) {
    if (!s.practice) refuse('There is no practice running.');
    const { saved } = s.practice, { ai } = s;
    for (const k of Object.keys(s)) if (!KEEP.includes(k)) delete s[k];
    Object.assign(s, saved, ai && { ai });
    did(s, 'practice');
  },
  removeToken(s, a) { const { map, token } = findToken(s, a.token); dropToken(s, map, token.id); },
  applyDamage(s, a, { srd, monsters }) {
    const r = s.rolls.find((x) => x.id === a.roll && x.kind === 'damage') ?? refuse('That damage has gone from the list.');
    const { map, token } = findToken(s, a.target);
    if (r.applied.includes(token.id)) refuse('That one already took this damage.');
    let cut = a.none ? 'none' : a.half ? 'half' : null;
    if (a.dodge) {
      if (!r.save) refuse('Nobody can dodge that.');
      const stats = Object.hasOwn(monsters, token.monster ?? '') ? monsters[token.monster].stats : null, h = s.heroes[token.heroId];
      const mod = h ? R.saveBonus(h, srd, r.save) : R.mod(stats?.[Object.keys(R.ABILITIES).indexOf(r.save)] ?? 10), d = d20('normal', a.dice), total = d.kept + mod, safe = total >= r.saveDc;
      if (safe) cut = r.half ? 'half' : 'none';
      log(s, { kind: 'check', who: h ? heroWho(h) : { name: token.name, tokenId: token.id, ...look(token) }, label: `${R.ABILITIES[r.save]} save`, secret: !visible(map, token), adv: 'normal', ...d, mod, total, outcome: safe ? 'success' : 'fail', dc: r.saveDc, showDc: false });
      // The damage stays the newest roll, so the next step follows from it.
      s.rolls.push(s.rolls.splice(s.rolls.indexOf(r), 1)[0]);
    }
    const raging = s.heroes[token.heroId]?.raging && /^(bludgeoning|piercing|slashing)$/i.test(r.type), some = cut === 'none' ? 0 : cut === 'half' ? Math.floor(r.total / 2) : r.total, amount = raging ? Math.floor(some / 2) : some;
    if (r.caught) r.took[token.id] = amount; else r.took = amount;
    if (raging && some) r.raged = s.heroes[token.heroId].name;
    if (token.heroId) {
      const h = s.heroes[token.heroId], up = h.hp > 0;
      hurt(h, R.maxHp(h, srd), -amount);
      shaken(s, h, amount);
      // Gentle start: everyone gets a turn before anyone can fall.
      if (up && h.hp <= 0 && s.gentle !== false && s.encounter?.mapId === map.id && s.encounter.round === 1) { h.hp = 1; r.spared = h.name; }
      // Being hit while down counts as a bad death save, and a critical hit as two.
      if (!up && amount > 0) h.death = { good: 0, bad: Math.min(3, (h.death?.bad ?? 0) + (r.crit ? 2 : 1)) };
    }
    else {
      const up = token.hp > 0;
      // Hitting a friend is the end of that.
      if (amount > 0) { delete token.friend; earn(s.heroes[r.who.heroId], 'hit'); }
      hurt(token, token.maxHp, -amount);
      if (up && token.hp <= 0) deed(s, r.who.heroId, R.fightWon(s) ? 55 : 42, `${R.fightWon(s) ? 'Won the fight against' : 'Beat'} ${token.name} with ${r.label}`);
      else if (amount > 0) deed(s, r.who.heroId, r.total, `Hit ${token.name} for ${amount} with ${r.label}`);
    }
    r.applied.push(token.id);
  },
  askRoll(s, a, { srd }) {
    const heroIds = ids(a.heroIds, s.heroes, 20, 'hero');
    if (!heroIds.length) refuse('Pick at least one hero.');
    const label = keyLabel(a.key, srd);
    if (a.key === 'death' && heroIds.some((h) => s.heroes[h].hp > 0 || R.deathDone(s.heroes[h]))) refuse('A death save is only for a hero who is down and still in danger.');
    const door = a.door && { map: own(s.maps, a.door.map, 'map').id, cell: int(a.door.cell, 0, s.maps[a.door.map].terrain.length - 1) };
    if (door) dmOnly.leaveDoor(s, door);
    if (s.requests.length >= 20) refuse('Close some open rolls first.');
    const friend = a.friend?.map((k) => findToken(s, k).token.id);
    if (a.try) { const t = s.tries?.find((x) => x.id === a.try); if (t) { earn(s.heroes[t.hero], 'idea'); did(s, 'yes'); } s.tries = (s.tries ?? []).filter((t) => t.id !== a.try); s.reply = null; }
    s.requests.push({
      id: id(), heroIds, key: a.key, label: str(a.label ?? '', 80) || label, dc: a.key === 'death' ? 10 : a.dc == null ? null : int(a.dc, 1, 40, 'target number'), showDc: !!a.showDc,
      adv: oneOf(a.adv ?? 'normal', ['normal', 'advantage', 'disadvantage'], 'way to roll'), success: str(a.success ?? '', 500), fail: str(a.fail ?? '', 500), results: {}, ...(door && { door }), ...(friend && { friend }),
    });
  },
  closeRequest(s, a) { s.requests = s.requests.filter((r) => r.id !== a.request); },
  startEncounter(s, a, { srd }) {
    // Hidden monsters stay out of it, unless they are the only ones here. Then they jump out.
    const map = own(s.maps, a.map, 'map'), foes = R.wave(map), tokens = [...heroSpots(map), ...foes];
    for (const t of foes) t.hidden = false;
    if (!tokens.length) refuse('Put some pieces on the map first.');
    // Nobody can fight through a shut door, so whoever starts it opens the way.
    for (const cell of R.doorsBetween(map, heroSpots(map).filter((t) => s.heroes[t.heroId].hp > 0))) dmOnly.door(s, { map: map.id, cell });
    s.requests = s.requests.filter((r) => r.key !== 'initiative');
    s.resting = false;
    s.reply = null;
    s.victory = null;
    delete s.recap;
    s.encounter = { mapId: map.id, order: [], turn: null, round: 1 };
    s.activeMap = map.id;
    addTurns(s, tokens, srd);
  },
  /** Every hero is down. again: they wake up rested where the map begins, and the monsters are weaker. rescue, prison: they wake up rested, the monsters are gone, and the story goes on. */
  lostFight(s, a, ctx) {
    const how = oneOf(a.how, ['again', 'rescue', 'prison'], 'way on'), map = s.maps[s.encounter?.mapId ?? s.activeMap] ?? refuse('There is no map.'), party = heroSpots(map), foes = Object.values(map.tokens).filter((t) => !t.heroId && !R.out(t));
    if (!party.length || party.some((t) => s.heroes[t.heroId].hp > 0)) refuse('Somebody is still up.');
    if (s.encounter) dmOnly.endEncounter(s);
    dmOnly.longRest(s, {}, ctx);
    map.lost = (map.lost ?? 0) + 1;
    if (how === 'again') {
      for (const t of foes) soften(t, 0.5);
      if (map.start) for (const t of party) Object.assign(t, freeCell(map, map.start.x, map.start.y, 1));
    } else {
      map.spare = [...(map.spare ?? []), ...foes];
      for (const t of foes) delete map.tokens[t.id];
    }
    jot(s, 'fight', { again: 'They lost a fight, and got up to try again.', rescue: 'They lost a fight, and a friend rescued them.', prison: 'They lost a fight, woke up as prisoners, and got away.' }[how]);
  },
  joinEncounter(s, a, { srd }) {
    if (!s.encounter) refuse('There is no fight right now.');
    const { map, token } = findToken(s, a.token);
    if (map.id !== s.encounter.mapId) refuse('That piece is on a different map.');
    addTurns(s, [token], srd);
  },
  setInitiative(s, a) {
    const o = s.encounter?.order.find((x) => x.tokenId === a.token) ?? refuse('That piece is not in the fight.');
    o.init = int(a.init, -10, 60, 'initiative');
    sortTurns(s.encounter);
    const { token } = findToken(s, a.token);
    if (token.heroId) {
      for (const q of s.requests) if (q.key === 'initiative') q.heroIds = q.heroIds.filter((x) => x !== token.heroId);
      s.requests = s.requests.filter((q) => q.heroIds.some((x) => !q.results[x]));
    }
  },
  /** A monster's whole attack in one press: the roll to hit, the damage and any dodge. The Game Master can still roll each part by hand. */
  strike(s, a, ctx) {
    const { roll } = everyone.attack(s, { token: a.token, attack: a.attack, target: a.target }, ctx), hit = s.rolls.find((r) => r.id === roll);
    if (hit.outcome === 'miss') return { roll };
    const { roll: damage } = everyone.damage(s, { roll }, ctx);
    if (hit.save) dmOnly.applyDamage(s, { roll: damage, target: a.target, dodge: true }, ctx);
    return { roll: damage };
  },
  endEncounter(s) {
    // Whoever struck last tells everyone how they did it.
    const map = s.maps[s.encounter?.mapId], beaten = R.fightWon(s) && s.rolls.findLast((r) => r.kind === 'damage' && s.heroes[r.who.heroId] && map.tokens[r.target?.tokenId]?.hp <= 0);
    if (R.fightWon(s)) {
      did(s, 'fight');
      const foes = Object.values(map.tokens).filter((t) => !t.heroId && !t.friend && s.encounter.order.some((o) => o.tokenId === t.id));
      if (foes.length) jot(s, 'fight', `They beat ${count(foes)}.${beaten ? ` ${s.heroes[beaten.who.heroId].name} struck the last blow.` : ''}`);
    }
    if (beaten) s.victory = { hero: beaten.who.heroId, foe: beaten.target.name };
    for (const t of Object.values(map?.tokens ?? {})) delete t.spent;
    s.encounter = null;
    calm(s);
    s.requests = s.requests.filter((r) => r.key !== 'initiative' && r.key !== 'death');
  },
};

// These belong to the table, not to one campaign.
const KEEP = ['auth', 'sessions', 'shelf', 'coach', 'limits', 'house'];
/** What the Game Master learned here, and in a saved game, together. Unknown words in the file are left out. */
export function bothCoaches(now = {}, saved = {}) {
  const known = { done: LESSONS, read: LESSONS, path: PATH, deeds: table(DM_BADGES) }, off = now.off ?? saved?.off;
  return { ...(typeof off === 'boolean' && { off }), ...Object.fromEntries(Object.entries(known).map(([k, all]) => [k, [...new Set([now[k], saved?.[k]].flatMap((v) => (Array.isArray(v) ? v : [])))].filter((x) => typeof x === 'string' && Object.hasOwn(all, x))])) };
}
function swapCampaign(s, next) {
  if (s.practice) refuse('End the practice first.');
  const { auth, sessions, shelf = {}, ai, coach, limits, house, ...now } = s;
  for (const k of Object.keys(s)) delete s[k];
  Object.assign(s, next, { auth, sessions, shelf: { ...shelf, [id()]: now } }, ai && { ai }, coach && { coach }, limits && { limits }, house && { house });
}
/** Checks the story of one scene, from a file or from the editor. */
function story(scene, srd) {
  const list = (v, max, what) => (Array.isArray(v) && v.length <= max ? v : refuse(`That story has a problem with its ${what}.`));
  const rollsOf = (from) => list(from ?? [], 20, 'rolls').map((q) => ({ label: str(q?.label, 80) || keyLabel(q.key, srd), key: (keyLabel(q.key, srd), q.key), dc: q.dc == null ? null : int(q.dc, 1, 40, 'target number'), success: str(q.success ?? '', 500), fail: str(q.fail ?? '', 500), ...(q.when != null && { when: oneOf(q.when, Object.keys(R.WHEN), 'time for that roll') }) }));
  const ideas = list(scene?.ideas ?? [], 20, 'ideas').map((x) => str(x, 300)).filter(Boolean);
  const letters = list(scene?.letters ?? [], 10, 'letters').map((x) => ({ title: str(x?.title ?? '', 80, 'title') || 'A letter', text: str(x?.text ?? '', 2000, 'letter') })).filter((x) => x.text);
  // A short scene in the middle of this map, played with every screen face down.
  const paper = scene?.paper && { title: str(scene.paper.title, 80, 'title') || refuse('A scene on paper needs a title.'), read: str(scene.paper.read ?? '', 2000), notes: str(scene.paper.notes ?? '', 2000, 'note'), rolls: rollsOf(scene.paper.rolls), end: str(scene.paper.end ?? '', 1000) };
  return { ...(paper && { paper }), letters, mood: scene?.mood == null ? null : oneOf(scene.mood, Object.keys(R.MOODS), 'mood'), ideas, goal: str(scene?.goal ?? '', 160, 'goal'), read: str(scene?.read ?? '', 2000), out: str(scene?.out ?? '', 1000), teaser: str(scene?.teaser ?? '', 300), notes: str(scene?.notes ?? '', 5000, 'note'), rolls: rollsOf(scene?.rolls) };
}

/** The nearest spot to x, y where a piece `size` squares wide fits, clear of walls, doors and other pieces. */
function freeCell(map, x, y, size) {
  const cells = Array.from({ length: size * size }, (_, i) => [i % size, Math.floor(i / size)]);
  const taken = new Set();
  for (const t of [...Object.values(map.tokens), ...Object.values(map.props ?? {})]) for (let i = 0; i < t.size; i++) for (let j = 0; j < t.size; j++) taken.add(`${t.x + i},${t.y + j}`);
  // First somewhere on this side of the walls, then in any room. A big monster may only fit over a wall, so the last try allows that.
  const way = R.walk(map, { x, y });
  for (const [near, strict] of [[true, true], [false, true], [false, false]]) for (let r = 0; r < Math.max(map.cols, map.rows); r++) {
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      const cx = x + dx, cy = y + dy;
      if (Math.max(Math.abs(dx), Math.abs(dy)) === r && cx >= 0 && cy >= 0 && cx + size <= map.cols && cy + size <= map.rows && (!near || way[cy * map.cols + cx] < Infinity) && !cells.some(([i, j]) => taken.has(`${cx + i},${cy + j}`) || (strict && R.solidAt(map, (cy + j) * map.cols + cx + i)))) return { x: cx, y: cy };
    }
  }
  return { x, y };
}

/** On dark maps, each hero's piece carries what it needs to see: how good their eyes are, and whether they hold a light. */
function eyes(s, srd) {
  for (const map of Object.values(s.maps)) if (map.dark) for (const t of heroSpots(map)) { const h = s.heroes[t.heroId]; if (h) Object.assign(t, { see: R.nightEyes(h, srd), lit: !!h.lit }); }
}
const SIGHT = 8, SIGHT_PICTURE = 2; // Squares. A picture may have walls the app cannot see, so heroes clear less there.
/** Clears the fog a hero can see through from each of these squares. Walls and shut doors stop the view, but can be seen themselves. */
function lookAround(map, spots) {
  if (!map.fogOn) return;
  // In a dark place they learn only what a light or good eyes can show them.
  if (map.dark) {
    const fog = [...map.fog], all = [...spots.map((a) => [a]), heroSpots(map)];
    for (const some of all) [...R.glow(map, some)].forEach((v, i) => { if (v !== '0') fog[i] = '1'; });
    map.fog = fog.join('');
    return;
  }
  const { cols, rows } = map, far = map.image && !map.walls ? SIGHT_PICTURE : SIGHT, fog = [...map.fog], solid = (x, y) => '#D'.includes(map.terrain[y * cols + x]);
  for (const a of spots) for (let y = Math.max(0, a.y - far); y <= Math.min(rows - 1, a.y + far); y++) for (let x = Math.max(0, a.x - far); x <= Math.min(cols - 1, a.x + far); x++) {
    if (Math.hypot(x - a.x, y - a.y) > far + 0.5 || (solid(x, y) && (x !== a.x || y !== a.y)) || !R.sees(map, a, { x, y })) continue;
    fog[y * cols + x] = '1';
    for (let j = Math.max(0, y - 1); j <= Math.min(rows - 1, y + 1); j++) for (let i = Math.max(0, x - 1); i <= Math.min(cols - 1, x + 1); i++) if (solid(i, j) && (!map.walls || R.sees(map, { x, y }, { x: i, y: j }))) fog[j * cols + i] = '1';
  }
  map.fog = fog.join('');
}
const heroSpots = (map) => Object.values(map.tokens).filter((t) => t.heroId);

const READY_PARTY = [['Bram', 'fighter', 'human', 'soldier', 'red'], ['Wren', 'cleric', 'dwarf', 'acolyte', 'yellow'], ['Tansy', 'rogue', 'halfling', 'criminal', 'green'], ['Orrin', 'wizard', 'elf', 'sage', 'blue']];

/** Runs one action on a copy, so a refused action never leaves the game half changed. */
export function act(state, action, ctx) {
  const type = action?.type, next = structuredClone(state);
  const fn = typeof type === 'string' && (Object.hasOwn(everyone, type) ? everyone[type] : Object.hasOwn(dmOnly, type) ? (ctx.dm ? dmOnly[type] : refuse('Only the Game Master can do that.')) : null);
  if (!fn) refuse('Unknown action.');
  ctx = { ...ctx, book: ctx.monsters, srd: dress(ctx.srd, next.world), monsters: dressMonsters(ctx.monsters, next.world) };
  eyes(next, ctx.srd);
  const result = fn(next, action, ctx) ?? {};
  eyes(next, ctx.srd);
  for (const m of Object.values(next.maps)) if (m.dark && (m.id === next.activeMap || m.id === action.map || !m.glow)) m.glow = R.glow(m, heroSpots(m));
  follow(next);
  // Nobody holds on to a spell while they are down, or gone.
  endLasting(next, (x) => x.hero && (!next.heroes[x.hero] || (x.conc && (next.heroes[x.hero].hp <= 0 || next.heroes[x.hero].conditions.some((c) => ['incapacitated', 'paralyzed', 'petrified', 'stunned', 'unconscious'].includes(c))))), 'you cannot hold on to it now');
  // A condition that somebody took off by hand needs no counting any more.
  if (next.lasting) next.lasting = next.lasting.filter((x) => { const t = x.token && Object.values(next.maps).map((m) => m.tokens[x.token]).find(Boolean); return !x.token || (t && (t.heroId ? next.heroes[t.heroId] : t).conditions.includes(x.condition)); });
  fallen(next);
  // Nobody rolls a death save once they are awake again.
  next.requests = next.requests.filter((q) => q.key !== 'death' || q.heroIds.some((h) => next.heroes[h]?.hp <= 0 && !R.deathDone(next.heroes[h])));
  return { state: next, result };
}

/** What one screen may know. Kids never receive hidden pieces, monster numbers, secret targets or GM notes. */
export function viewFor(s, dm) {
  const { auth, sessions, shelf = {}, ...open } = s, world = s.world ?? 'fantasy';
  if (dm) return { dm: true, ...open, world, shelf: Object.entries(shelf).map(([k, c]) => ({ id: k, name: c.name, world: c.world ?? 'fantasy', heroes: Object.values(c.heroes).map((h) => h.name), maps: Object.keys(c.maps).length })), practice: s.practice && { styles: s.practice.styles } };
  const map = s.maps[s.activeMap], shown = map ? Object.values(map.tokens).filter((t) => visible(map, t)) : [];
  const shownIds = new Set(shown.map((t) => t.id));
  const e = s.encounter;
  return {
    dm: false, world, spot: s.spot ?? null, practice: !!s.practice, paused: s.paused ?? null, away: s.away?.id ?? null, shop: s.shop?.open ? s.shop : null, name: s.name, kidsMove: s.kidsMove, pixels: s.pixels, clock: !!s.clock, house: s.house ?? [], tips: s.tips, heroes: s.heroes, resting: !!s.resting, ending: s.ending ?? null, tales: s.tales ?? [], road: s.road ?? null, story: map ? R.storyFor(s, map) : null, letters: s.letters ?? [], journal: s.journal ?? [], recap: s.recap ?? null, talk: s.talk ?? null, tries: (s.tries ?? []).map(({ key, ...t }) => t), reply: s.reply ?? null, find: s.find ?? null, points: (s.points ?? []).filter((p) => p.map === s.activeMap), lasting: (s.lasting ?? []).filter((x) => !x.token || shownIds.has(x.token)).map((x) => (x.cells && x.map !== s.activeMap ? { ...x, cells: undefined } : x)), faded: s.faded && (!s.faded.token || shownIds.has(s.faded.token)) ? s.faded : null, victory: s.victory ?? null, music: { mood: R.moodNow(s), volume: s.music?.volume ?? 0.6, effects: s.music?.effects ?? 0.7 },
    map: map && {
      id: map.id, cols: map.cols, rows: map.rows, image: map.image, ...(map.walls && { walls: R.knownWalls(map) }), fogOn: map.fogOn, fog: map.fog, ...(map.dark && { dark: true, glow: map.glow }), unseen: map.fogOn, sparks: s.finds === false ? [] : (map.sparks ?? []).filter((c) => !map.fogOn || map.fog[c] === '1'),
      terrain: map.fogOn ? [...map.terrain].map((c, i) => (map.fog[i] === '1' ? c : '0')).join('') : map.terrain,
      // What is inside stays a secret until somebody opens it.
      props: Object.fromEntries(Object.values(map.props ?? {}).filter((p) => visible(map, p)).map((p) => [p.id, { id: p.id, kind: p.kind, size: p.size, x: p.x, y: p.y, open: p.open, ...(p.open && { gold: p.gold, items: p.items }) }])),
      // Stairs, and traps that somebody found. What they do stays a secret.
      spots: Object.fromEntries(Object.values(map.spots ?? {}).filter((p) => p.seen && (p.what === 'stairs' || p.what === 'trap') && visible(map, p)).map((p) => [p.id, { id: p.id, what: p.what, title: p.what === 'trap' ? p.title : '', x: p.x, y: p.y, size: p.size, done: !!p.done }])),
      tokens: Object.fromEntries(shown.map((t) => [t.id, t.heroId ? t : { id: t.id, name: t.name, ...look(t), size: t.size, x: t.x, y: t.y, conditions: t.conditions, status: R.heroStatus(t.hp, t.maxHp), ...(t.friend && { friend: true }), ...(R.guest(t) && { person: true }) }])),
    },
    requests: s.requests.map(({ id, heroIds, key, label, dc, showDc, adv, results, trap }) => ({ id, heroIds, key, label, adv, results, dc: showDc ? dc : null, ...(trap && { trap: true }) })),
    rolls: s.rolls.filter((r) => !r.secret && !(r.target && !shownIds.has(r.target.tokenId) && !s.heroes[r.who.heroId])).map(({ dc, showDc, ac, spared, door, friend, words, trap, lost, ...r }) => ({ ...r, ...(r.caught && { caught: r.caught.filter((k) => shownIds.has(k)), ...(r.took && { took: Object.fromEntries(Object.entries(r.took).filter(([k]) => shownIds.has(k))) }) }), ...(r.applied && r.caught && { applied: r.applied.filter((k) => shownIds.has(k)) }), dc: showDc ? dc : null, ...(r.held && { outcome: null, text: '' }),
      // A hero who misses may know by how much.
      ...(r.kind === 'attack' && r.outcome === 'miss' && s.heroes[r.who.heroId] && { need: ac }) })),
    encounter: e && e.mapId === s.activeMap ? { round: e.round, started: !!e.turn, won: R.fightWon(s), cheers: e.cheers ?? [], turn: shownIds.has(e.turn) ? e.turn : null, down: e.down ?? {}, ...(map.tokens[e.turn]?.heroId && { from: e.from, did: e.did, hits: e.hits ?? 0, bonus: !!e.bonus, dash: !!e.dash, stood: !!e.stood, hurry: !!e.hurry }), order: e.order.filter((o) => shownIds.has(o.tokenId)).map(({ tokenId, init }) => ({ tokenId, ready: init != null })) } : null,
  };
}
