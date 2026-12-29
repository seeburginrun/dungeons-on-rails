import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import test from 'node:test';
import { act, newState, viewFor } from '../game.js';
import { monsters } from '../monsters.js';

import { answer, question } from '../ai.js';
import { ANSWERS, coach, LESSONS, LINES, RESULTS, TOPICS } from '../public/lessons.js';
import { goNext, goNow, options } from '../public/options.js';
import { heard, nextMove, owed, parrots, playerIdea, reply, STYLES, suggest } from '../public/practice.js';

const load = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url)));
const srd = load('../public/srd.json');
function table() {
  let s = newState();
  return { get s() { return s; }, do: (type, a = {}) => { const out = act(s, { type, ...a }, { dm: true, srd, monsters }); s = JSON.parse(JSON.stringify(out.state)); return out.result; } };
}

test('a practice never touches the real game', () => {
  const t = table();
  t.do('settings', { name: 'The real one', notes: 'keep me' });
  const { map } = t.do('addMap', { name: 'Home', cols: 10, rows: 10 }), before = structuredClone(t.s);
  assert.throws(() => t.do('startPractice', { party: 'mine' }), /Make a hero first/);
  t.do('startPractice', { party: 'ready' });
  assert.equal(Object.keys(t.s.heroes).length, 4);
  assert.throws(() => t.do('startPractice', { party: 'ready' }), /already/);
  assert.ok(!JSON.stringify(viewFor(t.s, true).practice).includes('keep me'));
  assert.equal(viewFor(t.s, false).practice, true);
  t.do('settings', { name: 'Changed' });
  t.do('deleteMap', { map });
  t.do('endPractice');
  assert.deepEqual(t.s, { ...before, coach: { deeds: ['practice'] } });
});

test('pretend players get through every fight in every adventure', () => {
  let walked = 0;
  for (const f of readdirSync(new URL('../adventures/', import.meta.url))) {
    const t = table(), adventure = load(`../adventures/${f}`);
    t.do('startPractice', { party: 'ready' });
    t.do('importAdventure', { adventure });
    for (const map of Object.values(t.s.maps)) {
      t.do('showMap', { map: map.id });
      t.do('addHeroes', { map: map.id, ...map.start });
      t.do('updateMap', { map: map.id, fogAll: true });
      for (const m of Object.values(t.s.maps[map.id].tokens)) if (m.hidden) t.do('updateToken', { token: m.id, hidden: false });
      t.do('longRest');
      if (!Object.values(t.s.maps[map.id].tokens).some((x) => !x.heroId)) continue;
      t.do('startEncounter', { map: map.id });
      const used = {};
      let steps = 0;
      while (steps++ < 1500 && Object.values(t.s.maps[map.id].tokens).some((x) => !x.heroId && x.hp > 0)) {
        const e = t.s.encounter, last = t.s.rolls.at(-1), move = nextMove(viewFor(t.s, true), srd);
        if (move) { used[move.act[0]] = (used[move.act[0]] ?? 0) + 1; t.do(...move.act); }
        else if (last?.kind === 'damage' && last.save && !last.applied.length) t.do('applyDamage', { roll: last.id, target: last.target.tokenId });
        else t.do('endTurn');
        // Nobody can open doors here, so the fight comes to them after a few rounds.
        if (e.round > 6) for (const [i, c] of [...t.s.maps[map.id].terrain].entries()) if (c === 'D') t.do('door', { map: map.id, cell: i });
        if (e.round > 40) break;
      }
      const left = Object.values(t.s.maps[map.id].tokens).filter((x) => !x.heroId && x.hp > 0).map((x) => x.name);
      walked += used.moveToken ?? 0;
      assert.ok(steps < 1500, 'nobody goes round in circles');
      assert.ok(used.attack && used.endTurn, `${map.name}: ${JSON.stringify(used)}`);
      assert.deepEqual(left, [], `${map.name} after ${steps} steps, round ${t.s.encounter?.round}`);
      t.do('endEncounter');
      for (let i = 0; i < 20; i++) { const idea = playerIdea(viewFor(t.s, true), t.s.maps[map.id]); assert.ok(idea.says); for (const a of idea.acts ?? []) t.do(...a); }
    }
  }
  assert.ok(walked > 0);
});

