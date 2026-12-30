// "What next?" for the Game Master: reads the table and suggests the next step. Pure functions.
import { ABILITIES, ACTIONS, deathDone, dodged, doorsBetween, easyFor, feet, guest, heals, maxHp, JOBS, monsterHits, monsterSpeed, nightEyes, out, parseDice, partyOn, progress, replyTo, PROPS, sees, softBy, storyWords, tooDark, tooMany, walk, wave } from './rules.js';
import { propNames } from './worlds.js';
import { goNow, upNext } from './options.js';
import { gap, standing } from './practice.js';
import { breathsOf, caughtIn, coversFrom } from './spells.js';
import { recapDue } from './journal.js';

const IDEAS = {
  explore: ['Ask each player: what does your hero notice first?', 'Describe a smell. It makes a place feel real.', 'Something makes a noise behind them. Ask who looks.', 'Let them find something small and odd, like a button or half a letter.', 'Ask what the heroes are chatting about as they walk.', 'If they are stuck, a friendly animal can show the way.', 'If someone has been quiet, have a stranger talk to that hero.', 'Say yes to a silly plan. Ask for a roll and see what happens.'],
  fight: ['Ask the player who lands the last hit to describe it.', 'A monster slips, drops something or shouts for its mum.', 'Point out something in the room they could use: a rope, a barrel, a bridge.', 'If the heroes are struggling, a monster gets scared and runs.', 'If it is too easy, a noise outside means more are coming.', 'Let the monsters talk. They can give up or ask for a deal.'],
  after: ['Ask each player for the best moment so far.', 'Let everyone search. Gold, a snack and one strange thing.', 'Ask how their hero celebrates.', 'Someone they helped comes back to say thank you.'],
};
/** Things to say when the story slows down. The scene's own ideas come first. */
export const ideasFor = (game, map) => {
  const foes = Object.values(map?.tokens ?? {}).filter((t) => !t.heroId && !guest(t));
  return [...(map?.scene?.ideas ?? []), ...(game.encounter ? IDEAS.fight : foes.length && foes.every(out) ? IDEAS.after : IDEAS.explore), ...Object.values(game.heroes).flatMap((h) => [h.loves && `${h.name} loves this: ${h.loves.toLowerCase()}. Put some in the next room.`, h.fears && `${h.name} is scared of this: ${h.fears.toLowerCase()}. Hint at it, and let them be brave.`]).filter(Boolean)];
};

const list = (names) => (names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`);

/**
 * What a monster can do on its turn: hit someone, get to someone, or finish. facts is its page in the monster list, when it has one.
 * This is advice. The Game Master may do something else.
 */
function monsterTurn(game, map, me, facts) {
  const e = game.encounter, last = game.rolls.at(-1), next = { button: 'Next turn', do: ['endTurn', {}] }, note = (n) => facts?.notes.find((x) => x.name === n)?.text ?? '', name = (t) => game.heroes[t.heroId].name;
  const blows = me.attacks.map((a, index) => { const far = /range (\d+)/.exec(note(a.name)), d = parseDice(a.dice); return { a, index, range: Number((far ?? /reach (\d+)/.exec(note(a.name)))?.[1] ?? 5), harm: d.dice.reduce((n, [c, sides]) => n + (c * (sides + 1)) / 2, d.bonus) }; }).sort((x, y) => y.harm - x.harm);
  if (e.did === 'attack' && last?.kind === 'attack' && last.who.tokenId === me.id && last.outcome !== 'miss' && !last.damageDone) return [{ learn: 'damage', title: `${me.name} hit${last.target ? ` ${last.target.name}` : ''}!`, button: 'Roll the damage', go: { damage: last } }, { title: 'Leave it', ...next }];
  const heroes = Object.values(map.tokens).filter((t) => t.heroId && game.heroes[t.heroId].hp > 0).sort((a, b) => gap(me, a, me.size) - gap(me, b, me.size));
  const can = (b, c, t) => gap(c, t, me.size) <= b.range && (b.range <= 5 || sees(map, c, t));
  const find = (c) => { for (const t of heroes) for (const b of blows) if (can(b, c, t)) return { b, t }; }, now = find(me), hit = now && { learn: 'attack', title: `${me.name} can attack ${name(now.t)}`, button: `${now.b.a.name}: attack ${name(now.t)}`, do: ['strike', { token: me.id, attack: now.b.index, target: now.t.id }] }, own = hit && { title: 'Roll it yourself', button: 'Roll it with my own dice', go: { attack: { token: me, index: now.b.index, aim: now.t.id } } };
  // What the attack they just pressed did.
  const did = last?.who.tokenId === me.id && (last.kind === 'damage' && last.applied.length ? last.caught ? `${me.name} used ${last.label}` : `${me.name} hit ${last.target?.name ?? 'somebody'} for ${last.took ?? last.total}` : last.kind === 'attack' && last.outcome === 'miss' ? `${me.name} missed ${last.target?.name ?? ''}`.trim() : null), after = (words) => (did ? `${did}. ${words}` : words);
  const left = monsterHits(facts) - (e.hits ?? 1);
  if (e.did === 'attack' && left > 0 && hit && !last?.spared) return [{ ...hit, title: after(`${did ? 'It' : me.name} has ${left} more ${left === 1 ? 'attack' : 'attacks'}`), text: note('Multiattack') }, own, { title: 'Leave it', ...next }];
  if (e.did === 'attack') { const more = left > 0 && note('Multiattack'); return [{ learn: last?.spared ? 'gentle' : 'end_monster', title: last?.spared ? `${last.spared} is on their last 1 HP` : did || `${me.name} has attacked`, ...(last?.spared ? { text: 'The gentle start stopped them falling in round one.' } : more && { text: more }), ...next }, ...(more && hit ? [{ ...hit, button: `Attack again: ${now.b.a.name}` }] : [])]; }
  // Its breath, when that can catch somebody from here. Two or more is worth it.
  const breath = breathsOf(facts).filter((b) => b.shape !== 'Sphere' && !b.dying && !me.spent?.includes(b.name)).flatMap((b) => heroes.map((t) => { const at = { x: t.x + 0.5, y: t.y + 0.5 }, inIt = caughtIn(map, coversFrom(map, b, me, at), (x) => (x.heroId ? game.heroes[x.heroId].hp <= 0 : out(x))), good = inIt.filter((x) => x.heroId); return { b, at, good, worth: good.length - inIt.filter((x) => !x.heroId && !x.friend).length }; })).filter((x) => x.good.length && x.worth > 0).sort((x, y) => y.worth - x.worth)[0];
  if (breath) {
    const it = { learn: 'breath', title: `${me.name} can use ${breath.b.name} on ${list(breath.good.map(name))}`, text: `${breath.b.dice} damage to each${breath.b.half ? ', or half if they get out of the way' : ''}. Tell them what they see first: smoke, a glow, a deep breath.`, button: `${breath.b.name}: catch ${list(breath.good.map(name))}`, do: ['breathe', { token: me.id, breath: breath.b.name, at: breath.at }] }, leave = { title: 'Leave it', ...next };
    return breath.good.length > 1 || !hit ? [it, ...(hit ? [hit] : []), leave] : [{ ...hit, say: `${me.name} goes for ${name(now.t)}!` }, it, own, leave];
  }
  if (hit) return [{ ...hit, say: `${me.name} goes for ${name(now.t)}!` }, own, { title: 'Leave it', ...next }];
  if (!blows.length) return [{ learn: 'cannot', title: `${me.name} is up`, text: 'It has no plain attack. Select it to read what it can do, then press Next turn.', button: `Select ${me.name}`, go: { pick: me.id } }, { title: 'Finished', ...next }];
  const speed = monsterSpeed(me, facts), spots = standing(map, me, speed, e.from, easyFor(facts)), go = (c) => ({ do: ['moveToken', { token: me.id, x: c.x, y: c.y }] });
  for (const c of spots) { const f = find(c); if (f) return [{ learn: 'move', title: `${me.name} can get to ${name(f.t)}`, text: `Move it first. Then it can attack with ${f.b.a.name}.`, button: `Move it towards ${name(f.t)}`, ...go(c) }, { title: 'Leave it', ...next }]; }
  const ways = heroes.map((t) => walk(map, t, easyFor(facts))), far = (c) => Math.min(...ways.map((d) => d[c.y * map.cols + c.x])), best = spots.reduce((a, b) => (far(b) < far(a) ? b : a), me);
  if (far(best) < far(me)) return [{ learn: 'move', title: `${me.name} is too far to attack`, text: 'It can get closer this turn.', button: 'Move it closer', ...go(best) }, { title: 'Leave it', ...next }];
  if (e.from && (e.from.x !== me.x || e.from.y !== me.y)) return [{ learn: 'end_monster', title: `${me.name} has moved as far as it can`, ...next }];
  return [{ learn: 'cannot', title: `${me.name} cannot reach anyone`, text: 'It could hide, shout for help or guard its spot.', ...next }];
}

const MONSTER_DOES = { attack: 'Somebody is close enough to hit, and an attack is the clearest thing a monster can do.', breath: 'It can catch somebody from here, and it may not get a better chance.', move: 'Nobody is in reach yet, so it uses its steps first.', cannot: 'It cannot reach anybody, so it does something else.' };
/**
 * A choice for the Game Master to make before they see what DoR would do: { key, title, ask, picks: [[id, words]], best, why }.
 * Null when there is nothing to judge. key stays the same for as long as it is the same choice.
 */
export function decideFirst(game, map, main) {
  const e = game.encounter, me = e && game.maps[e.mapId]?.tokens[e.turn];
  if (me && !me.heroId && !e.did && MONSTER_DOES[main.learn]) return { key: `turn:${me.id}:${e.round}`, title: `It is ${me.name}'s turn`, ask: `Look at the map. What does ${me.name} do?`, picks: [['attack', 'Attack somebody'], ['move', 'Get closer to somebody'], ['breath', 'Use a special power'], ['cannot', 'Hide, shout, run or guard']], best: main.learn, why: MONSTER_DOES[main.learn] };
  if (main.learn === 'try') return { key: `try:${main.do[1].try}`, title: main.title, ask: 'What do you say?', picks: [['roll', 'Roll for it'], ['yes', 'Yes, it works'], ['but', 'Yes, but something else happens too'], ['no', 'That cannot work here']], best: 'roll', why: main.text };
  if (main.learn === 'trouble') return { key: `met:${map.id}`, title: 'They have met', ask: `${main.text.split('. ')[0]}. What happens first?`, picks: [['wait', 'Say what they are doing, and wait'], ['fight', 'They attack at once'], ['run', 'They run off']], best: 'wait', why: 'Then the players choose: talk, sneak past or fight.' };
  return null;
}

