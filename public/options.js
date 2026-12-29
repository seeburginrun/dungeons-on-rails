// Whose go it is, and two or three things that hero could do right now. Every screen shows the same ideas, and they are only ever ideas.
import * as R from './rules.js';
import { blows, gap, places, seen, standing } from './practice.js';

const pieces = (map) => Object.values(map?.tokens ?? {}).filter((t) => t.heroId);
/** Whose go it is when nobody is fighting: the hero the Dungeon Master asked, or the first who can answer. */
export function goNow(game, map) {
  if (!map || game.encounter) return null;
  const up = pieces(map).filter((t) => game.heroes[t.heroId]?.hp > 0);
  return up.find((t) => t.heroId === game.spot) ?? up[0] ?? null;
}
/** The hero to ask after this one, so that nobody is left out. null when there is nobody else. */
export function goNext(game, map) {
  const now = goNow(game, map), up = pieces(map).filter((t) => game.heroes[t.heroId]?.hp > 0), next = up[(up.indexOf(now) + 1) % up.length];
  return next && next !== now ? next : null;
}
/** Who plays after this one in a fight, out of the pieces on this screen. */
export function upNext(e, map, down = () => false) {
  const order = e?.turn ? e.order.map((o) => map.tokens[o.tokenId]).filter(Boolean) : [], at = order.findIndex((t) => t.id === e.turn);
  return at < 0 ? null : [...order.slice(at + 1), ...order.slice(0, at)].find((t) => !down(t)) ?? null;
}

// What a skill is good for right now. met: there is a creature in sight. dark: there is somewhere they have not seen. hurt: somebody is.
const SKILLS = [
  ['animal-handling', 'met', 'Make friends with NAME'], ['persuasion', 'met', 'Ask NAME what it wants'], ['insight', 'met', 'Work out what NAME is feeling'], ['performance', 'met', 'Do something funny for NAME'], ['deception', 'met', 'Trick NAME'], ['intimidation', 'met', 'Look big and scary at NAME'],
  ['medicine', 'hurt', 'Check that everyone is well'], ['stealth', 'dark', 'Sneak ahead'], ['investigation', null, 'Look for clues'], ['survival', null, 'Look for tracks'], ['arcana', null, 'Check for magic'], ['history', null, 'Try to remember a story about this place'], ['perception', null, 'Stop and listen'],
];
const PLACES = { who: (n) => `Walk up to ${n} and talk`, thing: (n) => `Look at ${n}`, door: () => 'Open the shut door', dark: () => 'See what is further on', flag: () => 'Go to the gold flag' };
const HERE = { who: (n) => `Talk to ${n}`, thing: (n) => `Search ${n}`, door: () => 'Ask to open the door', dark: () => 'Look around the corner', flag: () => 'Look around the gold flag' };

