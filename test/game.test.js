import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import test from 'node:test';
import { act, bothCoaches, newState, putRight, Refused, viewFor } from '../game.js';
import { DM_BADGES, DM_SHELVES, dmBadges, HERO_BADGES, HERO_SHELVES, heroBadges, TEACH, teachNext } from '../public/badges.js';
import { decideFirst, dmTour, ideasFor, nextSteps, playerNext, playerTour } from '../public/guide.js';
import { linesFor } from '../public/fightsheet.js';
import { sumHelp, sumOf, sumText } from '../public/maths.js';
import { diceOf, facesOf } from '../public/dice.js';
import { SONGS } from '../public/music.js';
import { momentsFor, playsFor, SOUNDS, soundsFor, spellSound } from '../public/sfx.js';
import { monsters } from '../monsters.js';
import { GUIDES } from '../public/guides.js';
import { areaOf, breathsOf, covers, coversFrom, lasts } from '../public/spells.js';
import { qr } from '../public/qr.js';
import * as R from '../public/rules.js';
import * as G from '../public/grow.js';
import * as J from '../public/journal.js';
import { somebody } from '../public/people.js';
import { HEM, tatter } from '../public/cloth.js';
import { clutter } from '../public/clutter.js';
import { CONCEPTS, newIdea } from '../public/concepts.js';
import { CannotRead, convert, finder, trapFrom } from '../public/convert.js';
import { attackFrom, backgroundsFrom, itemsFrom, monsterFrom, speciesFrom, spellFrom } from '../open5e.js';
import { options, plans, spotting } from '../public/options.js';
import { numbered, pagesFor, shown } from '../public/tiles.js';
import { skyTint, sunTimes } from '../public/sky.js';
import { dress, dressMonsters, toAdventure, WORLDS } from '../public/worlds.js';

const load = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url)));
const srd = load('../public/srd.json');

function table() {
  let state = newState();
  const run = (dm) => (type, a = {}) => {
    const out = act(state, { type, ...a }, { dm, srd, monsters });
    state = JSON.parse(JSON.stringify(out.state));
    return out.result;
  };
  return { dm: run(true), kid: run(false), get s() { return state; }, last: () => state.rolls.at(-1) };
}
const hero = (over = {}) => ({
  name: 'Mia', class: 'fighter', species: 'human', background: 'soldier', colour: 'red', skills: ['athletics', 'history'], spells: [],
  abilities: { str: 15, dex: 14, con: 13, int: 8, wis: 10, cha: 12 }, ...over,
});
function fight() {
  const t = table();
  const h = t.kid('createHero', hero()).hero, map = t.dm('addMap', { name: 'Cave', cols: 10, rows: 10 }).map;
  t.dm('addHeroes', { map });
  t.dm('addMonster', { map, monster: 'goblin-warrior', x: 5, y: 5 });
  const tokens = Object.values(t.s.maps[map].tokens);
  return { t, h, map, heroToken: tokens.find((x) => x.heroId).id, goblin: tokens.find((x) => !x.heroId).id };
}

test('a level 1 fighter gets the book numbers', () => {
  const t = table(), h = t.s.heroes[t.kid('createHero', hero()).hero] ?? Object.values(t.s.heroes)[0];
  assert.deepEqual([h.abilities.str, h.abilities.dex], [17, 15]);
  assert.equal(h.hp, 11);
  t.kid('updateHero', { hero: h.id, patch: { gear: [{ name: 'Rope', qty: 1 }, { name: 'Rope', qty: 2 }] } });
  assert.deepEqual(t.s.heroes[h.id].gear, [{ name: 'Rope', qty: 3 }]);
  assert.equal(R.armorClass(h, srd), 16);
  assert.equal(R.skillBonus(h, srd, 'athletics'), 5);
  const sword = R.attacks(h, srd).find((a) => a.id === 'greatsword');
  assert.deepEqual([sword.bonus, sword.dice], [5, '2d6+3']);
});

test('every class and species can be made and has working dice', () => {
  for (const cls of Object.keys(srd.classes)) for (const [species, sp] of Object.entries(srd.species)) {
    const t = table(), spells = Object.keys(srd.spells).filter((k) => srd.spells[k].level <= 1 && srd.spells[k].classes.includes(cls)).slice(0, 40);
    const id = t.kid('createHero', hero({ class: cls, species, kind: Object.keys(sp.kinds)[0], skills: srd.classes[cls].skills.from.slice(0, srd.classes[cls].skills.choose), spells })).hero;
    t.dm('updateHero', { hero: id, patch: { level: 20 } });
    for (const a of R.attacks(t.s.heroes[id], srd)) assert.ok(R.parseDice(a.dice), a.dice);
  }
  for (const m of Object.values(monsters)) for (const a of m.attacks) assert.ok(R.parseDice(a.dice), `${m.name} ${a.dice}`);
});

test('a real die gives the GM-written outcome, and the target number stays secret', () => {
  const t = table(), h = t.kid('createHero', hero()).hero;
  t.dm('askRoll', { heroIds: [h], key: 'skill:athletics', dc: 15, success: 'You climb up.', fail: 'You slip.' });
  const q = viewFor(t.s, false).requests[0];
  assert.equal(q.dc, null);
  assert.ok(!('success' in q));
  t.kid('answer', { request: q.id, hero: h, dice: [10] });
  assert.deepEqual([t.last().total, t.last().outcome, t.last().text, t.last().manual], [15, 'success', 'You climb up.', true]);
  assert.equal(viewFor(t.s, false).rolls[0].dc, null);
  assert.equal(t.s.requests.length, 0);
});

test('advantage takes two dice and keeps the right one', () => {
  const t = table(), h = t.kid('createHero', hero()).hero;
  t.kid('check', { hero: h, key: 'ability:str', adv: 'advantage', dice: [4, 17] });
  assert.equal(t.last().kept, 17);
  t.kid('check', { hero: h, key: 'ability:str', adv: 'disadvantage', dice: [4, 17] });
  assert.equal(t.last().kept, 4);
  assert.throws(() => t.kid('check', { hero: h, key: 'ability:str', adv: 'advantage', dice: [4] }), /two dice/);
  assert.throws(() => t.kid('check', { hero: h, key: 'ability:str', dice: [21] }), /from 1 to 20/);
});

test('attack, damage, apply', () => {
  const { t, h, goblin } = fight();
  t.kid('attack', { hero: h, attack: 'greatsword', target: goblin, dice: [10] });
  assert.equal(t.last().outcome, 'hit');
  const hit = t.last().id;
  t.kid('damage', { hero: h, roll: hit, total: 5 });
  assert.equal(t.last().total, 8);
  assert.throws(() => t.kid('damage', { hero: h, roll: hit, total: 5 }), /already/);
  assert.equal(Object.values(t.s.maps)[0].tokens[goblin].hp, 2);
  assert.throws(() => t.dm('applyDamage', { roll: t.last().id, target: goblin }), /already/);
  t.kid('attack', { hero: h, attack: 'greatsword', target: goblin, dice: [1] });
  assert.equal(t.last().outcome, 'miss');
  assert.throws(() => t.kid('damage', { hero: h, roll: t.last().id }), /missed/);
  t.kid('attack', { hero: h, attack: 'greatsword', target: goblin, dice: [20] });
  t.kid('damage', { hero: h, roll: t.last().id });
  assert.equal(t.last().dice.length, 4);
});

test('kids cannot do Game Master things or see secrets', () => {
  const { t, h, map, goblin, heroToken } = fight();
  assert.throws(() => t.kid('applyDamage', {}), /Only the Game Master/);
  assert.throws(() => t.kid('updateHero', { hero: h, patch: { level: 20 } }), /Only the Game Master/);
  assert.throws(() => t.kid('moveToken', { hero: h, token: goblin, x: 1, y: 1 }), /own hero/);
  t.kid('moveToken', { hero: h, token: heroToken, x: 3, y: 4 });
  t.dm('settings', { notes: 'the vicar did it' });
  let v = viewFor(t.s, false);
  assert.deepEqual(Object.keys(v.map.tokens[goblin]).sort(), ['conditions', 'icon', 'id', 'name', 'portrait', 'size', 'status', 'tint', 'x', 'y']);
  assert.ok(!JSON.stringify(v).includes('vicar') && !('auth' in v) && !('sessions' in viewFor(t.s, true)));
  t.dm('updateMap', { map, fogOn: true, fogAll: false });
  assert.equal(viewFor(t.s, false).map.tokens[goblin], undefined);
  assert.throws(() => t.kid('attack', { hero: h, attack: 'greatsword', target: goblin }), /not on the map/);
  t.dm('paint', { map, layer: 'fog', value: '1', cells: [55] });
  assert.ok(viewFor(t.s, false).map.tokens[goblin]);
  t.dm('updateToken', { token: goblin, hidden: true });
  t.dm('attack', { token: goblin, attack: 0, target: heroToken });
  v = viewFor(t.s, false);
  assert.equal(v.map.tokens[goblin], undefined);
  assert.equal(v.rolls.length, 0);
});

test('big monsters are placed clear of everyone else', () => {
  const { t, map, heroToken } = fight();
  const h = t.s.maps[map].tokens[heroToken];
  t.dm('addMonster', { map, monster: 'owlbear', count: 3, x: h.x, y: h.y });
  const cells = Object.values(t.s.maps[map].tokens).flatMap((p) => Array.from({ length: p.size ** 2 }, (_, i) => `${p.x + (i % p.size)},${p.y + Math.floor(i / p.size)}`));
  assert.equal(new Set(cells).size, cells.length);
});

test('initiative: real dice set the order, dead monsters are skipped, rounds count up', () => {
  const { t, h, map, goblin, heroToken } = fight();
  t.dm('startEncounter', { map });
  t.kid('answer', { request: t.s.requests[0].id, hero: h, dice: [15] });
  assert.equal(t.s.encounter.order.find((o) => o.tokenId === heroToken).init, 17);
  t.dm('setInitiative', { token: goblin, init: 5 });
  t.dm('endTurn');
  assert.equal(t.s.encounter.turn, heroToken);
  t.kid('endTurn', { hero: h });
  assert.equal(t.s.encounter.turn, goblin);
  assert.throws(() => t.kid('endTurn', { hero: h }), /not your turn/);
  assert.throws(() => t.kid('moveToken', { hero: h, token: heroToken, x: 1, y: 1 }), /your turn/);
  t.dm('endTurn');
  assert.deepEqual([t.s.encounter.turn, t.s.encounter.round], [heroToken, 2]);
  t.dm('updateToken', { token: goblin, delta: -99 });
  t.dm('endTurn');
  assert.deepEqual([t.s.encounter.turn, t.s.encounter.round], [heroToken, 3]);
  t.dm('removeToken', { token: heroToken });
  t.dm('removeToken', { token: goblin });
  assert.equal(t.s.encounter, null);
});

test('deleting a hero in a fight tidies up everything', () => {
  const { t, h, map } = fight();
  t.dm('startEncounter', { map });
  t.dm('endTurn');
  t.dm('deleteHero', { hero: h });
  assert.equal(t.s.requests.length, 0);
  viewFor(t.s, false);
  t.dm('endTurn');
});

test('levelling up adds the new HP, temporary HP soaks first', () => {
  const t = table(), h = t.kid('createHero', hero()).hero;
  t.kid('hp', { hero: h, delta: -5 });
  t.dm('updateHero', { hero: h, patch: { level: 2 } });
  assert.equal(t.s.heroes[h].hp, 13);
  t.kid('updateHero', { hero: h, patch: { tempHp: 4 } });
  t.kid('hp', { hero: h, delta: -6 });
  assert.deepEqual([t.s.heroes[h].hp, t.s.heroes[h].tempHp], [11, 0]);
});

test('play level changes the screen, not the hero, and only the Game Master can change it', () => {
  const t = table(), h = t.kid('createHero', hero({ play: '8' })).hero, before = t.s.heroes[h];
  assert.equal(before.play, '8');
  assert.throws(() => t.kid('updateHero', { hero: h, patch: { play: 'adult' } }), /Only the Game Master/);
  assert.throws(() => t.dm('updateHero', { hero: h, patch: { play: '9' } }), /from the list/);
  t.dm('updateHero', { hero: h, patch: { play: 'adult' } });
  assert.deepEqual(t.s.heroes[h], { ...before, play: 'adult' });
});

test('the picks made for young players are allowed for every class', () => {
  for (const [id, cls] of Object.entries(srd.classes)) for (const [bgId, bg] of Object.entries(srd.backgrounds)) {
    const abilities = Object.fromEntries(Object.keys(R.ABILITIES).map((k, i) => [k, R.READY_SCORES[id][i]])), spells = R.READY_SPELLS[id] ?? [], skills = R.readySkills(cls, bg, abilities, srd);
    assert.equal(skills.length, cls.skills.choose);
    assert.deepEqual([0, 1].map((l) => spells.filter((k) => srd.spells[k].level === l).length), [cls.levels[0].cantrips, cls.levels[0].prepared], id);
    table().kid('createHero', hero({ class: id, background: bgId, abilities, skills, spells }));
  }
  assert.deepEqual(Object.keys(R.SKILL_HELP).sort(), Object.keys(srd.skills).sort());
  assert.deepEqual(Object.keys(R.CONDITION_HELP).sort(), Object.keys(srd.conditions).sort());
});

test('fight difficulty follows the rules table', () => {
  const words = [1, 2, 3, 4, 5].map((n) => R.fightLevel([1, 1], Array(n).fill(0.25)).word);
  assert.deepEqual(words, ['Easy', 'Easy', 'Medium', 'Hard', 'Too hard']);
  for (const m of Object.values(monsters)) assert.ok(R.fightLevel([1], [m.cr]).xp > 0, m.name);
});

const adventures = readdirSync(new URL('../adventures/', import.meta.url)).map((f) => load(`../adventures/${f}`));

test('ready-made adventures import cleanly and can be played through', () => {
  for (const adventure of adventures) {
    const t = table(), level = Number(adventure.levels.match(/\d+/)[0]);
    t.dm('importAdventure', { adventure });
    const maps = Object.values(t.s.maps);
    assert.equal(maps.length, adventure.scenes.length);
    maps.forEach((map, n) => {
      const where = `${adventure.name}, ${map.name}`, foes = Object.values(map.tokens), at = (x, y) => map.terrain[y * map.cols + x];
      // Walk from the start over everything but walls, water and lava.
      const reach = new Set([`${map.start.x},${map.start.y}`]);
      for (const c of reach) { const [x, y] = c.split(',').map(Number); for (const [i, j] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) if (i >= 0 && j >= 0 && i < map.cols && j < map.rows && !'#wl0'.includes(at(i, j))) reach.add(`${i},${j}`); }
      foes.forEach((f, i) => {
        assert.deepEqual([f.x, f.y], [adventure.scenes[n].monsters[i].x, adventure.scenes[n].monsters[i].y], `${where}: ${f.name} was moved`);
        for (let i2 = 0; i2 < f.size ** 2; i2++) assert.ok(reach.has(`${f.x + (i2 % f.size)},${f.y + Math.floor(i2 / f.size)}`), `${where}: ${f.name} is stuck`);
      });
      const squares = Object.values(map.props).map((p, i) => {
        const want = adventure.scenes[n].props[i];
        assert.deepEqual([p.kind, p.x, p.y], [want.kind, want.x, want.y], `${where}: a ${p.kind} was moved`);
        assert.ok(reach.has(`${p.x},${p.y}`) && !'D'.includes(at(p.x, p.y)), `${where}: nobody can get to the ${p.kind} at ${p.x},${p.y}`);
        return `${p.x},${p.y}`;
      });
      assert.equal(new Set([...squares, `${map.start.x},${map.start.y}`]).size, squares.length + 1, where);
      assert.notEqual(R.fightLevel([level, level, level], foes.map((f) => monsters[f.monster].cr)).word, 'Too hard', where);
    });
    assert.ok(maps.some((m) => Object.values(m.props).some((p) => p.items.some((g) => g.name === WORLDS[t.s.world].potion))), `${adventure.name}: something to heal with`);
    assert.ok(maps.some((m) => m.scene.letters.length), `${adventure.name}: a letter`);
    maps.forEach((m, i) => {
      const where = `${adventure.name}: ${m.name}`, last = i === maps.length - 1;
      assert.ok(m.scene.goal && m.scene.out, `${where} has a goal, and words for when it is done`);
      assert.ok(m.exit, `${where} has a gold flag`);
      assert.equal(!!m.scene.teaser, last, `${where} hints at another story only at the end`);
      assert.ok(R.walk({ ...m, terrain: m.terrain.replaceAll('D', 'O') }, m.start)[m.exit.y * m.cols + m.exit.x] < Infinity, `${where}: the heroes can walk to the flag`);
    });
    assert.ok(!('scene' in viewFor(t.s, false).map) && !JSON.stringify(viewFor(t.s, false)).includes(adventure.scenes[0].notes.slice(0, 20)));
  }
});

test('doing what the guide says plays every adventure to the end', () => {
  for (const adventure of adventures) {
    const t = table(), h = t.kid('createHero', hero()).hero, seen = [];
    let at = null, fights = 0, hits = 0;
    assert.equal(nextSteps(viewFor(t.s, true), null)[0].go.dialog, 'adventures');
    at = t.dm('importAdventure', { adventure }).map;
    for (let n = 0; n < 1500; n++) {
      const game = viewFor(t.s, true), steps = nextSteps(game, game.maps[at], monsters), step = steps[0].learn === 'explore' ? steps[1] : steps[0];
      assert.ok(step?.title && ideasFor(game, game.maps[at]).length, 'there is always something to do');
      if (step.learn === 'talk') { t.dm('talk', { talk: {} }); continue; }
      if (step.go?.dialog) break;
      if (step.do?.[0] === 'startEncounter') { fights++; [...game.maps[at].terrain].forEach((c, cell) => c === 'D' && t.dm('door', { map: at, cell })); }
      if (!step.button) t.kid('answer', { request: t.s.requests[0].id, hero: h, dice: [10] });
      else if (step.do?.[0] === 'strike') { t.dm(...step.do); t.dm('hp', { hero: h, delta: 99 }); hits++; }
      else if (step.go?.damage) { t.dm('damage', { roll: step.go.damage.id }); t.dm('hp', { hero: h, delta: 99 }); }
      else if (/has attacked|is up|^[^.]* (hit|missed) [^.]*$/.test(step.title)) { t.dm('updateToken', { token: t.s.encounter.turn, delta: -999 }); t.dm('endTurn'); }
      else {
        t.dm(...step.do);
        if (step.go?.map) at = step.go.map;
        if (t.s.encounter?.turn && step.title.includes(`${t.s.heroes[h].name}'s turn`)) t.dm('hp', { hero: h, delta: 99 });
      }
      seen.push(step.title);
    }
    assert.equal(seen.filter((x) => x === 'Tell the story').length, adventure.scenes.length, seen.join(' > '));
    assert.ok(fights >= adventure.scenes.length, seen.join(' > '));
    assert.ok(hits, 'monsters are told to attack');
    assert.equal(at, Object.keys(t.s.maps).at(-1));
  }
});

test('the guide copes with trouble', () => {
  const { t, h, map, goblin } = fight(), step = () => { const g = viewFor(t.s, true); return nextSteps(g, g.maps[map])[0]; };
  t.dm('startEncounter', { map });
  assert.match(step().title, /Wait for Mia/);
  t.kid('answer', { request: t.s.requests[0].id, hero: h, dice: [10] });
  assert.equal(step().button, 'Begin the first turn');
  t.kid('attack', { hero: h, attack: 'greatsword', target: goblin, dice: [19] });
  t.kid('damage', { hero: h, roll: t.last().id, total: 2 });
  assert.equal(Object.values(t.s.maps)[0].tokens[goblin].hp, 5);
  t.kid('hp', { hero: h, delta: -99 });
  assert.equal(step().title, 'Every hero is down');
  assert.equal(step().do[1].how, 'again', 'they can try again');
  t.dm('endEncounter');
  assert.equal(step().title, 'The heroes are out cold');
  { const g = viewFor(t.s, true); assert.ok(!nextSteps(g, g.maps[map]).some((s) => s.do?.[0] === 'startEncounter'), 'no new fight while everybody is down'); }
  t.dm(...step().do);
  assert.match(step().title, /attacked/);
  t.dm('deleteMap', { map });
  assert.equal(nextSteps(viewFor(t.s, true), null)[0].button, 'Pick an adventure');
});

const cellar = (heroes) => {
  const t = table(), ids = Array.from({ length: heroes }, (_, i) => t.kid('createHero', hero({ name: `H${i}` })).hero), map = t.dm('importAdventure', { adventure: adventures[0] }).map;
  t.dm('showMap', { map });
  t.dm('addHeroes', { map, x: 2, y: 2 });
  t.dm('talk', { talk: {} });
  return { t, ids, map, steps: () => { const g = viewFor(t.s, true); return nextSteps(g, g.maps[map], monsters, srd); }, foes: () => Object.values(t.s.maps[map].tokens).filter((x) => !x.heroId) };
};
test('a small party gets a smaller fight, and the extras can come back', () => {
  for (const [n, left] of [[1, 1], [2, 2], [3, 3], [4, 4]]) {
    const { t, map, steps, foes } = cellar(n), first = (t.dm('updateMap', { map, told: true, skip: 'letter:A note nailed to the cellar door' }), steps()[0]);
    assert.equal(first.learn === 'fit', n < 4, `${n} heroes`);
    if (n < 4) t.dm(...first.do);
    assert.equal(foes().filter((x) => !x.hidden).length, left);
    assert.ok(foes().some((x) => x.hidden), 'the surprise is left alone');
    if (n < 4) t.dm('fitFight', { map, back: true });
    assert.equal(foes().length, 5);
    t.dm('updateMap', { map, skip: 'fit' });
    assert.notEqual(steps()[0].learn, 'fit');
  }
});

test('the guide waits until they meet, and forgets what is skipped', () => {
  const { t, map, ids, steps, foes } = cellar(4), has = (w) => steps().some((s) => w.test(s.title + s.button));
  t.dm('updateMap', { map, told: true });
  assert.equal(steps()[0].button, 'Send: A note nailed to the cellar door');
  t.dm('updateMap', { map, skip: steps()[0].skip });
  assert.equal(steps()[0].button, 'H0 tries: Listen at the door');
  assert.deepEqual(steps()[1].do[1].adv, 'advantage', 'a friend can help');
  assert.ok(!has(/Make friends with a rat/), 'no rat to befriend yet');
  t.dm('updateMap', { map, skip: steps()[0].skip });
  assert.ok(!has(/Listen at the door/));
  t.dm('updateMap', { map, skip: 'roll:Climb over the barrels' });
  assert.equal(steps()[0].title, 'Let them explore');
  assert.match(steps()[1].button, /^Open the door to the (east|south)$/);
  t.dm('door', { map, cell: 3 * 18 + 6 });
  assert.ok(!has(/Open the door/), 'the way to the rats is open, so no other door is pushed');
  t.dm('updateMap', { map, fogAll: true });
  assert.equal(steps()[0].title, 'They have met');
  assert.ok(has(/Make friends with a rat/));
  t.dm('startEncounter', { map });
  assert.ok(!t.s.encounter.order.some((o) => t.s.maps[map].tokens[o.tokenId].hidden), 'the hidden swarm stays out');
  const swarm = foes().find((x) => x.hidden).id;
  t.dm('updateToken', { token: swarm, hidden: false });
  assert.ok(t.s.encounter.order.some((o) => o.tokenId === swarm), 'it joins when it is shown');
  t.dm('updateToken', { token: swarm, hidden: true });
  t.dm('endEncounter');
  for (const f of foes()) if (!f.hidden) t.dm('updateToken', { token: f.id, delta: -99 });
  assert.ok(!has(/Make friends with a rat/), 'no rat left to befriend');
  t.dm('hp', { hero: ids[0], delta: -99 });
  assert.match(steps()[0].title, /H0 is still down/);
  t.dm(...steps()[0].do);
  assert.ok(has(/Something is still hiding/));
  t.dm('updateMap', { map, skip: 'hiding' });
  assert.ok(!has(/hiding/) && steps().some((s) => s.learn === 'end'));
});

test('a fight never starts behind a shut door, and one that ends up there can be opened', () => {
  const { t, ids, map, foes } = cellar(4), now = () => t.s.maps[map], up = () => Object.values(now().tokens).filter((x) => x.heroId);
  assert.ok(R.doorsBetween(now(), up()).length, 'the rats are behind a door');
  t.dm('startEncounter', { map });
  assert.deepEqual(R.doorsBetween(now(), up()), []);
  assert.ok(now().terrain.includes('O'));
  // Shut it again in the middle of the fight.
  t.dm('door', { map, cell: now().terrain.indexOf('O') });
  const rat = foes().find((x) => !x.hidden).id, mine = up()[0].id;
  const turn = (id) => { for (const o of t.s.encounter.order) t.dm('setInitiative', { token: o.tokenId, init: o.tokenId === id ? 30 : 1 }); for (let i = 0; i < 20 && t.s.encounter.turn !== id; i++) t.dm('endTurn'); }, guide = () => { const g = viewFor(t.s, true); return nextSteps(g, g.maps[map], monsters, srd); };
  turn(rat);
  assert.equal(guide()[0].learn, 'shut');
  assert.ok(guide().some((s) => s.do[0] === 'endEncounter'), 'they can call it off');
  turn(mine);
  assert.ok(guide().some((s) => s.do?.[0] === 'door'));
  const g = viewFor(t.s, false), ideas = options(g, g.map, g.map.tokens[mine], srd);
  assert.match(ideas[0].text, /door|Walk on/);
  turn(rat);
  t.dm(...guide()[0].do);
  assert.notEqual(guide()[0].learn, 'shut');
  assert.equal(ids.length, 4);
});