// Which skill fits an idea in the player's own words. The first match wins.
const FITS = [[/sneak|hide|creep|quiet/i, 'stealth'], [/trick|lie|pretend|fool|disguise/i, 'deception'], [/scare|shout|roar|growl|frighten/i, 'intimidation'], [/sing|dance|joke|funny|play|music/i, 'performance'], [/pet|feed|calm|cheese|animal/i, 'animal-handling'], [/friend|talk|ask|say|tell|give|offer|please|sorry/i, 'persuasion'], [/climb|jump|push|pull|lift|break|swim|kick|throw|smash/i, 'athletics'], [/balance|swing|flip|tumble|slide|dodge/i, 'acrobatics'], [/steal|pocket|lock|untie|trap/i, 'sleight-of-hand'], [/magic|spell|rune/i, 'arcana'], [/heal|bandage|medicine/i, 'medicine'], [/track|follow|forage/i, 'survival'], [/listen|hear|smell|watch|spot/i, 'perception'], [/look|search|find|check|open/i, 'investigation']];
const KIND = ['animal-handling', 'persuasion', 'performance'];
/** What the Game Master can say to a player's own idea: roll for it, yes, or yes but. */
function trySteps(game, map, t, srd) {
  const who = game.heroes[t.hero].name, me = Object.values(map.tokens).find((x) => x.heroId === t.hero), foes = Object.values(map.tokens).filter((x) => !x.heroId && !x.hidden && !out(x) && isClear(map, x.x, x.y)).sort((a, b) => (me ? gap(me, a) - gap(me, b) : 0));
  const skill = t.key?.replace('skill:', '') ?? FITS.find(([re]) => re.test(t.text))?.[1] ?? 'investigation', named = foes.find((x) => t.text.includes(x.name)) ?? foes[0], friend = KIND.includes(skill) && named ? { friend: [named.id] } : {};
  const roll = { heroIds: [t.hero], key: `skill:${skill}`, dc: 10, label: t.text, try: t.id, success: 'It works! What does it look like?', fail: 'Not this time. Something else happens instead.', ...friend }, does = srd?.skills[skill]?.name ?? skill;
  return [{ learn: 'try', title: `${who} wants to try: ${t.text}`, text: `Easy, or just fun? Say yes. Could it go wrong in an interesting way? Ask for a roll.${friend.friend ? ` If it works, ${named.name} becomes a friend.` : ''}`, button: `Roll for it: ${does}`, do: ['askRoll', roll], more: 4 },
    { title: 'Yes', button: 'Yes, it works', do: ['answerTry', { id: t.id, how: 'yes', ...friend }] },
    { title: 'Yes, but', button: 'Yes, but something else happens too', do: ['answerTry', { id: t.id, how: 'but' }] },
    { title: 'Advantage', button: 'Clever plan, or a friend helps: roll two dice, keep the best', do: ['askRoll', { ...roll, adv: 'advantage' }] },
    { title: 'No', button: 'That cannot work here', do: ['answerTry', { id: t.id, how: 'no' }] }];
}

