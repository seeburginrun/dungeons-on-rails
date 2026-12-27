// The pretend players for practice mode. They look at the game and pick what to do next, using only actions a tablet could send.
import * as R from './rules.js';
import { ANSWERS, coach, LINES, RESULTS, TOPICS } from './lessons.js';

export const STYLES = {
  careful: ['Careful', 'Stays back, heals early and checks for traps.'], reckless: ['Reckless', 'Runs in and hits things.'],
  helpful: ['Helpful', 'Looks after the others.'], distracted: ['Easily distracted', 'Wanders off, and asks odd questions.'], me: ['Played by a person', 'You or a tablet plays this one.'],
};
const pick = (list) => list[Math.floor(Math.random() * list.length)];
const seen = (map, t) => !t.hidden && (!map.fogOn || map.fog[t.y * map.cols + t.x] === '1');
/** Feet between two pieces, which may be more than one square wide. A plain square counts as one wide. */
export const gap = (c, t, wide = 1) => 5 * Math.max(t.x - (c.x + wide - 1), c.x - (t.x + t.size - 1), t.y - (c.y + wide - 1), c.y - (t.y + t.size - 1), 0);
const taken = (map, me) => new Set(Object.values(map.tokens).filter((t) => t.id !== me.id).flatMap((t) => Array.from({ length: t.size * t.size }, (_, i) => (t.y + Math.floor(i / t.size)) * map.cols + t.x + (i % t.size))));
/** The squares a piece could stand on this turn, nearest first. The one it is on comes first. */
export function standing(map, me, reach, from) {
  const total = R.walk(map, R.walkStart(map, me, from)), now = R.walk(map, me), busy = taken(map, me);
  const fits = (i) => Array.from({ length: me.size * me.size }, (_, k) => [(i % map.cols) + (k % me.size), Math.floor(i / map.cols) + Math.floor(k / me.size)]).every(([x, y]) => x < map.cols && y < map.rows && !busy.has(y * map.cols + x) && !R.solidAt(map, y * map.cols + x));
  return total.flatMap((d, i) => (d <= reach && (now[i] === 0 || fits(i)) ? [{ x: i % map.cols, y: Math.floor(i / map.cols), far: now[i] }] : [])).sort((a, b) => a.far - b.far);
}
/** What this hero can keep doing all day: weapons and cantrips, each with its range in feet and its usual damage. */
const blows = (h, srd) => R.attacks(h, srd).flatMap((a) => {
  const spell = srd.spells[a.id], d = R.parseDice(a.dice), range = a.spell ? (/touch/i.test(spell.range) ? 5 : Number(/^(\d+) feet/.exec(spell.range)?.[1] ?? 0)) : srd.weapons[a.id]?.ranged ? 80 : 5;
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

  const e = game.encounter, map = e && game.maps[e.mapId], me = map?.tokens[e.turn];
  if (!me?.heroId || !auto(me.heroId)) return null;
  const h = game.heroes[me.heroId], hero = h.id, style = styles[hero] ?? 'helpful', done = (says) => ({ act: ['endTurn', { hero }], says });
  if (h.hp <= 0) return done('I am down! Can anyone help me?');
  if (last?.kind === 'attack' && last.who.heroId === hero && last.outcome !== 'miss' && !last.damageDone) return { act: ['damage', { hero, roll: last.id }] };

  // One walk a turn. Without this, two good squares could keep them going back and forth for ever.
  const walked = e.from && (e.from.x !== me.x || e.from.y !== me.y), spots = walked ? [{ x: me.x, y: me.y }] : standing(map, me, R.reachNow(h, srd, e.did), e.from), step = (c, says) => ({ act: ['moveToken', { hero, token: me.id, x: c.x, y: c.y }], says }), here = (c) => c.x === me.x && c.y === me.y;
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
  const foes = Object.values(map.tokens).filter((t) => !t.heroId && t.hp > 0 && seen(map, t)).sort((a, b) => gap(me, a) - gap(me, b));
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
const line = (h, [text, how, roll]) => ({ says: `${h.name}: ${text}`, how, answer: ANSWERS[text], ask: roll && { ...roll, heroIds: [h.id], who: h.name } });
/** What a player says back to the Dungeon Master, without any AI: they pick up on a word they know, or say something in their own style. */
export function reply(game, map, said, ready) {
  const here = talkers(game, map);
  if (!here.length) return { says: 'Put the heroes on this map first.' };
  const h = game.heroes[pick(here).heroId], known = TOPICS.filter(([word]) => word.test(said)), out = line(h, pick(known.length ? pick(known)[1] : LINES[game.practice.styles[h.id] ?? 'helpful']));
  return { ...out, how: ready ? out.how : `${coach(said)} ${out.how}` };
}
/** Words for the Dungeon Master to say next: the scene first, then an answer to the last player. last is what that player said, and since is the newest roll at the time. */
export function suggest(game, map, last) {
  if (last?.map !== map.id) return `${map.scene?.read ?? `You have come to ${map.name}. It is quiet, and you can smell smoke.`} What do you do?`;
  if (!last.ask) return last.answer || 'You look around. It is dusty, and you can hear something dripping close by. What do you do?';
  const { heroIds: [id], who, key, label } = last.ask, roll = game.rolls.slice(game.rolls.findIndex((r) => r.id === last.since) + 1).find((r) => r.kind === 'check' && r.who.heroId === id && r.outcome);
  return roll ? (RESULTS[key] ?? RESULTS.other)[roll.outcome === 'success' ? 0 : 1].replaceAll('NAME', () => who) : `Good idea, ${who}. Can you roll for it? ${label}, please.`;
}
/** Something a player might do between fights: explore, ask about a door, or say what comes to mind. how: a hint for answering. ask: a roll that fits. */
export function playerIdea(game, map) {
  const here = talkers(game, map);
  if (!here.length) return { says: 'Put the heroes on this map first.' };
  const me = pick(here), h = game.heroes[me.heroId], style = game.practice.styles[h.id] ?? 'helpful', { cols, rows } = map, say = (text) => `${h.name}: ${text}`, talk = (l) => line(h, l);
  const clear = (i) => !map.fogOn || map.fog[i] === '1', far = R.walk(map, me), at = (i) => ({ x: i % cols, y: Math.floor(i / cols) });
  const next = (i) => { const c = at(i), out = []; for (let y = Math.max(0, c.y - 1); y <= Math.min(rows - 1, c.y + 1); y++) for (let x = Math.max(0, c.x - 1); x <= Math.min(cols - 1, c.x + 1); x++) out.push(y * cols + x); return out; };
  if (map.id === game.activeMap && Math.random() < 0.6) {
    const edge = (i) => next(i).some((j) => !clear(j)), door = (i) => next(i).some((j) => clear(j) && map.terrain[j] === 'D');
    if (door(me.y * cols + me.x)) return talk(LINES.door[0]);
    const goals = far.flatMap((d, i) => (d > 0 && d < Infinity && clear(i) && (edge(i) || door(i)) ? [i] : [])).sort((a, b) => far[a] - far[b]);
    if (goals.length) {
      const back = R.walk(map, at(goals[0])), busy = taken(map, me), i = far.reduce((n, d, j) => (d <= 30 && !busy.has(j) && back[j] < back[n] ? j : n), me.y * cols + me.x), c = at(i);
      if (c.x !== me.x || c.y !== me.y) return { act: ['moveToken', { hero: h.id, token: me.id, ...c }], says: say(style === 'reckless' ? 'I run ahead!' : 'I want to see what is over here.'), how: 'Say what they find in one or two sentences: something to see, something to hear, and something to touch. Then ask what they do.' };
    }
  }
  return talk(pick(LINES[style]));
}