test('a downed friend gets healed, and a person keeps their own hero', () => {
  const t = table();
  t.do('startPractice', { party: 'ready' });
  const { map } = t.do('addMap', { name: 'Cave', cols: 12, rows: 12, fogOn: false }), by = (n) => Object.values(t.s.heroes).find((h) => h.name === n).id;
  t.do('showMap', { map });
  t.do('addHeroes', { map, x: 2, y: 2 });
  t.do('addMonster', { map, monster: 'goblin-warrior', x: 10, y: 10 });
  t.do('startEncounter', { map });
  const id = (hero) => Object.values(t.s.maps[map].tokens).find((x) => x.heroId === hero).id;
  for (const o of t.s.encounter.order) t.do('setInitiative', { token: o.tokenId, init: o.tokenId === id(by('Wren')) ? 20 : 1 });
  t.do('endTurn');
  t.do('hp', { hero: by('Bram'), delta: -99 });
  for (let i = 0; i < 4 && t.s.heroes[by('Bram')].hp === 0; i++) t.do(...nextMove(viewFor(t.s, true), srd).act);
  assert.ok(t.s.heroes[by('Bram')].hp > 0);
  t.do('practiceStyle', { hero: by('Wren'), style: 'me' });
  assert.equal(nextMove(viewFor(t.s, true), srd), null);
});

test('every step has its lesson, and every question a hint and a roll that works', () => {
  const used = [...readFileSync(new URL('../public/guide.js', import.meta.url), 'utf8').matchAll(/learn: ([^,]*(?:\?[^,]*)?), title/g)].flatMap((m) => [...m[1].matchAll(/'(\w+)'/g)].map((x) => x[1]));
  assert.deepEqual([...new Set(used)].sort(), Object.keys(LESSONS).sort());
  const t = table();
  t.do('startPractice', { party: 'ready' });
  const heroIds = [Object.keys(t.s.heroes)[0]];
  for (const k of Object.keys(STYLES)) if (k !== 'me') assert.ok(LINES[k].length);
  for (const [text, how, ask] of [...Object.values(LINES).flat(), ...TOPICS.flatMap((x) => x[1])]) { assert.ok(text && how); if (ask) { t.do('askRoll', { ...ask, heroIds }); t.do('closeRequest', { request: t.s.requests[0].id }); } }
});

test('players react to the Dungeon Master, and the AI never sees secrets or gets trusted', () => {
  const t = table();
  t.do('startPractice', { party: 'ready' });
  const { map } = t.do('addMap', { name: 'Cave', cols: 12, rows: 12, fogOn: false });
  t.do('showMap', { map });
  t.do('addHeroes', { map });
  t.do('addMonster', { map, monster: 'owlbear', hidden: true });
  t.do('addMonster', { map, monster: 'wolf' });
  t.do('settings', { notes: 'the vicar did it' });
  assert.match(reply(viewFor(t.s, true), t.s.maps[map], 'There is a locked door. What do you do?').says, /handle|ear against/);
  assert.match(coach('You see a door'), /question/);
  assert.match(coach('You all run away and feel scared.'), /let the players decide/);
  const q = question(t.s, srd, { map, said: 'Hello', chat: [{ who: 'dm', text: 'Hi' }, null, { who: 'player', text: 'Oh' }] }), told = JSON.stringify(q.messages);
  assert.ok(told.includes('Wolf') && !told.includes('Owlbear') && !told.includes('vicar'));
  assert.deepEqual(q.messages.map((m) => m.role), ['system', 'user', 'assistant', 'user']);
  const good = answer(JSON.stringify({ hero: 'Tansy', says: 'I sneak in.', roll: 'Stealth', target: 15, tip: 'Ask who sees her.' }), q.players, srd);
  assert.deepEqual([good.says, good.ask.label, good.ask.dc], ['Tansy: I sneak in.', 'Stealth', 15]);
  assert.ok(q.spots.has('Wolf') && !q.spots.has('Owlbear'), 'they can walk up to what they see');
  assert.equal(answer(JSON.stringify({ hero: 'Tansy', says: 'Hi.', goes: 'Wolf' }), q.players, srd, q.spots).goes, q.spots.get('Wolf'));
  assert.ok(!('goes' in answer(JSON.stringify({ hero: 'Tansy', says: 'Hi.', goes: 'the moon' }), q.players, srd, q.spots)));
  t.do('askRoll', { heroIds: good.ask.heroIds, key: good.ask.key, label: good.ask.label, dc: good.ask.dc });
  assert.equal(answer(JSON.stringify({ hero: 'Nobody', says: 'Hi', roll: 'constructor', target: 9999 }), q.players, srd).ask, undefined);
  assert.throws(() => answer('not json', q.players, srd), /no sense/);
  for (const url of ['file:///etc/passwd', 'nonsense', 'http://a:b@c/']) assert.throws(() => t.do('ai', { url, model: 'x' }), /Write the address/);
  t.do('ai', { url: 'http://localhost:11434/x', model: 'gemma4:e2b' });
  t.do('endPractice');
  assert.deepEqual(t.s.ai, { url: 'http://localhost:11434', model: 'gemma4:e2b' }, 'the choice outlives the practice');
  assert.ok(!('ai' in viewFor(t.s, false)));
});