const isClear = (map, x, y) => !tooDark(map, { x, y }) && (!map.fogOn || map.fog[y * map.cols + x] === '1');
/** The shut door a hero can reach with the fewest steps, and which way it is from them. */
function nextDoor(game, map) {
  let best = null;
  for (const t of Object.values(map.tokens)) {
    if (!t.heroId || game.heroes[t.heroId].hp <= 0) continue;
    const far = walk(map, t);
    [...map.terrain].forEach((c, cell) => {
      if (c !== 'D') return;
      const x = cell % map.cols, y = Math.floor(cell / map.cols), beside = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([i, j]) => x + i >= 0 && x + i < map.cols && y + j >= 0 && y + j < map.rows), feet = Math.min(...beside.map(([i, j]) => far[(y + j) * map.cols + x + i]));
      if (feet < (best?.feet ?? Infinity)) best = { cell, feet, side: Math.abs(x - t.x) > Math.abs(y - t.y) ? (x > t.x ? 'east' : 'west') : y > t.y ? 'south' : 'north' };
    });
  }
  return best;
}

/** Every hero is down. The first time they can try again. After that, the story moves on. */
function lostSteps(map, title) {
  const go = (how) => ({ do: ['lostFight', { how }] }), again = { button: 'They wake up, and try again', ...go('again') }, rescue = { button: 'A friend rescues them, and the story goes on', ...go('rescue') }, prison = { button: 'They wake up as prisoners, and get away', ...go('prison') };
  return [{ learn: 'all_down', title, text: `This does not have to be the end. Everyone wakes up with all their HP. ${map.lost ? 'They have tried this fight before, so let the story move on.' : 'If they try again, the monsters are weaker.'} If a friend rescues them or they get away, the monsters are gone.`, say: 'Everything goes dark. Then, slowly, you hear a voice.', ...(map.lost ? rescue : again), more: 3 }, ...(map.lost ? [prison, again] : [rescue, prison]).map((x) => ({ title: 'Another way', ...x }))];
}

/**
 * The steps that make sense now, best first. Each has a title, and may have:
 * learn (which lesson explains it),
 * skip (what to remember when they press Skip),
 * text (advice), say (words to read out), button with do: [action, data], or go: { tab | dialog | pick | map }.
 */