/** Every skill idea that fits right now, this hero's own skills first. For the box where players write their own. */
export const tries = (h, foe) => SKILLS.filter(([, when]) => (when === 'met' ? !!foe : when !== 'hurt')).sort((a, b) => h.skills.includes(b[0]) - h.skills.includes(a[0])).slice(0, 5).map(([key, , says]) => ({ text: says.replace('NAME', () => foe?.name), key: `skill:${key}` }));
/** Up to three ideas for this hero, for the map as this screen knows it. act, roll, what and thing are how a player's screen does it. Without them it is something to say out loud. pic: who or what it is about, as a hero, a piece or the name of an icon. about: the same words as a plan, and the one they planned while they waited comes first. */
export function options(game, map, me, srd, plan) {
  const h = game.heroes[me?.heroId];
  if (!h || h.hp <= 0) return [];
  const e = game.encounter, hero = h.id, move = (c) => (game.kidsMove ? { act: ['moveToken', { hero, token: me.id, x: c.x, y: c.y }] } : {});
  // Players are told how a monster looks, not its HP.
  const known = { ...map, exit: map.exit ?? game.story?.exit, tokens: Object.fromEntries(Object.values(map.tokens).map((t) => [t.id, t.heroId ? t : { ...t, hp: R.out(t) ? 0 : t.hp ?? 1 }])) };
  if (!e) {
    const out = [], kinds = new Set();
    for (const p of places({ ...game, activeMap: map.id, kidsMove: true }, known, me, [])) {
      const kind = p.went.split(':')[0], there = p.d === 0 || p.at === 0;
      if (kinds.has(kind) || out.length === 2) continue;
      kinds.add(kind);
      out.push({ text: (there ? HERE : PLACES)[kind](p.name), pic: { who: known.tokens[p.went.split(':')[1]], thing: 'eye', door: 'door', flag: 'flag' }[kind] ?? 'walk', ...(!there ? move({ x: p.spot % map.cols, y: Math.floor(p.spot / map.cols) }) : kind === 'door' ? { act: ['knock', { hero, cell: Number(p.went.slice(5)) }] } : kind === 'thing' ? { thing: p.went.slice(6) } : {}) });
    }
    const foe = Object.values(known.tokens).filter((t) => !t.heroId && t.hp > 0 && seen(map, t)).sort((a, b) => gap(me, a) - gap(me, b))[0], now = { met: !!foe, dark: kinds.has('dark') || kinds.has('door'), hurt: pieces(map).some((t) => game.heroes[t.heroId]?.hp <= R.maxHp(game.heroes[t.heroId], srd) / 2) };
    const [key, when, says] = SKILLS.find(([k, when]) => (when === null || now[when]) && (h.skills.includes(k) || k === 'perception'));
    return [...out, { text: says.replace('NAME', () => foe?.name), pic: when === 'met' ? foe : 'spark', key: `skill:${key}` }];
  }
  if (e.turn !== me.id || e.won || (game.maps && R.fightWon(game))) return [];
  const out = [], reach = R.reachNow(h, srd, e), left = R.turnLeft(e, map, me, reach, R.heroHits(h, srd)), chosen = (t) => plan === `foe:${t.id}`, foes = Object.values(known.tokens).filter((t) => !t.heroId && t.hp > 0 && seen(map, t)).sort((a, b) => chosen(b) - chosen(a) || gap(me, a) - gap(me, b));
  const able = (a, c, t) => gap(c, t) <= a.range && (a.range <= 5 || R.sees(map, c, t)), spots = left.steps ? standing(map, me, reach, e.from) : [];
  const heals = R.heals(h, srd).filter((x) => !x.slow && x.slots?.length !== 0 && x.left !== 0 && !(e.did && x.action)), kind = heals.find((x) => !x.self);
  // A friend who is down comes before anything else.
  const asleep = kind && pieces(map).filter((t) => t.id !== me.id && game.heroes[t.heroId]?.hp <= 0).sort((a, b) => gap(me, a) - gap(me, b))[0];
  if (asleep) {
    const { id, name } = game.heroes[asleep.heroId], near = (c) => (/word/.test(kind.id) ? gap(c, asleep) <= 60 && R.sees(map, c, asleep) : gap(c, asleep) <= 5), c = !near(me) && spots.find(near);
    if (near(me)) out.push({ text: `Wake ${name} up with ${kind.name}`, pic: game.heroes[id], about: `friend:${id}`, roll: { heal: kind, who: id } });
    else if (c) out.push({ text: `Go to ${name}, to wake them up`, pic: 'walk', about: `friend:${id}`, ...move(c) });
  }
  const first = out.length;
  if (left.hits) {
    const mine = blows(h, srd), now = foes.flatMap((t) => mine.filter((a) => able(a, me, t)).slice(0, 1).map((a) => ({ text: `Use ${a.name} on ${t.name}`, pic: t, about: `foe:${t.id}`, roll: { attack: R.ranked(h, srd).find((x) => x.id === a.id), aim: t.id } })))[0];
    if (now) out.push(now);
    else for (const t of foes) for (const a of mine) { const c = out.length === first && spots.find((x) => able(a, x, t)); if (c) out.push({ text: `Walk towards ${t.name}, then use ${a.name}`, pic: 'walk', about: `foe:${t.id}`, ...move(c) }); }
  }
  // A shut door between them and everybody else.
  const walked = R.walk(map, me), cell = (c) => c.y * map.cols + c.x, spot = (i) => ({ x: i % map.cols, y: Math.floor(i / map.cols) });
  if (out.length === first && !foes.some((t) => walked[cell(t)] < Infinity)) {
    const doors = [...map.terrain].flatMap((g, i) => (g === 'D' && (!map.fogOn || map.fog[i] === '1') ? [spot(i)] : [])), here = doors.find((d) => R.inReach(map, me, d)), to = !here && spots.find((c) => doors.some((d) => R.inReach(map, c, d)));
    if (here) out.push({ text: 'Open the door', pic: 'door', act: ['knock', { hero, cell: cell(here) }] });
    else if (to) out.push({ text: 'Walk to the shut door', pic: 'walk', ...move(to) });
  }
  if (out.length === first && foes.length && spots.length) { const way = R.walk(map, foes[0]), far = (c) => way[c.y * map.cols + c.x], best = spots.reduce((a, b) => (far(b) < far(a) ? b : a)); if (far(best) < far(me)) out.push({ text: `Get closer to ${foes[0].name}`, pic: 'walk', about: `foe:${foes[0].id}`, ...move(best) }); }
  if (!foes.length && spots.length > 1) {
    // Towards the nearest square that touches the fog.
    const { cols } = map, walked = R.walk(map, me), dark = (i) => map.fogOn && map.fog[i] === '1' && [-1, 1, -cols, cols].some((d) => map.fog[i + d] === '0' && (Math.abs(d) > 1 || Math.floor((i + d) / cols) === Math.floor(i / cols))), to = walked.reduce((n, d, i) => (d < (walked[n] ?? Infinity) && dark(i) ? i : n), -1);
    const way = to >= 0 && R.walk(map, { x: to % cols, y: Math.floor(to / cols) }), best = way && spots.reduce((a, b) => (way[b.y * cols + b.x] < way[a.y * cols + a.x] ? b : a));
    if (best && (best.x !== me.x || best.y !== me.y)) out.push({ text: 'Walk on, and find out where they are', pic: 'walk', ...move(best) });
  }
  const hurt = (x) => x.hp <= R.maxHp(x, srd) / 2, friends = pieces(map).filter((t) => t.id !== me.id).map((t) => game.heroes[t.heroId]).filter(Boolean);
  const pal = friends.find((x) => x.hp > 0 && plan === `friend:${x.id}`) ?? friends.find((x) => x.hp > 0), friend = !asleep && kind && friends.filter((x) => x.hp > 0 && hurt(x)).sort((a, b) => a.hp - b.hp)[0], own = hurt(h) && heals[0];
  if (friend) out.push({ text: `Heal ${friend.name} with ${kind.name}`, pic: friend, about: `friend:${friend.id}`, roll: { heal: kind, who: friend.id } });
  else if (own) out.push({ text: `Get HP back with ${own.name}`, pic: 'heart', roll: { heal: own } });
  if (!e.did) out.push(plan === 'safe' || !pal || (hurt(h) && plan !== `friend:${pal.id}`) ? { text: 'Dodge, so that you are harder to hit', pic: 'shield', about: 'safe', what: 'dodge' } : { text: `Help ${pal.name} with what they do next`, pic: pal, about: `friend:${pal.id}`, what: 'help' });
  if (!left.hits) out.push({ text: 'Finish your turn', pic: 'flag', act: ['endTurn', { hero }] });
  return (plan ? out.sort((a, b) => (b.about === plan) - (a.about === plan)) : out).slice(0, 3);
}