test('a practice does not go round in circles', () => {
  for (const f of readdirSync(new URL('../adventures/', import.meta.url))) {
    const t = table();
    t.do('startPractice', { party: 'ready' });
    t.do('importAdventure', { adventure: load(`../adventures/${f}`) });
    const map = Object.values(t.s.maps).at(-1);
    t.do('showMap', { map: map.id });
    t.do('addHeroes', { map: map.id, ...map.start });
    let last = null, chat = [];
    const movers = new Set();
    const own = new Set(), spoke = [], fog = [...t.s.maps[map.id].fog].filter((c) => c === '1').length;
    for (let i = 0; i < 12; i++) {
      const view = () => [viewFor(t.s, true), t.s.maps[map.id]];
      if (owed(...view(), last)) {
        assert.equal(owed(...view(), last).open, false);
        const { who, ...roll } = last.ask;
        t.do('askRoll', roll);
        assert.equal(owed(...view(), last).open, true, 'the dice are out, so nobody asks twice');
        // A hero who slipped on ice may have a roll waiting too.
        t.do('answer', { request: t.s.requests.at(-1).id, hero: roll.heroIds[0], dice: [i % 2 ? 20 : 2] });
        assert.equal(owed(...view(), last), null);
      }
      const words = suggest(...view(), last, chat);
      assert.ok(words.endsWith('?') && !words.includes('NAME'), words);
      assert.ok(!chat.some((c) => c.who === 'dm' && c.text === words), `${f} said twice: ${words}`);
      for (const x of map.scene.ideas) if (words.includes(x)) own.add(x);
      last = { ...reply(...view(), words, true, chat), map: map.id, since: t.s.rolls.at(-1)?.id };
      spoke.push(last.says.split(':')[0]);
      for (const a of last.acts ?? []) t.do(...a);
      for (const [type, a] of last.acts ?? []) if (type === 'moveToken') movers.add(a.token);
      // The Dungeon Master opens the door they ask about.
      for (const k of t.s.maps[map.id].knocks ?? []) t.do('door', { map: map.id, cell: k.cell });
      chat = [...chat, ...heard(words, last)];
    }
    const lines = chat.filter((c) => c.who === 'player'), now = t.s.maps[map.id];
    assert.ok(lines.filter((c) => c.went).length >= 3, `${f}: they walk about`);
    assert.ok(!lines.some((c, i) => c.asked && lines[i + 1]?.asked), 'no two rolls in a row');
    assert.ok(movers.size >= 3, `${f}: the party walks together`);
    assert.ok([...now.fog].filter((c) => c === '1').length > fog, `${f}: they find new places`);
    assert.equal(own.size, map.scene.ideas.length, 'the story of this map gets told');
    assert.ok(!spoke.some((n, i) => n === spoke[i + 1] && n === spoke[i + 2]), 'everybody gets a go');
  }
});

test('an AI player that repeats itself is noticed', () => {
  const chat = [{ who: 'dm', text: 'It looks fine to Wren. There is a very small click. What do you do?' }, null, { who: 'player', text: 'Wren: I am going to get a better look at the giant’s feet.' }];
  assert.ok(parrots('There’s a small click.', chat) && parrots("I am going to get a better look at the giant's feet.", chat));
  assert.ok(!parrots('I follow the click with my lantern.', chat) && !parrots('I wave at the giant.', chat) && !parrots('Hi', []));
  const t = table();
  t.do('startPractice', { party: 'ready' });
  const { map } = t.do('addMap', { name: 'Cave', cols: 12, rows: 12 });
  t.do('addHeroes', { map });
  const wren = { who: 'player', text: 'Wren: Hello.' };
  assert.ok(!question(t.s, srd, { map, said: 'Hi', chat: [wren, wren] }).players.some((h) => h.name === 'Wren'));
});

