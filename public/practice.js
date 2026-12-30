// The pretend players for practice mode. They look at the game and pick what to do next, using only actions a tablet could send.
import * as R from './rules.js';
import { ANSWERS, coach, LINES, QUIET, RESULTS, TOPICS } from './lessons.js';
import { propNames } from './worlds.js';

export const STYLES = {
  careful: ['Careful', 'Stays back, heals early and checks for traps.'], reckless: ['Reckless', 'Runs in and hits things.'],
  helpful: ['Helpful', 'Looks after the others.'], distracted: ['Easily distracted', 'Wanders off, and asks odd questions.'], me: ['Played by a person', 'You play this one, or somebody on a tablet or phone.'],
};
const pick = (list) => list[Math.floor(Math.random() * list.length)];
export const seen = (map, t) => !t.hidden && !R.tooDark(map, t) && (!map.fogOn || map.fog[t.y * map.cols + t.x] === '1');
/** Feet between two pieces, which may be more than one square wide. A plain square counts as one wide. */
export const gap = (c, t, wide = 1) => 5 * Math.max(t.x - (c.x + wide - 1), c.x - (t.x + t.size - 1), t.y - (c.y + wide - 1), c.y - (t.y + t.size - 1), 0);
const taken = (map, me) => new Set(Object.values(map.tokens).filter((t) => t.id !== me.id).flatMap((t) => Array.from({ length: t.size * t.size }, (_, i) => (t.y + Math.floor(i / t.size)) * map.cols + t.x + (i % t.size))));
/** The squares a piece could stand on this turn, nearest first. The one it is on comes first. */
export function standing(map, me, reach, from, easy) {
  const total = R.walk(map, R.walkStart(map, me, from), easy), now = R.walk(map, me, easy), busy = taken(map, me);
  const fits = (i) => Array.from({ length: me.size * me.size }, (_, k) => [(i % map.cols) + (k % me.size), Math.floor(i / map.cols) + Math.floor(k / me.size)]).every(([x, y]) => x < map.cols && y < map.rows && !busy.has(y * map.cols + x) && !R.solidAt(map, y * map.cols + x));
  return total.flatMap((d, i) => (d <= reach && (now[i] === 0 || fits(i)) ? [{ x: i % map.cols, y: Math.floor(i / map.cols), far: now[i] }] : [])).sort((a, b) => a.far - b.far);
}
/** What this hero can keep doing all day: weapons and cantrips, each with its range in feet and its usual damage. */
export const blows = (h, srd) => R.attacks(h, srd).flatMap((a) => {
  const spell = srd.spells[a.id], d = R.parseDice(a.dice), range = a.spell ? R.spellReach(spell) : srd.weapons[a.id]?.ranged ? 80 : 5;
  return (a.spell && spell.level > 0) || !range ? [] : [{ ...a, range, harm: d.dice.reduce((n, [c, sides]) => n + (c * (sides + 1)) / 2, d.bonus) }];
}).sort((a, b) => b.harm - a.harm);