export function nextSteps(game, map, book, srd) {
  const heroes = Object.values(game.heroes), e = game.encounter, name = (t) => game.heroes[t.heroId]?.name ?? t.name, steps = [];
  if (game.away) return [{ title: 'The screens are down', text: 'You are playing on paper. Turn the screens over again when the scene is done.', button: 'Screens up again', do: ['screensUp', {}] }];
  if (!heroes.length) return [{ learn: 'start', title: 'Get your heroes', text: 'Point each tablet or phone’s camera at the code in the Party tab, and pick a hero there.', button: 'Show me the address', go: { tab: 'party' } }, ...(game.practice ? [] : [{ title: 'Try it alone first', button: 'Practise with pretend players', go: { dialog: 'practice' } }])];
  if (!map) return [{ learn: 'adventure', title: 'Pick an adventure', text: 'The story, maps and monsters come ready to play.', button: 'Pick an adventure', go: { dialog: 'adventures' } }];

  const last = game.rolls.at(-1), waiting = game.requests.map((q) => [q, q.heroIds.filter((h) => !q.results[h])]);
  const place = Object.values(game.maps).find((m) => m.tokens[last?.target?.tokenId]);
  // Rolls still being made for the same question keep the answer back.
  const asking = new Set(game.requests.flatMap((q) => Object.values(q.results))), held = game.rolls.filter((r) => r.held && !asking.has(r.id));
  // When one hero makes it and another does not, the party makes it. Only a saving throw is each for themselves.
  const told = (list_) => {
    const won = list_.filter((r) => r.outcome === 'success'), lost = list_.filter((r) => r.outcome !== 'success'), names = (l) => list(l.map((r) => r.who.name));
    if (list_[0].each) return { say: [won, lost].filter((l) => l[0]?.text).map((l) => `${names(l)}: ${l[0].text}`).join(' ') };
    return { say: (won[0] ?? lost[0]).text, ...(won.length && lost.length && { how: `${names(won)} did it, so it works for everyone. ${names(lost)} had bad luck on the way: say something funny that happened.` }) };
  };
  const answers = [...new Set(held.map((r) => r.label))].map((l) => told(held.filter((r) => r.label === l)));
  if (held.length) steps.push({ learn: 'tell', title: held.map((r) => `${r.who.name}: ${r.total}, ${r.outcome === 'success' ? 'it works' : 'it does not work'}`).join('. '), text: `${[...new Set(held.map((r) => r.label))].join(', ')}. They are looking at you. ${answers.map((a) => a.how).filter(Boolean).concat('Say what happens, then press the button.').join(' ')}`, say: answers.map((a) => a.say).filter(Boolean).join(' ') || (held.some((r) => r.outcome === 'success') ? 'It works! You see a way forward.' : 'It does not go to plan. What do you do now?'), button: 'I have told them', do: ['tell', {}] });
  if (last?.kind === 'damage' && !last.applied.length && place) steps.push({ learn: last.save ? 'half' : 'damage', title: last.save ? `Can ${last.target.name} dodge ${last.total} damage?` : `${last.target.name} was hit for ${last.total}`, ...(last.save ? { text: `${last.target.name} rolls to dodge: ${last.saveDc} or more on a ${ABILITIES[last.save]} save. If it works, this does ${last.half ? 'half' : 'nothing'}. Rolling a real d20? Press what happened.`, button: 'Roll its dodge for me' } : { button: `Take ${last.total} off ${last.target.name}` }), do: ['applyDamage', { roll: last.id, target: last.target.tokenId, ...(last.save && { dodge: true }) }] }, ...(last.save ? [[`It was hit: ${last.total}`, {}], [last.half ? 'It dodged: half' : 'It dodged: no damage', { [last.half ? 'half' : 'none']: true }]].map(([button, how]) => ({ title: button, button, do: ['applyDamage', { roll: last.id, target: last.target.tokenId, ...how }] })) : []));
  const left = last?.kind === 'damage' && last.caught?.filter((k) => !last.applied.includes(k)).map((k) => Object.values(game.maps).map((m) => m.tokens[k]).find(Boolean)).filter(Boolean);
  if (left?.length) steps.push({ learn: 'blast', title: `${last.label} catches ${list(left.map(name))}`, text: `${last.save ? `Each of them needs ${last.saveDc} or more on a ${ABILITIES[last.save]} save. If they make it, it does ${last.half ? 'half' : 'nothing'}. ` : ''}The app rolls for each one and takes the damage off. For somebody with real dice, use the newest roll below first.`, button: last.save ? 'Roll for everyone in it' : `Take ${last.total} off everyone in it`, do: ['blast', { roll: last.id }], now: true });
  // Something on the floor went off.
  for (const x of game.sprung ?? []) {
    const who = game.heroes[x.hero]?.name ?? 'Somebody', spot = game.maps[x.map]?.spots?.[x.spot], to = game.maps[spot?.to], done = { do: ['sprungDone', { id: x.id }] };
    if (x.what === 'trap') steps.push({ learn: 'trap', title: `${who} set off a trap: ${x.title || 'no name'}`, text: 'Read this out first. The roll is on their screen already.', say: x.text || 'Click. Something moves under your foot.', button: 'I have told them', ...done, now: true });
    if (x.what === 'message') steps.push({ learn: 'message', title: `${who} found a message: ${x.title || 'no name'}`, text: spot?.only ? `Only ${who} can read it. Look at them, and wait.` : 'It is on their screens. Let one of them read it out loud.', button: 'Carry on', ...done, now: true });
    if (x.what === 'stairs' && !e) steps.push({ learn: 'stairs', title: `${who} is at the stairs`, text: to ? 'Ask if everybody goes. All the heroes move together.' : 'You have not said where they lead. Pick a map for them first.', say: x.text || 'The steps go on into the dark. Who goes first?', ...(to ? { button: `Everybody goes to ${to.name}`, do: ['takeStairs', { spot: x.spot }], go: { map: to.id } } : { button: 'Show me the stairs', go: { pick: x.spot } }), now: true }, { title: 'Not yet', button: 'They stay here for now', ...done, now: true });
  }
  for (const l of game.limits ?? []) if (!l.seen) steps.push({ learn: 'limit', title: 'Leave this out of the story', text: `A player told you quietly: ${l.text}. You do not need to know who, or why. If it is in the story now, let it slip away.`, button: 'I will leave it out', do: ['seenLimit', { limit: l.id }], now: true });
  const star = game.reply && game.reply.how !== 'no' && game.heroes[game.reply.hero];
  if (star && !star.star && !(map.skipped ?? []).includes(`star:${game.reply.id}`)) steps.push({ learn: 'star', title: `Was that a great idea from ${star.name}?`, text: 'You can give them a star. It lets them roll one bad d20 again.', button: `Give ${star.name} a star`, do: ['giveStar', { hero: star.id }], skip: `star:${game.reply.id}`, now: true });
  for (const k of map.knocks ?? []) if (game.heroes[k.hero] && map.terrain[k.cell] === 'D') {
    const who = game.heroes[k.hero].name, at = { map: map.id, cell: k.cell };
    steps.push({ learn: 'door', title: `${who} wants to open a door`, text: 'Say yes if nothing stops them. If it is locked or stuck, ask for a roll: the door opens by itself if it works.', say: 'You put your hand on the door. Is everyone ready?', button: 'Open the door', do: ['door', at] },
      { title: 'It is stuck', button: 'It is stuck: ask for a roll', do: ['askRoll', { heroIds: [k.hero], key: 'ability:str', dc: 10, label: 'Force the door', success: 'Crack! The door flies open.', fail: 'It does not move. Someone on the other side may have heard that.', door: at }] },
      { title: 'Not now', button: 'Leave it shut', do: ['leaveDoor', at] });
  }
  // The story comes first. Ideas wait until it has been read out.
  const ideas = (game.tries ?? []).filter((t) => game.heroes[t.hero]), untold = !e && map.id === game.activeMap && map.scene?.read && !map.told && !map.finished, many = ideas.length;
  if (!untold && many) {
    const each = ideas.map((t) => trySteps(game, map, t, srd)), [main, ...rest] = each[0];
    steps.push(...(many === 1 ? each[0] : [{ ...main, title: `${main.title} (${many - 1} more waiting)`, more: 5 }, { title: 'All of them', button: `${many === 2 ? 'Both' : `All ${many}`} roll for their ideas`, do: ['answerAll', { rolls: each.map(([x]) => x.do[1]) }] }, { title: 'All of them', button: `Yes to ${many === 2 ? 'both' : `all ${many}`} ideas`, do: ['answerAll', {}] }, ...rest]).map((x) => ({ ...x, now: true })));
  }
  for (const [q, who] of waiting) steps.push(q.key === 'death' ? { learn: 'hero_down', title: `${list(who.map((h) => game.heroes[h].name))} is down`, text: 'It is on their screen: a death save. 10 or more is good. You can also roll for them below.', say: 'Everything goes quiet. Can they hold on?' } : { learn: 'waiting', title: `Wait for ${list(who.map((h) => game.heroes[h].name))} to roll ${q.label}`, text: 'The question is on their screen. You can also roll for them below.' });

  if (e) {
    const field = game.maps[e.mapId], pieces = e.order.map((o) => field.tokens[o.tokenId]), now = field.tokens[e.turn], shut = now ? doorsBetween(field, pieces.filter((t) => game.heroes[t.heroId]?.hp > 0)) : [];
    if (map.id !== e.mapId) return [{ title: `The fight is in ${field.name}`, button: 'Go there', go: { map: field.id } }];
    if (pieces.some((t) => t.heroId) && pieces.filter((t) => t.heroId).every((t) => game.heroes[t.heroId].hp <= 0)) steps.unshift(...lostSteps(field, 'Every hero is down'), { title: 'Something else', button: 'End the fight', do: ['endEncounter', {}] });
    else if (!pieces.some((t) => !t.heroId && !out(t))) steps.unshift({ learn: 'won', title: 'The fight is won!', say: pieces.some((t) => t.friend) ? 'Everyone puts their weapons down. You have made a new friend today.' : 'The dust settles, and it is quiet again. You did it!', button: 'End the fight', do: ['endEncounter', {}] });
    else if (!now) { if (!waiting.length) steps.push({ learn: 'first_turn', title: 'Everyone has rolled', say: 'Here they come!', button: 'Begin the first turn', do: ['endTurn', {}] }); }
    else if (now.heroId && game.heroes[now.heroId].hp <= 0) {
      const { good = 0, bad = 0 } = game.heroes[now.heroId].death ?? {};
      steps.push(bad >= 3 ? { learn: 'lost', title: `${name(now)} has three bad rolls`, text: 'By the rules, this hero dies. You may choose something kinder: they are badly hurt and out of this fight, and they wake up later with a story to tell. Ask the player what they would like.', button: 'Next turn', do: ['endTurn', {}] }
        : { learn: 'hero_down', title: good >= 3 ? `${name(now)} is safe, and asleep` : `${name(now)} is down`, text: `Good rolls: ${good} of 3. Bad rolls: ${bad} of 3. Any healing wakes them up.`, say: `${name(now)} is down. Who can help?`, button: 'Next turn', do: ['endTurn', {}] });
    }
    else if (now.heroId) steps.push({ learn: e.did ? 'hero_did' : 'hero_turn', title: last?.who.heroId === now.heroId && dodged(last) || `It is ${name(now)}'s turn`, say: `${name(now)}, what do you do?`, ...(e.did && { text: `They chose ${ACTIONS[e.did].name}. ${ACTIONS[e.did].dm}` }), ...(e.did || e.hurry || game.practice ? { button: 'Next turn', do: ['endTurn', {}] } : { button: 'Ask if they are finished', do: ['hurry', {}], plain: true }), ...(e.hurry && !e.did && { text: `${name(now)}'s screen is asking if they are finished. Give them a moment, or move on.` }) }, ...(shut.length ? [{ title: 'A shut door is in the way', button: 'Open the door between them', do: ['door', { map: field.id, cell: shut[0] }] }] : []));
    else {
      const plan = monsterTurn(game, field, now, book?.[now.monster]), busy = e.did === 'attack' || ['attack', 'damage'].includes(plan[0].learn), off = { button: 'Call the fight off', do: ['endEncounter', {}] };
      if (shut.length && !busy) steps.push({ learn: 'shut', title: 'A shut door is in the way', text: 'Nobody can reach anybody. Monsters can open doors too, and it is more fun when they do.', say: 'The door bursts open!', button: `${now.name} opens the door`, do: ['door', { map: field.id, cell: shut.at(-1) }] }, { title: 'Leave it', button: 'Next turn', do: ['endTurn', {}] }, { title: 'Stop here', ...off });
      else if (e.round - (e.blow ?? 1) >= 2 && plan[0].learn === 'cannot') steps.push({ learn: 'stalled', title: 'Nobody has attacked for two rounds', text: 'A fight can just stop. They back away, hide or talk instead.', say: 'It goes quiet. Nobody wants to go first. What do you do?', ...off }, ...plan);
      else steps.push(...plan);
    }
    // Nobody should lie on the floor for a whole evening.
    const long = pieces.map((t) => game.heroes[t?.heroId]).find((h) => h?.hp <= 0 && e.round - (e.down?.[h.id]?.round ?? e.round) >= 2 && !(map.skipped ?? []).includes(`down:${h.id}:${e.down[h.id].round}`)), hp = long && (srd ? Math.max(1, Math.ceil(maxHp(long, srd) / 4)) : 1);
    if (long && !['all_down', 'won'].includes(steps[0]?.learn)) steps.unshift({ learn: 'long_down', title: `${long.name} has been down for two rounds`, text: 'That is a long time to sit and watch. Ask who can help. If nobody can, let them wake up by themselves.', say: `${long.name}, somebody is calling your name. You open your eyes.`, button: `${long.name} wakes up with ${hp} HP`, do: ['hp', { hero: long.id, delta: hp }], skip: `down:${long.id}:${e.down[long.id].round}` });
    return steps;
  }

  // A new evening starts with the last one.
  if (!steps.length && !game.practice && recapDue(game)) return [{ learn: 'recap', title: 'Start with last time', text: 'DoR kept a journal. Your words are ready to read out, and you can change them.', say: 'Who remembers what happened last time?', button: 'Tell them what happened', go: { dialog: 'recap' } }, { title: 'No recap', button: 'Skip it, and carry on', do: ['recap', { text: '' }] }];

  const champion = game.heroes[game.victory?.hero];
  if (champion) steps.unshift({ learn: 'victory', title: `Ask ${champion.name} how they did it`, text: 'Their screen asks them too. Let them show off, and add one detail of your own.', say: `${champion.name}, you beat ${game.victory.foe}. What did it look like?`, button: 'What a story! Carry on', do: ['celebrated', {}], now: true });
  // A hero struck first.
  const struck = [last?.target?.tokenId, ...(last?.kind === 'damage' && !left?.length ? last.caught ?? [] : [])].map((k) => map.tokens[k]).find((t) => t && !t.heroId && t.hp > 0);
  if (last?.who.heroId && game.heroes[last.who.heroId]?.hp > 0 && ['attack', 'damage'].includes(last.kind) && struck) steps.push({ learn: 'start_fight', title: `${last.who.name} attacked ${name(struck)}`, text: 'Time to fight back. Everyone rolls to see who goes first.', button: 'Start the fight', do: ['startEncounter', { map: map.id }] });

  if (game.resting) steps.unshift({ learn: 'short_rest', title: 'The heroes are resting', text: 'Anyone who is hurt can roll hit dice on their own screen. Take your time.', say: 'You find a quiet corner, and share out something to eat.', button: 'The rest is over', do: ['endRest', {}] });
  if (map.id !== game.activeMap) return [...steps, { learn: 'map', title: `The players cannot see ${map.name} yet`, button: 'Show it to them', do: ['showMap', { map: map.id }] }];
  const tokens = Object.values(map.tokens), foes = tokens.filter((t) => !t.heroId && !guest(t)), skipped = new Set(map.skipped ?? []);
  // Hidden monsters the Game Master chose to leave out no longer count.
  const alive = map.finished ? [] : foes.filter((t) => !out(t) && !(t.hidden && skipped.has('hiding'))), hidden = alive.filter((t) => t.hidden), open = alive.filter((t) => !t.hidden), met = open.some((t) => isClear(map, t.x, t.y));
  if (!tokens.some((t) => t.heroId)) return [...steps, { learn: 'place', title: 'Put the heroes on the map', button: 'Add heroes', do: ['addHeroes', { map: map.id, ...map.start }] }];
  const fallen = heroes.filter((h) => h.hp <= 0 && tokens.some((t) => t.heroId === h.id));
  // Nothing else makes sense until somebody is awake, and a new fight least of all.
  if (fallen.length && fallen.length === tokens.filter((t) => t.heroId).length) return [...steps, ...lostSteps(map, 'The heroes are out cold'), { title: 'Just wake up', button: 'They wake up where they are', do: ['longRest', {}] }];
  for (const h of fallen) steps.push({ learn: h.death?.bad >= 3 ? 'lost' : 'hero_down', title: `${h.name} is still down`, text: h.death?.bad >= 3 ? 'They rolled three bad ones. By the rules this hero dies, but you can choose a kinder end.' : 'The danger is over, so a friend can wake them up.', say: `${h.name} opens one eye. "Did we win?"`, button: `Wake ${h.name} with 1 HP`, do: ['hp', { hero: h.id, delta: 1 }] });
  if (!map.told && !game.practice && !game.talk && !game.rolls.length && !game.journal?.length && !skipped.has('talk')) steps.push({ learn: 'talk', title: 'Talk before you start', text: '15 minutes, all together: what kind of story you want, what to leave out, and why the heroes know each other. This box shows you what to ask.', say: 'Before we start, let’s decide what our story is like.', button: 'Start the talk', go: { dialog: 'talk' }, skip: 'talk' });
  const party = partyOn(game, map), levels = party.map((h) => h.level), extra = book ? tooMany(levels, wave(map), book) : [], strong = book && softBy(levels, wave(map), book) < 1 ? wave(map).filter((t) => !extra.includes(t)) : [], us = party.length === 1 ? 'one hero' : `${party.length} heroes`;
  if (alive.length && (extra.length || strong.length) && !skipped.has('fit')) steps.push({ learn: 'fit', title: strong.length ? `${list(strong.map((t) => t.name))}: too strong for ${us}` : `A lot of monsters for ${us}`, text: `${extra.length ? `Set aside ${list(extra.map((t) => t.name))}${strong.length ? ', and make the rest weaker' : ''}` : 'Take away some HP, and half the damage dice'}, and the fight is fair. The players will not know. You can change it back later.`, button: strong.length ? 'Make the fight fair' : extra.length === 1 ? 'Set one aside' : `Set ${extra.length} aside`, do: ['fitFight', { map: map.id }], skip: 'fit' });
  const blind = map.dark && srd && !skipped.has('dark') ? party.filter((h) => h.hp > 0 && !h.lit && !nightEyes(h, srd)) : [];
  if (blind.length && !party.some((h) => h.lit)) steps.push({ learn: 'dark', title: 'It is dark here', text: `${list(blind.map((h) => h.name))} cannot see without a light.`, say: 'It is so dark that you cannot see your own hands. What do you do?', button: `${blind[0].name} lights a torch`, do: ['light', { hero: blind[0].id, on: true }], skip: 'dark' });
  // The start of the story goes before doors, too many monsters and the dark, or nobody knows why they are here.
  const early = steps.findIndex((x) => ['door', 'fit', 'dark'].includes(x.learn));
  if (map.scene?.read && !map.told) steps.splice(early < 0 ? steps.length : early, 0, { learn: 'read', title: 'Tell the story', ...(many && { text: `${many === 1 ? 'One player has an idea' : `${many} players have ideas`}. Read this first, and then it is their turn.` }), say: map.scene.read, button: 'I have read it out', do: ['updateMap', { map: map.id, told: true }] });
  // A short scene on paper, before they meet anybody.
  if (map.scene?.paper && map.told && !met && !map.finished && !game.practice && !skipped.has('paper')) steps.push({ learn: 'paper', title: `Ten minutes without screens: ${map.scene.paper.title}`, text: 'This scene is on paper. Print your page and the heroes first, then everybody puts their screen face down.', button: 'Put the screens down', do: ['screensDown', { map: map.id }], skip: 'paper', more: 1 }, { title: 'Get ready', button: 'Print the pages first', go: { dialog: 'down' } });
  // shortcut: a roll counts as used while it is in the last 100 rolls; store it on the scene if long sessions repeat suggestions.
  const used = new Set([...game.rolls.map((r) => r.label), ...game.requests.map((q) => q.label)]), fits = { before: open.length > 0 && !met, meet: met, after: !alive.length }, roll = map.scene?.rolls.find((q) => !used.has(q.label) && !skipped.has(`roll:${q.label}`) && (fits[q.when] ?? true));
  const asked = game.heroes[goNow(game, map)?.heroId], pal = asked && tokens.find((t) => t.heroId && t.heroId !== asked.id && game.heroes[t.heroId].hp > 0);
  if (met) {
    const near = open.filter((t) => isClear(map, t.x, t.y)), names = list([...new Set(near.map((t) => t.base ?? t.name))]), beast = near.every((t) => book?.[t.monster]?.type === 'beast'), label = `Make friends with ${names}`, tried = used.has(label), fight = { button: 'Start the fight', do: ['startEncounter', { map: map.id }] };
    const talk = asked && { button: `They talk: ${asked.name} rolls to make friends`, do: ['askRoll', { heroIds: [asked.id], key: beast ? 'skill:animal-handling' : 'skill:persuasion', dc: 10, label, success: 'It relaxes. You have made a friend.', fail: 'It does not trust you yet. What now?', friend: near.map((t) => t.id) }] };
    const step = { learn: 'trouble', title: 'They have met', text: `${names}. Say what they are doing, then wait for the players. Fight only if somebody attacks. Making friends or sneaking past counts as winning too.`, say: 'They look up, and see you. What do you do?', more: 3 };
    steps.push(...(talk && !tried ? [{ ...step, ...talk }, { title: 'They fight', ...fight }] : [{ ...step, ...fight }]), { title: 'Friends', button: 'They are friends now', do: ['befriend', { tokens: near.map((t) => t.id), hero: asked?.id }] });
  }
  const everyone = tokens.filter((t) => t.heroId).map((t) => t.heroId), all = { button: `Everyone rolls: ${roll?.label}`, do: ['askRoll', { ...roll, heroIds: everyone }] };
  // After a fight, the treasure comes before anything else to do.
  const loose = !alive.length && Object.values(map.props ?? {}).some((p) => !p.open && !p.hidden && (p.gold > 0 || p.items.length) && !skipped.has(`prop:${p.id}`));
  if (roll && !loose) {
    const step = { learn: 'roll', title: 'Give them something to try', skip: `roll:${roll.label}` };
    // Something that happens to them is for everyone. Something to do is for whoever tries it.
    if (roll.key.startsWith('save:') || !asked || !pal) steps.push({ ...step, text: `If it fits what they are doing: ${roll.label}.`, ...all, button: `Ask: ${roll.label}` });
    else steps.push({ ...step, text: `If it fits what they are doing: ${roll.label}. Ask who tries it, and who helps.`, button: `${asked.name} tries: ${roll.label}`, do: ['askRoll', { ...roll, heroIds: [asked.id] }] }, { title: 'Teamwork', button: `${game.heroes[pal.heroId].name} helps ${asked.name}: two dice, keep the best`, do: ['askRoll', { ...roll, heroIds: [asked.id], adv: 'advantage' }] }, { title: 'All together', ...all });
  }
  const note = map.scene?.letters?.find((l) => !skipped.has(`letter:${l.title}`) && !(game.letters ?? []).some((x) => x.title === l.title));
  // On the first map the letter is why they came, so it follows the story.
  const hook = note && map.told && progress(game, map).at === 1 && !skipped.has(`letter:${note.title}`);
  if (note && (hook || !roll)) steps.splice(hook ? steps.filter((x) => x.now || ['waiting', 'tell', 'hero_down', 'lost'].includes(x.learn)).length : steps.length, 0, { learn: 'letter', title: 'Hand them something to read', text: `When it fits the story: ${note.title}.`, button: `Send: ${note.title}`, do: ['sendLetter', note], skip: `letter:${note.title}` });
  const props = Object.values(map.props ?? {}), full = (p) => p.gold > 0 || p.items.length > 0, what = (p) => propNames(PROPS, game.world)[p.kind].toLowerCase(), found = props.find((p) => p.open && full(p)), shut = props.find((p) => !p.open && !p.hidden && full(p));
  const loot = found && ({ learn: 'treasure', title: `${found.by ? `${found.by} opened the` : 'The open'} ${what(found)}`, say: `Inside you find ${list([...(found.gold ? [`${found.gold} gold`] : []), ...found.items.map((g) => g.name)])}.`, text: 'The players press it to take things.', ...(found.gold ? { button: 'Share the gold', do: ['shareGold', { prop: found.id }] } : { button: 'Show me', go: { pick: found.id } }) });
  if (found?.gold) steps.push(loot);
  if (open.length && !met) {
    // A door is only worth suggesting while something shut stands between them and the monsters.
    const ways = tokens.filter((t) => t.heroId).map((t) => walk(map, t)), free = open.some((t) => ways.some((d) => d[t.y * map.cols + t.x] < Infinity)), door = !free && nextDoor(game, map);
    steps.push({ learn: 'explore', title: 'Let them explore', text: `${game.kidsMove ? 'The players move their own heroes, and press a door to ask you' : 'Move the heroes where the players say'}. This box changes when they meet something.`, say: 'Where do you want to go?' });
    if (door) steps.push({ title: 'A shut door', button: `Open the door to the ${door.side}`, do: ['door', { map: map.id, cell: door.cell }] });
    steps.push({ title: 'They have met', button: 'Start the fight now', do: ['startEncounter', { map: map.id }] });
  }
  if (hidden.length && !open.length) steps.push({ learn: 'hiding', title: 'Something is still hiding', text: `${list([...new Set(hidden.map((t) => t.base ?? t.name))])}. The players do not know. Bring it out if they want more, or press Skip if they are tired or hurt.`, button: 'It jumps out: start the fight', do: ['startEncounter', { map: map.id }], skip: 'hiding' });
  const next = game.maps[map.next];
  if (!alive.length && shut && !skipped.has(`prop:${shut.id}`)) steps.push({ learn: 'treasure', title: `There is a ${what(shut)} here`, text: 'Point it out, and ask who goes to look. A player opens it by standing next to it and pressing it.', button: 'Open it for them', do: ['openProp', { prop: shut.id }], skip: `prop:${shut.id}` });
  const tired = srd && !skipped.has('rest') && !game.resting && foes.length > 0 && !alive.length && heroes.some((h) => h.hp > 0 && h.hp <= maxHp(h, srd) / 2 && heals(h, srd, true)[0].left > 0) && { learn: 'short_rest', title: 'Somebody needs a breather', text: 'A short rest is an hour. Hurt heroes roll dice to get HP back.', button: 'Take a short rest', do: ['shortRest', {}], skip: 'rest' };
  if (tired) steps.push(tired);
  // A scene that began with monsters is over when they are gone. One without them is over once the story is told.
  // It goes first, so that nobody has to guess. What is left to find becomes the other choices.
  const chest = shut && !skipped.has(`prop:${shut.id}`), leftover = chest ? `Nobody has opened the ${what(shut)} yet, if they want to look. ` : '';
  const atExit = map.exit && tokens.some((t) => t.heroId && feet(t, map.exit) <= 5), urgent = steps.filter((x) => x.now || ['short_rest', 'all_down', 'hero_down', 'lost'].includes(x.learn)).length, finish = (step) => steps.splice(urgent, 0, step);
  const weak = srd ? heroes.filter((h) => h.hp <= maxHp(h, srd) / 2) : [], warn = weak.length ? `${list(weak.map((h) => h.name))} ${weak.length > 1 ? 'are' : 'is'} badly hurt. A rest first would be kind. ` : '', bed = weak.length && !game.resting ? [{ title: 'Rest first', button: 'They rest until morning first', do: ['longRest', {}] }] : [];
  if (!alive.length && (map.told || !map.scene?.read)) finish(next ? { learn: 'travel', title: `${map.name} is finished. On to ${next.name}`, text: `${warn}${leftover}${map.exit ? `${atExit ? 'They are at the gold flag, ready to go' : 'The gold flag shows the players the way out'}. ` : ''}Read this out, then press the button. All the heroes go together.`, say: map.scene?.out || 'You catch your breath, pack your bags and set off.', button: weak.length ? `Go to ${next.name}, hurt as they are` : `Go to ${next.name}`, do: ['travel', { map: next.id }], go: { map: next.id } } : game.ending ? { learn: 'after', title: 'The story is over', text: 'Every screen shows the ending. When you are ready, pick what to play next.', button: 'Pick an adventure', go: { dialog: 'adventures' } } : !map.scene && !foes.length ? { title: `What happens in ${map.name}?`, text: 'This map is empty so far. Tell them what they see, and ask what they do. The Monsters tab adds somebody to meet, and the Things tab adds a chest to find.', say: 'You look around. What do you do first?', button: 'They meet somebody', go: { dialog: 'people' } } : { learn: 'end', title: 'You made it to the end', say: map.scene?.out || undefined, text: `${leftover}${map.scene ? 'The reward is in Only for you. ' : ''}Ask everyone for their favourite moment, then show the ending on every screen.`, button: 'Finish the story', go: { dialog: 'ending' } });
  if (!map.scene && !foes.length && !next && !game.ending) steps.splice(urgent + 1, 0, { title: 'Have you played it all?', button: 'Finish the story', go: { dialog: 'ending' } });
  if (!alive.length && next && (map.told || !map.scene?.read)) steps.splice(urgent + 1, 0, ...bed, { title: 'Is it far?', button: 'Play the days on the road', go: { dialog: 'road' } });
  else if (next && alive.length) {
    const past = { title: atExit ? 'They have reached the way out' : 'Did they get past without a fight?', text: `${warn}Sneaking or talking past monsters counts as winning. Read this out if they want to go on.`, say: map.scene?.out || undefined, button: `Go to ${next.name}`, do: ['travel', { map: next.id }], go: { map: next.id } };
    if (atExit && map.told) steps.unshift(past); else steps.push(past);
  }
  else if (atExit && map.told && alive.length && !skipped.has('goal')) steps.unshift({ learn: 'goal', title: 'Somebody is at the gold flag', text: `${map.scene?.goal ? `Their goal: ${map.scene.goal} ` : ''}If they have done it, say so. Monsters that are left no longer count. If there is more to do here, press Skip.`, say: 'You look around. Have you done what you came for?', button: 'They reached the goal', do: ['updateMap', { map: map.id, finished: true }], skip: 'goal' });
  // Things nobody wants must not hold up the story, so they come last.
  if (loot && !found.gold) steps.push(loot);
  return steps;
}