test('the Dungeon Master always has something ready to say', () => {
  for (const [text, , roll] of [...Object.values(LINES).flat(), ...TOPICS.flatMap((x) => x[1])]) assert.ok(roll ? RESULTS[roll.key] : ANSWERS[text], text);
  for (const text of [...Object.values(ANSWERS), ...Object.values(RESULTS).flat()]) assert.ok(text.endsWith('?') && !/let the players/.test(coach(text)), text);
  const t = table();
  t.do('startPractice', { party: 'ready' });
  const { map } = t.do('addMap', { name: 'Cave', cols: 12, rows: 12, fogOn: false }), m = t.s.maps[map], [hero] = Object.keys(t.s.heroes);
  assert.match(suggest(t.s, m, null), /Cave.*What do you do\?$/);
  assert.match(suggest(t.s, { ...m, scene: { read: 'A bell rings.' } }, { map: 'another' }), /^A bell rings\. What/);
  assert.equal(suggest(t.s, m, { map, answer: 'Hm?' }), 'Hm?');
  const last = { map, since: t.s.rolls.at(-1)?.id, ask: { heroIds: [hero], who: 'Bram', key: 'skill:stealth', label: 'Hide', dc: 1 } };
  assert.match(suggest(t.s, m, last), /^Good idea, Bram\..*Hide/);
  for (const [dc, words] of [[1, /shadow/], [40, /crunches/]]) {
    t.do('askRoll', { heroIds: [hero], key: 'skill:stealth', label: 'Hide', dc });
    t.do('answer', { request: t.s.requests[0].id, hero, dice: [20] });
    assert.match(suggest(t.s, m, last), words);
    last.since = t.s.rolls.at(-1).id;
  }
});

test('every hero always has something they could do, and it works when they press it', () => {
  let tried = 0;
  for (const f of readdirSync(new URL('../adventures/', import.meta.url))) {
    const t = table(), kid = (type, a) => { const out = act(t.s, { type, ...a }, { dm: false, srd, monsters }); return out.state; };
    t.do('startPractice', { party: 'ready' });
    t.do('importAdventure', { adventure: load(`../adventures/${f}`) });
    const id = Object.keys(t.s.maps).at(-1), start = t.s.maps[id].start;
    t.do('showMap', { map: id });
    t.do('addHeroes', { map: id, ...start });
    const check = () => {
      const view = viewFor(t.s, false), me = view.encounter ? view.map.tokens[view.encounter.turn] : goNow(view, view.map);
      if (!me?.heroId || view.encounter?.won || t.s.heroes[me.heroId].hp <= 0) return;
      const list = options(view, view.map, me, srd);
      assert.ok(list.length > 0 && list.length <= 3 && new Set(list.map((o) => o.text)).size === list.length, JSON.stringify(list));
      const hidden = Object.values(t.s.maps[id].tokens).filter((x) => !x.heroId && !view.map.tokens[x.id]).map((x) => x.name);
      for (const o of list) { assert.ok(!hidden.some((n) => o.text.includes(n)), 'no secrets'); if (o.act) { kid(...o.act); tried++; } if (o.roll) assert.ok(o.roll.attack || o.roll.heal); }
    };
    for (const x of Object.values(t.s.maps[id].tokens)) if (x.heroId) { t.do('spotlight', { hero: x.heroId }); assert.equal(goNow(viewFor(t.s, true), t.s.maps[id]).id, x.id); check(); }
    const now = goNow(t.s, t.s.maps[id]);
    assert.notEqual(goNext(t.s, t.s.maps[id]).id, now.id);
    t.do('updateMap', { map: id, fogAll: true });
    for (const x of Object.values(t.s.maps[id].tokens)) if (x.hidden) t.do('updateToken', { token: x.id, hidden: false });
    t.do('startEncounter', { map: id });
    for (let i = 0; i < 60 && t.s.encounter; i++) { check(); const last = t.s.rolls.at(-1), step = nextMove(viewFor(t.s, true), srd); if (step) t.do(...step.act); else if (last?.kind === 'damage' && last.save && !last.applied.length) t.do('applyDamage', { roll: last.id, target: last.target.tokenId }); else t.do('endTurn'); }
  }
  assert.ok(tried > 20, `tried ${tried}`);
});