/** The next thing a pretend player does, or null when it is up to a person. Gives { act: [type, data], says }. */
export function nextMove(game, srd) {
  const styles = game.practice?.styles;
  if (!styles) return null;
  const auto = (id) => game.heroes[id] && (styles[id] ?? 'helpful') !== 'me', last = game.rolls.at(-1);
  // A dodge needs the Dungeon Master to press Take or Half.
  if (last?.kind === 'damage' && last.save && !last.applied.length && last.target && Object.values(game.maps).some((m) => m.tokens[last.target.tokenId])) return null;
  for (const q of game.requests) for (const id of q.heroIds) if (!q.results[id] && auto(id)) return { act: ['answer', { request: q.id, hero: id }] };

  if (game.resting) for (const h of Object.values(game.heroes)) if (auto(h.id) && h.hp > 0 && h.hp < R.maxHp(h, srd) && R.heals(h, srd, true)[0].left > 0) return { act: ['heal', { hero: h.id, heal: 'hit-die' }], says: 'I put my feet up and have a biscuit.' };

  const field = game.maps[game.activeMap], blind = field?.dark && Object.values(field.tokens).map((t) => game.heroes[t.heroId]).find((x) => x?.hp > 0 && auto(x.id) && !x.lit && !R.nightEyes(x, srd));
  if (blind) return { act: ['light', { hero: blind.id, on: true }], says: 'It is so dark! I light a torch.' };

  // The fight is won, and the Dungeon Master has the last word.
  if (R.fightWon(game)) return null;
  const e = game.encounter, map = e && game.maps[e.mapId], me = map?.tokens[e.turn];
  if (!me?.heroId || !auto(me.heroId)) return null;
  const h = game.heroes[me.heroId], hero = h.id, style = styles[hero] ?? 'helpful', done = (says) => ({ act: ['endTurn', { hero }], says });
  if (h.hp <= 0) return done('I am down! Can anyone help me?');
  if (last?.kind === 'attack' && last.who.heroId === hero && last.outcome !== 'miss' && !last.damageDone) return { act: ['damage', { hero, roll: last.id }] };

  // One walk a turn. Without this, two good squares could keep them going back and forth for ever.
  const walked = e.from && (e.from.x !== me.x || e.from.y !== me.y), spots = walked ? [{ x: me.x, y: me.y }] : standing(map, me, R.reachNow(h, srd, e), e.from), step = (c, says) => ({ act: ['moveToken', { hero, token: me.id, x: c.x, y: c.y }], says }), here = (c) => c.x === me.x && c.y === me.y;
  const friends = Object.values(map.tokens).filter((t) => t.heroId), share = (t) => game.heroes[t.heroId].hp / R.maxHp(game.heroes[t.heroId], srd);
  const hurt = friends.filter((t) => share(t) <= (style === 'helpful' || (style === 'careful' && t.id === me.id) ? 0.5 : 0)).sort((a, b) => share(a) - share(b))[0];
  if (hurt && !(last?.kind === 'heal' && last.who.heroId === hero)) {
    for (const x of R.heals(h, srd)) {
      if (x.slow || (x.self && hurt.id !== me.id) || x.left === 0 || x.slots?.length === 0 || (e.did && (x.action || e.did !== 'attack'))) continue;
      const spot = /word/.test(x.id) ? me : spots.find((c) => gap(c, hurt) <= 5);
      if (!spot) continue;
      const name = hurt.id === me.id ? 'myself' : game.heroes[hurt.heroId].name;
      return here(spot) ? { act: ['heal', { hero, heal: x.id, heroIds: [hurt.heroId], slot: x.slots?.[0], ...(x.pool && { total: Math.min(x.left, R.maxHp(game.heroes[hurt.heroId], srd) - game.heroes[hurt.heroId].hp) }) }], says: `I heal ${name}.` } : step(spot, `I go to help ${name}.`);
    }
  }
  if (e.did) return done();
  const act = (what, says) => ({ act: ['turnAction', { hero, what }], says });
  const foes = Object.values(map.tokens).filter((t) => !t.heroId && !R.out(t) && seen(map, t)).sort((a, b) => gap(me, a) - gap(me, b));
  if (!foes.length) return done('I cannot see anyone. I keep watch.');
  // The same turn always gives the same answer, so looking twice does not change their mind.
  if (style === 'distracted' && (e.round + e.order.findIndex((o) => o.tokenId === me.id)) % 3 === 0) return act('use', `Can I pet the ${foes[0].name}?`);

  const mine = blows(h, srd), able = (a, c, t) => gap(c, t) <= a.range && (a.range <= 5 || R.sees(map, c, t));
  const order = style === 'careful' ? [...mine].sort((a, b) => (b.range > 5) - (a.range > 5)) : style === 'reckless' ? [...mine].sort((a, b) => (a.range > 5) - (b.range > 5)) : mine;
  for (const t of foes) for (const a of order) {
    const open = spots.filter((c) => able(a, c, t)), back = style === 'careful' && a.range > 5 ? open.find((c) => foes.every((f) => gap(c, f) > 5)) : null, spot = back ?? open[0];
    if (!spot) continue;
    return here(spot) ? { act: ['attack', { hero, attack: a.id, target: t.id }], says: `I use ${a.name} on ${t.name}.` } : step(spot, style === 'careful' ? 'I find a good spot.' : `I go for ${t.name}!`);
  }
  const way = R.walk(map, foes[0]), far = (c) => way[c.y * map.cols + c.x], best = spots.reduce((a, b) => (far(b) < far(a) ? b : a), me);
  return far(best) < far(me) ? step(best, 'I get closer.') : act('dodge', 'I cannot reach them, so I get ready to dodge.');
}