/** Something to do for a player whose hero is asleep. It changes every turn. */
const WHILE_DOWN = ['tell everyone what your hero dreams about.', 'ask the Game Master if you can roll the dice for a monster.', 'say what your hero can hear, with their eyes shut.', 'you see everything from the floor. Which monster looks the most hurt?'];
/** One line of "what now?" for a player. `mine` is their piece's id, `waiting` the rolls they still owe. */
export function playerNext(game, hero, mine, waiting) {
  const e = game.encounter, now = game.map?.tokens[e?.turn], idea = (game.tries ?? []).find((t) => t.hero === hero.id), said = replyTo(game, hero.id);
  if (waiting.length) return { title: 'Time to roll!', text: `The Game Master asked for ${waiting[0].label}. Press the gold bar at the top.` };
  if (hero.hp <= 0) return { title: 'You are down', text: hero.death?.bad >= 3 ? 'Your hero has slipped away for now. The Game Master will say what happens next.' : hero.death?.good >= 3 ? 'You are safe, and asleep. A friend can wake you by healing you.' : 'Hold on! On your turn you roll a death save: 10 or more is good. Three good ones and you are safe. A friend can heal you.' + (e?.started && e.turn !== mine ? ` While you wait: ${WHILE_DOWN[(e.round + e.order.findIndex((o) => o.tokenId === e.turn)) % WHILE_DOWN.length]}` : '') };
  if (idea) return { title: 'The Game Master is thinking', text: `You want to try: ${idea.text}` };
  if (said) return { title: { yes: 'Yes, it works!', but: 'Yes, but...', no: 'Not this time' }[said.how], text: `${said.text}. ${{ yes: 'Tell everyone what it looks like.', but: 'Something else happens too. Listen to the Game Master.', no: 'Listen to the Game Master, and try something else.' }[said.how]}` };
  if (game.story?.wait && !e) return { title: 'The story is about to start', text: 'Look at the Game Master, and listen. Then you say what you do.' };
  if (game.victory && game.victory.hero === hero.id) return { title: 'You did it!', text: `Tell everyone how you beat ${game.victory.foe}. What did it look like?` };
  if (e?.won) return { title: 'You won the fight!', text: 'Look at the Game Master. Think about how your hero did it, and what they do now.' };
  if (e && !e.started) return { title: 'A fight is starting', text: 'Wait for everyone to roll. The highest number goes first.' };
  if (e && now && e.turn === mine) return { title: 'Your turn!', text: 'Press a bright square on the map to walk there. Press one of your attacks. Then press I am done.' };
  if (e) {
    // Every player gets a different job, and a new one each turn.
    const at = e.order.findIndex((o) => o.tokenId === e.turn), me = e.order.findIndex((o) => o.tokenId === mine), who = game.heroes[now?.heroId]?.name ?? now?.name;
    const next = upNext(e, game.map, (t) => (t.heroId ? game.heroes[t.heroId].hp <= 0 : out(t)));
    if (next && next.id === mine) return { title: 'You are next!', text: `${who} is playing. Look at the map, and pick what you want to do.` };
    return { title: who ? `${who} is playing` : 'Something is happening', text: who ? JOBS[(e.round + at + Math.max(0, me)) % JOBS.length].replace('NAME', who) : 'Plan your next move while you wait.' };
  }
  if (!game.map) return { title: 'Get to know your hero', text: 'Read your special powers. The map appears when the Game Master opens it.' };
  if (!mine) return { title: 'You are not on the map yet', text: 'The Game Master puts your hero on the map. Until then, look around your hero page.' };
  const here = game.map.tokens, me = here[mine], stranger = Object.values(here).filter((t) => !t.heroId && !out(t)).sort((a, b) => gap(me, a) - gap(me, b))[0];
  if (stranger && gap(me, stranger) <= 30) return { title: `You see ${stranger.name}`, text: `What does ${hero.name} say or do? You can talk, sneak, trick or fight.` };
  if (game.story?.done) return { title: 'This place is finished!', text: storyWords(game.story, game.map.tokens[mine], game.kidsMove) };
  const go = goNow(game, game.map), first = game.heroes[go?.heroId]?.name;
  if (go && go.id !== mine) return { title: `It is ${first}'s go`, text: `Listen to ${first}, and join in if you can help. You can walk about too.` };
  const person = Object.values(here).find((t) => guest(t) && gap(me, t) <= 30);
  if (person) return { title: `You can talk to ${person.name}`, text: `What does ${hero.name} say? Everybody wants something. Find out what it is, and you may get some help.` };
  return { title: 'What do you want to do?', text: 'It is your go. Press a square on the map to walk there, and tell the Game Master your idea. They will ask for a roll if it is tricky.' };
}