test('one strong monster is made fair for small heroes, and strong again', () => {
  assert.equal(R.softDice('2d6+2+1d6'), '1d6+2');
  assert.equal(R.softDice('1d8+3+2d8+3+1d8'), '1d8+3+1d8+3');
  for (const m of Object.values(monsters)) for (const a of m.attacks) assert.ok(R.parseDice(R.softDice(a.dice)), `${m.name} ${a.dice}`);
  const t = table(), egg = adventures.find((a) => a.name === 'The Lost Dragon Egg');
  for (let i = 0; i < 5; i++) t.kid('createHero', hero({ name: `H${i}` }));
  t.dm('importAdventure', { adventure: egg });
  const map = Object.values(t.s.maps).at(-1).id, vask = () => Object.values(t.s.maps[map].tokens).find((x) => x.name === 'Captain Vask');
  t.dm('showMap', { map });
  t.dm('addHeroes', { map, x: 2, y: 8 });
  t.dm('talk', { talk: {} });
  t.dm('updateMap', { map, told: true, skip: 'letter:The wizard’s letter' });
  const g = viewFor(t.s, true), step = nextSteps(g, g.maps[map], monsters, srd)[0], was = structuredClone(vask());
  assert.match(step.title, /Captain Vask: too strong for 5 heroes/);
  t.dm(...step.do);
  assert.ok(vask().hp < was.hp && vask().hp === vask().maxHp && vask().attacks[0].dice === '1d6+2');
  assert.throws(() => t.dm('fitFight', { map }), /already fits/);
  assert.ok(!JSON.stringify(viewFor(t.s, false).map).includes('"was"'), 'the players do not know');
  t.dm('fitFight', { map, back: true });
  assert.deepEqual([vask().hp, vask().maxHp, vask().attacks, vask().was], [was.hp, was.maxHp, was.attacks, undefined]);
});

test('a lost fight has a way on: try again with weaker monsters, or be rescued', () => {
  for (const how of ['again', 'rescue', 'prison']) {
    const { t, ids, map, steps, foes } = cellar(2);
    t.dm('startEncounter', { map });
    assert.throws(() => t.dm('lostFight', { how }), /still up/);
    for (const h of ids) t.dm('hp', { hero: h, delta: -99 });
    const before = foes();
    t.dm('lostFight', { how });
    assert.ok(!t.s.encounter && ids.every((h) => t.s.heroes[h].hp > 0));
    if (how === 'again') { assert.equal(foes().length, before.length); assert.ok(foes().every((x, i) => x.hp <= Math.ceil(before[i].hp / 2))); }
    else { assert.equal(foes().length, 0); t.dm('updateMap', { map, told: true }); assert.ok(steps().some((s) => s.learn === 'end' || s.learn === 'travel'), 'the story goes on'); }
    assert.throws(() => t.kid('lostFight', { how }));
  }
  const { t, ids, map, steps } = cellar(2), fall = () => { t.dm('startEncounter', { map }); for (const h of ids) t.dm('hp', { hero: h, delta: -99 }); };
  fall();
  t.dm(...steps()[0].do);
  fall();
  assert.equal(steps()[0].do[1].how, 'rescue', 'nobody has to lose the same fight for ever');
});

test('a hero who is down gets help, and something to do', () => {
  const { t, ids: [a, b], map, steps } = cellar(2), piece = (h) => Object.values(t.s.maps[map].tokens).find((x) => x.heroId === h).id;
  t.dm('startEncounter', { map });
  assert.throws(() => t.kid('shout', { hero: a, to: b }), /down/);
  for (const o of t.s.encounter.order) t.dm('setInitiative', { token: o.tokenId, init: o.tokenId === piece(b) ? 30 : 1 });
  t.dm('hp', { hero: a, delta: -99 });
  t.kid('shout', { hero: a, to: b });
  assert.ok(t.s.heroes[b].star);
  assert.throws(() => t.kid('shout', { hero: a, to: b }), /already/);
  const mine = () => { const g = viewFor(t.s, false); return options(g, g.map, g.map.tokens[piece(b)], srd); };
  while (t.s.encounter.turn !== piece(b)) t.dm('endTurn');
  t.dm('updateHero', { hero: b, patch: { gear: [{ name: 'Healing Potion', qty: 1 }] } });
  const first = mine()[0];
  assert.match(first.text, /^(Wake H0 up with|Go to H0)/);
  assert.ok(first.act || first.roll.who === a);
  while (t.s.encounter.round < 3) t.dm('endTurn');
  const step = steps()[0];
  assert.equal(step.title, 'H0 has been down for two rounds');
  t.dm(...step.do);
  assert.ok(t.s.heroes[a].hp > 0 && !t.s.encounter.down[a]);
  assert.notEqual(steps()[0].learn, 'long_down');
});

test('ideas wait for the story, and can be answered together', () => {
  const { t, ids, map, steps } = cellar(4), has = (w) => steps().some((s) => w.test(s.title));
  for (const h of ids.slice(0, 3)) t.kid('tryIt', { hero: h, text: 'Sing to the barrels' });
  assert.ok(!has(/wants to try/));
  const read = steps().find((s) => s.title === 'Tell the story');
  assert.match(read.text, /3 players have ideas/);
  t.dm(...read.do);
  assert.match(steps()[0].title, /wants to try: Sing to the barrels \(2 more waiting\)/);
  const all = (w) => t.dm(...steps().find((s) => w.test(s.button)).do);
  all(/^All 3 roll/);
  assert.equal(t.s.requests.length, 3);
  assert.equal(t.s.tries.length, 0);
  for (const q of [...t.s.requests]) t.dm('closeRequest', { request: q.id });
  for (const h of ids.slice(0, 3)) t.kid('tryIt', { hero: h, text: 'Sing to the barrels' });
  all(/^Yes to all 3/);
  assert.ok(ids.slice(0, 3).every((h) => R.replyTo(viewFor(t.s, false), h).how === 'yes'), 'each player hears their own answer');
  assert.equal(R.replyTo(viewFor(t.s, false), ids[3]), null);
  assert.throws(() => t.kid('answerAll', {}));
  assert.equal(map, t.s.activeMap);
});

test('an archer in the fog can be found, and hit back', () => {
  const t = table(), h = t.kid('createHero', hero()).hero, egg = adventures.find((a) => a.name === 'The Lost Dragon Egg');
  t.dm('importAdventure', { adventure: egg });
  const map = Object.values(t.s.maps).at(-1).id, by = (f) => Object.values(t.s.maps[map].tokens).find(f), mine = () => { const g = viewFor(t.s, false); return options(g, g.map, by((x) => x.heroId), srd).map((o) => o.text); };
  t.dm('showMap', { map });
  t.dm('addHeroes', { map, x: 0, y: 8 });
  const vask = by((x) => x.name === 'Captain Vask').id, me = by((x) => x.heroId).id;
  t.dm('startEncounter', { map });
  for (const o of t.s.encounter.order) t.dm('setInitiative', { token: o.tokenId, init: o.tokenId === me ? 30 : 1 });
  t.dm('endTurn');
  assert.ok(!viewFor(t.s, false).map.tokens[vask]);
  assert.ok(mine().some((x) => /^Walk on/.test(x)), `the left edge is not the end of the map: ${mine()}`);
  t.dm('attack', { token: vask, attack: 1, target: me, dice: [2] });
  assert.ok(viewFor(t.s, false).map.tokens[vask], 'whoever shoots is seen');
  assert.ok(viewFor(t.s, false).rolls.at(-1).label === 'Longbow');
  assert.ok(mine().some((x) => /Captain Vask/.test(x)), String(mine()));
  assert.equal(h, by((x) => x.heroId).heroId);
});

test('Search opens the thing itself', () => {
  const { t, ids: [h], map } = cellar(1), prop = Object.values(t.s.maps[map].props)[0], me = Object.values(t.s.maps[map].tokens).find((x) => x.heroId).id;
  t.dm('updateMap', { map, fogAll: true });
  const beside = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([x, y]) => ({ x: prop.x + x, y: prop.y + y })).find((c) => { const m = t.s.maps[map]; return !R.solidAt(m, c.y * m.cols + c.x); });
  t.dm('moveToken', { token: me, ...beside });
  const g = viewFor(t.s, false), idea = options(g, g.map, g.map.tokens[me], srd).find((o) => /^Search/.test(o.text));
  assert.ok(idea?.thing && g.map.props[idea.thing]);
  assert.ok(!/Press it/.test(idea.text));
  t.kid('openProp', { hero: h, prop: idea.thing });
});

test('a player knocks, and the Game Master answers', () => {
  const { t, ids: [h], map, steps } = cellar(1), door = 3 * 18 + 6, me = Object.values(t.s.maps[map].tokens).find((x) => x.heroId).id;
  t.dm('updateMap', { map, fogAll: true, told: true, skip: 'letter:A note nailed to the cellar door' });
  assert.throws(() => t.kid('knock', { hero: h, cell: door }), /Walk up/);
  t.dm('moveToken', { token: me, x: 5, y: 3 });
  assert.throws(() => t.kid('knock', { hero: h, cell: 0 }), /no shut door/);
  t.kid('knock', { hero: h, cell: door });
  t.kid('knock', { hero: h, cell: door });
  assert.equal(t.s.maps[map].knocks.length, 1);
  assert.ok(!('knocks' in viewFor(t.s, false).map));
  assert.match(steps()[0].title, /wants to open a door/);
  t.dm(...steps()[1].do);
  assert.equal(t.s.maps[map].knocks.length, 0);
  t.kid('answer', { request: t.s.requests[0].id, hero: h, dice: [1] });
  t.dm('tell');
  assert.equal(t.s.maps[map].terrain[door], 'D');
  t.kid('knock', { hero: h, cell: door });
  t.dm(...steps()[1].do);
  t.kid('answer', { request: t.s.requests[0].id, hero: h, dice: [20] });
  assert.equal(t.s.maps[map].terrain[door], 'D', 'the door waits for the Game Master to say so');
  t.dm(...steps()[0].do);
  assert.equal(t.s.maps[map].terrain[door], 'O');
  assert.throws(() => t.dm('askRoll', { heroIds: [h], key: 'none', door: { map, cell: 9999 } }), /door|square|number|from/);
});

test('a hero who is down rolls death saves, and the app counts them', () => {
  const { t, h, map, heroToken, goblin } = fight();
  t.dm('settings', { gentle: false });
  t.dm('startEncounter', { map });
  t.kid('answer', { request: t.s.requests[0].id, hero: h, dice: [20] });
  t.dm('setInitiative', { token: goblin, init: 1 });
  t.dm('endTurn');
  t.dm('hp', { hero: h, delta: -99 });
  const roll = (die) => { while (!t.s.requests.length) t.dm('endTurn'); t.kid('answer', { request: t.s.requests[0].id, hero: h, dice: [die] }); return t.s.heroes[h]; };
  assert.throws(() => t.kid('moveToken', { hero: h, token: heroToken, x: 1, y: 1 }), /down/);
  assert.deepEqual(roll(10).death, { good: 1, bad: 0 });
  assert.match(t.last().text, /1 of 3/);
  assert.deepEqual(roll(1).death, { good: 1, bad: 2 });
  assert.equal(roll(20).hp, 1);
  assert.ok(!t.s.heroes[h].death);
  t.dm('hp', { hero: h, delta: -9 });
  for (const _ of [1, 2, 3]) roll(12);
  assert.ok(R.deathDone(t.s.heroes[h]));
  for (let i = 0; i < 4; i++) { t.dm('endTurn'); assert.equal(t.s.requests.length, 0); assert.equal(t.s.encounter.turn, goblin); }
  assert.throws(() => t.dm('askRoll', { heroIds: [h], key: 'death' }), /still in danger/);
  t.dm('hp', { hero: h, delta: 5 });
  assert.ok(!t.s.heroes[h].death);
  t.dm('hp', { hero: h, delta: -9 });
  while (!t.s.requests.length) t.dm('endTurn');
  t.dm('hp', { hero: h, delta: 3 });
  assert.equal(t.s.requests.length, 0, 'healed, so no roll is needed');
});

test('the gentle start keeps everyone up in round one only', () => {
  const { t, h, map, heroToken, goblin } = fight();
  t.dm('startEncounter', { map });
  t.kid('answer', { request: t.s.requests[0].id, hero: h, dice: [1] });
  const bite = () => { do t.dm('attack', { token: goblin, attack: 0, target: heroToken, dice: [20] }); while (t.last().outcome !== 'hit'); t.dm('damage', { roll: t.last().id, total: 50 }); };
  bite();
  bite();
  assert.equal(t.s.heroes[h].hp, 1);
  assert.equal(t.last().spared, 'Mia');
  assert.ok(!('spared' in viewFor(t.s, false).rolls.at(-1)));
  while (t.s.encounter.round === 1) t.dm('endTurn');
  bite();
  assert.equal(t.s.heroes[h].hp, 0);
  bite();
  assert.equal(t.s.heroes[h].death.bad, 2, 'a critical hit on someone who is down counts twice');
});

test('a broken adventure adds nothing', () => {
  const t = table(), good = adventures[0], scene = good.scenes[0];
  const bad = [null, {}, { ...good, v: 2 }, { ...good, world: 'mars' }, { ...good, scenes: [] }, ...[{ map: ['ff', 'f'] }, { map: ['?????', '?????', '?????', '?????', '?????'] }, { start: {} }, { rolls: [{ label: 'x', key: 'skill:juggling' }] }, { monsters: [{ monster: 'nope', x: 1, y: 1 }] }].map((p) => ({ ...good, scenes: [scene, { ...scene, ...p }] }))];
  for (const adventure of bad) assert.throws(() => t.dm('importAdventure', { adventure }), { constructor: Refused });
  assert.throws(() => t.kid('importAdventure', { adventure: good }), /Only the Game Master/);
  assert.equal(Object.keys(t.s.maps).length, 0);
});

test('every monster has a short description and a portrait, and every class has a picture', () => {
  const sheet = readFileSync(new URL('../public/icons.svg', import.meta.url), 'utf8'), tokens = readFileSync(new URL('../public/tokens.css', import.meta.url), 'utf8'), looks = new Set();
  assert.deepEqual(Object.keys(load('../monster-about.json')).sort(), Object.keys(monsters).sort());
  for (const id of Object.keys(srd.classes)) assert.ok(sheet.includes(`<symbol id="${id}"`), id);
  for (const [k, m] of Object.entries(monsters)) {
    assert.ok(m.about.length > 20 && m.about.length <= 130, k);
    assert.ok(sheet.includes(`<symbol id="${m.icon}"`) && tokens.includes(`--tint-${m.tint}:`), k);
    assert.ok(!looks.has(`${m.icon} ${m.tint}`), `${k} looks the same as another monster`);
    looks.add(`${m.icon} ${m.tint}`);
  }
});

test('junk input is refused, not stored', () => {
  const { t, h, map } = fight(), before = JSON.stringify(t.s);
  const bad = [['hp', { hero: h, delta: 'x' }], ['hp', { hero: '__proto__', delta: 1 }], ['updateHero', { hero: h, patch: { portrait: '../state.json' } }], ['updateHero', { hero: h, patch: { gear: [{}] } }], ['dice', { hero: h, dice: '999999d6' }], ['constructor', {}], ['createHero', hero({ class: 'toString' })]];
  for (const [type, a] of bad) assert.throws(() => t.kid(type, a), type);
  assert.throws(() => t.dm('paint', { map, layer: 'fog', value: '1', cells: [5, 5000] }));
  assert.equal(JSON.stringify(t.s), before);
});

test('every tour stop points at something on the page', () => {
  const page = ['dm', 'player', 'sheet', 'help'].map((f) => readFileSync(new URL(`../public/${f}.js`, import.meta.url), 'utf8')).join('');
  for (const { at, title } of [...dmTour(), ...playerTour({ name: 'Pip' }, { next: true })]) assert.ok(!at || page.includes(`data-tour="${at}"`), title);
  assert.ok(!playerTour({ name: 'Pip' }, { next: false }).some((s) => s.at === 'next'));
  assert.ok(dmTour().length <= 4 && playerTour({ name: 'Pip' }, { next: true }).length <= 4, 'the rest is taught when it first comes up');
});

test('players are told what to do now', () => {
  const hero = { hp: 5 }, map = { tokens: { a: { heroId: 'h' }, b: { name: 'Wolf' } } }, game = { heroes: { h: { name: 'Pip' } }, map, encounter: null };
  const title = (patch, owed = [], h = hero) => playerNext({ ...game, ...patch }, h, 'a', owed).title;
  assert.equal(title({}, [{ label: 'Stealth' }]), 'Time to roll!');
  assert.equal(title({}, [], { hp: 0 }), 'You are down');
  assert.equal(title({ encounter: { started: false, turn: null } }), 'A fight is starting');
  assert.equal(title({ encounter: { started: true, turn: 'a' } }), 'Your turn!');
  assert.equal(title({ encounter: { started: true, turn: 'b', round: 1, order: [{ tokenId: 'a' }, { tokenId: 'b' }] } }), 'Wolf is playing');
  assert.equal(title({ encounter: { started: true, turn: null, round: 1, order: [] } }), 'Something is happening');
  assert.equal(title({ map: null }), 'Get to know your hero');
  assert.equal(title({}), 'What do you want to do?');
});

test('music follows the story, or the Game Master', () => {
  assert.deepEqual(Object.keys(SONGS), Object.keys(R.MOODS));
  const map = { id: 'm', terrain: 'ggtf' }, s = { ...newState(), maps: { m: map }, activeMap: 'm' };
  assert.equal(R.moodNow(s), null);
  assert.equal(R.moodNow({}), null, 'games saved before there was music');
  assert.throws(() => act(s, { type: 'music', mood: 'auto' }, { dm: false }), Refused);
  assert.throws(() => act(s, { type: 'music', mood: 'jazz' }, { dm: true }), Refused);
  assert.throws(() => act(s, { type: 'music', volume: 2 }, { dm: true }), Refused);
  const on = act({ ...s, music: undefined }, { type: 'music', mood: 'auto' }, { dm: true }).state;
  assert.equal(R.moodNow(on), 'forest');
  assert.equal(R.moodNow({ ...on, maps: { m: { ...map, terrain: 'ffff' } } }), 'cave');
  assert.equal(R.moodNow({ ...on, maps: { m: { ...map, scene: { mood: 'magic' } } } }), 'magic');
  assert.equal(R.moodNow({ ...on, encounter: { mapId: 'm' } }), 'battle');
  assert.equal(R.moodNow({ ...on, music: { mood: 'tavern' }, encounter: { mapId: 'm' } }), 'tavern');
});

test('a turn remembers where the hero started and what they did', () => {
  const { t, h, map, heroToken, goblin } = fight();
  t.dm('startEncounter', { map });
  t.dm('setInitiative', { token: heroToken, init: 20 });
  t.dm('setInitiative', { token: goblin, init: 1 });
  assert.throws(() => t.kid('turnAction', { hero: h, what: 'dodge' }), /not your turn/);
  t.dm('endTurn');
  const { x, y } = t.s.maps[map].tokens[heroToken], seen = () => viewFor(t.s, false).encounter;
  t.kid('moveToken', { hero: h, token: heroToken, x: x + 2, y });
  assert.deepEqual([seen().from, seen().did], [{ x, y }, null]);
  assert.throws(() => t.kid('turnAction', { hero: h, what: 'sleep' }), Refused);
  t.kid('turnAction', { hero: h, what: 'dodge' });
  assert.equal(seen().did, 'dodge');
  assert.match(nextSteps(t.s, t.s.maps[map]).find((s) => s.button === 'Next turn').text, /They chose Dodge/);
  t.kid('endTurn', { hero: h });
  // Where a monster started could give away one that is hidden.
  assert.equal(seen().from, undefined);
  t.dm('endTurn');
  assert.equal(seen().did, null);
  t.kid('attack', { hero: h, attack: R.attacks(t.s.heroes[h], srd)[0].id, dice: [10] });
  assert.equal(seen().did, 'attack');
  assert.equal(R.speedNow({ ...t.s.heroes[h], conditions: ['grappled'] }, srd), 0);
});

test('the Game Master picks who gets turn tips by age', () => {
  assert.deepEqual(['8', '11', '14', 'adult'].map((p) => R.tipsFor('11', p)), [true, true, false, false]);
  assert.equal(R.tipsFor('off', '8'), false);
  assert.equal(R.tipsFor(undefined, undefined), true, 'games saved before this setting keep their tips');
  const s = act(newState(), { type: 'settings', tips: '8' }, { dm: true }).state;
  assert.equal(viewFor(s, false).tips, '8');
  assert.throws(() => act(s, { type: 'settings', tips: '9' }, { dm: true }), Refused);
});

test('damage that is dodged can be halved or skipped', () => {
  const { t, map, goblin } = fight(), h = t.kid('createHero', hero({ name: 'Wren', class: 'cleric', skills: ['history', 'medicine'], spells: ['sacred-flame'] })).hero;
  t.dm('showMap', { map });
  t.kid('attack', { hero: h, attack: 'sacred-flame', target: goblin });
  t.kid('damage', { hero: h, roll: t.last().id, total: 6 });
  const g = viewFor(t.s, true), steps = nextSteps(g, g.maps[map]), hp = g.maps[map].tokens[goblin].hp;
  t.dm(...steps.find((s) => s.button === 'It dodged: no damage').do);
  assert.equal(t.s.maps[map].tokens[goblin].hp, hp);
  assert.deepEqual(t.last().applied, [goblin]);
});

test('everybody hears whether a dodge worked', () => {
  const { t, map, goblin } = fight(), h = t.kid('createHero', hero({ name: 'Wren', class: 'cleric', skills: ['history', 'medicine'], spells: ['sacred-flame'] })).hero;
  t.dm('showMap', { map });
  for (const [die, words] of [[20, /dodged! No damage/], [1, /did not dodge: 2 damage/]]) {
    t.kid('attack', { hero: h, attack: 'sacred-flame', target: goblin });
    const { roll } = t.kid('damage', { hero: h, roll: t.last().id, total: 2 }), seen = () => viewFor(t.s, false).rolls.find((r) => r.id === roll);
    assert.equal(R.dodged(seen()), null);
    t.dm('applyDamage', { roll, target: goblin, dodge: true, dice: [die] });
    assert.match(R.dodged(seen()), words);
  }
});

test('a small animal can bite, for a flat 1 damage', () => {
  for (const m of ['badger', 'rat', 'cat', 'sprite']) assert.ok(monsters[m].attacks.some((a) => a.dice === '1'), m);
  const { t, map, heroToken } = fight(), g = () => viewFor(t.s, true);
  t.dm('addMonster', { map, monster: 'badger' });
  const badger = Object.values(t.s.maps[map].tokens).find((x) => x.monster === 'badger');
  t.dm('attack', { token: badger.id, attack: 0, target: heroToken, dice: [20] });
  t.dm('damage', { roll: t.last().id });
  assert.equal(t.last().total, 1);
  assert.deepEqual(attackFrom({ name: 'Bite', desc: 'Melee Weapon Attack: +0 to hit, reach 5 ft., one target. Hit: 1 piercing damage.' }), { name: 'Bite', bonus: 0, dice: '1', type: 'Piercing' });
  assert.ok(g());
});

test('an empty map of your own is a beginning, not the end', () => {
  const { t, map } = fight();
  const mine = t.dm('addMap', { name: 'The wood', cols: 9, rows: 9 }).map;
  t.dm('showMap', { map: mine });
  t.dm('addHeroes', { map: mine, x: 2, y: 2 });
  const g = viewFor(t.s, true), steps = nextSteps(g, g.maps[mine], monsters);
  assert.ok(!steps.some((s) => s.title === 'You made it to the end'));
  assert.ok(steps.some((s) => s.title === 'What happens in The wood?'));
  assert.ok(steps.some((s) => s.button === 'Finish the story'));
  assert.ok(map);
});

test('the story comes first, then the letter, and only then doors and too many monsters', () => {
  const t = table();
  t.kid('createHero', hero());
  const map = t.dm('importAdventure', { adventure: adventures.find((a) => a.name === 'The Rats of Barrel Inn') }).map, order = () => { const g = viewFor(t.s, true); return nextSteps(g, g.maps[map], monsters).map((s) => s.learn).filter(Boolean); }, kids = () => viewFor(t.s, false);
  t.dm('showMap', { map });
  t.dm('addHeroes', { map, ...t.s.maps[map].start });
  t.dm('talk', { talk: {} });
  const before = order();
  assert.ok(before.includes('fit'));
  assert.equal(before[0], 'read');
  const me = kids(), h = Object.values(me.heroes)[0], mine = Object.values(me.map.tokens).find((x) => x.heroId === h.id).id;
  assert.equal(playerNext(me, h, mine, []).title, 'The story is about to start');
  t.dm('updateMap', { map, told: true });
  assert.equal(order()[0], 'letter');
  assert.notEqual(playerNext(kids(), h, mine, []).title, 'The story is about to start');
  // Standing on the flag is a question for the Game Master, while there is no next map.
  t.dm('moveToken', { map, token: mine, ...t.s.maps[map].exit });
  const goal = nextSteps(viewFor(t.s, true), viewFor(t.s, true).maps[map], monsters)[0];
  assert.equal(goal.learn, 'goal');
  t.dm(...goal.do);
  assert.ok(!order().includes('goal'));
});