const talkers = (game, map) => Object.values(map?.tokens ?? {}).filter((t) => t.heroId && game.heroes[t.heroId]?.hp > 0 && (game.practice.styles[t.heroId] ?? 'helpful') !== 'me');
// chat is what was said so far, oldest first: { who: 'dm' or 'player', text }.
const by = (chat, who) => (Array.isArray(chat) ? chat : []).filter((c) => c?.who === who && typeof c.text === 'string').map((c) => c.text);
const flat = (text) => text.toLowerCase().replace(/’/g, "'").replace(/[^a-z0-9' ]/g, ' ').replace(/\s+/g, ' ').trim();
/** The player who has had the last two goes, so that somebody else gets the next one. */
export const hogging = (chat) => { const [a, b] = by(chat, 'player').slice(-2).map((t) => t.split(':')[0]); return a && a === b ? a : null; };
/** True when these words are nearly the same as something said already, by anyone. */
export function parrots(says, chat) {
  const words = (t) => new Set(flat(t).replace(/'s\b/g, ' is').split(' ').filter(Boolean)), mine = words(says);
  const said = by(chat, 'player').map((t) => t.replace(/^[^:]*: /, '')).concat(by(chat, 'dm')).flatMap((t) => [t, ...t.split(/(?<=[.!?])\s+/)]);
  return said.some((t) => { const theirs = words(t); return [...mine].filter((w) => theirs.has(w)).length / Math.max(mine.size, theirs.size, 1) >= 0.75; });
}
const unsaid = (lines, chat) => { const said = by(chat, 'player').map(flat), left = lines.filter(([text, , roll]) => !said.some((s) => s.includes(flat(text)) || (roll && s.includes(flat(roll.label))))); return left.length ? left : lines; };
const goes = (game, here, chat) => { const skip = here.length > 1 && hogging(chat); return pick(here.filter((t) => game.heroes[t.heroId].name !== skip)); };
/** The rolls that came with this map and nobody has tried yet, as things a player says. They are what moves this story on. */
function tries(map, chat) {
  const said = by(chat, 'player').map(flat), foes = Object.values(map.tokens).some((t) => !t.heroId && !R.out(t));
  return (map.scene?.rolls ?? []).filter((q) => !q.key.startsWith('save:') && !(q.when === 'after' && foes) && !said.some((s) => s.includes(flat(q.label))))
    .map(({ key, label, dc, success, fail }) => [`I want to try something: ${label[0].toLowerCase()}${label.slice(1)}.`, 'This is one of the rolls that came with this map, so it moves the story on. You can find them all under Rolls to ask for.', { key, label, dc, success, fail }]);
}
/** Something to say. Right after a roll it is something that needs none, when there is one. */
function chatter(game, map, h, lines, chat) {
  if (rested(chat)) return pick(unsaid([...lines, ...LINES[game.practice.styles[h.id] ?? 'helpful'], ...LINES.helpful].filter((l) => !l[2]), chat));
  const own = tries(map, chat);
  return own.length && Math.random() < 0.5 ? pick(own) : pick(unsaid(lines, chat));
}
const line = (h, [text, how, roll]) => ({ says: `${h.name}: ${text}`, how, answer: ANSWERS[text], ask: roll && { ...roll, heroIds: [h.id], who: h.name } });
/** What a player says back to the Dungeon Master, without any AI: they pick up on a word they know, or say something in their own style. */
export function reply(game, map, said, ready, chat = []) {
  const here = talkers(game, map);
  if (!here.length) return { says: 'Put the heroes on this map first.' };
  const me = goes(game, here, chat), h = game.heroes[me.heroId], known = TOPICS.filter(([word]) => word.test(said)), last = turns(chat).slice(-2);
  // Two lines of talk, and then they go somewhere.
  const out = (last.length === 2 && !last.some((c) => c.went) && outing(game, map, me, chat)) || line(h, chatter(game, map, h, known.length ? pick(known)[1] : LINES[game.practice.styles[h.id] ?? 'helpful'], chat));
  return { ...out, how: ready ? out.how : `${coach(said)} ${out.how}` };
}
/** The roll that the last player still owes, or null. open: the dice are out, and we are waiting for them. */
export function owed(game, map, last) {
  if (last?.map !== map?.id || !last?.ask || rolled(game, last)) return null;
  const { heroIds: [id], key } = last.ask;
  return { ...last.ask, open: game.requests.some((q) => q.key === key && q.heroIds.includes(id) && !q.results[id]) };
}
const rolled = (game, { ask, since }) => game.rolls.slice(game.rolls.findIndex((r) => r.id === since) + 1).find((r) => r.kind === 'check' && r.who.heroId === ask.heroIds[0] && r.outcome);
/** Words for the Dungeon Master to say next: the scene first, then an answer to the last player. last is what that player said, and since is the newest roll at the time. Nothing is offered twice while there is something new to say. */
export function suggest(game, map, last, chat = []) {
  const names = Object.values(game.heroes).map((h) => h.name).filter(Boolean), nameless = (t) => flat(names.reduce((s, n) => s.replaceAll(n, 'NAME'), t));
  const said = by(chat, 'dm').map(nameless), body = (t) => t.replace(/\s*[^.!?"”]*\?$/, ''), when = (t) => said.findLastIndex((s) => s.includes(nameless(body(t) || t))), fresh = (t) => t && when(t) < 0;
  const ask = (t) => (/\?$/.test(t) ? t : `${t} What do you do?`), ideas = map.scene?.ideas ?? [], spare = [...ideas, ...QUIET, ...(map.scene?.goal ? [`Remember why you came here. ${map.scene.goal}`] : [])];
  const onward = () => spare.find(fresh) ?? spare.reduce((a, b) => (when(b) < when(a) ? b : a));
  if (last?.map !== map.id) { const read = map.scene?.read || `You have come to ${map.name}. It is quiet, and you can smell smoke.`; return ask(fresh(read) ? read : onward()); }
  if (owed(game, map, last)) return `Good idea, ${last.ask.who}. Can you roll for it? ${last.ask.label}, please.`;
  let words = last.answer, otherwise = '';
  if (last.ask) {
    const { who, key, success, fail } = last.ask, won = rolled(game, last).outcome === 'success', of = (pair) => pair?.[won ? 0 : 1].replaceAll('NAME', () => who);
    words = [won ? success : fail, of(RESULTS[key]), of(RESULTS.other)].find(fresh);
    otherwise = won ? `It works for ${who}.` : `It does not work for ${who} this time.`;
  }
  if (!fresh(words)) return ask(`${otherwise} ${onward()}`.trim());
  // Every third time, something from this map's own story happens too, so that the talk goes somewhere.
  const idea = said.length > 0 && said.length % 3 === 0 && ideas.find(fresh);
  return ask(idea ? `${body(words)} ${idea}`.trim() : words);
}
/** The places this hero could walk to that nobody has been to yet, best first: somebody they can see, then the nearest thing, shut door or dark corner, then the flag. */
export function places(game, map, me, chat) {
  if (map.id !== game.activeMap || !game.kidsMove || game.encounter) return [];
  const { cols, rows, terrain } = map, h = game.heroes[me.heroId], been = new Set((Array.isArray(chat) ? chat : []).map((c) => c?.went).filter(Boolean)), clear = (i) => !map.fogOn || map.fog[i] === '1';
  const at = (i) => ({ x: i % cols, y: Math.floor(i / cols) }), cell = (c) => c.y * cols + c.x, far = R.walk(map, me);
  const near = (i, n = 1) => { const c = at(i), out = []; for (let y = Math.max(0, c.y - n); y <= Math.min(rows - 1, c.y + n); y++) for (let x = Math.max(0, c.x - n); x <= Math.min(cols - 1, c.x + n); x++) out.push(y * cols + x); return out; };
  const busy = taken(map, me), open = (i) => clear(i) && far[i] < Infinity && !busy.has(i), first = (cells) => cells.filter(open).sort((a, b) => far[a] - far[b])[0];
  const look = 'Say what they find in one or two sentences: something to see, something to hear, and something to touch. Then ask what they do.', list = [];
  const add = (went, name, spot, says, how, answer, d = far[spot]) => { if (spot != null && !been.has(went)) list.push({ went, name, spot, says, how, answer, d, at: far[spot] }); };
  for (const t of Object.values(map.tokens)) if (!t.heroId && !R.out(t) && seen(map, t)) add(`who:${t.id}`, t.name, first(near(cell(t), 3).filter((i) => gap(at(i), t) >= 10)), `I walk up to ${t.name}, slowly.`, 'Say what it does when it sees them. They have not attacked, so it does not have to either.', `${t.name} stops, and looks straight at you.`, -1);
  const names = propNames(R.PROPS, game.world);
  for (const p of Object.values(map.props ?? {})) if (!p.open && !p.hidden && clear(cell(p))) add(`thing:${p.id}`, `the ${names[p.kind].toLowerCase()}`, first(near(cell(p))), `Let us look at the ${names[p.kind].toLowerCase()}.`, `Press it on the map to see what is inside. ${look}`, `You are right next to the ${names[p.kind].toLowerCase()}. Something about it looks odd.`);
  terrain.split('').forEach((c, i) => { if (c === 'D' && clear(i)) add(`door:${i}`, 'the shut door', first(near(i).filter((j) => R.inReach(map, at(j), at(i)))), 'Can I open this door?', 'Press Open the door under What next, and then say this. If it is stuck, ask for a roll instead.', 'The door opens with a long creak. Cold air comes through, and it smells of something new.'); });
  const dark = first(far.flatMap((d, i) => (d > 0 && near(i).some((j) => !clear(j)) ? [i] : [])));
  add(`dark:${dark}`, 'further on', dark, STYLES_WALK[game.practice?.styles?.[h.id]] ?? 'Come on, let us see what is further on.', look);
  if (!list.length && map.exit && clear(cell(map.exit))) add('flag', 'the gold flag', first(near(cell(map.exit))), 'Let us go to the gold flag!', 'They are at the goal. If they have done what they came for, press They reached the goal.', 'You made it to the flag.');
  return list.sort((a, b) => a.d - b.d);
}
/** The whole party walks to one of those places. went: which one, or the best. null when there is nowhere new. */
export function outing(game, map, me, chat, went) {
  const all = places(game, map, me, chat), to = went ? all.find((p) => p.went === went) : all[0];
  if (!to) return null;
  const { cols } = map, h = game.heroes[me.heroId], at = (i) => ({ x: i % cols, y: Math.floor(i / cols) }), cell = (c) => c.y * cols + c.x, clear = (i) => !map.fogOn || map.fog[i] === '1', start = cell(me);
  // Everybody comes along, each to a free square of their own close by.
  const back = R.walk(map, at(to.spot)), foes = Object.values(map.tokens).filter((t) => !t.heroId && !R.out(t) && seen(map, t)), full = new Set([to.spot]), acts = to.spot === start ? [] : [['moveToken', { hero: h.id, token: me.id, ...at(to.spot) }]];
  for (const t of Object.values(map.tokens)) if (!t.heroId) for (let y = 0; y < t.size; y++) for (let x = 0; x < t.size; x++) full.add((t.y + y) * cols + t.x + x);
  const crowd = talkers(game, map).filter((t) => t.id !== me.id);
  for (const t of Object.values(map.tokens)) if (t.heroId && t.id !== me.id && !crowd.includes(t)) full.add(cell(t));
  for (const t of crowd) {
    const mine = R.walk(map, t), spot = back[cell(t)] <= 10 && !full.has(cell(t)) ? cell(t) : back.reduce((n, d, i) => (d < (back[n] ?? Infinity) && clear(i) && mine[i] < Infinity && !full.has(i) && foes.every((x) => gap(at(i), x) >= 10) ? i : n), -1);
    full.add(spot < 0 ? cell(t) : spot);
    if (spot >= 0 && spot !== cell(t)) acts.push(['moveToken', { hero: t.heroId, token: t.id, ...at(spot) }]);
  }
  if (to.went.startsWith('door:')) acts.push(['knock', { hero: h.id, cell: Number(to.went.slice(5)) }]);
  return { acts, went: to.went, says: `${h.name}: ${to.says}`, how: to.how, answer: to.answer };
}
const STYLES_WALK = { careful: 'Quietly, everybody. Let us creep a bit further.', reckless: 'I run ahead! Keep up!', distracted: 'Ooh, what is over there?' };
/** What goes in the record of what was said, for words from the Dungeon Master and what a player did next. */
export const heard = (words, idea) => [...(words ? [{ who: 'dm', text: words }] : []), { who: 'player', text: idea.says, ...(idea.went && { went: idea.went }), ...(idea.ask && { asked: true }) }];
const turns = (chat) => (Array.isArray(chat) ? chat : []).filter((c) => c?.who === 'player');
/** True after a line that needed a roll. The next one goes without, so that dice stay special. */
export const rested = (chat) => turns(chat).at(-1)?.asked === true;

/** Something a player might do between fights: explore, or say what comes to mind. how: a hint for answering. ask: a roll that fits. acts: what happens on the map. */
export function playerIdea(game, map, chat = []) {
  const here = talkers(game, map);
  if (!here.length) return { says: 'Put the heroes on this map first.' };
  const me = goes(game, here, chat), h = game.heroes[me.heroId];
  return (!turns(chat).at(-1)?.went && outing(game, map, me, chat)) || line(h, chatter(game, map, h, LINES[game.practice.styles[h.id] ?? 'helpful'], chat));
}