/** Up to three plans for a hero who is waiting for their turn. key fits the about of an idea. */
export function plans(game, me) {
  const all = Object.values(game.map.tokens), foes = all.filter((t) => !t.heroId && !R.out(t)).sort((a, b) => gap(me, a) - gap(me, b)), low = (t) => { const h = game.heroes[t.heroId]; return h.hp <= 0 ? -1 : h.hp; };
  const pal = all.filter((t) => t.heroId && t.heroId !== me.heroId && game.heroes[t.heroId]).sort((a, b) => low(a) - low(b))[0], h = game.heroes[pal?.heroId];
  return [...foes.slice(0, pal ? 1 : 2).map((t) => ({ key: `foe:${t.id}`, text: `Go for ${t.name}`, pic: t })), ...(h ? [{ key: `friend:${h.id}`, text: `Help ${h.name}`, pic: h }] : []), { key: 'safe', text: 'Stay safe', pic: 'shield' }];
}
const WORDS = ['Well spotted!', 'Yes!', 'Sharp eyes!'];
export const goodWord = (game) => WORDS[game.encounter.round % WORDS.length];
/** One thing to work out by looking at the screen, a different kind each turn: { ask, choices, right, why }. Null when there is nothing to ask. */
export function spotting(game, me) {
  const e = game.encounter, all = Object.values(game.map.tokens), foes = all.filter((t) => !t.heroId && !R.out(t)), bad = { 'Badly hurt': 2, Hurt: 1 }, nameOf = (t) => game.heroes[t.heroId]?.name ?? t.name;
  const worst = [...foes].sort((a, b) => (bad[b.status] ?? 0) - (bad[a.status] ?? 0)), up = upNext(e, game.map, (t) => (t.heroId ? game.heroes[t.heroId].hp <= 0 : R.out(t))), others = e.order.map((o) => game.map.tokens[o.tokenId]).filter((t) => t && t.id !== up?.id && t.id !== e.turn), names = (l) => l.map(nameOf).sort();
  const list = [
    foes.length > 0 && { ask: 'How many monsters can you see that still fight?', choices: [Math.max(0, foes.length - 1), foes.length, foes.length + 1].map(String), right: String(foes.length), why: 'Tell the others, so nobody gets a surprise.' },
    (bad[worst[0]?.status] ?? 0) > (bad[worst[1]?.status] ?? 0) && worst.length > 1 && { ask: 'Which monster looks the most hurt?', choices: names(worst.slice(0, 3)), right: worst[0].name, why: 'One less monster means fewer bites. Tell the others.' },
    up && up.id !== me.id && others.length > 0 && { ask: 'Who plays next?', choices: names([up, ...others.slice(0, 2)]), right: nameOf(up), why: 'The faces at the top of the map show the order.' },
  ].filter(Boolean);
  return list[(e.round + e.order.findIndex((o) => o.tokenId === e.turn)) % list.length] ?? null;
}