test('hits take the HP off by themselves', () => {
  const { t, h, heroToken, goblin } = fight(), full = t.s.heroes[h].hp;
  t.dm('attack', { token: goblin, attack: 0, target: heroToken, dice: [20] });
  t.dm('damage', { roll: t.last().id, total: 3 });
  assert.equal(t.s.heroes[h].hp, full - t.last().total);
  assert.deepEqual(t.last().applied, [heroToken]);
  assert.throws(() => t.dm('applyDamage', { roll: t.last().id, target: heroToken }), /already/);
  t.kid('attack', { hero: h, attack: 'greatsword', target: goblin, dice: [20] });
  t.kid('damage', { hero: h, roll: t.last().id, total: 5 });
  assert.deepEqual(t.last().applied, [goblin]);
});

test('heals put HP back and use up the slot or the potion', () => {
  const t = table(), h = t.kid('createHero', hero({ class: 'cleric', skills: ['history', 'medicine'], spells: ['cure-wounds'] })).hero, pal = t.kid('createHero', hero({ name: 'Bo' })).hero;
  const full = t.s.heroes[pal].hp, heal = (a) => t.kid('heal', { hero: h, heal: 'cure-wounds', slot: 1, heroIds: [pal], ...a });
  t.kid('hp', { hero: pal, delta: -full });
  heal({ total: 4 });
  assert.equal(t.s.heroes[pal].hp, 4 + R.mod(t.s.heroes[h].abilities.wis));
  assert.equal(t.s.heroes[h].slotsUsed[0], 1);
  heal({ total: 16 });
  assert.equal(t.s.heroes[pal].hp, full, 'never above the most they can have');
  assert.throws(() => heal(), /no spell slot/);
  assert.throws(() => t.kid('heal', { hero: h, heal: 'potion', heroIds: [h] }), /not on the sheet/);
  t.kid('updateHero', { hero: h, patch: { gear: [{ name: 'Potion of Healing', qty: 1 }] } });
  t.kid('heal', { hero: h, heal: 'potion', heroIds: [h] });
  assert.ok(!t.s.heroes[h].gear.length);
  t.kid('hp', { hero: pal, delta: -1 });
  t.kid('heal', { hero: pal, heal: 'second-wind' });
  assert.equal(t.s.heroes[pal].hp, full);
  t.kid('hp', { hero: pal, delta: -99 });
  assert.throws(() => t.kid('heal', { hero: pal, heal: 'second-wind' }), /You are down/);
  assert.equal(R.healDice({ ...t.s.heroes[h], level: 3 }, srd, R.heals({ ...t.s.heroes[h], level: 3, slotsUsed: Array(9).fill(0) }, srd)[0], 2), `4d8+${R.mod(t.s.heroes[h].abilities.wis) + 4}`);
});

test('walls, shut doors and speed stop players, and the Game Master opens doors', () => {
  const { t, h, map, heroToken } = fight(), go = (x, y, who = t.kid) => who('moveToken', { ...(who === t.kid && { hero: h }), token: heroToken, x, y });
  go(1, 1, t.dm);
  // A wall down column 3, with a shut door at the row 5 square.
  t.dm('paint', { map, layer: 'terrain', value: '#', cells: Array.from({ length: 10 }, (_, y) => y * 10 + 3) });
  t.dm('paint', { map, layer: 'terrain', value: 'D', cells: [53] });
  assert.throws(() => go(5, 1), /no way through/);
  assert.throws(() => go(3, 1), /no way through/);
  assert.throws(() => go(3, 5), /door is shut/);
  assert.throws(() => t.dm('moveToken', { hero: h, token: heroToken, x: 3, y: 5 }), /door is shut/, 'the player page, in the browser of the Game Master');
  assert.throws(() => t.kid('door', { map, cell: 53 }), /Only the Game Master/);
  t.dm('door', { map, cell: 53 });
  assert.equal(R.walk(t.s.maps[map], { x: 1, y: 1 })[1 * 10 + 5], 50, 'down to the door, through it and back up');
  t.dm('startEncounter', { map });
  t.kid('answer', { request: t.s.requests[0].id, hero: h, dice: [20] });
  for (const o of t.s.encounter.order) if (o.tokenId !== heroToken) t.dm('setInitiative', { token: o.tokenId, init: 1 });
  t.dm('endTurn');
  assert.throws(() => go(5, 1), /30 feet/);
  go(4, 5);
  go(1, 2);
  go(9, 9, t.dm);
  assert.equal(t.s.maps[map].tokens[heroToken].x, 9);
  t.dm('door', { map, cell: 53 });
  assert.throws(() => t.dm('door', { map, cell: 1 }), /no door/);
});

test('nobody is put inside a wall, and anyone in one can step out', () => {
  const { t, h, map, heroToken } = fight();
  t.dm('paint', { map, layer: 'terrain', value: '#', cells: Array.from({ length: 100 }, (_, i) => i).filter((i) => i < 10 || i % 10 === 0) });
  t.dm('moveToken', { token: heroToken, x: 0, y: 0 });
  assert.throws(() => t.kid('moveToken', { hero: h, token: heroToken, x: 0, y: 1 }), /no way through/);
  t.kid('moveToken', { hero: h, token: heroToken, x: 1, y: 1 });
  t.dm('removeToken', { token: heroToken });
  t.dm('addHeroes', { map, x: 0, y: 0 });
  const { x, y } = Object.values(t.s.maps[map].tokens).find((p) => p.heroId);
  assert.deepEqual([x, y], [1, 1]);
});

test('heroes clear the fog they can see through, but not past walls and shut doors', () => {
  const { t, h, map, heroToken } = fight(), clear = (x, y) => t.s.maps[map].fog[y * 10 + x] === '1';
  // A wall down column 4, with a shut door in row 5.
  t.dm('paint', { map, layer: 'terrain', value: '#', cells: Array.from({ length: 10 }, (_, y) => y * 10 + 4) });
  t.dm('paint', { map, layer: 'terrain', value: 'D', cells: [54] });
  t.dm('moveToken', { token: heroToken, x: 1, y: 5 });
  t.dm('updateMap', { map, fogOn: true });
  t.dm('updateMap', { map, fogAll: false });
  t.kid('moveToken', { hero: h, token: heroToken, x: 2, y: 5 });
  assert.deepEqual([clear(0, 0), clear(3, 9), clear(4, 0), clear(4, 5)], [true, true, true, true], 'the room, its wall and its door');
  assert.deepEqual([clear(5, 5), clear(9, 5)], [false, false], 'nothing behind them');
  t.dm('door', { map, cell: 54 });
  assert.deepEqual([clear(6, 5), clear(6, 0)], [true, false], 'only what shows through the doorway');
  t.kid('moveToken', { hero: h, token: heroToken, x: 7, y: 5 });
  assert.ok(clear(6, 0) && clear(9, 9) && clear(0, 0));
});

test("the way walked goes round the wall", () => {
  const map = { cols: 5, rows: 3, terrain: "fffff" + "####f" + "fffff" };
  assert.deepEqual(R.wayTo(map, { x: 3, y: 0 }, { x: 3, y: 2 }), [{ x: 4, y: 2 }, { x: 4, y: 1 }, { x: 4, y: 0 }]);
});

test('the guide tells the Game Master how each monster fights back', () => {
  const { t, h, map, heroToken, goblin } = fight(), step = () => { const g = viewFor(t.s, true); return nextSteps(g, g.maps[map], monsters)[0]; };
  t.dm('showMap', { map });
  t.kid('attack', { hero: h, attack: 'greatsword', target: goblin, dice: [2] });
  assert.match(step().title, /Mia attacked Goblin Warrior/);
  t.dm('updateToken', { token: goblin, hidden: false });
  t.dm(...step().do);
  for (const o of t.s.encounter.order) t.dm('setInitiative', { token: o.tokenId, init: o.tokenId === goblin ? 20 : 1 });
  t.dm('moveToken', { token: heroToken, x: 0, y: 0 });
  t.dm('moveToken', { token: goblin, x: 9, y: 9 });
  t.dm('endTurn');
  assert.equal(step().button, 'Shortbow: attack Mia', 'far away, so it shoots');
  t.dm('paint', { map, layer: 'terrain', value: '#', cells: [77] });
  assert.equal(step().button, 'Move it towards Mia', 'a wall is in the way');
  t.dm(...step().do);
  assert.match(step().button, /attack Mia/);
  t.dm('attack', { token: goblin, attack: step().do[1].attack, target: heroToken, dice: [20] });
  assert.equal(step().button, 'Roll the damage');
  t.dm('damage', { roll: step().go.damage.id, total: 1 });
  assert.match(step().title, /^Goblin Warrior hit Mia for \d+$/);
  assert.equal(step().button, 'Next turn');
});

test('Second Wind and Lay On Hands run out until a long rest', () => {
  const t = table(), f = t.kid('createHero', hero()).hero, p = t.kid('createHero', hero({ name: 'Ada', class: 'paladin', skills: ['insight', 'medicine'], abilities: { str: 15, dex: 10, con: 13, int: 8, wis: 12, cha: 14 } })).hero;
  t.kid('hp', { hero: f, delta: -9 });
  for (let i = 0; i < 2; i++) t.kid('heal', { hero: f, heal: 'second-wind', total: 1 });
  assert.throws(() => t.kid('heal', { hero: f, heal: 'second-wind' }), /used up/);
  t.kid('updateHero', { hero: f, patch: {} });
  const hp = t.s.heroes[f].hp, pool = (total) => t.kid('heal', { hero: p, heal: 'lay-on-hands', heroIds: [f], total });
  assert.throws(() => pool(6), /from 1 to 5/);
  assert.throws(() => pool(undefined), /from 1 to 5/);
  pool(2);
  assert.equal(t.s.heroes[f].hp, Math.min(hp + 2, R.maxHp(t.s.heroes[f], srd)));
  pool(3);
  assert.throws(() => pool(1), /used up/);
  t.dm('longRest');
  assert.deepEqual(R.heals(t.s.heroes[p], srd).map((x) => x.left), [5]);
});

test('a monster rolls its own dodge, or the Game Master types a real die', () => {
  const { t, map, goblin } = fight(), h = t.kid('createHero', hero({ name: 'Orrin', class: 'wizard', skills: ['history', 'arcana'], spells: ['burning-hands'] })).hero, hp = () => t.s.maps[map].tokens[goblin].hp;
  t.dm('showMap', { map });
  t.dm('updateMap', { map, fogOn: false });
  for (const [die, left] of [[20, 2], [1, 4]]) {
    const before = hp();
    t.kid('attack', { hero: h, attack: 'burning-hands', target: goblin });
    t.kid('damage', { hero: h, roll: t.last().id, total: 4 });
    const step = nextSteps(viewFor(t.s, true), t.s.maps[map])[0];
    assert.match(step.text, /does half/);
    t.dm('applyDamage', { ...step.do[1], dice: [die] });
    assert.equal(before - hp(), left);
    assert.equal(t.last().kind, 'damage');
    assert.equal(t.s.rolls.at(-2).outcome, die === 20 ? 'success' : 'fail');
  }
  assert.ok(!('dc' in viewFor(t.s, false).rolls.at(-2)) || viewFor(t.s, false).rolls.at(-2).dc === null);
});

test('every world renames things that exist, and changes no rules', () => {
  for (const [id, w] of Object.entries(WORLDS)) {
    if (id === 'fantasy') continue;
    for (const part of ['classes', 'species', 'backgrounds', 'skills', 'weapons', 'armors', 'spells']) for (const k of Object.keys(w[part] ?? {})) assert.ok(srd[part][k], `${id} ${part} ${k}`);
    const kinds = Object.values(srd.species).flatMap((x) => Object.keys(x.kinds)), icons = readFileSync(new URL('../public/icons.svg', import.meta.url), 'utf8'), gear = JSON.stringify([srd.classes, srd.backgrounds]);
    for (const k of Object.keys(w.kinds ?? {})) assert.ok(kinds.includes(k), k);
    for (const k of Object.keys(w.gear ?? {})) assert.ok(gear.includes(JSON.stringify(k)), k);
    for (const [k, [, , icon]] of Object.entries(w.monsters)) assert.ok(monsters[k] && (!icon || icons.includes(`id="${icon}"`)), `${id} ${k}`);
    assert.deepEqual([Object.keys(w.classes), Object.keys(w.species), Object.keys(w.backgrounds)], [Object.keys(srd.classes), Object.keys(srd.species), Object.keys(srd.backgrounds)]);
    const names = Object.values(w.skills ?? {});
    assert.equal(new Set(Object.values(dress(srd, id).skills).map((x) => x.name)).size, 18, `${id}: two skills share a name ${names}`);
    assert.equal(new Set(Object.values(dress(srd, id).weapons).map((x) => x.name)).size, 38, `${id}: two weapons share a name`);
    for (const [k, m] of Object.entries(dressMonsters(monsters, id))) assert.deepEqual([m.hp, m.ac, m.attacks], [monsters[k].hp, monsters[k].ac, monsters[k].attacks]);
  }
});

test('a home-made adventure comes back the same', () => {
  const t = table();
  t.dm('settings', { world: 'epic' });
  const a = t.dm('addMap', { name: 'Dock', cols: 6, rows: 5, fogOn: true }).map, b = t.dm('addMap', { name: 'Bridge', cols: 7, rows: 5 }).map;
  t.dm('paint', { map: a, layer: 'terrain', value: '#', cells: [0, 1, 2] });
  t.dm('addMonster', { map: a, monster: 'skeleton', count: 2, x: 4, y: 3 });
  t.dm('addMonster', { map: a, name: 'Dave', hp: 7, ac: 9, x: 1, y: 3, hidden: true });
  t.dm('addProp', { map: a, kind: 'chest', x: 3, y: 3, gold: 9, items: [{ name: 'Med Patch', qty: 1 }], hidden: true });
  const scene = { letters: [{ title: 'Note', text: 'Beep.' }], mood: 'storm', read: 'It beeps.', notes: 'It is Dave.', ideas: ['', 'A spoon floats by.'], rolls: [{ label: 'Listen', key: 'skill:perception', dc: 10, success: 'Beep', fail: 'Boop' }] };
  t.dm('updateScene', { map: a, scene, next: b, start: { x: 2, y: 2 } });
  assert.throws(() => t.dm('updateScene', { map: a, scene, next: a }), /itself/);
  assert.throws(() => t.dm('updateScene', { map: a, scene: { ...scene, rolls: [{ key: 'skill:nope' }] } }), Refused);
  assert.throws(() => t.kid('updateScene', { map: a, scene }), /Only the Game Master/);
  const adventure = JSON.parse(JSON.stringify(toAdventure([t.s.maps[a], t.s.maps[b]], { name: 'Beep', about: 'Beeping', levels: 'Level 1', world: 'epic' }))), t2 = table();
  t2.dm('importAdventure', { adventure });
  const [a2, b2] = Object.values(t2.s.maps), old = t.s.maps[a], pieces = (m) => Object.values(m.tokens).map(({ id, name, ...x }) => x);
  assert.equal(t2.s.world, 'epic');
  assert.deepEqual([a2.scene, a2.terrain, a2.start, a2.next, b2.terrain], [old.scene, old.terrain, { x: 2, y: 2 }, b2.id, t.s.maps[b].terrain]);
  assert.deepEqual(pieces(a2), pieces(old));
  const [chest] = Object.values(a2.props);
  assert.deepEqual([chest.kind, chest.x, chest.y, chest.hidden, chest.open, chest.gold, chest.items], ['chest', 3, 3, true, false, 9, [{ name: 'Med Patch', qty: 1 }]]);
  assert.equal(pieces(a2)[0].base, dressMonsters(monsters, 'epic').skeleton.name);
});

test('a chest is opened from the next square, and what is inside goes to the heroes', () => {
  const { t, h, map, heroToken } = fight(), h2 = t.kid('createHero', hero({ name: 'Leo' })).hero;
  t.dm('addHeroes', { map });
  t.dm('moveToken', { token: heroToken, x: 1, y: 1 });
  const { prop } = t.dm('addProp', { map, kind: 'chest', x: 8, y: 1, gold: 7, items: [{ name: 'Silver key', qty: 2 }] }), box = () => t.s.maps[map].props[prop], seen = () => viewFor(t.s, false).map?.props[prop];
  t.dm('showMap', { map: t.dm('addMap', { name: 'Elsewhere', cols: 5, rows: 5 }).map });
  assert.throws(() => t.kid('openProp', { hero: h, prop }), /not on the map/, 'the players are looking at another map');
  t.dm('showMap', { map });
  assert.ok(seen() && !('gold' in seen()) && !JSON.stringify(viewFor(t.s, false)).includes('Silver key'), 'what is inside is a secret');
  t.dm('updateProp', { prop, hidden: true });
  assert.equal(seen(), undefined);
  assert.throws(() => t.kid('openProp', { hero: h, prop }), /not on the map/);
  t.dm('updateProp', { prop, hidden: false });
  assert.throws(() => t.kid('openProp', { hero: h, prop }), /next to it/);
  assert.throws(() => t.kid('takeLoot', { hero: h, prop, item: 'Silver key' }), /already took/, 'not before it is open');
  assert.throws(() => t.kid('shareGold', { hero: h, prop }), /already shared/);
  t.dm('moveToken', { token: heroToken, x: 7, y: 1 });
  t.dm('paint', { map, layer: 'terrain', value: '#', cells: [18] });
  t.kid('openProp', { hero: h, prop });
  assert.deepEqual([box().open, box().by, seen().gold], [true, 'Mia', 7]);
  const gold = () => [t.s.heroes[h].gold, t.s.heroes[h2].gold], before = gold();
  t.kid('shareGold', { hero: h, prop });
  assert.deepEqual(gold().map((g, i) => g - before[i]).sort(), [3, 4]);
  assert.throws(() => t.kid('shareGold', { hero: h, prop }), /already shared/);
  t.kid('takeLoot', { hero: h, prop, item: 'Silver key' });
  t.kid('takeLoot', { hero: h2, prop, item: 'Silver key' });
  assert.throws(() => t.kid('takeLoot', { hero: h2, prop, item: 'Silver key' }), /already took/);
  assert.ok([h, h2].every((x) => t.s.heroes[x].gear.find((g) => g.name === 'Silver key').qty === 1));
  assert.deepEqual([box().gold, box().items, box().full.gold], [0, [], 7], 'a saved adventure keeps it full');
  for (const [type, a] of [['addProp', { map, kind: 'chest' }], ['updateProp', { prop, gold: 999 }], ['removeProp', { prop }], ['shortRest', {}], ['sendLetter', { text: 'hi' }]]) assert.throws(() => t.kid(type, a), /Only the Game Master/);
  assert.throws(() => t.dm('addProp', { map, kind: '__proto__' }), Refused);
  assert.throws(() => t.dm('updateProp', { prop: '__proto__' }), Refused);
  assert.throws(() => t.dm('addProp', { map, kind: 'chest', gold: -5 }), Refused);
});

test('a chest behind a wall is out of reach, and in a fight you wait for your turn', () => {
  const { t, h, map, heroToken, goblin } = fight();
  t.dm('showMap', { map });
  t.dm('moveToken', { token: heroToken, x: 1, y: 1 });
  t.dm('paint', { map, layer: 'terrain', value: '#', cells: [2, 12, 22, 32] });
  const far = t.dm('addProp', { map, kind: 'chest', x: 3, y: 1 }).prop, near = t.dm('addProp', { map, kind: 'barrel', x: 1, y: 2 }).prop;
  assert.throws(() => t.kid('openProp', { hero: h, prop: far }), /next to it/);
  t.dm('startEncounter', { map, tokens: [heroToken, goblin] });
  for (const r of [...t.s.requests]) t.kid('answer', { request: r.id, hero: h, dice: [1] });
  if (t.s.encounter.turn === goblin) { assert.throws(() => t.kid('openProp', { hero: h, prop: near }), /your turn/); t.dm('endTurn'); }
  t.kid('openProp', { hero: h, prop: near });
  assert.ok(t.s.maps[map].props[near].open);
});

test('a short rest lets heroes roll their hit dice, and a letter reaches the players', () => {
  const { t, h, map } = fight(), w = t.kid('createHero', hero({ name: 'Wren', class: 'warlock', skills: ['arcana', 'deception'], abilities: { str: 8, dex: 14, con: 13, int: 12, wis: 10, cha: 15 } })).hero;
  t.dm('hp', { hero: h, delta: -8 });
  assert.throws(() => t.kid('heal', { hero: h, heal: 'hit-die' }), Refused, 'only while resting');
  t.dm('updateHero', { hero: w, patch: { slotsUsed: [1, 0, 0, 0, 0, 0, 0, 0, 0] } });
  t.dm('shortRest');
  assert.throws(() => t.dm('shortRest'), /already/);
  assert.equal(t.s.heroes[w].slotsUsed[0], 0, 'a warlock gets magic back');
  assert.ok(viewFor(t.s, false).resting);
  const hp = t.s.heroes[h].hp;
  t.kid('heal', { hero: h, heal: 'hit-die', total: 5 });
  assert.equal(t.s.heroes[h].hp, hp + 6);
  assert.throws(() => t.kid('heal', { hero: h, heal: 'hit-die', total: 5 }), Refused, 'one hit die at level 1');
  t.dm('endRest');
  t.dm('sendLetter', { title: 'Clue', text: 'Look up.' });
  assert.deepEqual(viewFor(t.s, false).letters.map((x) => [x.title, x.text, x.heroIds]), [['Clue', 'Look up.', null]]);
  assert.throws(() => t.dm('sendLetter', { title: 'Empty' }), Refused);
  assert.throws(() => t.dm('sendLetter', { text: 'x', image: '../../state.json' }), Refused);
  t.dm('deleteLetter', { letter: t.s.letters[0].id });
  assert.equal(t.s.letters.length, 0);
  t.dm('longRest');
  t.dm('startEncounter', { map, tokens: Object.keys(t.s.maps[map].tokens) });
  assert.throws(() => t.dm('shortRest'), /middle of a fight/);
});

test('ready-made treasure is a sensible size', () => {
  const { finds, potion } = WORLDS.fantasy, at = (c) => R.treasure({ level: 2, heroes: 3, finds, potion }, () => c);
  assert.deepEqual([at(0).gold, at(0.999).gold], [30, 60]);
  assert.equal(at(0).items[1].name, 'Healing Potion');
  assert.equal(at(0.999).items.length, 1);
});

test('a story from a world that was taken out plays as fantasy', () => {
  const t = table();
  t.dm('importAdventure', { adventure: { format: 'dor-adventure', v: 1, world: 'space', name: 'Beep', scenes: [{ name: 'Dock', start: { x: 2, y: 2 }, map: ['#####', '#fff#', '#fff#', '#fff#', '#####'] }] } });
  assert.equal(t.s.world, 'fantasy');
});

test('campaigns wait on the shelf untouched', () => {
  const { t, h } = fight(), before = structuredClone(t.s);
  t.dm('newCampaign', { name: 'Moon trip', world: 'epic', heroes: true });
  assert.deepEqual([t.s.name, t.s.world, Object.keys(t.s.maps).length, Object.keys(t.s.heroes)], ['Moon trip', 'epic', 0, [h]]);
  const [first] = viewFor(t.s, true).shelf;
  assert.equal(first.name, before.name);
  assert.ok(!('shelf' in viewFor(t.s, false)) && !JSON.stringify(viewFor(t.s, true)).includes('goblin'));
  assert.throws(() => t.kid('openCampaign', { campaign: first.id }), /Only the Game Master/);
  t.dm('startPractice', { party: 'ready' });
  assert.throws(() => t.dm('openCampaign', { campaign: first.id }), /End the practice/);
  t.dm('endPractice');
  t.dm('openCampaign', { campaign: first.id });
  const { shelf, ...now } = t.s;
  delete now.ai;
  delete now.coach;
  assert.deepEqual(now, before);
  assert.equal(Object.values(shelf)[0].name, 'Moon trip');
  t.dm('deleteCampaign', { campaign: Object.keys(shelf)[0] });
  assert.deepEqual(t.s.shelf, {});
});

test('nobody walks over a gap in a drawn map, and flying monsters use their wings', () => {
  const t = table(), h = t.kid('createHero', hero()).hero, { map } = t.dm('addMap', { name: 'Roofs', cols: 9, rows: 5, fogOn: true });
  t.dm('paint', { map, layer: 'terrain', value: '0', cells: [0, 1, 2, 3, 4].map((y) => y * 9 + 4) });
  t.dm('addHeroes', { map, x: 1, y: 2 });
  const token = Object.values(t.s.maps[map].tokens)[0].id;
  assert.throws(() => t.kid('moveToken', { hero: h, token, x: 6, y: 2 }), /no way through/);
  t.kid('moveToken', { hero: h, token, x: 3, y: 2 });
  const seen = viewFor(t.s, false).map;
  assert.equal(R.walk(seen, { x: 3, y: 2 })[2 * 9 + 6], Infinity);
  assert.ok(R.walk({ ...seen, fog: '0'.repeat(45) }, { x: 3, y: 2 })[2 * 9 + 6] < Infinity, 'squares they have not seen may be open');
  t.dm('addMonster', { map, monster: 'animated-flying-sword', x: 0, y: 0 });
  t.dm('moveToken', { token, x: 3, y: 4 });
  t.dm('startEncounter', { map });
  for (const o of t.s.encounter.order) t.dm('setInitiative', { token: o.tokenId, init: o.tokenId === token ? 1 : 20 });
  t.dm('endTurn');
  assert.match(nextSteps(viewFor(t.s, true), t.s.maps[map], monsters)[0].title, /can get to Mia/);
});