// The tours. `at` matches a data-tour attribute on the page, and `tab` is opened first.
export const dmTour = () => [
  { at: 'guide', tab: 'table', title: 'Welcome, Game Master', text: 'You tell the story and play the monsters. This box tells you the next thing to do, with words to read out. If you are lost, press its gold button.' },
  { at: 'maps', title: 'Pick a story', text: 'Adventures has stories ready to play, with maps and monsters. New map lets you draw your own.' },
  { at: 'join', tab: 'party', title: 'Get the players in', text: 'Point each tablet or phone’s camera at this code, on the same Wi-Fi. Each player picks a hero there.' },
  { at: 'help', tab: 'table', title: 'Not sure what something does?', text: 'Press this, then press anything on the screen. It gets explained, and nothing else happens. The rest is explained when you first need it. To see this again, open Settings.' },
];
export const playerTour = (hero, { next }) => [
  { at: next ? 'next' : null, tab: 'hero', title: `Hello, ${hero.name}!`, text: next ? 'This box says what to do now. Look here when you are not sure.' : 'This page is your hero. When it is your turn, your screen says what you can do.' },
  { at: 'attacks', tab: 'hero', title: 'Press things to use them', text: 'Press an attack, then roll. The app has dice for you. If you have your own, press I have real dice.' },
  { at: 'help', tab: 'hero', title: 'What is this?', text: 'Press the question mark, then press anything. It gets explained, and nothing else happens. Now, go and play!' },
];