test('every die is a solid with the right number of sides, and shows the numbers that were rolled', () => {
  for (const n of [4, 6, 8, 10, 12, 20]) assert.equal(facesOf(n), n, `d${n}`);
  const { t, h } = fight();
  t.kid('dice', { hero: h, dice: '2d6+1d8+3' });
  assert.deepEqual(t.last().sides, [6, 6, 8]);
  assert.deepEqual(diceOf(t.last()).map((d) => d.value), t.last().dice);
  t.kid('dice', { hero: h, dice: '2d6', total: 7 });
  assert.deepEqual(diceOf(t.last()), [], 'real dice are not thrown again');
  assert.deepEqual(diceOf({ kept: 4, dice: [4, 17] }).map((d) => !!d.out), [false, true]);
  assert.deepEqual(diceOf({ kept: 9, dice: [9, 9] }).map((d) => !!d.out), [false, true]);
});

test('every spell has a prompt for its picture', () => {
  const ids = [...readFileSync(new URL('../spell-prompts.md', import.meta.url), 'utf8').matchAll(/<!-- ([a-z0-9 -]+) -->/g)].flatMap((m) => m[1].split(' '));
  assert.deepEqual([...ids].sort(), Object.keys(srd.spells).sort());
});

test('every spell and every kind of damage has a sound', () => {
  for (const [id, s] of Object.entries(srd.spells)) assert.ok(SOUNDS[spellSound(id, s)], id);
  for (const s of [...Object.values(srd.spells), ...Object.values(srd.weapons)]) assert.ok(!s.type || SOUNDS[s.type], s.type);
  assert.equal(spellSound('fire-bolt', srd.spells['fire-bolt']), 'Fire');
  assert.equal(spellSound('mage-armor', srd.spells['mage-armor']), 'shield');
});

test('changes in the game are heard once the dice land, and secrets are not heard', () => {
  const { t, map, goblin } = fight(), h = Object.keys(t.s.heroes)[0], names = (list) => list.map((x) => x.name);
  const step = (fn, opts) => { const was = structuredClone(t.s); fn(); return soundsFor(was, t.s, { spells: srd.spells, ...opts }); };
  assert.deepEqual(soundsFor(null, t.s), [], 'opening the page is silent');
  const throwIt = step(() => t.kid('dice', { hero: h, dice: '2d6' }));
  assert.deepEqual(throwIt, [{ name: 'dice', at: 0, n: 2 }]);
  assert.deepEqual(step(() => t.dm('dice', { dice: '1d20', secret: true })), []);
  const real = step(() => t.kid('attack', { hero: h, attack: R.attacks(t.s.heroes[h], srd)[0].id, target: goblin, dice: [19] }));
  assert.ok(!names(real).includes('dice') && real[0].at === 0, 'real dice make their own noise');
  const blow = step(() => t.kid('damage', { hero: h, roll: t.s.rolls.at(-1).id, total: 99 }));
  assert.ok(names(blow).includes('fall'));
  assert.deepEqual(names(step(() => t.kid('hp', { hero: h, delta: -1 }))), ['hurt']);
  assert.deepEqual(step(() => t.kid('hp', { hero: h, delta: -1 }), { mine: 'somebody-else' }), []);
  // A hidden piece moves in silence, even on the Game Master's screen.
  const foe = t.s.maps[map].tokens[goblin];
  Object.assign(foe, { hidden: true });
  const was = structuredClone(t.s);
  foe.x += 1;
  assert.deepEqual(soundsFor(was, t.s), []);
  foe.hidden = false;
  t.s.maps[map].fogOn = false;
  assert.deepEqual(names(soundsFor(was, t.s)), ['steps']);
});

test('casting a spell uses a slot, and runs out', () => {
  const t = table(), h = t.kid('createHero', hero({ name: 'Orrin', class: 'wizard', skills: ['history', 'arcana'], spells: ['light', 'mage-armor', 'burning-hands'] })).hero, used = () => t.s.heroes[h].slotsUsed[0];
  t.kid('castSpell', { hero: h, spell: 'light' });
  assert.equal(used(), 0, 'cantrips are free');
  assert.equal(viewFor(t.s, false).rolls.at(-1).spell, 'light');
  t.kid('castSpell', { hero: h, spell: 'mage-armor' });
  t.kid('attack', { hero: h, attack: 'burning-hands' });
  assert.equal(used(), 2);
  assert.throws(() => t.kid('castSpell', { hero: h, spell: 'mage-armor' }), Refused);
  assert.throws(() => t.kid('attack', { hero: h, attack: 'burning-hands' }), Refused);
  assert.throws(() => t.kid('castSpell', { hero: h, spell: 'fly' }), Refused);
});

test('every class can be picked by picture, with any species', () => {
  for (const c of Object.keys(srd.classes)) for (const species of Object.keys(srd.species)) {
    const t = table(), background = R.READY_LOOK[c][1], abilities = Object.fromEntries(Object.keys(R.ABILITIES).map((k, i) => [k, R.READY_SCORES[c][i]]));
    assert.ok(srd.species[R.READY_LOOK[c][0]]);
    const h = t.kid('createHero', hero({ class: c, species, kind: R.readyKind(species, srd), background, abilities, skills: R.readySkills(srd.classes[c], srd.backgrounds[background], abilities, srd), spells: R.READY_SPELLS[c] ?? [] })).hero;
    assert.ok(t.s.heroes[h], `${c} ${species}`);
  }
});

test('the best attack comes first, and is free to use', () => {
  const t = table(), h = t.kid('createHero', hero({ class: 'wizard', skills: ['history', 'arcana'], spells: ['burning-hands', 'ray-of-frost'], abilities: { str: 8, dex: 12, con: 13, int: 15, wis: 14, cha: 10 } })).hero, list = R.ranked(t.s.heroes[h], srd);
  assert.equal(list[0].id, 'ray-of-frost');
  assert.deepEqual([list[0].best, list[0].far], [true, true]);
  assert.equal(list.at(-1).id, 'burning-hands', 'spells that use a slot come last');
  assert.equal(list.filter((a) => a.best).length, 1);
});

test('QR codes match one that a separate reader has read', () => {
  assert.equal(createHash('sha256').update(qr('http://192.168.1.20:8770/table').map((r) => r.join('')).join('\n')).digest('hex').slice(0, 16), '4f00621ba2dddf42');
  assert.throws(() => qr('x'.repeat(107)));
});

test('the Game Master tells the result before the screens do', () => {
  const t = table(), h = t.kid('createHero', hero()).hero, kid = () => viewFor(t.s, false).rolls.at(-1);
  const ask = (dice) => { t.dm('askRoll', { heroIds: [h], key: 'skill:athletics', dc: 15, success: 'You climb up.', fail: 'You slip.' }); const was = viewFor(t.s, false); t.kid('answer', { request: t.s.requests[0].id, hero: h, dice: [dice] }); return was; };
  const was = ask(10);
  assert.deepEqual([kid().held, kid().outcome, kid().text, kid().total], [true, null, '', 15]);
  assert.ok(!JSON.stringify(viewFor(t.s, false).rolls).includes('climb'));
  assert.ok(!soundsFor(was, viewFor(t.s, false)).some((x) => x.name === 'good'), 'no sound gives it away');
  const held = viewFor(t.s, false);
  t.dm('tell');
  assert.deepEqual([kid().held, kid().outcome, kid().text], [undefined, 'success', 'You climb up.']);
  assert.deepEqual(soundsFor(held, viewFor(t.s, false)).map((x) => x.name), ['good']);
  t.dm('settings', { reveal: false });
  ask(1);
  assert.equal(kid().outcome, 'fail', 'turned off, results show at once');
  assert.throws(() => t.kid('tell'), Refused);
});

test('a miss says how close it was', () => {
  const { t, h, goblin } = fight(), id = R.attacks(t.s.heroes[h], srd)[0].id, miss = (dice) => { t.kid('attack', { hero: h, attack: id, target: goblin, dice: [dice] }); return viewFor(t.s, false).rolls.at(-1); };
  const near = miss(t.s.maps[t.s.activeMap ?? Object.keys(t.s.maps)[0]].tokens[goblin].ac - R.attacks(t.s.heroes[h], srd)[0].bonus - 1);
  assert.equal(near.outcome, 'miss');
  assert.match(R.missText(near), /^You needed \d+\. So close!$/);
  assert.match(R.missText(miss(1)), /always misses/);
  assert.equal(R.missText({ kind: 'check', outcome: 'fail', total: 4, dc: null }), '', 'a secret number stays secret');
});

test('big moments: meeting, a natural 20 and the winning blow', () => {
  const { t, h, map, goblin } = fight(), view = () => viewFor(t.s, false), step = (fn) => { const was = view(); fn(); return momentsFor(was, view()).map((m) => m.title); };
  t.dm('showMap', { map });
  t.dm('updateMap', { map, fogOn: false });
  t.dm('startEncounter', { map });
  assert.deepEqual(step(() => t.dm('addMonster', { map, monster: 'wolf', x: 8, y: 8 })), ['Wolf!']);
  t.dm('removeToken', { token: Object.values(t.s.maps[map].tokens).find((x) => x.monster === 'wolf').id });
  assert.deepEqual(step(() => t.kid('attack', { hero: h, attack: R.attacks(t.s.heroes[h], srd)[0].id, target: goblin, dice: [20] })), ['Natural 20!', '2 new badges!']);
  assert.deepEqual(step(() => t.kid('damage', { hero: h, roll: t.s.rolls.at(-1).id, total: 99 })), ['Mia wins the fight!', 'New badge: First hit!']);
  assert.match(t.s.heroes[h].best.text, /^Won the fight against/);
});

test('the ending shows best moments and treasure, then starts afresh', () => {
  const { t, h, map, goblin } = fight();
  t.kid('attack', { hero: h, attack: R.attacks(t.s.heroes[h], srd)[0].id, target: goblin, dice: [20] });
  t.kid('damage', { hero: h, roll: t.s.rolls.at(-1).id, total: 99 });
  t.s.found = { gold: 12, items: ['Rope'] };
  t.kid('hp', { hero: h, delta: -3 });
  assert.throws(() => t.kid('endStory', { done: true }), Refused);
  t.dm('endStory', { done: true, next: 'Who sent the letter?' });
  const e = viewFor(t.s, false).ending;
  assert.deepEqual([e.gold, e.items, e.next, e.done], [12, ['Rope'], 'Who sent the letter?', true]);
  assert.match(e.heroes[0].text, /^Beat .* with /);
  assert.equal(t.s.heroes[h].hp, R.maxHp(t.s.heroes[h], srd));
  t.dm('endStory', { best: { [h]: 'Fed the dragon' } });
  assert.equal(t.s.ending.heroes[0].text, 'Fed the dragon');
  assert.deepEqual(t.s.ending.items, []);
  t.dm('closeStory');
  assert.equal(viewFor(t.s, false).ending, null);
  assert.ok(map);
});

test('when the story is over each player writes a last page, and the story is kept', () => {
  const { t, h } = fight();
  assert.throws(() => t.kid('epilogue', { hero: h, text: 'goes home' }), Refused);
  t.dm('endEncounter');
  t.dm('endStory', { done: false });
  assert.equal(t.s.tales, undefined);
  t.dm('endStory', { done: true, title: 'The Cellar', best: { [h]: 'Fed the rat' } });
  t.kid('epilogue', { hero: h, text: 'After that, opens an inn' });
  const v = viewFor(t.s, false), name = t.s.heroes[h].name;
  assert.deepEqual([v.tales.length, v.tales[0].title, v.tales[0].heroes[0].after, v.ending.heroes[0].after, v.tales[0].heroes[0].text], [1, 'The Cellar', 'opens an inn', 'opens an inn', 'Fed the rat']);
  t.dm('closeStory');
  assert.throws(() => t.kid('epilogue', { hero: h, text: 'goes home' }), Refused);
  t.dm('deleteHero', { hero: h });
  assert.equal(t.s.tales[0].heroes[0].name, name);
});

test('days on the road: jobs, what they notice, a night of sleep, and a line in the journal', () => {
  const { t, h } = fight(), name = t.s.heroes[h].name;
  t.dm('endEncounter');
  assert.throws(() => t.kid('road', { start: 2 }), Refused);
  assert.throws(() => t.kid('trek', { hero: h, job: 'lead' }), Refused);
  t.dm('road', { start: 2 });
  t.kid('trek', { hero: h, job: 'lead' });
  t.kid('trek', { hero: h, saw: 'a boot in a tree.' });
  assert.throws(() => t.kid('trek', { hero: h, job: 'king' }), Refused);
  t.kid('hp', { hero: h, delta: -3 });
  t.dm('road', { next: true });
  const v = viewFor(t.s, false);
  assert.deepEqual([v.road.day, v.road.saw, v.road.jobs[h]], [2, {}, 'lead']);
  assert.equal(t.s.heroes[h].hp, R.maxHp(t.s.heroes[h], srd));
  assert.match(t.s.journal.at(-1).text, new RegExp(`^Day 1 on the road\\. .+\\. ${name} noticed: a boot in a tree$`));
  t.dm('road', { next: true });
  assert.equal(viewFor(t.s, false).road, null);
});

test('in the dark, players see only what a light or good eyes show them', () => {
  const { t, h, map, heroToken, goblin } = fight(), m = () => t.s.maps[map], foes = () => Object.values(viewFor(t.s, false).map.tokens).filter((x) => !x.heroId).length;
  t.dm('showMap', { map });
  t.dm('updateToken', { token: goblin, hidden: false });
  t.dm('moveToken', { token: heroToken, x: 0, y: 0 });
  t.dm('moveToken', { token: goblin, x: 6, y: 0 });
  assert.equal(foes(), 1);
  t.dm('updateMap', { map, dark: true });
  assert.equal(R.nightEyes(t.s.heroes[h], srd), 0, 'a human');
  assert.equal(foes(), 0, 'black');
  assert.ok(Object.values(viewFor(t.s, true).maps[map].tokens).some((x) => x.id === goblin), 'the Game Master sees it all');
  t.kid('light', { hero: h, on: true });
  assert.deepEqual([foes(), m().glow[6]], [1, '2']);
  t.kid('light', { hero: h, on: false });
  assert.equal(foes(), 0);
  // An elf needs no light, but sees only greys, and not through a wall. A window is different.
  t.s.heroes[h].species = 'dwarf';
  t.dm('updateMap', { map });
  assert.deepEqual([foes(), m().glow[6]], [1, '1']);
  t.dm('paint', { map, layer: 'terrain', value: '#', cells: [3, 13, 23, 33] });
  assert.equal(foes(), 0);
  t.dm('paint', { map, layer: 'terrain', value: 'W', cells: [3] });
  assert.equal(foes(), 1);
  assert.throws(() => t.kid('moveToken', { hero: h, token: heroToken, x: 3, y: 0 }), /no way through/);
  assert.equal(toAdventure([m()], { name: 'x' }).scenes[0].dark, true);
});

test('walking through a dark place with fog clears only what they can see', () => {
  const { t, h, map, heroToken } = fight(), seen = () => [...t.s.maps[map].fog].filter((c) => c === '1').length;
  t.dm('showMap', { map });
  t.dm('moveToken', { token: heroToken, x: 0, y: 5 });
  t.dm('updateMap', { map, dark: true, fogOn: true });
  t.dm('updateMap', { map, fogAll: false });
  t.kid('moveToken', { hero: h, token: heroToken, x: 2, y: 5 });
  assert.equal(seen(), 12, 'three rows of four squares');
  t.kid('light', { hero: h, on: true });
  assert.ok(seen() > 60);
});

test('a printed map covers every square once, on the fewest pages, and leaves out what it should', () => {
  const map = { cols: 18, rows: 12, terrain: '#'.repeat(18) + ('#' + 'f'.repeat(16) + '#').repeat(10) + '#'.repeat(18), fogOn: true, fog: '1'.repeat(3) + '0'.repeat(213), tokens: {} };
  const show = shown(map), { sideways, tiles } = pagesFor(18, show);
  assert.ok(sideways);
  assert.equal(tiles.length, 4);
  show.forEach((on, i) => { if (on) assert.equal(tiles.filter((t) => i % 18 >= t.x && i % 18 < t.x + t.w && Math.floor(i / 18) >= t.y && Math.floor(i / 18) < t.y + t.h).length, 1); });
  assert.deepEqual(shown(map, true).filter(Boolean).length, 3);
  assert.equal(pagesFor(18, shown({ ...map, fog: '0'.repeat(216) }, true)).tiles.length, 0);
  assert.equal(shown({ cols: 5, rows: 5, terrain: '#'.repeat(24) + 'f' }).filter(Boolean).length, 4, 'the middle of a thick wall stays white');
  assert.deepEqual(numbered({ tokens: { a: { heroId: 'h', name: 'Fern' }, b: { name: 'Goblin 2', hp: 5 }, c: { name: 'Goblin 3', hp: 0 }, d: { name: 'Wolf', hp: 4 } } }).map((x) => [x.n, x.name]), [[1, 'Goblin'], [2, 'Wolf']]);
});

test('house rules belong to the table: every campaign shares them, and players can read them', () => {
  const { t } = fight();
  assert.throws(() => t.kid('house', { add: 'No spiders' }), Refused);
  t.dm('house', { add: ' Cheer a 20 ' });
  t.dm('house', { add: 'Cheer a 20' });
  t.dm('house', { add: 'Snacks first' });
  assert.deepEqual(viewFor(t.s, false).house.map((r) => r.text), ['Cheer a 20', 'Snacks first']);
  t.dm('newCampaign', { name: 'Another', world: 'fantasy' });
  assert.equal(t.s.house.length, 2);
  t.dm('house', { drop: t.s.house[0].id });
  assert.equal(t.s.house.length, 1);
});

test('every class has a guide, and what comes later matches the rules', () => {
  assert.deepEqual(Object.keys(GUIDES).sort(), Object.keys(srd.classes).sort());
  for (const [k, g] of Object.entries(GUIDES)) for (const [level, name] of g.later) assert.ok(srd.classes[k].features.some((f) => f.level === level && f.name.replaceAll("'", '’') === name), `${k}: ${name} at level ${level}`);
});

test('the light outside follows the clock and the season', () => {
  const at = (month, hour) => skyTint(new Date(2026, month, 15, hour))[3];
  assert.ok(at(5, 13) === 0 && at(11, 13) === 0, 'noon is clear');
  assert.ok(at(5, 1) > 0.4 && at(11, 23) > 0.4, 'midnight is dark');
  const { up, down } = sunTimes(new Date(2026, 5, 15)), winter = sunTimes(new Date(2026, 11, 15));
  assert.notEqual(Math.round(down - up), Math.round(winter.down - winter.up));
});

test('coming back after a break is noticed', () => {
  const now = Date.now(), game = { maps: { a: {} }, activeMap: 'a', journal: [{ t: now - 26 * 36e5 }], rolls: [] };
  assert.ok(J.awayLong(game, now));
  assert.ok(!J.awayLong({ ...game, rolls: [{ t: now - 6e4 }] }, now));
  assert.ok(!J.awayLong({ ...game, journal: [] }, now));
  assert.match(J.since(now - 26 * 36e5, now), /yesterday|2 days ago/);
});

test('slow ground costs two steps, and the way round it is taken when it is shorter', () => {
  const map = { cols: 5, rows: 3, terrain: 'fmmmf' + 'fffff' + '#####' }, at = (x, y) => y * 5 + x;
  assert.equal(R.walk(map, { x: 0, y: 0 })[at(4, 0)], 20, 'round the mud');
  assert.equal(R.walk(map, { x: 0, y: 0 })[at(1, 0)], 10);
  assert.equal(R.walk(map, { x: 0, y: 0 }, R.SLOW)[at(1, 0)], 5, 'unless they fly');
  assert.ok(R.wayTo(map, { x: 0, y: 0 }, { x: 4, y: 0 }).every((c) => c.y === 1));
  assert.deepEqual(R.wayTo({ cols: 4, rows: 1, terrain: 'fimf' }, { x: 0, y: 0 }, { x: 3, y: 0 }).map((c) => c.x), [2, 1]);
  assert.equal(R.slowOn({ cols: 4, rows: 1, terrain: 'fimf' }, { x: 0, y: 0 }, { x: 3, y: 0 }), 'i');
  assert.equal(R.easyFor({ speed: '10 ft., fly 60 ft.' }), R.SLOW);
});

test('a hero who steps onto ice rolls to stay up, falls over, and gets up when they walk on', () => {
  const { t, h, map, heroToken } = fight(), go = (x) => t.kid('moveToken', { hero: h, token: heroToken, x, y: 1 }), me = () => t.s.heroes[h], ask = () => t.s.requests.filter((q) => q.slow);
  t.dm('showMap', { map });
  t.dm('paint', { map, layer: 'terrain', value: 'i', cells: [12, 13, 14] });
  t.dm('moveToken', { token: heroToken, x: 1, y: 1 });
  go(2);
  assert.deepEqual([ask().length, ask()[0].key, ask()[0].dc], [1, 'save:dex', 10]);
  t.kid('answer', { hero: h, request: ask()[0].id, dice: [1] });
  assert.ok(!me().conditions.includes('prone'), 'the Game Master tells it first');
  t.dm('tell');
  assert.ok(me().conditions.includes('prone'));
  go(3);
  assert.ok(!me().conditions.includes('prone'), 'walking on gets them up');
  assert.equal(ask().length, 0, 'already on the ice');
  go(1);
  go(2);
  t.kid('answer', { hero: h, request: ask()[0].id, dice: [20] });
  t.dm('tell');
  go(1);
  go(2);
  assert.equal(ask().length, 0, 'they have the knack of it now');
  // In a fight, getting up uses half their steps.
  t.dm('startEncounter', { map });
  for (const o of t.s.encounter.order) t.dm('setInitiative', { token: o.tokenId, init: o.tokenId === heroToken ? 20 : 1 });
  t.dm('endTurn');
  assert.equal(t.s.encounter.turn, heroToken);
  const full = R.speedNow(me(), srd);
  me().conditions.push('prone');
  assert.equal(R.reachNow(me(), srd, t.s.encounter), full - Math.floor(full / 10) * 5);
  go(1);
  assert.ok(t.s.encounter.stood && !me().conditions.includes('prone'));
  assert.equal(R.reachNow(me(), srd, t.s.encounter), full - Math.floor(full / 10) * 5, 'and it stays used');
});

test('friends cheer once each turn, but not for themselves', () => {
  const { t, h, map, heroToken, goblin } = fight();
  t.dm('showMap', { map });
  t.dm('startEncounter', { map });
  t.dm('setInitiative', { token: heroToken, init: 20 });
  t.dm('setInitiative', { token: goblin, init: 1 });
  const friend = t.kid('createHero', hero({ name: 'Kit' })).hero;
  t.dm('endTurn');
  t.kid('cheer', { hero: friend });
  t.kid('cheer', { hero: friend });
  assert.deepEqual(viewFor(t.s, false).encounter.cheers, [friend]);
  assert.throws(() => t.kid('cheer', { hero: h }), Refused);
  t.dm('endTurn');
  assert.deepEqual(t.s.encounter.cheers, []);
});

test('everyone can see how far along the map and the story are', () => {
  const t = table(), a = t.dm('addMap', { name: 'One', cols: 10, rows: 10 }).map, b = t.dm('addMap', { name: 'Two', cols: 10, rows: 10 }).map, now = () => R.progress(t.s, t.s.maps[a]);
  t.s.maps[a].next = b;
  t.dm('showMap', { map: a });
  t.dm('addMonster', { map: a, monster: 'goblin-warrior', x: 5, y: 5 });
  assert.deepEqual([now().at, now().of, now().beaten, now().foes, now().done], [1, 2, 0, 1, false]);
  const was = viewFor(t.s, false);
  t.dm('updateToken', { token: Object.keys(t.s.maps[a].tokens)[0], delta: -99 });
  assert.ok(now().done);
  assert.deepEqual(viewFor(t.s, false).story, { at: 1, of: 2, done: true, name: null, goal: null, next: 'Two', exit: null });
  assert.ok(momentsFor(was, viewFor(t.s, false)).some((m) => /Part 1 of 2 is finished/.test(m.title)));
  t.s.maps[b].next = a;
  assert.equal(R.chain(t.s.maps, t.s.maps[a]).length, 2, 'a story that goes in a ring still ends');
});

test('a turn counts its steps and attacks', () => {
  const { t, h, map, heroToken, goblin } = fight(), left = () => R.turnLeft(t.s.encounter, t.s.maps[map], t.s.maps[map].tokens[heroToken], R.reachNow(t.s.heroes[h], srd, t.s.encounter), R.heroHits(t.s.heroes[h], srd));
  t.dm('startEncounter', { map });
  t.dm('setInitiative', { token: heroToken, init: 20 });
  t.dm('setInitiative', { token: goblin, init: 1 });
  t.dm('endTurn');
  assert.deepEqual(left(), { steps: 6, mostSteps: 6, hits: 1, mostHits: 1, did: null });
  const hit = () => t.kid('attack', { hero: h, attack: R.attacks(t.s.heroes[h], srd)[0].id, dice: [2] });
  hit();
  assert.equal(left().hits, 0);
  t.s.heroes[h].level = 5;
  assert.deepEqual([left().hits, left().mostHits], [1, 2]);
  hit();
  assert.equal(left().hits, 0);
  assert.equal(R.monsterHits(monsters['brown-bear'] ?? Object.values(monsters).find((m) => m.notes?.some((n) => n.name === 'Multiattack' && /makes two/.test(n.text)))), 2);
  assert.equal(R.monsterHits(null), 1);
});

test('going up a level waits for the Game Master, and the player picks', () => {
  const t = table(), id = t.kid('createHero', hero({ class: 'rogue', skills: ['stealth', 'acrobatics', 'perception', 'deception'], abilities: { str: 8, dex: 15, con: 13, int: 12, wis: 14, cha: 10 } })).hero, h = () => t.s.heroes[id];
  assert.throws(() => t.kid('levelUp', { hero: id, picks: {} }), Refused);
  assert.throws(() => t.kid('offerLevel', { on: true }));
  t.dm('offerLevel', { on: true });
  assert.throws(() => t.kid('levelUp', { hero: id, picks: {} }), /Pick 2 skills/);
  assert.throws(() => t.kid('levelUp', { hero: id, picks: { expertise: ['stealth', 'stealth'] } }), Refused);
  assert.throws(() => t.kid('levelUp', { hero: id, picks: { expertise: ['stealth', 'arcana'] } }), Refused);
  const hp = h().hp, most = R.maxHp(h(), srd);
  t.kid('levelUp', { hero: id, picks: { expertise: ['stealth', 'perception'] } });
  assert.deepEqual([h().level, h().expertise, h().rise], [2, ['stealth', 'perception'], undefined]);
  assert.equal(h().hp - hp, R.maxHp(h(), srd) - most);
  assert.throws(() => t.kid('levelUp', { hero: id, picks: {} }), Refused);
  t.dm('updateHero', { hero: id, patch: { level: 3 } });
  t.dm('offerLevel', { hero: id, on: true });
  const dex = h().abilities.dex;
  assert.throws(() => t.kid('levelUp', { hero: id, picks: { boost: ['dex'] } }), /Pick 2 ability points/);
  t.kid('levelUp', { hero: id, picks: { boost: ['dex', 'dex'] } });
  assert.equal(h().abilities.dex, dex + 2);
  t.dm('offerLevel', { on: true });
  t.dm('offerLevel', { on: false });
  assert.equal(h().rise, undefined);
});

test('every class can go from 1 to 20 with the ready choices', () => {
  for (const cls of Object.keys(srd.classes)) {
    const t = table(), id = t.kid('createHero', hero({ class: cls, skills: srd.classes[cls].skills.from.slice(0, srd.classes[cls].skills.choose), spells: R.READY_SPELLS[cls] ?? [] })).hero;
    for (let level = 2; level <= 20; level++) {
      t.dm('offerLevel', { on: true });
      t.kid('levelUp', { hero: id, ready: true });
      const h = t.s.heroes[id], now = srd.classes[cls].levels[level - 1];
      assert.equal(h.level, level);
      assert.equal(h.spells.length, now.cantrips + now.prepared, `${cls} ${level}`);
      assert.ok(Object.values(h.abilities).every((n) => n <= (h.level < 19 ? 20 : 21)));
      for (const p of G.powers(h)) assert.ok(p.say && !(p.left <= 0), `${cls} ${level} ${p.id}`);
    }
    t.dm('offerLevel', { on: true });
    assert.equal(t.s.heroes[id].rise, undefined);
  }
});

/** A fight where one hero of this class has the turn, with a goblin next to them. */
function duel(over, level = 1) {
  const f = fight(), id = f.t.kid('createHero', hero(over)).hero;
  f.t.dm('updateHero', { hero: id, patch: { level } });
  f.t.dm('addHeroes', { map: f.map });
  const mine = Object.values(f.t.s.maps[f.map].tokens).find((x) => x.heroId === id).id;
  f.t.dm('moveToken', { token: mine, x: 4, y: 5 });
  f.t.dm('moveToken', { token: f.heroToken, x: 0, y: 0 });
  f.t.dm('showMap', { map: f.map });
  f.t.dm('startEncounter', { map: f.map });
  for (const q of f.t.s.requests) for (const h of q.heroIds) f.t.dm('setInitiative', { token: Object.values(f.t.s.maps[f.map].tokens).find((x) => x.heroId === h).id, init: h === id ? 40 : 1 });
  f.t.dm('endTurn');
  assert.equal(f.t.s.encounter.turn, mine);
  return { ...f, id, mine, h: () => f.t.s.heroes[id], roll: (r) => f.t.s.rolls.find((x) => x.id === r.roll) };
}
const ROGUE = { name: 'Pip', class: 'rogue', skills: ['stealth', 'acrobatics', 'perception', 'deception'], abilities: { str: 8, dex: 15, con: 13, int: 12, wis: 14, cha: 10 } };

test('Sneak Attack adds dice once a turn, when a friend is next to the target', () => {
  const { t, id, map, heroToken, goblin, mine, h, roll } = duel(ROGUE, 3), atk = R.ranked(h(), srd).find((a) => a.sneaky).id, hit = (adv) => roll(t.kid('attack', { hero: id, attack: atk, target: goblin, dice: adv ? [19, 19] : [19], ...(adv && { adv }) }));
  const tip = () => G.special(h(), srd, viewFor(t.s, false), t.s.maps[map].tokens[mine]);
  assert.match(tip().text, /Is there one/);
  assert.equal(hit().extra, undefined);
  t.dm('moveToken', { token: heroToken, x: 6, y: 5 });
  t.s.encounter.did = null;
  assert.match(tip().text, /Mia is next to the/);
  assert.equal(hit('disadvantage').extra, undefined);
  const first = hit();
  assert.equal(first.extra[0].dice, '2d6');
  assert.ok(R.parseDice(first.damage).dice.length === 2);
  assert.equal(hit().extra, undefined);
  t.kid('endTurn', { hero: id });
  assert.equal(hit('advantage').extra[0].name, 'Sneak Attack');
});

test('rage hits harder, halves blows, and stops with the fight', () => {
  const { t, id, mine, goblin, h } = duel({ name: 'Bo', class: 'barbarian', skills: srd.classes.barbarian.skills.from.slice(0, 2) }, 1), sword = () => R.attacks(h(), srd).find((a) => a.by === 'str').dice, calm = sword();
  t.kid('power', { hero: id, power: 'rage' });
  assert.equal(R.parseDice(sword()).bonus, R.parseDice(calm).bonus + 2);
  assert.throws(() => t.kid('power', { hero: id, power: 'rage' }), Refused);
  t.kid('endTurn', { hero: id });
  const hp = h().hp, r = t.dm('attack', { token: goblin, attack: 0, target: mine, dice: [19] });
  t.dm('damage', { roll: r.roll, total: 5 });
  const done = t.last();
  assert.equal(h().hp, hp - Math.floor(done.total / 2));
  assert.equal(done.raged, 'Bo');
  t.dm('endEncounter');
  assert.equal(h().raging, undefined);
  assert.equal(G.powers(h())[0].left, 1);
  t.dm('shortRest');
  assert.equal(G.powers(h())[0].left, 2);
});

test('class powers keep to the rules of a turn', () => {
  const f = duel({}, 2), left = () => R.turnLeft(f.t.s.encounter, f.t.s.maps[f.map], f.t.s.maps[f.map].tokens[f.mine], R.reachNow(f.h(), srd, f.t.s.encounter), R.heroHits(f.h(), srd));
  assert.throws(() => f.t.kid('power', { hero: f.id, power: 'action-surge' }), /one thing first/);
  assert.throws(() => f.t.kid('power', { hero: f.id, power: 'rage' }), Refused);
  f.t.kid('turnAction', { hero: f.id, what: 'dash' });
  const far = left().mostSteps;
  f.t.kid('power', { hero: f.id, power: 'action-surge' });
  assert.deepEqual([left().mostSteps, left().hits], [far, 1]);
  assert.throws(() => f.t.kid('power', { hero: f.h, power: 'action-surge' }), Refused);

  const m = duel({ name: 'Lin', class: 'monk', skills: srd.classes.monk.skills.from.slice(0, 2) }, 2);
  assert.throws(() => m.t.kid('power', { hero: m.id, power: 'martial-arts' }), Refused);
  m.t.kid('attack', { hero: m.id, attack: 'unarmed', target: m.goblin, dice: [2] });
  m.t.kid('power', { hero: m.id, power: 'flurry' });
  m.t.kid('attack', { hero: m.id, attack: 'unarmed', target: m.goblin, dice: [2] });
  assert.equal(m.t.s.encounter.hits, 1);
  assert.throws(() => m.t.kid('power', { hero: m.id, power: 'martial-arts' }), /bonus action/);

  const r = duel({ name: 'Ash', class: 'ranger', skills: srd.classes.ranger.skills.from.slice(0, 3) }), bow = R.attacks(r.h(), srd)[0].id;
  r.t.kid('power', { hero: r.id, power: 'hunters-mark' });
  assert.equal(r.roll(r.t.kid('attack', { hero: r.id, attack: bow, target: r.goblin, dice: [19] })).extra[0].dice, '1d6');

  const w = table(), wiz = w.kid('createHero', hero({ class: 'wizard', skills: ['arcana', 'history'], spells: R.READY_SPELLS.wizard })).hero;
  w.kid('castSpell', { hero: wiz, spell: 'mage-armor' });
  assert.throws(() => w.kid('power', { hero: wiz, power: 'arcane-recovery' }), Refused);
  w.dm('shortRest');
  w.kid('power', { hero: wiz, power: 'arcane-recovery' });
  assert.equal(w.s.heroes[wiz].slotsUsed[0], 0);
});

test('the rule behind a press says more as they play more, and always adds up', () => {
  const t = table(), id = t.kid('createHero', hero({ play: '8' })).hero, h = t.s.heroes[id], say = (n, what) => G.ruleText({ ...h, done: { check: n, attack: n } }, srd, what);
  assert.equal(say(0, { check: 'skill:athletics' }), 'Roll a d20 and add 5.');
  assert.equal(say(3, { check: 'skill:athletics' }), 'This uses Athletics: d20 + 5.');
  assert.equal(say(10, { check: 'skill:athletics' }), 'This uses Athletics, which comes from Strength: d20 + 5. You get +3 from Strength and +2 from being trained.');
  // Adults get it for their first few rolls, and then nothing extra.
  const grown = (check) => G.ruleText({ ...h, play: 'adult', done: { check } }, srd, { check: 'skill:athletics' });
  assert.match(grown(0), /^Roll a d20/);
  assert.equal(grown(3), null);
  assert.equal(say(0, { check: 'death' }), null);
  t.dm('updateHero', { hero: id, patch: { level: 5 } });
  for (const styles of [[], ['archery']]) {
    const x = { ...t.s.heroes[id], styles, weapons: ['longbow', 'dagger', 'greatsword'] };
    for (const what of [...Object.keys(srd.skills).map((k) => ({ check: `skill:${k}` })), ...Object.keys(R.ABILITIES).flatMap((k) => [{ check: `save:${k}` }, { check: `ability:${k}` }]), { check: 'initiative' }, ...R.attacks(x, srd).map((attack) => ({ attack }))]) {
      const w = G.workings(x, srd, what);
      assert.equal(w.parts.reduce((n, [, v]) => n + v, 0), w.total, JSON.stringify(what));
      assert.ok(!w.parts.some(([name]) => /style/.test(name)) || styles.length);
    }
  }
});

test('help knows what a hero has already done', () => {
  const { t, id, mine, goblin, h } = duel({});
  for (let i = 0; i < 5; i++) t.kid('attack', { hero: id, attack: R.attacks(h(), srd)[0].id, target: goblin, dice: [2] });
  t.kid('moveToken', { hero: id, token: mine, x: 4, y: 6 });
  t.kid('endTurn', { hero: id });
  assert.deepEqual([G.knows(h(), 'attack'), h().done.move, h().done.turn], [true, 1, 1]);
});

test('nobody is told to move a hero who is not on the map', () => {
  const t = table(), id = t.kid('createHero', hero()).hero, map = t.dm('addMap', { name: 'Cave', cols: 10, rows: 10 }).map;
  t.dm('showMap', { map });
  const next = () => { const v = viewFor(t.s, false); return playerNext(v, v.heroes[id], Object.values(v.map.tokens).find((x) => x.heroId === id)?.id, []).title; };
  assert.equal(next(), 'You are not on the map yet');
  t.dm('addHeroes', { map });
  assert.equal(next(), 'What do you want to do?');
});

test('a monster attacks in one press: roll, damage and dodge', () => {
  const { t, h, map, heroToken, goblin } = fight();
  t.dm('startEncounter', { map });
  for (const o of t.s.encounter.order) t.dm('setInitiative', { token: o.tokenId, init: o.tokenId === goblin ? 40 : 1 });
  t.dm('endTurn');
  assert.throws(() => t.kid('strike', { token: goblin, attack: 0, target: heroToken }));
  for (const outcome of ['miss', 'hit']) {
    let hp;
    do { t.dm('updateHero', { hero: h, patch: { hpBonus: 200 } }); t.dm('longRest'); hp = t.s.heroes[h].hp; t.dm('strike', { token: goblin, attack: 0, target: heroToken }); } while ((t.last().kind === 'damage' ? 'hit' : 'miss') !== outcome);
    assert.equal(hp - t.s.heroes[h].hp, outcome === 'hit' ? t.last().took : 0);
    assert.ok(outcome === 'miss' || t.last().took > 0);
    assert.match(nextSteps(viewFor(t.s, true), t.s.maps[map], monsters)[0].title, outcome === 'hit' ? /^Goblin Warrior hit Mia for/ : /^Goblin Warrior missed Mia/);
  }
});

test('every monster of a kind has its own number', () => {
  const t = table(), map = t.dm('addMap', { name: 'Cave', cols: 10, rows: 10 }).map, names = () => Object.values(t.s.maps[map].tokens).map((x) => x.name).sort();
  t.dm('addMonster', { map, monster: 'giant-rat' });
  assert.deepEqual(names(), ['Giant Rat']);
  t.dm('addMonster', { map, monster: 'giant-rat', count: 2 });
  assert.deepEqual(names(), ['Giant Rat 1', 'Giant Rat 2', 'Giant Rat 3']);
  t.dm('removeToken', { token: Object.values(t.s.maps[map].tokens).find((x) => x.name.endsWith('2')).id });
  t.dm('addMonster', { map, monster: 'giant-rat' });
  assert.deepEqual(names(), ['Giant Rat 1', 'Giant Rat 3', 'Giant Rat 4']);
});

test('the map frames what is near the heroes, and leaves out the rest', () => {
  const map = { cols: 30, rows: 20, fogOn: true, fog: Array.from({ length: 600 }, (_, i) => (i % 30 < 5 || i % 30 > 25 ? '1' : '0')).join('') };
  assert.deepEqual(R.frame(map, [{ x: 2, y: 2 }], 3), { x: -1, y: -1, w: 7, h: 8 });
  assert.equal(R.frame(map, [], 3), null);
});

test('a door lies along its wall, whichever way the wall runs', () => {
  const up = (rows) => R.doorUpright((i) => rows.join('')[i], 3, 3, 4);
  assert.equal(up(['f#f', 'fDf', 'f#f']), true);
  assert.equal(up(['fff', '#D#', 'fff']), false);
  assert.equal(up(['f#f', 'fOf', 'f#f']), true, 'an open door knows its wall too');
  assert.equal(up(['f00', 'fD0', 'f00']), true, 'a player who has only seen one side');
  assert.equal(up(['000', '0D0', '0f0']), false);
});

test('players know their goal, when they reach it and where to go next', () => {
  const t = table(), h = t.kid('createHero', hero()).hero, adventure = adventures.find((a) => a.scenes.length > 1), kid = () => viewFor(t.s, false), dm = () => viewFor(t.s, true), steps = () => { const g = dm(); return nextSteps(g, g.maps[g.activeMap], monsters, srd); };
  const first = t.dm('importAdventure', { adventure }).map;
  t.dm('travel', { map: first });
  assert.ok(Object.values(t.s.maps[first].tokens).some((x) => x.heroId === h), 'heroes arrive with the map');
  assert.deepEqual([kid().story.goal, kid().story.exit], [null, null], 'the goal waits for the start of the story');
  t.dm('updateMap', { map: first, told: true });
  assert.equal(kid().story.goal, adventure.scenes[0].goal);
  assert.deepEqual([kid().story.exit, kid().story.next], [adventure.scenes[0].exit, null], 'the flag shows from the start');
  assert.ok(!JSON.stringify(kid()).includes(adventure.scenes[1].name), 'the next place is a secret');
  assert.throws(() => t.kid('travel', { map: first }), /Only the Game Master/);
  t.dm('updateMap', { map: first, told: true });
  const was = kid();
  t.dm('updateMap', { map: first, finished: true });
  assert.ok(kid().story.done, 'without beating every monster');
  assert.deepEqual([kid().story.next, kid().story.exit], [adventure.scenes[1].name, adventure.scenes[0].exit]);
  assert.match(momentsFor(was, kid())[0].text, /Walk to the gold flag/);
  assert.match(playerNext(kid(), t.s.heroes[h], Object.keys(kid().map.tokens)[0], []).text, /to the right/);
  assert.deepEqual([steps()[0].learn, steps()[0].say], ['travel', adventure.scenes[0].out]);
  const before = kid();
  t.dm(...steps()[0].do);
  assert.equal(momentsFor(before, kid())[0].title, adventure.scenes[1].name);
  assert.ok(Object.values(kid().map.tokens).some((x) => x.heroId === h));
  t.dm('startEncounter', { map: t.s.activeMap });
  assert.throws(() => t.dm('travel', { map: first }), /fight/);
});

test('spells reach as far as they should', () => {
  const far = (id) => R.spellReach(srd.spells[id]);
  assert.deepEqual(['produce-flame', 'fire-bolt', 'burning-hands', 'thunderwave', 'cone-of-cold', 'vampiric-touch', 'shocking-grasp', 'lightning-bolt'].map(far), [60, 120, 15, 15, 60, 5, 5, 100]);
});

test('one ending is read out, and a won fight sets everybody free', () => {
  const t = table(), ids_ = ['Fern', 'Kit'].map((name) => t.kid('createHero', hero({ name })).hero), { map } = t.dm('addMap', { name: 'Cave', cols: 10, rows: 10, fogOn: false });
  t.dm('addHeroes', { map });
  const ask = (key) => { t.dm('askRoll', { heroIds: ids_, key, label: 'Try it', dc: 12, success: 'It purrs.', fail: 'It runs.' }); const q = t.s.requests[0].id; t.kid('answer', { request: q, hero: ids_[0], dice: [1] }); t.kid('answer', { request: q, hero: ids_[1], dice: [20] }); const step = nextSteps(viewFor(t.s, true), t.s.maps[map], monsters, srd).find((x) => x.learn === 'tell'); t.dm('tell'); return step; };
  const one = ask('skill:athletics');
  assert.equal(one.say, 'It purrs.');
  assert.match(one.text, /Kit did it, so it works for everyone\. Fern had bad luck/);
  assert.equal(ask('save:con').say, 'Kit: It purrs. Fern: It runs.');
  t.dm('addMonster', { map, monster: 'giant-rat', x: 5, y: 5 });
  t.dm('startEncounter', { map });
  for (const o of t.s.encounter.order) t.dm('setInitiative', { token: o.tokenId, init: 5 });
  t.dm('endTurn');
  const rat = Object.values(t.s.maps[map].tokens).find((x) => !x.heroId), waits = Object.values(t.s.maps[map].tokens).find((x) => x.heroId && x.id !== t.s.encounter.turn), walk = () => t.kid('moveToken', { hero: waits.heroId, token: waits.id, x: 8, y: 8 });
  assert.throws(walk, /Wait for your turn/);
  t.dm('updateToken', { token: rat.id, delta: -99 });
  assert.match(playerNext(viewFor(t.s, false), t.s.heroes[waits.heroId], waits.id, []).title, /You won/);
  walk();
});

test('the table follows the heroes to a new map', () => {
  const t = table(), at = () => viewFor(t.s, false).map.id;
  t.kid('createHero', hero());
  const { map: old } = t.dm('addMap', { name: 'Old', cols: 10, rows: 10 }), { map } = t.dm('addMap', { name: 'New', cols: 10, rows: 10 });
  t.dm('addHeroes', { map: old });
  assert.equal(at(), old);
  t.dm('addHeroes', { map });
  assert.equal(at(), map);
  t.dm('addHeroes', { map: old });
  assert.equal(at(), old, 'heroes who are there already still bring the table back');
  assert.throws(() => t.dm('addHeroes', { map: old }), /already on this map/);
  t.dm('startEncounter', { map });
  assert.equal(at(), map, 'a fight is shown where it happens');
  t.dm('addMap', { name: 'Third', cols: 10, rows: 10 });
  t.dm('addHeroes', { map: Object.values(t.s.maps).at(-1).id });
  assert.equal(at(), map, 'a fight keeps the table');
});

test('the table acts out what happens', () => {
  const { t, h, map, heroToken, goblin } = fight(), see = () => viewFor(t.s, false), acts = (fn) => { const was = see(); fn(); return playsFor(was, see()); }, kinds = (list) => list.map((p) => p.kind);
  t.dm('updateMap', { map, fogAll: true });
  const at = t.s.maps[map].tokens[heroToken];
  const [walk] = acts(() => t.dm('moveToken', { token: heroToken, x: at.x + 2, y: at.y }));
  assert.deepEqual([walk.kind, walk.on, walk.path.length], ['walk', heroToken, 3]);
  const g = t.s.maps[map].tokens[goblin];
  t.dm('moveToken', { token: heroToken, x: g.x - 1, y: g.y });
  const swing = acts(() => t.kid('attack', { hero: h, attack: 'greatsword', target: goblin, dice: [19] }));
  assert.deepEqual([swing[0].kind, swing[0].how, swing[0].from, swing[0].to], ['strike', 'lunge', heroToken, goblin]);
  const end = acts(() => t.kid('damage', { hero: h, roll: t.last().id, total: 99 }));
  assert.deepEqual(kinds(end), ['hurt', 'fall']);
  assert.ok(end[0].at < end[1].at);
  assert.ok(kinds(acts(() => t.dm('hp', { hero: h, delta: -3 }))).includes('hurt'));
  assert.equal(acts(() => t.dm('hp', { hero: h, delta: 2 }))[0].n, 2);
  assert.deepEqual(acts(() => t.dm('updateMap', { map, told: true })), [], 'nothing happens for nothing');
});

test('a player can try anything, and the Game Master answers', () => {
  const { t, h, map, goblin } = fight(), dm = () => viewFor(t.s, true), steps = () => nextSteps(dm(), dm().maps[map], monsters, srd);
  t.dm('updateMap', { map, fogAll: true });
  assert.throws(() => t.kid('tryIt', { hero: h, text: ' ' }), Refused);
  assert.throws(() => t.kid('tryIt', { hero: h, text: 'x', key: 'skill:nope' }), Refused);
  t.kid('tryIt', { hero: h, text: 'Give it some cheese' });
  assert.equal(viewFor(t.s, false).tries[0].text, 'Give it some cheese');
  assert.deepEqual([steps()[0].learn, steps()[0].do[1].key, steps()[0].do[1].friend], ['try', 'skill:animal-handling', [goblin]]);
  assert.throws(() => t.kid(...steps()[1].do), Refused);
  t.dm('answerTry', { id: t.s.tries[0].id, how: 'but' });
  assert.match(playerNext(viewFor(t.s, false), t.s.heroes[h], null, []).title, /Yes, but/);
  assert.equal(steps()[0].learn, 'star');
  t.dm(...steps()[0].do);
  assert.equal(t.s.heroes[h].star, true);
  t.kid('tryIt', { hero: h, text: 'Make friends with it' });
  t.dm(...steps()[0].do);
  assert.equal(t.s.tries.length, 0);
  t.kid('answer', { hero: h, request: t.s.requests[0].id, dice: [2] });
  const bad = t.last(), seen = viewFor(t.s, false).rolls.at(-1);
  assert.ok(!('words' in seen) && !('friend' in seen) && seen.outcome === null, 'the answer stays a secret');
  assert.throws(() => t.kid('useStar', { hero: h, roll: 'nope' }), Refused);
  t.kid('useStar', { hero: h, roll: bad.id, die: 19 });
  assert.deepEqual([t.last().outcome, t.last().held, t.s.heroes[h].star, t.s.rolls.some((r) => r.id === bad.id)], ['success', true, false, false]);
  assert.throws(() => t.kid('useStar', { hero: h, roll: t.last().id }), /no star/);
  t.dm('tell');
  assert.equal(t.s.maps[map].tokens[goblin].friend, true);
  assert.ok(R.progress(t.s, t.s.maps[map]).done, 'a friend counts as beaten');
  assert.equal(viewFor(t.s, false).map.tokens[goblin].friend, true);
});

test('friends leave a fight, and the one who struck last tells the story', () => {
  const { t, h, map, goblin, heroToken } = fight();
  t.dm('updateMap', { map, fogAll: true });
  t.dm('addMonster', { map, monster: 'giant-rat', x: 1, y: 3 });
  const rat = Object.values(t.s.maps[map].tokens).find((x) => x.monster === 'giant-rat').id;
  t.dm('startEncounter', { map });
  t.kid('answer', { hero: h, request: t.s.requests[0].id, dice: [20] });
  t.dm('endTurn');
  t.dm('befriend', { tokens: [goblin], hero: h });
  for (let i = 0; i < 4; i++) { assert.notEqual(t.s.encounter.turn, goblin); t.dm('endTurn'); }
  assert.equal(R.fightWon(t.s), false);
  while (t.s.encounter.turn !== heroToken) t.dm('endTurn');
  t.dm('updateToken', { token: rat, delta: -6 });
  t.kid('attack', { hero: h, attack: R.attacks(t.s.heroes[h], srd)[0].id, target: rat, dice: [19] });
  t.kid('damage', { hero: h, roll: t.last().id, total: 9 });
  assert.equal(R.fightWon(t.s), true);
  t.dm('endEncounter');
  assert.equal(t.s.victory.hero, h);
  const g = viewFor(t.s, true);
  assert.equal(nextSteps(g, g.maps[map], monsters, srd)[0].learn, 'victory');
  t.dm('celebrated');
  assert.equal(viewFor(t.s, false).victory, null);
});

test('heroes have something they love, and each big idea turns up when it happens', () => {
  const t = table(), h = t.kid('createHero', hero({ loves: 'Cheese', fears: 'The dark' })).hero;
  assert.equal(R.heartWords(t.s.heroes[h]), 'Loves: Cheese. Scared of: The dark.');
  t.kid('updateHero', { hero: h, patch: { knows: 'We are cousins' } });
  assert.equal(t.s.heroes[h].knows, 'We are cousins');
  const now = (patch, waiting = [], known = []) => newIdea({ ...viewFor(t.s, false), ...patch }, { ...t.s.heroes[h], ...patch.h }, waiting, known)?.[0];
  assert.equal(now({}), undefined);
  assert.equal(now({}, [{ key: 'save:dex', adv: 'normal' }]), 'save');
  assert.equal(now({}, [{ key: 'skill:stealth', adv: 'advantage' }]), 'advantage');
  assert.equal(now({ h: { star: true } }), 'star');
  assert.equal(now({ h: { star: true } }, [], ['star']), undefined);
  for (const w of Object.keys(WORLDS)) assert.ok(new Set(R.NAMES[w]).size >= 8, w);
});

test('a hero picks up the small thing they stop on, once, and only when finds are on', () => {
  const t = table(), h = t.kid('createHero', hero()).hero, map = t.dm('importAdventure', { adventure: adventures[0] }).map;
  t.dm('addHeroes', { map });
  t.dm('showMap', { map });
  const me = Object.values(t.s.maps[map].tokens).find((x) => x.heroId === h).id, { cols, sparks } = t.s.maps[map], [cell] = sparks, to = { token: me, x: cell % cols, y: Math.floor(cell / cols) }, bag = () => t.s.heroes[h].gear.reduce((n, g) => n + g.qty, 0), before = bag();
  assert.ok(sparks.length >= 2 && sparks.every((c) => 'fgd'.includes(t.s.maps[map].terrain[c])));
  t.dm('moveToken', to);
  assert.equal(bag(), before + 1);
  assert.ok(!t.s.maps[map].sparks.includes(cell));
  t.dm('moveToken', { ...to, x: 1, y: 1 });
  t.dm('moveToken', to);
  assert.equal(bag(), before + 1);
});

test('the small things on a map stay put and never hide furniture, doors or the goal', () => {
  for (const a of adventures) for (const s of a.scenes) {
    const t = table(), { map: id } = t.dm('importAdventure', { adventure: { ...a, scenes: [s] } }), map = t.s.maps[id], list = clutter(map);
    assert.deepEqual(clutter(map), list);
    const full = new Set([...Object.values(map.props ?? {}), ...(map.exit ? [map.exit] : [])].map((p) => p.y * map.cols + p.x));
    for (const c of list) assert.ok(!full.has(c.i) && !'DOwl'.includes(map.terrain[c.i]), `${s.name}: ${c.kind}`);
  }
});

test('a saved hero comes back rested, with everything they own, and a made-up one is refused', () => {
  const t = table(), id = t.kid('createHero', hero({ loves: 'Cheese' })).hero;
  t.dm('updateHero', { hero: id, patch: { level: 3, gold: 77, gear: [{ name: 'Odd spoon', qty: 2 }], expertise: ['athletics'] } });
  t.kid('hp', { hero: id, delta: -5 });
  const was = t.s.heroes[id], other = table(), { hero: next } = other.kid('bringHero', { file: { format: 'dor-hero', hero: was } }), back = other.s.heroes[next];
  assert.deepEqual({ ...back, id, hp: was.hp, styles: 0 }, { ...was, styles: 0 });
  assert.equal(back.hp, R.maxHp(back, srd));
  const bad = (patch) => assert.throws(() => other.kid('bringHero', { file: { format: 'dor-hero', hero: { ...was, ...patch } } }), Refused, JSON.stringify(patch));
  for (const patch of [{ name: '' }, { level: 21 }, { level: undefined }, { class: '__proto__' }, { species: 'robot' }, { spells: ['nope'] }, { abilities: { str: 99 } }, { gear: 'all of it' }, { styles: ['cheating'] }]) bad(patch);
  assert.throws(() => other.kid('bringHero', { file: was }), /not a DoR hero file/);
  assert.equal(Object.keys(other.s.heroes).length, 1);
});

test('magic items: a +2 sword hits harder, +1 armour helps, and treasure suits the level', async () => {
  const magic = load('../magic.json'), all = magic.items.map(([name, kind, rare, bond, text]) => ({ name, kind, rare, text: magic.texts[text] }));
  assert.ok(all.length >= 700 && all.every((i) => i.name && i.name.length <= 60 && i.text));
  const t = table(), h = t.kid('createHero', hero()).hero, map = t.dm('importAdventure', { adventure: adventures[0] }).map, before = R.attacks(t.s.heroes[h], srd), club = srd.weapons.club.name, ac = R.armorClass(t.s.heroes[h], srd);
  t.dm('addHeroes', { map });
  const me = Object.values(t.s.maps[map].tokens).find((x) => x.heroId === h), { prop } = t.dm('addProp', { map, kind: 'chest', x: me.x, y: me.y });
  t.dm('updateProp', { prop, items: [{ name: 'Club (+2)', qty: 1 }, { name: 'Chain Mail (+1)', qty: 1 }], open: true });
  t.dm('openProp', { prop });
  for (const item of ['Club (+2)', 'Chain Mail (+1)']) t.dm('takeLoot', { prop, hero: h, item });
  const after = R.attacks(t.s.heroes[h], srd).find((a) => a.id === 'club');
  assert.ok(!before.some((a) => a.id === 'club'));
  assert.deepEqual([after.name, after.bonus, after.dice], [`${club} +2`, 7, '1d4+5']);
  assert.equal(R.armorClass(t.s.heroes[h], srd), ac + 1);
  for (let i = 0; i < 60; i++) assert.ok(R.magicFor(3, all).rare <= 1);
  assert.equal(R.magicFor(3, []), null);
});

test('Open5e: creatures and items arrive in the shape DoR uses', () => {
  const m = monsterFrom({ name: 'Swamp Thing', type: { key: 'plant' }, size: { key: 'large' }, challenge_rating: 2, armor_class: 13, hit_points: 45, ability_scores: { dexterity: 14 }, speed: { walk: 30, swim: 40 }, traits: [{ name: 'Wet', desc: 'It drips.' }], actions: [
    { name: 'Slam', action_type: 'ACTION', desc: '_Melee Weapon Attack:_ +5 to hit, reach 5 ft., one target. _Hit:_ 9 (1d12 + 3) bludgeoning damage plus 3 (1d6) acid damage. Then 4 (1d8) more later.' }, { name: 'Shout', action_type: 'ACTION', desc: 'It shouts.' }] }, 'ccdx');
  assert.deepEqual([m.size, m.dex, m.speed, m.attacks], [2, 2, '30 ft., swim 40 ft.', [{ name: 'Slam', bonus: 5, dice: '1d12+3+1d6', type: 'Bludgeoning' }]]);
  assert.ok(R.parseDice(m.attacks[0].dice));
  assert.equal(attackFrom({ name: 'Look', desc: 'It looks at you.' }), null);
  const { texts, items } = itemsFrom([{ name: 'B', desc: 'x', rarity: { key: 'rare' } }, { name: 'A', desc: 'x', requires_attunement: true }]);
  assert.deepEqual([texts, items], [['x'], [['A', '', 0, 1, 0], ['B', '', 2, 0, 0]]]);
});

test('a monster from an older book becomes the same creature, or one of its kind', () => {
  const find = finder(monsters);
  assert.deepEqual(find('Giant Poisonous Snake', 0.25), { id: 'giant-venomous-snake' }, 'it had turned up as a priest with a mace');
  assert.deepEqual(find('Veteran', 3), { id: 'warrior-veteran' });
  assert.match(monsters[find('Swarm of Beetles', 0.5).id].type, /^swarm/);
  assert.equal(monsters[find('Giant Lynx', 1).id].type, 'beast');
});
test('maps from free map makers and pasted stories become scenes DoR can play', () => {
  const find = finder(monsters), add = (c) => { const t = table(); const { map } = t.dm('importAdventure', { adventure: { format: 'dor-adventure', v: 1, world: 'fantasy', name: c.name, scenes: c.scenes } }); return t.s.maps[map]; };
  // Two rooms joined by a door, with one square of border round it all.
  const bit = { nothing: 0, room: 2, corridor: 4, perimeter: 16, door: 131072, locked: 262144, trapped: 524288, secret: 1048576, portcullis: 2097152, arch: 65536, aperture: 32 }, cells = Array.from({ length: 7 }, () => Array(13).fill(0));
  for (let y = 2; y < 5; y++) for (const x of [2, 3, 4, 6, 7, 8]) cells[y][x] = 2;
  cells[3][5] = bit.trapped;
  const room = (id, west, east, detail) => ({ id, north: 1, south: 3, west, east, contents: { detail }, doors: { east: [{ trap: 'Falling Net: DC 12 to find, DC 10 to disable' }] } });
  const don = convert(JSON.stringify({ cell_bit: bit, cells, settings: { name: 'The Test Tomb', bleed: 1 }, rooms: [null, room(1, 1, 3, {}), room(2, 5, 7, { monster: ['2 x Goblin (cr 1/4, mm 166) and 1 x Blorp (cr 1/2, xx 1); easy, 50 xp', '--', 'Treasure: 20 sp, 3 gp, a silver cup (25 gp), 2 x Potion of Speed (very rare, dmg 1)'] })], stairs: [{ row: 1, col: 1, key: 'up' }, { row: 3, col: 7, key: 'down' }] }), 'x.json', find), tomb = add(don);
  assert.deepEqual([tomb.name, tomb.start, tomb.exit], ['The Test Tomb', { x: 1, y: 1 }, { x: 7, y: 3 }]);
  assert.equal(tomb.terrain[2 * tomb.cols + 4], 'D');
  assert.deepEqual(Object.values(tomb.tokens).map((x) => x.base), ['Goblin', 'Goblin', 'Blorp']);
  assert.ok(Object.values(tomb.tokens).every((x) => x.x >= 5 && x.attacks.length));
  assert.match(tomb.scene.notes, /Blorp uses the numbers of/);
  assert.deepEqual([tomb.scene.rolls[0].key, tomb.scene.rolls[0].dc], ['skill:perception', 12]);
  // The trap on the door that two rooms share is there once, and none waits where the heroes come in.
  const door = (id, west, east) => ({ ...room(id, west, east, id === 1 ? { trap: 'Fire Spray: DC 15 to find, DC 10 to disable; DC 13 save or take 2d10 fire damage, or half' } : {}), doors: { east: [{ row: 2, col: 4, trap: 'Falling Net: DC 12 to find, DC 10 to disable' }] } });
  const nets = Object.values(add(convert(JSON.stringify({ cell_bit: bit, cells, settings: { bleed: 1 }, rooms: [door(1, 1, 3), door(2, 5, 7)], stairs: [{ row: 1, col: 1, key: 'up' }] }), 'x.json', find)).spots);
  assert.deepEqual(nets.map((p) => [p.title, p.key, p.dc, p.dice, p.harm, p.half, p.x, p.y]), [['Fire Spray', 'save:dex', 13, '2d10', 'Fire', true, 2, 2], ['Falling Net', 'save:dex', 10, '', 'Piercing', false, 4, 2]]);
  assert.deepEqual((({ key, dc, dice, harm }) => [key, dc, dice, harm])(trapFrom('Poison Needle: DC 12 to find, DC 10 to disable; +6 to hit, 1d4 piercing damage')), ['save:dex', 14, '1d4', 'Piercing']);
  assert.equal(trapFrom('A dusty floor'), null);
  const [chest] = Object.values(tomb.props);
  assert.deepEqual([chest.gold, chest.items], [5, [{ name: 'A silver cup', qty: 1 }, { name: 'Potion of Speed', qty: 2 }]]);

  const den = add(convert(JSON.stringify({ title: 'Snake Den', story: 'Hiss.', rects: [{ x: 0, y: 0, w: 3, h: 3 }, { x: 3, y: 1, w: 1, h: 1 }, { x: 4, y: 0, w: 5, h: 5, rotunda: true, ending: true }], doors: [{ x: 3, y: 1, type: 1 }, { x: 0, y: 1, type: 3 }], notes: [{ ref: '1', text: 'A dying cultist by a chest with a key.', pos: { x: 6, y: 2 } }] }), 'x.json', find));
  assert.deepEqual([den.start, den.terrain[2 * den.cols + 4], den.terrain[1 * den.cols + 5]], [{ x: 1, y: 2 }, 'D', '#']);
  assert.deepEqual([Object.values(den.tokens)[0].base, Object.values(den.props)[0].items[0].name], ['Cultist', 'Key']);

  const story = convert('# The Pie\nFor level 1.\n## Chapter 1: Kitchen\n> It is *cold*.\n\nTwo goblins and **a giant rat** hide. The guard sleeps. A DC 13 Wisdom (Perception) check, then a DC 12 Dexterity saving throw. 1,015 gp.\n## Chapter 2: Hill\nAn owlbear and three wolves sleep here.', 'pie.md', find);
  assert.deepEqual([story.name, story.scenes.map((s) => s.name), story.scenes[0].read], ['The Pie', ['Chapter 1: Kitchen', 'Chapter 2: Hill'], 'It is cold.']);
  assert.deepEqual(story.scenes.map((s) => s.monsters.map((m) => m.name).sort().join()), ['Giant Rat,Goblin,Goblin', 'Owlbear,Wolf,Wolf,Wolf']);
  assert.deepEqual([story.scenes[0].rolls.map((q) => q.key + q.dc), story.scenes[0].props[0].gold], [['skill:perception13', 'save:dex12'], 1015]);
  assert.ok(add(story).next);

  const vtt = convert(JSON.stringify({ resolution: { map_size: { x: 20, y: 12 } }, image: 'iVBORw0KGgo=' }), 'My_Inn.dd2vtt', find);
  assert.deepEqual([vtt.name, vtt.picture.type, vtt.scenes[0].map.length], ['My Inn', 'image/png', 12]);
  const file = '00000000-0000-4000-8000-000000000000.jpg';
  assert.equal(add({ ...vtt, scenes: [{ ...vtt.scenes[0], image: file }] }).image, file);
  // A room with a wall down the middle and a door in it.
  const seg = (...p) => p.map(([x, y]) => ({ x, y })), inn = convert(JSON.stringify({ resolution: { map_size: { x: 10, y: 6 } }, line_of_sight: [seg([5, 0], [5, 3]), seg([5, 4], [5, 6])], portals: [{ bounds: seg([5, 3], [5, 4]), closed: true }], image: 'iVBORw0KGgo=' }), 'inn.uvtt', find), room2 = add({ ...inn, scenes: [{ ...inn.scenes[0], image: file }] }), left2 = { x: 2, y: 3 }, right = 3 * 10 + 8;
  assert.equal(room2.terrain[3 * 10 + 5], 'D');
  assert.equal(R.walk(room2, left2)[right], Infinity);
  assert.ok(!R.sees(room2, { x: 4, y: 1 }, { x: 5, y: 1 }) && R.sees(room2, { x: 1, y: 1 }, { x: 4, y: 5 }));
  assert.ok(!R.inReach(room2, { x: 4, y: 1 }, { x: 5, y: 1 }) && !R.inReach(room2, { x: 4, y: 2 }, { x: 5, y: 3 }));
  assert.equal(R.walk({ ...room2, terrain: room2.terrain.replace('D', 'O') }, left2)[right], 30);
  const t = table(), { map } = t.dm('importAdventure', { adventure: { format: 'dor-adventure', v: 1, world: 'fantasy', name: 'Inn', scenes: [{ ...inn.scenes[0], image: file, start: left2 }] } });
  t.kid('createHero', hero());
  t.dm('addHeroes', { map, ...left2 });
  const seen = viewFor(t.s, false).map;
  assert.deepEqual([seen.fog[1 * 10 + 4], seen.fog[1 * 10 + 5], seen.fog[3 * 10 + 5], seen.walls.length], ['1', '0', '1', 5]);
  t.dm('updateMap', { map, walls: false });
  assert.ok(!viewFor(t.s, false).map.walls);
  t.dm('updateMap', { map, walls: true });
  assert.equal(t.s.maps[map].walls.length, 2);
  for (const bad of ['{"a":1}', '{"rects":[', '{"rects":[{"x":0,"y":0,"w":130,"h":3}]}', 'hi', '{"resolution":{"map_size":{"x":5,"y":5}},"image":"PHN2Zz4="}']) assert.throws(() => convert(bad, 'x', find), CannotRead, bad);
});

test('a dragon breathes on everybody in the cone, and its breath takes a while to come back', () => {
  const all = Object.values(monsters).flatMap(breathsOf);
  assert.ok(all.length > 60 && all.every((b) => R.parseDice(b.dice) && b.size && R.ABILITIES[b.save]));
  const [fire] = breathsOf(monsters['young-red-dragon']);
  assert.deepEqual([fire.shape, fire.size, fire.dice, fire.save, fire.dc, fire.half], ['Cone', 30, '16d6', 'dex', 17, true]);
  assert.deepEqual(breathsOf(monsters['black-dragon-wyrmling']).map((b) => [b.shape, b.size, b.wide]), [['Line', 15, 5]]);
  const t = table(), map = t.dm('addMap', { name: 'Lair', cols: 20, rows: 12 }).map, a = t.kid('createHero', hero()).hero, b = t.kid('createHero', hero({ name: 'Bo' })).hero;
  t.dm('addHeroes', { map });
  t.dm('addMonster', { map, monster: 'young-red-dragon', x: 10, y: 5 });
  const on = () => Object.values(t.s.maps[map].tokens), dragon = on().find((x) => !x.heroId).id, piece = (h) => on().find((x) => x.heroId === h);
  t.dm('moveToken', { token: piece(a).id, x: 7, y: 5 }); t.dm('moveToken', { token: piece(b).id, x: 18, y: 5 });
  assert.ok(!coversFrom(t.s.maps[map], fire, t.s.maps[map].tokens[dragon], { x: 1, y: 5.5 }).some((i) => i === 5 * 20 + 10));
  t.dm('startEncounter', { map });
  t.dm('setInitiative', { token: dragon, init: 30 });
  for (const h of [a, b]) t.dm('setInitiative', { token: piece(h).id, init: 1 });
  t.dm('endTurn');
  assert.equal(t.s.encounter.turn, dragon);
  assert.ok(nextSteps(viewFor(t.s, true), viewFor(t.s, true).maps[map], monsters, srd).some((x) => x.do?.[0] === 'breathe'));
  assert.throws(() => t.kid('attack', { token: dragon, breath: 'Fire Breath' }), /Only the Game Master/);
  t.dm('breathe', { token: dragon, breath: 'Fire Breath', at: { x: 1, y: 5.5 } });
  assert.deepEqual([t.last().kind, t.last().caught, t.last().type], ['damage', [piece(a).id], 'Fire']);
  t.dm('blast', { roll: t.last().id });
  assert.ok(t.s.heroes[a].hp < 11 && t.s.heroes[b].hp === 11);
  assert.deepEqual(t.s.maps[map].tokens[dragon].spent, ['Fire Breath']);
  assert.equal(nextSteps(viewFor(t.s, true), viewFor(t.s, true).maps[map], monsters, srd)[0].do[0], 'endTurn');
  assert.ok(!JSON.stringify(viewFor(t.s, false)).includes('spent'));
  assert.throws(() => t.dm('breathe', { token: dragon, breath: 'Tickle' }), /cannot do that/);
});

test('a monster DoR does not have never looks like somebody else, and old maps are put right', () => {
  const find = finder(monsters);
  for (const n of ['Nothic', 'Carrion Crawler', 'Hook Horror', 'Myconid Adult', 'Yeti']) { const m = find(n, 2); assert.ok(m.stand && !m.alike && monsters[m.id].type !== 'humanoid', n); }
  assert.deepEqual([find('Shrieker', 0), find('Poisonous Snake', 0.125)], [{ id: 'shrieker-fungus' }, { id: 'venomous-snake' }]);
  assert.ok(find('Fire Snake', 1).alike);
  const t = table(), map = t.dm('addMap', { name: 'Old', cols: 12, rows: 12 }).map, add = (name, monster) => t.dm('addMonster', { map, monster, name, x: 5, y: 5 });
  add('Shrieker', 'commoner'); add('Nothic', 'bandit-captain'); add('Bandit', 'bandit'); add('Poisonous Snake', 'bandit');
  const s = structuredClone(t.s), one = (n) => Object.values(s.maps[map].tokens).find((x) => x.name === n), notes = 'Room 1: dust\nMade with the random dungeon generator at donjon.bin.sh.';
  putRight(s.maps[map], monsters, find);
  assert.equal(one('Shrieker').monster, 'commoner', 'a map somebody made themselves is left alone');
  s.maps[map].scene = { notes: `Standing in, because DoR does not have them: Nothic uses the numbers of Bandit Captain.\n${notes}` };
  one('Poisonous Snake').hp = 3;
  putRight(s.maps[map], monsters, find);
  assert.deepEqual([one('Shrieker').monster, one('Shrieker').icon, one('Shrieker').hp], ['shrieker-fungus', monsters['shrieker-fungus'].icon, monsters['shrieker-fungus'].hp]);
  assert.deepEqual([one('Nothic').stand, one('Nothic').icon, one('Nothic').portrait], [true, null, null]);
  assert.equal(one('Bandit').monster, 'bandit');
  assert.equal(one('Poisonous Snake').hp, 3);
  assert.equal(one('Poisonous Snake').icon, monsters['venomous-snake'].icon);
  assert.match(s.maps[map].scene.notes, /^Standing in[^\n]*Nothic uses the numbers of (?!Bandit)[^\n]*\nRoom 1/);
  const after = structuredClone(s);
  putRight(s.maps[map], monsters, find);
  assert.deepEqual(s, after, 'once is enough');
});

test('badges: players and the Game Master earn them, practice does not count, and progress belongs to the table', () => {
  const { t, h, goblin } = fight(), has = (k) => heroBadges(t.s.heroes[h]).includes(k), dmHas = (k) => dmBadges(t.s.coach).includes(k);
  const before = viewFor(t.s, false);
  assert.deepEqual(heroBadges(t.s.heroes[h]), []);
  // Learning.
  t.kid('learn', { hero: h, keys: ['check', 'check'] });
  assert.ok(has('learn-1') && !has('learn-5') && !dmHas('teach-5'));
  assert.deepEqual(momentsFor(before, viewFor(t.s, false)).map((m) => [m.badge, m.title]), [[h, 'New badge: First idea!']]);
  t.kid('learn', { hero: h, keys: CONCEPTS.map(([k]) => k) });
  assert.ok(has('learn-all') && dmHas('teach-all'));
  assert.throws(() => t.kid('learn', { hero: h, keys: ['cheating'] }), Refused);
  assert.throws(() => t.kid('coach', { off: true }), Refused);
  assert.throws(() => t.kid('offRails'), Refused);
  // Doing.
  t.dm('giveStar', { hero: h });
  t.kid('tryIt', { hero: h, text: 'I sing to it' });
  t.dm('answerTry', { id: t.s.tries[0].id, how: 'yes' });
  assert.ok(has('star') && has('idea') && dmHas('star') && dmHas('yes'));
  assert.ok(!has('dice'));
  t.kid('attack', { hero: h, attack: 'greatsword', target: goblin, dice: [20] });
  t.kid('damage', { hero: h, roll: t.last().id, total: 30 });
  assert.ok(has('twenty') && has('hit') && has('dice'));
  // The Game Master's lessons. Seeing them again does not take a badge away.
  t.dm('coach', { off: true, done: ['start'], path: ['run'] });
  t.dm('coach', { done: [] });
  assert.ok(dmHas('read-1') && dmHas('run') && t.s.coach.off);
  assert.equal(viewFor(t.s, false).coach, undefined);
  // Practice.
  t.dm('startPractice', { party: 'mine' });
  t.dm('sendLetter', { text: 'Hello' });
  assert.ok(!dmHas('letter'));
  t.dm('endPractice');
  assert.ok(dmHas('practice') && dmHas('teach-all'));
  t.dm('offRails');
  assert.ok(has('rails') && dmHas('rails'));
  // A saved hero keeps them, and a backup adds to what is here.
  const other = table(), { hero: id } = other.kid('bringHero', { file: { format: 'dor-hero', hero: t.s.heroes[h] } });
  assert.deepEqual(heroBadges(other.s.heroes[id]), heroBadges(t.s.heroes[h]));
  assert.throws(() => other.kid('bringHero', { file: { format: 'dor-hero', hero: { ...t.s.heroes[h], badges: ['king'] } } }), Refused);
  assert.deepEqual(bothCoaches({ off: false, deeds: ['star'] }, { off: true, deeds: ['star', 'yes', 'king', 7], read: 'all' }), { off: false, done: [], read: [], path: [], deeds: ['star', 'yes'] });
  // Every idea has a way to teach it.
  assert.deepEqual(Object.keys(TEACH).sort(), CONCEPTS.map(([k]) => k).sort());
  assert.equal(teachNext([{ name: 'A', learned: ['roleplay'] }, { name: 'B' }])[0].who.join(), 'B');
});

test('every spell has a picture, and magic items share the ones that look alike', () => {
  const ids = (d) => readdirSync(new URL(`../art/${d}`, import.meta.url)).map((f) => f.replace(/\.\w+$/, '')), items = ids('items').filter((k) => !/^epic-/.test(k)), pic = (name) => R.itemPicture(name, items);
  assert.deepEqual(Object.keys(srd.spells).filter((k) => !ids('spells').includes(k)), []);
  assert.deepEqual(['Periapt of Health', 'Slippers of Spider Climbing', 'Wand of Fear', 'Healing Potion', 'Quarterstaff', 'Rope'].map(pic), ['amulet', 'boots', 'wand', 'healing-potion', 'quarterstaff', 'rope']);
});

test('Open5e spells can be learned and cast, and stay on the sheet when their book goes', () => {
  const raw = { key: 'deepmx_cold-snap', name: 'Cold Snap', level: 1, classes: [{ key: 'srd_wizard' }, { key: 'x_artificer' }], casting_time: 'action', range_text: 'Self (15-foot cone)', duration: '1 minute', concentration: true, attack_roll: false, saving_throw_ability: 'dexterity', damage_roll: '2d8 + 1d4', damage_types: [{ key: 'cold' }], school: { key: 'evocation' },
    desc: 'Deep Magic: clockwork **Brr.** Each creature takes 2d8 _cold_ damage, or half as much on a success.\n| A | B |\n|---|---|\n<h3>Cold</h3><b>Snap</b>', higher_level: 'More.\n> _Why we changed it._' };
  const s = spellFrom(raw, 'deepmx');
  assert.deepEqual(s, { name: 'Cold Snap', level: 1, classes: ['wizard'], time: 'Action', range: 'Self (15-foot cone)', duration: 'up to 1 minute', conc: true, attack: false, dice: '2d8+1d4', type: 'Cold', save: 'dex', half: true, text: 'Brr. Each creature takes 2d8 cold damage, or half as much on a success.\nA, B\nCold\nSnap\nMore.', from: 'Deep Magic Extended', like: 'cone-of-cold', reach: 15 });
  assert.equal(R.spellReach(s), 15);
  assert.equal(spellFrom({ ...raw, classes: [] }, 'deepmx'), null);
  assert.equal(spellFrom({ ...raw, level: 0 }, 'deepmx').dice, '2d8');
  assert.deepEqual([spellFrom({ ...raw, damage_roll: '77' }, 'deepmx').dice, spellFrom({ ...raw, damage_roll: 'd', damage_types: [] }, 'deepmx').type], [null, null]);
  // On the shelf, and off it again.
  const KEY = 'deepmx-cold-snap', more = { ...srd, spells: { ...srd.spells, [KEY]: s } };
  let state = newState();
  const run = (rules, type, a) => { const out = act(state, { type, ...a }, { dm: true, srd: rules, monsters }); state = JSON.parse(JSON.stringify(out.state)); return out.result; };
  const { hero: id } = run(more, 'createHero', hero({ class: 'wizard', skills: ['arcana', 'insight'], spells: ['fire-bolt', KEY] }));
  assert.ok(R.attacks(state.heroes[id], more).some((a) => a.id === KEY && a.save === 'dex' && a.half));
  run(more, 'attack', { hero: id, attack: KEY });
  assert.equal(R.attacks(state.heroes[id], srd).some((a) => a.id === KEY), false);
  run(srd, 'updateHero', { hero: id, patch: { spells: [...state.heroes[id].spells, 'light'] } });
  assert.deepEqual(state.heroes[id].spells, ['fire-bolt', KEY, 'light']);
  assert.throws(() => run(srd, 'castSpell', { hero: id, spell: KEY }), Refused);
  assert.throws(() => run(srd, 'updateHero', { hero: id, patch: { spells: ['nope'] } }), Refused);
  assert.throws(() => run(srd, 'bringHero', { file: { format: 'dor-hero', hero: state.heroes[id] } }), /extra book/);
  // The easy picks at a new level stay with the spells everyone has.
  state.heroes[id].rise = true;
  assert.ok(!Object.values(G.readyPicks(state.heroes[id], more)).flat().includes(KEY));
});

test('Tome of Heroes: species and backgrounds fit the 2024 rules, and make a hero', () => {
  const trait = (name, desc) => ({ name, desc }), raise = trait('Ability Score Increase', 'Your Dexterity score increases by 2.');
  const folk = speciesFrom([
    { key: 'toh_catfolk', name: 'Catfolk', traits: [raise, trait('Speed', 'Your base walking speed is 35 feet.'), trait('Cat\'s Claws', 'You have **claws**. Ask your GM.')] },
    { key: 'toh_malkin', name: 'Malkin', traits: [raise, trait('Curiously Clever', 'Clever.')] }, { key: 'toh_pantheran', name: 'Pantheran', traits: [trait('Pounce', 'You pounce.')] },
    { key: 'toh_minotaur', name: 'Minotaur', traits: [] }, { key: 'toh_drow', name: 'Drow', traits: [] },
  ], 'toh');
  // A species with a kind missing is left out, and so are the drow, who are elves here.
  assert.deepEqual(Object.keys(folk.species), ['toh-catfolk']);
  assert.deepEqual([folk.species['toh-catfolk'].speed, folk.species['toh-catfolk'].traits, folk.traits['toh-catfolk-cat-s-claws'].text], [35, ['toh-catfolk-cat-s-claws'], 'You have claws. Ask your Game Master.']);
  const part = (type, desc, name = type) => ({ type, name, desc });
  const past = backgroundsFrom([{ key: 'toh_innkeeper', name: 'Innkeeper', benefits: [part('skill_proficiency', 'Insight plus one of your choice from among Intimidation or Persuasion'), part('equipment', 'a pouch containing 20 gp'), part('feature', 'You know people.\n### More\nNo.', 'I Know Someone')] }], 'toh');
  const inn = past.backgrounds['toh-innkeeper'];
  assert.deepEqual([inn.skills, inn.kit.gold, past.traits['toh-innkeeper-power'].text], [['insight', 'persuasion'], 20, 'You know people.']);
  assert.ok(inn.feat in srd.feats && inn.abilities.length === 3 && inn.kit.weapons.every((k) => k in srd.weapons));

  const more = { ...srd, species: { ...srd.species, ...folk.species }, backgrounds: { ...srd.backgrounds, ...past.backgrounds }, traits: { ...srd.traits, ...folk.traits, ...past.traits } };
  const run = (state, rules, type, a) => act(state, { type, ...a }, { dm: true, srd: rules, monsters });
  const made = run(newState(), more, 'createHero', hero({ species: 'toh-catfolk', kind: 'toh-malkin', background: 'toh-innkeeper' })), h = made.state.heroes[made.result.hero];
  assert.equal(R.speedNow(h, more), 35);
  assert.deepEqual(R.traitsOf(h, more).map((t) => t.name), ["Cat's Claws", 'Curiously Clever', 'I Know Someone']);
  assert.equal(Object.values(h.abilities).reduce((a, b) => a + b) - Object.values(hero({}).abilities).reduce((a, b) => a + b), 3);
  // Somebody who was a dwarf keeps a dwarf's extra health.
  assert.equal(R.maxHp({ ...h, level: 3, kind: 'toh-dwarf-heritage' }, more) - R.maxHp({ ...h, level: 3 }, more), 3);
  const file = { format: 'dor-hero', hero: h };
  assert.throws(() => run(newState(), srd, 'bringHero', { file }), /Tome of Heroes/);
  assert.equal(Object.keys(run(newState(), more, 'bringHero', { file }).state.heroes).length, 1);
});

test('every badge stands on one shelf of the trophy cabinet', () => {
  for (const [shelves, badges] of [[HERO_SHELVES, HERO_BADGES], [DM_SHELVES, DM_BADGES]]) assert.deepEqual(shelves.flatMap(([, keys]) => keys).sort(), badges.map(([k]) => k).sort());
});

test('every feat can be taken, and does what the app can do for it', () => {
  assert.deepEqual(Object.keys(G.FEATS).sort(), Object.keys(srd.feats).sort());
  const start = (cls, level, more = {}) => { const t = table(), id = t.kid('createHero', hero({ class: cls, skills: srd.classes[cls].skills.from.slice(0, srd.classes[cls].skills.choose), spells: R.READY_SPELLS[cls] ?? [], ...more })).hero; t.dm('updateHero', { hero: id, patch: { level } }); t.dm('offerLevel', { on: true }); return { t, id, h: () => t.s.heroes[id], up: (picks) => t.kid('levelUp', { hero: id, picks: { styles: G.readyPicks(t.s.heroes[id], srd, picks.feat?.[0]).styles, ...picks } }) }; };
  // The ready choices work for every feat a class can have.
  const seen = new Set();
  for (const cls of Object.keys(srd.classes)) for (const level of [3, 18]) {
    const x = start(cls, level);
    for (const feat of G.levelGains(x.h(), srd).from.feat) { const picks = G.readyPicks(x.h(), srd, feat); assert.deepEqual([picks.feat, G.levelProblem(x.h(), srd, picks)], [[feat], null], `${cls} ${feat}`); seen.add(feat); }
  }
  assert.equal(seen.size, 17 - 1, 'all but the one the test hero has from their background');

  // A fighter who learns magic.
  const f = start('fighter', 3);
  assert.equal(R.spellAbility(f.h(), srd), undefined);
  const base = { feat: ['magic-initiate'], list: ['cleric'], minor: ['sacred-flame', 'light'] };
  assert.throws(() => f.up({ ...base, first: ['magic-missile'] }), /cannot pick/);
  assert.throws(() => f.up({ ...base, first: [] }), /Pick 1 spell/);
  assert.throws(() => f.up({ ...base, first: ['cure-wounds'], boost: ['str', 'str'] }), Refused);
  f.up({ ...base, first: ['cure-wounds'] });
  assert.deepEqual([f.h().feats, f.h().initiate.spells], [['magic-initiate'], ['sacred-flame', 'light', 'cure-wounds']]);
  assert.ok(R.attacks(f.h(), srd).some((a) => a.id === 'sacred-flame' && a.dc > 8));
  const cure = () => R.heals(f.h(), srd).find((x) => x.id === 'cure-wounds');
  assert.deepEqual(cure().slots, [0]);
  assert.match(R.healDice(f.h(), srd, cure(), 0), /^2d8/);
  f.t.kid('heal', { hero: f.id, heal: 'cure-wounds', heroIds: [f.id], slot: 0 });
  assert.deepEqual(cure().slots, []);
  f.t.dm('longRest', {});
  assert.deepEqual(cure().slots, [0]);
  // The file they are saved in keeps it.
  const back = table(), { hero: id } = back.kid('bringHero', { file: { format: 'dor-hero', hero: JSON.parse(JSON.stringify(f.h())) } });
  assert.deepEqual([back.s.heroes[id].feats, back.s.heroes[id].initiate], [f.h().feats, f.h().initiate]);

  // A wizard's gift does not take the place of a spell they learn from their class.
  const w = start('wizard', 3), plain = G.levelGains(w.h(), srd).need;
  w.up(G.readyPicks(w.h(), srd, 'magic-initiate'));
  w.t.dm('offerLevel', { on: true });
  assert.equal(G.levelGains(w.h(), srd).need.cantrips, 0);
  assert.ok(plain.spells >= 1 && w.h().spells.length === new Set(w.h().spells).size);

  const a = start('fighter', 3), dex = R.mod(a.h().abilities.dex);
  a.up({ feat: ['alert'] });
  assert.equal(R.initiative(a.h(), srd), dex + 2);
  assert.equal(G.workings(a.h(), srd, { check: 'initiative' }).parts.reduce((n, [, x]) => n + x, 0), dex + 2);
  const s = start('fighter', 3), before = s.h().skills.length;
  assert.throws(() => s.up({ feat: ['skilled'], skills: ['arcana', 'arcana', 'nature'] }), Refused);
  s.up({ feat: ['skilled'], skills: ['arcana', 'medicine', 'nature'] });
  assert.equal(s.h().skills.length, before + 3);
  assert.throws(() => start('fighter', 3).up({ feat: ['boon-of-fate'], boost: ['str'] }), Refused);
  const b = start('fighter', 18);
  b.t.dm('updateHero', { hero: b.id, patch: { abilities: { ...b.h().abilities, str: 20 } } });
  assert.throws(() => b.up({}), /Pick 1 feat/);
  b.up({ feat: ['boon-of-fate'], boost: ['str'] });
  assert.equal(b.h().abilities.str, 21);
  // A way to fight, taken as a feat, comes on top of the one the class gives.
  const p = start('paladin', 3), styles = p.h().styles?.length ?? 0;
  p.up({ ...G.readyPicks(p.h(), srd, 'defense') });
  assert.ok(p.h().styles.includes('defense') && p.h().styles.length > styles + 1 && new Set(p.h().styles).size === p.h().styles.length);
});

test('the journal writes itself, keeps secrets, and tells the next evening what happened', () => {
  const { t, h, map, goblin } = fight(), lines = () => (t.s.journal ?? []).map((e) => `${e.kind}: ${e.text}`);
  assert.deepEqual(lines(), [], 'a map without a story keeps its name to the Game Master');
  t.dm('updateScene', { map, scene: { goal: 'Find the bell', read: 'It is dark.' } });
  assert.deepEqual(lines(), [], 'nothing until the story is told');
  t.dm('updateMap', { map, told: true });
  assert.deepEqual(lines(), ['place: The heroes came to Cave.']);
  t.dm('addMonster', { map, monster: 'wolf', count: 2 });
  for (const m of Object.values(t.s.maps[map].tokens)) if (m.base === 'Wolf') t.dm('updateToken', { token: m.id, delta: -99 });
  t.dm('befriend', { tokens: [goblin], hero: h });
  t.dm('updateMap', { map, name: 'Cave' });
  assert.deepEqual(lines().slice(1), ['friend: Mia made friends with a Goblin Warrior.', 'goal: They did it: Find the bell.']);
  t.dm('sendLetter', { title: 'A map', text: 'X' });
  t.dm('sendLetter', { title: 'Only for Mia', text: 'Shh', heroIds: [h] });
  const chest = t.dm('addProp', { map, kind: 'chest', gold: 5, items: [{ name: 'Rope', qty: 1 }] }).prop;
  t.dm('openProp', { prop: chest });
  t.dm('updateProp', { prop: chest, open: false });
  t.dm('openProp', { prop: chest });
  assert.deepEqual(lines().slice(3), ['clue: They got something to read: A map.', 'treasure: The heroes opened the treasure chest and found 5 gold and Rope.'], 'the private letter is not in it, and the chest is in it once');
  assert.deepEqual(viewFor(t.s, false).journal, t.s.journal);

  // Players write too. They rub out only their own lines.
  t.kid('write', { hero: h, kind: 'person', text: 'Marta, who runs the inn' });
  assert.throws(() => t.kid('write', { kind: 'person', text: 'Who am I' }), Refused);
  assert.throws(() => t.kid('write', { hero: h, kind: 'goal', text: 'We won' }), Refused);
  assert.throws(() => t.kid('recap', { text: 'x' }), Refused);
  assert.throws(() => t.kid('rubOut', { entry: t.s.journal[0].id, hero: h }), Refused);
  t.dm('write', { kind: 'note', text: 'Oops' });
  t.dm('rubOut', { entry: t.s.journal.at(-1).id });
  t.dm('endStory', { best: { [h]: 'Sang to the goblin' }, next: 'Who rang the bell?' });
  assert.deepEqual(lines().slice(-3), ['person: Marta, who runs the inn', 'moment: Mia’s best moment: Sang to the goblin.', 'next: Who rang the bell?']);

  // The recap waits until they come back another day.
  assert.equal(J.recapDue(t.s), false);
  const later = Date.now() + 864e5, last = J.lastTime(t.s.journal, later);
  assert.equal(last.length, t.s.journal.length);
  assert.equal(J.recapDue(t.s, later), true);
  const words = J.recapWords(last, 'Find the ringer');
  assert.match(words, /^The heroes came to Cave\. Mia made friends .*\nYou met: Marta, who runs the inn\.\nWho rang the bell\?\nYour goal now: Find the ringer\.$/);
  assert.equal(nextSteps(t.s, t.s.maps[map], null, srd)[0].learn === 'recap', false);
  for (const e of t.s.journal) e.t -= 864e5;
  assert.equal(nextSteps(t.s, t.s.maps[map], null, srd)[0].learn, 'recap');
  t.dm('recap', { text: words });
  assert.equal(viewFor(t.s, false).recap.text, words);
  assert.equal(J.recapDue(t.s), false);
  t.dm('startEncounter', { map });
  assert.equal(viewFor(t.s, false).recap, null, 'it goes away when they start to play');
});

test('a won fight is one line in the journal, and a long journal keeps what was written by hand', () => {
  const { t, h, map, goblin, heroToken } = fight();
  t.dm('addMonster', { map, monster: 'wolf', count: 2 });
  t.dm('startEncounter', { map });
  for (const m of Object.values(t.s.maps[map].tokens)) if (!m.heroId) t.dm('updateToken', { token: m.id, delta: -99 });
  t.dm('endEncounter');
  assert.equal(t.s.journal.at(-1).text, 'They beat a Goblin Warrior and 2 Wolves.');
  assert.equal(J.count([{ name: 'Fly' }, { name: 'Fly' }, { name: 'Ogre', monster: 'ogre' }, { name: 'Old Grim', monster: 'ogre' }]), '2 Flies, an Ogre and Old Grim');
  t.kid('write', { hero: h, kind: 'person', text: 'Marta' });
  t.s.journal.push(...Array.from({ length: 320 }, (_, i) => ({ id: `x${i}`, t: Date.now(), kind: 'fight', text: `They beat ${i}.` })));
  t.kid('write', { hero: h, kind: 'clue', text: 'Wet feet' });
  assert.ok(t.s.journal.some((e) => e.text === 'Marta'));
});

test('somebody new is a friend on the map, and what they want and hide stays with the Game Master', () => {
  const taken = Array.from({ length: 48 }, () => somebody().name), p = somebody(['Ada'], 'The Old Mill');
  assert.ok(!Array.from({ length: 200 }, () => somebody(['Ada']).name).includes('Ada') && taken.every(Boolean));
  assert.ok(Array.from({ length: 300 }, () => somebody()).every((x) => !x.secret.includes('PLACE') && monsters[x.face]) && !p.secret.includes('PLACE'));
  const t = table(), h = t.kid('createHero', hero()).hero, map = t.dm('addMap', { name: 'Inn', cols: 10, rows: 10 }).map;
  t.dm('showMap', { map });
  t.dm('addHeroes', { map });
  t.dm('updateMap', { map, told: true });
  const ada = { name: 'Ada', job: 'baker', habit: 'Hums when nervous', want: 'WANTS-THIS', secret: 'HIDES-THIS', face: 'commoner' };
  assert.throws(() => t.kid('savePerson', { person: ada }), Refused);
  assert.throws(() => t.dm('savePerson', { person: { ...ada, face: 'constructor' } }), Refused);
  t.dm('savePerson', { person: ada });
  assert.ok(!JSON.stringify(viewFor(t.s, false)).includes('Ada'), 'nobody has met them yet');
  t.dm('savePerson', { person: t.s.people[0], meet: true, map });
  assert.equal(t.s.people.length, 1);
  const kids = JSON.stringify(viewFor(t.s, false)), token = Object.values(t.s.maps[map].tokens).find((x) => x.person);
  assert.ok(kids.includes('Ada, baker. Hums when nervous') && !/WANTS-THIS|HIDES-THIS/.test(kids));
  assert.equal(viewFor(t.s, false).map.tokens[token.id].person, true);
  assert.ok(!R.progress(t.s, t.s.maps[map]).done && R.progress(t.s, t.s.maps[map]).foes === 0, 'a chat does not finish a map');
  assert.equal(toAdventure([t.s.maps[map]], { name: 'x' }).scenes[0].monsters.length, 0);
  // A hero who attacks them has made an enemy.
  t.dm('befriend', { tokens: [token.id], on: false });
  assert.equal(R.progress(t.s, t.s.maps[map]).foes, 1);
  t.dm('dropPerson', { person: t.s.people[0].id });
  assert.equal(t.s.people.length, 0);
  assert.ok(h);
});

test('the talk before a first game is offered once, and quiet wishes carry no name', () => {
  const t = table(), h = t.kid('createHero', hero()).hero, map = t.dm('importAdventure', { adventure: adventures[0] }).map;
  const steps = () => { const g = viewFor(t.s, true); return nextSteps(g, g.maps[map], monsters); }, asks = () => steps().some((x) => x.learn === 'talk');
  t.dm('showMap', { map });
  if (!Object.values(t.s.maps[map].tokens).some((x) => x.heroId)) t.dm('addHeroes', { map });
  assert.ok(asks());
  t.kid('limit', { text: 'Spiders', hero: h });
  assert.deepEqual(Object.keys(t.s.limits[0]).sort(), ['id', 'text'], 'nothing says who asked');
  assert.ok(!JSON.stringify(viewFor(t.s, false)).includes('Spiders'));
  // Anybody can stop the game, and no screen can tell who did. Only the Game Master starts it again.
  t.kid('pause');
  const pause = viewFor(t.s, false).paused;
  t.kid('pause', { hero: 'x' });
  assert.ok(pause && viewFor(t.s, false).paused === pause);
  assert.throws(() => t.kid('carryOn'), /Only the Game Master/);
  t.dm('carryOn');
  assert.equal(viewFor(t.s, false).paused, null);
  assert.equal(steps()[0].learn, 'limit');
  t.dm(...steps()[0].do);
  assert.notEqual(steps()[0].learn, 'limit');
  t.dm('talk', { talk: { tone: 'funny', out: 'Hurt animals', ties: { [h]: 'owes Bram a favour' } } });
  t.dm('talk', { talk: { tone: 'spooky', ties: { [h]: 'is Bram’s cousin' } } });
  assert.ok(!asks());
  assert.equal(viewFor(t.s, false).talk.tone, 'spooky');
  assert.deepEqual(t.s.journal.map((e) => e.text), [`${t.s.heroes[h].name} is Bram’s cousin`], 'a second talk replaces the first');
  assert.throws(() => t.dm('talk', { talk: { tone: 'rude' } }), Refused);
  // It belongs to the players, so it outlives a practice.
  t.dm('startPractice', { party: 'mine' });
  t.kid('limit', { text: 'Clowns' });
  t.dm('endPractice');
  assert.deepEqual(t.s.limits.map((l) => l.text), ['Spiders', 'Clowns']);
});

test('a map tears the same way every time, and stays inside its room', () => {
  const one = tatter(960, 480, 'm1');
  assert.deepEqual(one, tatter(960, 480, 'm1'));
  assert.notEqual(one.edge, tatter(960, 480, 'm2').edge);
  for (const [x, y] of one.edge.slice(1, -1).split('L').map((p) => p.split(' ').map(Number))) assert.ok(x >= -HEM && y >= -HEM && x <= 960 + HEM && y <= 480 + HEM && !(x > 20 && x < 940 && y > 20 && y < 460), `${x} ${y}`);
});

test('your own name makes a legend name: the same one every time, and a new one when you ask', () => {
  assert.equal(R.legend('Ellie', 'fantasy'), R.legend(' ellie ', 'fantasy'));
  for (const world of ['fantasy', 'epic']) {
    const all = Array.from({ length: 36 }, (_, go) => R.legend('Ellie', world, go));
    assert.equal(new Set(all).size, 36);
    assert.ok(all.every((n) => /^[A-Z][a-z]+ [A-Z][a-z]+$/.test(n)), all.join());
  }
  assert.ok(new Set(['Ellie', 'Sam', 'Max', 'Priya', 'Tom', 'Zoë'].map((n) => R.legend(n, 'fantasy'))).size > 4);
});

test('words are changed so that a voice can say them', () => {
  assert.equal(R.spoken('Roll 2d6 − 1\nReady? Roll a d20.\n\n30 ft'), 'Roll 2 dee 6 minus 1. Ready? Roll a dee 20. 30 feet.');
});

test('a plan made while waiting comes first when the turn starts', () => {
  const { t, h, map, heroToken, goblin } = fight(), pal = t.kid('createHero', hero({ name: 'Bo' })).hero;
  t.dm('addHeroes', { map });
  t.dm('addMonster', { map, monster: 'goblin-warrior', x: 5, y: 4 });
  t.dm('startEncounter', { map });
  for (const o of t.s.encounter.order) t.dm('setInitiative', { token: o.tokenId, init: { [goblin]: 30, [heroToken]: 20 }[o.tokenId] ?? 1 });
  t.dm('endTurn');
  const view = () => viewFor(t.s, false), me = () => view().map.tokens[heroToken], keys = plans(view(), me()).map((p) => p.key);
  assert.deepEqual([keys.length, keys[1], keys[2]], [3, `friend:${pal}`, 'safe']);
  // Every question can be answered, and by one button only.
  for (let i = 0; i < 6; i++) { const q = spotting(view(), me()); if (q) assert.equal(q.choices.filter((c) => c === q.right).length, 1, q.ask); t.dm('endTurn'); }
  while (t.s.encounter.turn !== heroToken) t.dm('endTurn');
  for (const key of keys) assert.equal(options(view(), view().map, me(), srd, key)[0].about, key);
  for (const o of options(view(), view().map, me(), srd)) assert.ok(o.pic, o.text);
});

test('the Game Master asks before ending a turn, and a hurt friend is a loss everyone sees', () => {
  const { t, h, map, heroToken, goblin } = fight(), step = () => nextSteps(t.s, t.s.maps[map])[0], view = () => viewFor(t.s, false);
  t.dm('startEncounter', { map });
  t.dm('setInitiative', { token: heroToken, init: 20 });
  t.dm('setInitiative', { token: goblin, init: 1 });
  t.dm('endTurn');
  assert.deepEqual([step().button, step().plain], ['Ask if they are finished', true]);
  assert.throws(() => t.kid('hurry'), Refused);
  t.dm(...step().do);
  assert.equal(view().encounter.hurry, true);
  assert.equal(step().button, 'Next turn');
  t.dm('endTurn');
  assert.throws(() => t.dm('hurry'), /not a player/);
  t.dm('befriend', { tokens: [goblin], hero: h });
  const was = view();
  t.dm('befriend', { tokens: [goblin], on: false });
  assert.ok(momentsFor(was, view()).some((m) => m.title === 'Not a friend any more'));
});

test('a ready-made story is made to fit the number of players before it starts', () => {
  const adventure = load('../adventures/1-rats-of-barrel-inn.json'), monstersFor = (players) => {
    const t = table(), first = t.dm('importAdventure', { adventure, ...(players && { players }) }).map;
    return { t, first, up: Object.values(t.s.maps).reduce((n, m) => n + R.wave(m).length, 0), aside: Object.values(t.s.maps).flatMap((m) => m.spare ?? []).length };
  };
  const all = monstersFor(), one = monstersFor(1), six = monstersFor(6);
  assert.ok(one.up < all.up, `${one.up} of ${all.up}`);
  assert.ok(one.aside > 0, 'they can come back');
  assert.equal(six.up, all.up);
  assert.throws(() => monstersFor(99), Refused);
  // Nothing is left to fix on any map once the hero is made.
  const { t } = one;
  t.kid('createHero', hero());
  for (const m of Object.values(t.s.maps)) assert.throws(() => t.dm('fitFight', { map: m.id }), /already fits/);
});

test('heroes who are badly hurt are offered a rest before the next map', () => {
  const t = table(), h = t.kid('createHero', hero()).hero, first = t.dm('importAdventure', { adventure: load('../adventures/2-missing-moon-bell.json') }).map, steps = () => nextSteps(t.s, t.s.maps[first], monsters, srd), go = () => steps().find((s) => s.learn === 'travel');
  t.dm('showMap', { map: first });
  t.dm('addHeroes', { map: first });
  t.dm('updateMap', { map: first, told: true });
  t.dm('updateMap', { map: first, finished: true });
  assert.doesNotMatch(go().button, /hurt/);
  t.dm('hp', { hero: h, delta: -8 });
  assert.match(go().text, /Mia is badly hurt/);
  assert.match(go().button, /hurt as they are/);
  t.dm(...steps().find((s) => s.title === 'Rest first').do);
  assert.doesNotMatch(go().button, /hurt/);
});

/* The five things on the map: pointing, spell shapes, surprises, what is still going, and pins. */
const wizard = (t, spells) => { const h = t.kid('createHero', hero({ name: 'Fern', class: 'wizard', skills: ['arcana', 'history'], abilities: { str: 8, dex: 14, con: 13, int: 15, wis: 12, cha: 10 } })).hero; Object.assign(t.s.heroes[h], { level: 5, spells, hp: 30 }); return h; };
const field = (cols = 20, rows = 20, walls = []) => ({ cols, rows, terrain: Array.from({ length: cols * rows }, (_, i) => (walls.some(([x, y]) => y * cols + x === i) ? '#' : 'f')).join(''), tokens: {} });

test('a spell shape covers the squares the rules give it, and stops at walls', () => {
  const from = { x: 5, y: 5 }, n = (id, at, map = field()) => covers(map, areaOf(id, srd.spells[id]), from, at).length;
  assert.deepEqual(areaOf('fireball', srd.spells.fireball), { shape: 'Sphere', size: 20, wide: 0, own: false });
  assert.equal(n('fireball', { x: 10, y: 10 }), 52, 'a circle of 4 squares');
  assert.equal(n('thunderwave', { x: 9, y: 5.5 }), 9, 'a cube of 3 by 3');
  assert.ok(!covers(field(), areaOf('thunderwave', srd.spells.thunderwave), from, { x: 9, y: 5.5 }).includes(5 * 20 + 5), 'the caster is not in it');
  assert.equal(n('burning-hands', { x: 12, y: 5.5 }), 1 + 3 + 3, 'a cone as wide as it is long');
  assert.equal(n('lightning-bolt', { x: 12, y: 5.5 }), 14, 'a line to the edge of the map');
  assert.equal(n('lightning-bolt', { x: 12, y: 5.5 }, field(20, 20, [[10, 5]])), 4, 'and only up to a wall');
  assert.equal(n('spirit-guardians', { x: 0, y: 0 }), 48, 'all round the caster');
  assert.equal(areaOf('magic-missile', srd.spells['magic-missile']), null);
  assert.deepEqual([lasts(srd.spells.bless).left, lasts(srd.spells.bless).conc, lasts(srd.spells.fireball), lasts(srd.spells['mage-armor']).left], [10, true, null, null]);
});
test('a fireball catches everybody in it, and each one rolls', () => {
  const t = table(), h = wizard(t, ['fireball']), map = t.dm('addMap', { name: 'Hall', cols: 20, rows: 20 }).map;
  t.dm('addHeroes', { map, x: 1, y: 1 });
  t.dm('addMonster', { map, monster: 'goblin-warrior', x: 10, y: 10, count: 2 });
  t.dm('addMonster', { map, monster: 'goblin-warrior', x: 11, y: 12, hidden: true });
  t.kid('attack', { hero: h, attack: 'fireball', at: { x: 11, y: 11 } });
  const roll = t.last();
  assert.equal(roll.caught.length, 3);
  assert.equal(viewFor(t.s, false).rolls.at(-1).caught.length, 2, 'nobody learns about the hidden one');
  t.kid('damage', { hero: h, roll: roll.id });
  const step = nextSteps(viewFor(t.s, true), viewFor(t.s, true).maps[map], monsters, srd)[0];
  assert.equal(step.learn, 'blast');
  t.dm(...step.do);
  assert.equal(t.s.rolls.find((r) => r.kind === 'damage').applied.length, 3);
  assert.ok(Object.values(t.s.maps[map].tokens).filter((x) => !x.heroId).every((x) => x.hp < x.maxHp));
  assert.throws(() => t.kid('attack', { hero: h, attack: 'fireball', at: { x: 'a', y: 1 } }), Refused);
});
test('spells that last are counted, and being hurt can end one', () => {
  const { t, map, heroToken, goblin } = fight(), h = wizard(t, ['bless', 'web', 'shield']);
  t.dm('addHeroes', { map });
  const me = Object.values(t.s.maps[map].tokens).find((x) => x.heroId === h).id;
  t.dm('startEncounter', { map });
  for (const [k, n] of [[me, 30], [heroToken, 20], [goblin, 10]]) t.dm('setInitiative', { token: k, init: n });
  t.dm('endTurn');
  assert.equal(t.s.encounter.turn, me);
  t.kid('castSpell', { hero: h, spell: 'bless' });
  assert.deepEqual([t.s.lasting.length, t.s.lasting[0].left], [1, 10]);
  for (let i = 0; i < 3; i++) t.dm('endTurn');
  assert.equal(t.s.lasting[0].left, 9, 'one round has gone by');
  t.kid('castSpell', { hero: h, spell: 'web', at: { x: 5, y: 5 } });
  assert.deepEqual(t.s.lasting.map((x) => x.spell), ['web'], 'only one can have their attention');
  assert.ok(viewFor(t.s, false).lasting[0].cells.length);
  t.dm('settings', { reveal: false });
  t.dm('hp', { hero: h, delta: -4 });
  const q = t.s.requests.at(-1);
  assert.deepEqual([q.key, q.dc], ['save:con', 10]);
  t.kid('answer', { hero: h, request: q.id, dice: [1] });
  assert.deepEqual([t.s.lasting, t.s.faded.name], [[], 'Web']);
  t.dm('timeCondition', { token: goblin, condition: 'poisoned', rounds: 1 });
  t.dm('endTurn'); t.dm('endTurn');
  assert.deepEqual(t.s.maps[map].tokens[goblin].conditions, ['poisoned'], 'it still has it on its own turn');
  t.dm('endTurn');
  assert.deepEqual([t.s.maps[map].tokens[goblin].conditions, t.s.lasting], [[], []]);
  t.kid('castSpell', { hero: h, spell: 'bless' });
  assert.throws(() => t.kid('endSpell', { hero: t.s.maps[map].tokens[heroToken].heroId, spell: t.s.lasting[0].id }), /not your spell/);
  t.kid('hp', { hero: h, delta: -500 });
  assert.equal(t.s.lasting.length, 0, 'nobody holds on to a spell while they are down');
});
test('a trap stops a hero, stays a secret until then, and hurts when the roll fails', () => {
  const { t, h, map, heroToken } = fight(), at = t.s.maps[map].tokens[heroToken], view = () => viewFor(t.s, false);
  const trap = t.dm('addSpot', { map, what: 'trap', x: at.x + 2, y: at.y, title: 'Loose board', dice: '1d4', half: false }).spot;
  const pin = t.dm('addSpot', { map, what: 'pin', x: at.x, y: at.y, title: 'My secret', text: 'The baker did it' }).spot;
  assert.ok(!/Loose board|The baker/.test(JSON.stringify(view())), 'players know nothing');
  t.kid('moveToken', { hero: h, token: heroToken, x: at.x + 4, y: at.y });
  assert.equal(t.s.maps[map].tokens[heroToken].x, at.x + 2, 'they stop on it');
  assert.equal(t.s.maps[map].spots[trap].harm, 'Piercing');
  assert.ok(view().map.spots[trap] && !view().map.spots[pin]);
  assert.equal(nextSteps(viewFor(t.s, true), viewFor(t.s, true).maps[map], monsters, srd)[0].learn, 'trap');
  const hp = t.s.heroes[h].hp;
  t.kid('answer', { hero: h, request: t.s.requests[0].id, dice: [1] });
  assert.equal(t.s.heroes[h].hp, hp, 'the Game Master speaks first');
  assert.ok(!('trap' in view().rolls.at(-1)));
  t.dm('tell');
  assert.ok(t.s.heroes[h].hp < hp);
  t.kid('moveToken', { hero: h, token: heroToken, x: at.x + 3, y: at.y });
  t.kid('moveToken', { hero: h, token: heroToken, x: at.x + 2, y: at.y });
  assert.equal(t.s.requests.length, 0, 'it goes off once');
  assert.throws(() => t.kid('updateSpot', { spot: trap, done: true }), /Only the Game Master/);
});
test('stairs take everybody, and come out by the stairs that lead back', () => {
  const { t, h, map, heroToken } = fight(), at = t.s.maps[map].tokens[heroToken], up = t.dm('addMap', { name: 'Loft', cols: 10, rows: 10 }).map;
  const a = t.dm('addSpot', { map, what: 'stairs', x: at.x + 1, y: at.y, to: up }).spot;
  t.dm('addSpot', { map: up, what: 'stairs', x: 7, y: 7, to: map });
  t.kid('moveToken', { hero: h, token: heroToken, x: at.x + 1, y: at.y });
  assert.equal(t.s.activeMap, map, 'the Game Master decides');
  assert.equal(nextSteps(viewFor(t.s, true), viewFor(t.s, true).maps[map], monsters, srd).find((s) => s.learn === 'stairs').do[1].spot, a);
  t.dm('takeStairs', { spot: a });
  const me = Object.values(t.s.maps[up].tokens).find((x) => x.heroId === h);
  assert.deepEqual([t.s.activeMap, me.x, me.y, t.s.sprung], [up, 7, 7, []]);
  const file = toAdventure([t.s.maps[map], t.s.maps[up]], { name: 'x', world: 'fantasy' }), t2 = table(), first = t2.dm('importAdventure', { adventure: JSON.parse(JSON.stringify(file)) }).map;
  assert.equal(Object.values(t2.s.maps[first].spots)[0].to, t2.s.maps[first].next, 'a saved adventure keeps them');
});
test('a message opens once, and only for the one who found it when it says so', () => {
  const { t, h, map, heroToken } = fight(), at = t.s.maps[map].tokens[heroToken];
  t.dm('addSpot', { map, what: 'message', x: at.x + 1, y: at.y, title: 'Cold', text: 'You feel a draught', only: true });
  t.kid('moveToken', { hero: h, token: heroToken, x: at.x + 3, y: at.y });
  assert.deepEqual([t.s.letters.length, t.s.letters[0].heroIds], [1, [h]]);
  assert.equal(t.s.maps[map].tokens[heroToken].x, at.x + 3, 'a message does not stop them');
});
test('anybody can point at the map the players see', () => {
  const { t, h, map } = fight(), other = t.dm('addMap', { name: 'Secret', cols: 10, rows: 10 }).map;
  t.kid('point', { hero: h, x: 2, y: 3 });
  t.kid('point', { hero: h, x: 4, y: 3 });
  t.kid('point', { x: 1, y: 1 });
  assert.deepEqual(viewFor(t.s, false).points.map((p) => [p.who.name, p.x]), [['Mia', 4], ['The table', 1]]);
  assert.throws(() => t.dm('point', { map: other, x: 1, y: 1 }), /another map/);
  assert.throws(() => t.kid('point', { hero: h, x: 99, y: 1 }), Refused);
});
test('a big dungeon fits, and walking across it is quick', () => {
  const t = table(), rows = Array.from({ length: 65 }, (_, y) => Array.from({ length: 51 }, (_, x) => (y % 6 === 5 && x !== (y % 12 === 5 ? 49 : 1) ? '#' : 'f')).join(''));
  const { map: made } = t.dm('importAdventure', { adventure: { format: 'dor-adventure', v: 1, world: 'fantasy', name: 'Deep', scenes: [{ name: 'Deep', start: { x: 0, y: 0 }, map: rows }] } }), map = t.s.maps[made];
  assert.deepEqual([map.cols, map.rows], [51, 65]);
  const at = performance.now();
  assert.ok(R.wayTo(map, { x: 0, y: 0 }, { x: 0, y: 64 }).length > 300);
  assert.ok(performance.now() - at < 500);
  assert.throws(() => t.dm('addMap', { name: 'x', cols: 121, rows: 10 }), Refused);
});

test('a shop: only an open one sells, gold runs out, and a weapon goes into their hands', () => {
  const t = table(), h = t.kid('createHero', hero()).hero, buy = (good) => t.kid('buy', { hero: h, good });
  t.dm('shop', { name: 'Old Nan’s', goods: [{ name: 'Rope', price: 1, qty: 1 }, { name: 'Dagger', price: 2, qty: 5 }, { name: 'Crown', price: 999, qty: 1 }] });
  assert.equal(viewFor(t.s, false).shop, null, 'the players see nothing yet');
  assert.throws(() => buy('Rope'), /shut/);
  assert.throws(() => t.kid('shop', { open: true }));
  t.dm('shop', { open: true });
  t.kid('updateHero', { hero: h, patch: { gold: 10, gear: [], weapons: [] } });
  buy('Rope'); buy('Dagger'); buy('Dagger');
  assert.throws(() => buy('Rope'), /sold out/);
  assert.throws(() => buy('Crown'), /999 gold, and Mia has 5/);
  assert.throws(() => buy('Sword'), /any more/);
  const me = t.s.heroes[h];
  assert.deepEqual([me.gold, me.gear, me.weapons], [5, [{ name: 'Rope', qty: 1 }, { name: 'Dagger', qty: 2 }], ['dagger']]);
  t.dm('shop', { goods: [{ name: 'Rope', price: 3, qty: 4 }], drop: 'Crown' });
  assert.deepEqual(viewFor(t.s, false).shop.goods.map((g) => [g.name, g.price, g.qty]), [['Rope', 3, 4], ['Dagger', 2, 3]]);
  assert.throws(() => t.dm('shop', { goods: [{ name: 'Rope', price: -1, qty: 1 }] }));
});

test('after an evening on paper, the heroes and the journal are up to date', () => {
  const t = table(), h = t.kid('createHero', hero()).hero;
  t.kid('hp', { hero: h, delta: -50 });
  t.dm('evening', { heroes: { [h]: { hp: 7, gold: 31, items: J.thingsOf('Silver key, 2 torches; 3 x Rope') } }, lines: J.linesOf('They found the well.\n\nThe cat talks.'), rails: true });
  const me = t.s.heroes[h];
  assert.deepEqual([me.hp, me.gold, me.gear.find((g) => g.name === 'torches').qty], [7, 31, 2]);
  assert.ok(me.badges.includes('rails'));
  assert.deepEqual(t.s.journal.slice(-3).map((e) => e.text), ['They found the well.', 'The cat talks.', 'Mia found Silver key, torches (2) and Rope (3).']);
  assert.throws(() => t.dm('evening', { heroes: { [h]: { hp: 500, gold: 0 } }, lines: [] }), /HP/);
  assert.throws(() => t.kid('evening', { heroes: {}, lines: [] }));
  const long = `${'word '.repeat(90)}${'x'.repeat(450)}`, lines = J.linesOf(long);
  assert.ok(lines.every((l) => l.length <= 200) && lines.join('').replaceAll(' ', '') === long.replaceAll(' ', ''), 'nothing is lost');
});

test('a door on a picture map stands the way its wall runs', () => {
  assert.equal(R.doorBeside([[4, 0, 4, 3], [4, 4, 4, 8]], 4, 3), true);
  assert.equal(R.doorBeside([[0, 4, 3, 4], [4, 4, 8, 4]], 3, 4), false);
});

test('heroes who arrive together stay on the same side of a wall', () => {
  const t = table(), map = t.dm('addMap', { name: 'Two rooms', cols: 10, rows: 6 }).map, m = t.s.maps[map], near = [0, 1, 2, 3, 4, 5].map((y) => y * 10 + 5);
  t.dm('paint', { map, layer: 'terrain', value: '#', cells: near });
  for (let i = 0; i < 8; i++) t.kid('createHero', hero({ name: `Hero ${i}` }));
  t.dm('addHeroes', { map, x: 4, y: 0 });
  assert.ok(Object.values(t.s.maps[map].tokens).every((x) => x.x < 5));
});

test('screens go face down for one scene, and come back up', () => {
  const t = table();
  t.kid('createHero', hero());
  const map = t.dm('importAdventure', { adventure: load('../adventures/2-missing-moon-bell.json') }).map, burrow = t.s.maps[map].next;
  const steps = () => { const g = viewFor(t.s, true); return nextSteps(g, g.maps[burrow], monsters, srd); }, asks = () => steps().some((s) => s.learn === 'paper');
  t.dm('talk', { talk: {} });
  t.dm('travel', { map: burrow });
  assert.ok(!asks(), 'the story comes first');
  t.dm('updateMap', { map: burrow, told: true });
  assert.ok(asks());
  assert.throws(() => t.kid('screensDown', { map: burrow }), Refused);
  t.dm('screensDown', { map: burrow });
  assert.ok(viewFor(t.s, false).away);
  assert.ok(!JSON.stringify(viewFor(t.s, false)).includes('burnt toast'), 'the password stays a secret');
  assert.equal(steps()[0].do[0], 'screensUp');
  t.dm('screensUp');
  assert.equal(viewFor(t.s, false).away, null);
  assert.ok(!asks(), 'once is enough');
  t.dm('startEncounter', { map: burrow });
  assert.throws(() => t.dm('screensDown', { map: burrow }), /End the fight/);
  const paper = t.s.maps[burrow].scene.paper, again = table(), copy = again.dm('importAdventure', { adventure: toAdventure([t.s.maps[burrow]], { name: 'Copy', about: 'x', levels: 'Level 1', world: 'fantasy' }) }).map;
  assert.deepEqual(again.s.maps[copy].scene.paper, paper, 'a saved adventure keeps its scene on paper');
});

test('a sum that is wrong gets the right explanation', () => {
  const check = { kind: 'check', dice: [14], kept: 14, mod: 5, total: 19 }, two = { ...check, dice: [14, 6], adv: 'advantage' }, low = { ...check, dice: [3, 14], kept: 3, total: 8, adv: 'disadvantage' }, harm = { kind: 'damage', dice: [4, 2], bonus: 3, total: 9 }, minus = { ...check, mod: -1, total: 13 };
  assert.equal(sumHelp(check, 19), null);
  assert.match(sumHelp(check, 14), /comes on top: \+ 5/);
  assert.match(sumHelp(check, 9), /took 5 away/);
  assert.match(sumHelp(check, 18), /So close/);
  assert.match(sumHelp(check, 40), /Start with 14, then add 5/);
  assert.match(sumHelp(two, 11), /higher die counts, and that is the 14/);
  assert.match(sumHelp(two, 25), /added both/);
  assert.match(sumHelp(low, 19), /lower die counts, and that is the 3/);
  assert.match(sumHelp(minus, 15), /minus means/);
  assert.equal(sumText(sumOf(harm)), '4 + 2 + 3 = 9');
  assert.equal(sumOf({ kind: 'check', dice: [14], kept: 14, mod: 0, total: 14 }), null, 'nothing to add');
  assert.equal(sumOf({ kind: 'damage', dice: [1], bonus: -3, total: 0 }), null, 'damage never goes below 0, so there is no plain sum');
  const { t, h, goblin } = fight();
  t.kid('attack', { hero: h, attack: 'greatsword', target: goblin, dice: [19] });
  assert.equal(sumOf(t.last()).total, t.last().total);
  t.kid('damage', { hero: h, roll: t.last().id });
  assert.equal(sumOf(t.last()).total, t.last().total);
});

test('the Game Master can decide before DoR says what it would do', () => {
  const { t, h, map, goblin } = fight(), judge = () => { const g = viewFor(t.s, true); return decideFirst(g, g.maps[map], nextSteps(g, g.maps[map], monsters, srd)[0]); };
  t.dm('coach', { first: true });
  assert.equal(viewFor(t.s, true).coach.first, true);
  t.dm('coach', { done: [] });
  assert.equal(t.s.coach.first, true, 'other settings leave it alone');
  t.dm('startEncounter', { map });
  t.kid('answer', { request: t.s.requests[0].id, hero: h, dice: [1] });
  t.dm('setInitiative', { token: goblin, init: 30 });
  t.dm('endTurn');
  const one = judge();
  assert.ok(one.picks.some(([k]) => k === one.best) && one.why);
  assert.ok(!JSON.stringify([one.title, one.ask, one.picks]).includes('Mia'), 'it does not give the answer away');
  t.dm('endTurn');
  assert.equal(judge(), null, 'a player decides for their own hero');
  t.dm('endEncounter');
  t.dm('updateMap', { map, told: true, fogAll: true });
  assert.equal(judge().best, 'wait');
  t.kid('tryIt', { hero: h, text: 'I sing to the goblin' });
  assert.equal(judge().best, 'roll');
});

test('the fight sheet starts from where the fight is', () => {
  const { t, h, map, goblin } = fight(), lines = () => linesFor({ map: t.s.maps[map], game: viewFor(t.s, true), srd });
  assert.deepEqual(lines().map((x) => x.name), ['Mia', '1. Goblin Warrior']);
  t.dm('startEncounter', { map });
  t.kid('answer', { request: t.s.requests[0].id, hero: h, dice: [1] });
  t.dm('setInitiative', { token: goblin, init: 30 });
  t.dm('updateToken', { token: goblin, delta: -2 });
  const [first, second] = lines();
  assert.deepEqual([first.init, first.hp, first.most, second.name], [30, t.s.maps[map].tokens[goblin].hp, t.s.maps[map].tokens[goblin].maxHp, 'Mia']);
  assert.ok(first.hp < first.most);
});
