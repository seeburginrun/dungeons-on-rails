// "What next?" for the Dungeon Master: reads the table and suggests the next step. Pure functions.
import { ABILITIES, ACTIONS, deathDone, heals, maxHp, NO_MOVE, parseDice, partyOn, PROPS, sees, tooMany, walk, wave } from './rules.js';
import { propNames } from './worlds.js';
import { gap, standing } from './practice.js';

const IDEAS = {
  explore: ['Ask each player: what does your hero notice first?', 'Describe a smell. It makes a place feel real.', 'Something makes a noise behind them. Ask who looks.', 'Let them find something small and odd, like a button or half a letter.', 'Ask what the heroes are chatting about as they walk.', 'If they are stuck, a friendly animal can show the way.', 'If someone has been quiet, have a stranger talk to that hero.', 'Say yes to a silly plan. Ask for a roll and see what happens.'],
  fight: ['Ask the player who lands the last hit to describe it.', 'A monster slips, drops something or shouts for its mum.', 'Point out something in the room they could use: a rope, a barrel, a bridge.', 'If the heroes are struggling, a monster gets scared and runs.', 'If it is too easy, a noise outside means more are coming.', 'Let the monsters talk. They can give up or ask for a deal.'],
  after: ['Ask each player for the best moment so far.', 'Let everyone search. Gold, a snack and one strange thing.', 'Ask how their hero celebrates.', 'Someone they helped comes back to say thank you.'],
};
/** Things to say when the story slows down. The scene's own ideas come first. */
export const ideasFor = (game, map) => {
  const foes = Object.values(map?.tokens ?? {}).filter((t) => !t.heroId);
  return [...(map?.scene?.ideas ?? []), ...(game.encounter ? IDEAS.fight : foes.length && foes.every((t) => t.hp <= 0) ? IDEAS.after : IDEAS.explore)];
};

const list = (names) => (names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`);

/**
 * What a monster can do on its turn: hit someone, get to someone, or finish. facts is its page in the monster list, when it has one.
 * This is advice. The Dungeon Master may do something else.
 */
function monsterTurn(game, map, me, facts) {
  const e = game.encounter, last = game.rolls.at(-1), next = { button: 'Next turn', do: ['endTurn', {}] }, note = (n) => facts?.notes.find((x) => x.name === n)?.text ?? '', name = (t) => game.heroes[t.heroId].name;
  const blows = me.attacks.map((a, index) => { const far = /range (\d+)/.exec(note(a.name)), d = parseDice(a.dice); return { a, index, range: Number((far ?? /reach (\d+)/.exec(note(a.name)))?.[1] ?? 5), harm: d.dice.reduce((n, [c, sides]) => n + (c * (sides + 1)) / 2, d.bonus) }; }).sort((x, y) => y.harm - x.harm);
  if (e.did === 'attack' && last?.kind === 'attack' && last.who.tokenId === me.id && last.outcome !== 'miss' && !last.damageDone) return [{ learn: 'damage', title: `${me.name} hit${last.target ? ` ${last.target.name}` : ''}!`, button: 'Roll the damage', go: { damage: last } }, { title: 'Leave it', ...next }];
  const heroes = Object.values(map.tokens).filter((t) => t.heroId && game.heroes[t.heroId].hp > 0).sort((a, b) => gap(me, a, me.size) - gap(me, b, me.size));
  const can = (b, c, t) => gap(c, t, me.size) <= b.range && (b.range <= 5 || sees(map, c, t));
  const find = (c) => { for (const t of heroes) for (const b of blows) if (can(b, c, t)) return { b, t }; }, now = find(me), hit = now && { learn: 'attack', title: `${me.name} can attack ${name(now.t)}`, button: `${now.b.a.name}: attack ${name(now.t)}`, go: { attack: { token: me, index: now.b.index, aim: now.t.id } } };
  if (e.did === 'attack') { const more = note('Multiattack'); return [{ learn: last?.spared ? 'gentle' : 'end_monster', title: last?.spared ? `${last.spared} is on their last 1 HP` : `${me.name} has attacked`, ...(last?.spared ? { text: 'The gentle start stopped them falling in round one.' } : more && { text: more }), ...next }, ...(more && hit ? [{ ...hit, button: `Attack again: ${now.b.a.name}` }] : [])]; }
  if (hit) return [{ ...hit, say: `${me.name} goes for ${name(now.t)}!` }, { title: 'Leave it', ...next }];
  if (!blows.length) return [{ learn: 'cannot', title: `${me.name} is up`, text: 'It has no plain attack. Select it to read what it can do, then press Next turn.', button: `Select ${me.name}`, go: { pick: me.id } }, { title: 'Finished', ...next }];
  const speed = me.conditions.some((c) => NO_MOVE.includes(c)) ? 0 : Math.max(...[...(facts?.speed ?? '30').matchAll(/(?:^|fly )(\d+)/g)].map((m) => Number(m[1]))), spots = standing(map, me, speed, e.from), go = (c) => ({ do: ['moveToken', { token: me.id, x: c.x, y: c.y }] });
  for (const c of spots) { const f = find(c); if (f) return [{ learn: 'move', title: `${me.name} can get to ${name(f.t)}`, text: `Move it first. Then it can attack with ${f.b.a.name}.`, button: `Move it towards ${name(f.t)}`, ...go(c) }, { title: 'Leave it', ...next }]; }
  const ways = heroes.map((t) => walk(map, t)), far = (c) => Math.min(...ways.map((d) => d[c.y * map.cols + c.x])), best = spots.reduce((a, b) => (far(b) < far(a) ? b : a), me);
  if (far(best) < far(me)) return [{ learn: 'move', title: `${me.name} is too far to attack`, text: 'It can get closer this turn.', button: 'Move it closer', ...go(best) }, { title: 'Leave it', ...next }];
  if (e.from && (e.from.x !== me.x || e.from.y !== me.y)) return [{ learn: 'end_monster', title: `${me.name} has moved as far as it can`, ...next }];
  return [{ learn: 'cannot', title: `${me.name} cannot reach anyone`, text: 'It could hide, shout for help or guard its spot.', ...next }];
}

const isClear = (map, x, y) => !map.fogOn || map.fog[y * map.cols + x] === '1';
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

/**
 * The steps that make sense now, best first. Each has a title, and may have:
 * learn (which lesson explains it),
 * skip (what to remember when they press Skip),
 * text (advice), say (words to read out), button with do: [action, data], or go: { tab | dialog | pick | map }.
 */
export function nextSteps(game, map, book, srd) {
  const heroes = Object.values(game.heroes), e = game.encounter, name = (t) => game.heroes[t.heroId]?.name ?? t.name, steps = [];
  if (!heroes.length) return [{ learn: 'start', title: 'Get your heroes', text: 'Open the address in the Party tab on each tablet, and make a hero there.', button: 'Show me the address', go: { tab: 'party' } }, ...(game.practice ? [] : [{ title: 'Try it alone first', button: 'Practise with pretend players', go: { dialog: 'practice' } }])];
  if (!map) return [{ learn: 'adventure', title: 'Pick an adventure', text: 'The story, maps and monsters come ready to play.', button: 'Pick an adventure', go: { dialog: 'adventures' } }];

  const last = game.rolls.at(-1), waiting = game.requests.map((q) => [q, q.heroIds.filter((h) => !q.results[h])]);
  const place = Object.values(game.maps).find((m) => m.tokens[last?.target?.tokenId]);
  if (last?.kind === 'damage' && !last.applied.length && place) steps.push({ learn: last.save ? 'half' : 'damage', title: `${last.target.name} was hit for ${last.total}`, ...(last.save ? { text: `First ${last.target.name} rolls to dodge: ${last.saveDc} or more on a ${ABILITIES[last.save]} save. If it works, this does ${last.half ? 'half' : 'nothing'}. Rolling a real d20? Press what happened.`, button: 'Roll its dodge for me' } : { button: `Take ${last.total} off ${last.target.name}` }), do: ['applyDamage', { roll: last.id, target: last.target.tokenId, ...(last.save && { dodge: true }) }] }, ...(last.save ? [[`It was hit: ${last.total}`, {}], [last.half ? 'It dodged: half' : 'It dodged: no damage', { [last.half ? 'half' : 'none']: true }]].map(([button, how]) => ({ title: button, button, do: ['applyDamage', { roll: last.id, target: last.target.tokenId, ...how }] })) : []));
  for (const k of map.knocks ?? []) if (game.heroes[k.hero] && map.terrain[k.cell] === 'D') {
    const who = game.heroes[k.hero].name, at = { map: map.id, cell: k.cell };
    steps.push({ learn: 'door', title: `${who} wants to open a door`, text: 'Say yes if nothing stops them. If it is locked or stuck, ask for a roll: the door opens by itself if it works.', say: 'You put your hand on the door. Is everyone ready?', button: 'Open the door', do: ['door', at] },
      { title: 'It is stuck', button: 'It is stuck: ask for a roll', do: ['askRoll', { heroIds: [k.hero], key: 'ability:str', dc: 10, label: 'Force the door', success: 'Crack! The door flies open.', fail: 'It does not move. Someone on the other side may have heard that.', door: at }] },
      { title: 'Not now', button: 'Leave it shut', do: ['leaveDoor', at] });
  }
  for (const [q, who] of waiting) steps.push(q.key === 'death' ? { learn: 'hero_down', title: `${list(who.map((h) => game.heroes[h].name))} is down`, text: 'It is on their screen: a death save. 10 or more is good. You can also roll for them below.', say: 'Everything goes quiet. Can they hold on?' } : { learn: 'waiting', title: `Wait for ${list(who.map((h) => game.heroes[h].name))} to roll ${q.label}`, text: 'The question is on their screen. You can also roll for them below.' });

  if (e) {
    const field = game.maps[e.mapId], pieces = e.order.map((o) => field.tokens[o.tokenId]), now = field.tokens[e.turn];
    if (map.id !== e.mapId) return [{ title: `The fight is in ${field.name}`, button: 'Go there', go: { map: field.id } }];
    if (pieces.some((t) => t.heroId) && pieces.filter((t) => t.heroId).every((t) => game.heroes[t.heroId].hp <= 0)) steps.unshift({ learn: 'all_down', title: 'Every hero is down', text: 'This does not have to be the end. They could wake up as prisoners, or a friend could rescue them.', say: 'Everything goes dark. Then, slowly, you hear a voice.', button: 'End the fight', do: ['endEncounter', {}] });
    else if (!pieces.some((t) => !t.heroId && t.hp > 0)) steps.unshift({ learn: 'won', title: 'The fight is won!', say: 'The dust settles, and it is quiet again. You did it!', button: 'End the fight', do: ['endEncounter', {}] });
    else if (!now) { if (!waiting.length) steps.push({ learn: 'first_turn', title: 'Everyone has rolled', say: 'Here they come!', button: 'Begin the first turn', do: ['endTurn', {}] }); }
    else if (now.heroId && game.heroes[now.heroId].hp <= 0) {
      const { good = 0, bad = 0 } = game.heroes[now.heroId].death ?? {};
      steps.push(bad >= 3 ? { learn: 'lost', title: `${name(now)} has three bad rolls`, text: 'By the rules, this hero dies. You may choose something kinder: they are badly hurt and out of this fight, and they wake up later with a story to tell. Ask the player what they would like.', button: 'Next turn', do: ['endTurn', {}] }
        : { learn: 'hero_down', title: good >= 3 ? `${name(now)} is safe, and asleep` : `${name(now)} is down`, text: `Good rolls: ${good} of 3. Bad rolls: ${bad} of 3. Any healing wakes them up.`, say: `${name(now)} is down. Who can help?`, button: 'Next turn', do: ['endTurn', {}] });
    }
    else if (now.heroId) steps.push({ learn: e.did ? 'hero_did' : 'hero_turn', title: `It is ${name(now)}'s turn`, say: `${name(now)}, what do you do?`, ...(e.did && { text: `They chose ${ACTIONS[e.did].name}. ${ACTIONS[e.did].dm}` }), button: 'Next turn', do: ['endTurn', {}] });
    else steps.push(...monsterTurn(game, field, now, book?.[now.monster]));
    return steps;
  }

  // A hero struck first.
  if (last?.who.heroId && game.heroes[last.who.heroId]?.hp > 0 && ['attack', 'damage'].includes(last.kind) && map.tokens[last.target?.tokenId]?.hp > 0) steps.push({ learn: 'start_fight', title: `${last.who.name} attacked ${last.target.name}`, text: 'Time to fight back. Everyone rolls to see who goes first.', button: 'Start the fight', do: ['startEncounter', { map: map.id }] });

  if (game.resting) steps.unshift({ learn: 'short_rest', title: 'The heroes are resting', text: 'Anyone who is hurt can roll hit dice on their own screen. Take your time.', say: 'You find a quiet corner, and share out something to eat.', button: 'The rest is over', do: ['endRest', {}] });
  if (map.id !== game.activeMap) return [...steps, { learn: 'map', title: `The players cannot see ${map.name} yet`, button: 'Show it to them', do: ['showMap', { map: map.id }] }];
  const tokens = Object.values(map.tokens), foes = tokens.filter((t) => !t.heroId), skipped = new Set(map.skipped ?? []);
  // Hidden monsters the Dungeon Master chose to leave out no longer count.
  const alive = foes.filter((t) => t.hp > 0 && !(t.hidden && skipped.has('hiding'))), hidden = alive.filter((t) => t.hidden), open = alive.filter((t) => !t.hidden), met = open.some((t) => isClear(map, t.x, t.y));
  if (!tokens.some((t) => t.heroId)) return [...steps, { learn: 'place', title: 'Put the heroes on the map', button: 'Add heroes', do: ['addHeroes', { map: map.id, ...map.start }] }];
  const fallen = heroes.filter((h) => h.hp <= 0 && tokens.some((t) => t.heroId === h.id));
  if (fallen.length && fallen.length === tokens.filter((t) => t.heroId).length) steps.push({ learn: 'all_down', title: 'The heroes are out cold', text: 'Move them somewhere safe on the map first, if you like. They wake up rested, with all their HP.', say: 'You wake up somewhere warm. Somebody has put a blanket over you. What do you remember?', button: 'They wake up', do: ['longRest', {}] });
  else for (const h of fallen) steps.push({ learn: h.death?.bad >= 3 ? 'lost' : 'hero_down', title: `${h.name} is still down`, text: h.death?.bad >= 3 ? 'They rolled three bad ones. By the rules this hero dies, but you can choose a kinder end.' : 'The danger is over, so a friend can wake them up.', say: `${h.name} opens one eye. "Did we win?"`, button: `Wake ${h.name} with 1 HP`, do: ['hp', { hero: h.id, delta: 1 }] });
  const party = partyOn(game, map), extra = book ? tooMany(party.map((h) => h.level), wave(map), book) : [];
  if (alive.length && extra.length && !skipped.has('fit')) steps.push({ learn: 'fit', title: `A lot of monsters for ${party.length === 1 ? 'one hero' : `${party.length} heroes`}`, text: `Set aside ${list(extra.map((t) => t.name))}, and the fight is fair. You can bring them back later.`, button: extra.length === 1 ? 'Set one aside' : `Set ${extra.length} aside`, do: ['fitFight', { map: map.id }], skip: 'fit' });
  if (map.scene?.read && !map.told) steps.push({ learn: 'read', title: 'Tell the story', say: map.scene.read, button: 'I have read it out', do: ['updateMap', { map: map.id, told: true }] });
  // shortcut: a roll counts as used while it is in the last 100 rolls; store it on the scene if long sessions repeat suggestions.
  const used = new Set([...game.rolls.map((r) => r.label), ...game.requests.map((q) => q.label)]), fits = { before: open.length > 0 && !met, meet: met, after: !alive.length }, roll = map.scene?.rolls.find((q) => !used.has(q.label) && !skipped.has(`roll:${q.label}`) && (fits[q.when] ?? true));
  if (met) steps.push({ learn: 'trouble', title: 'They have met', text: `${list([...new Set(open.map((t) => t.base ?? t.name))])}. Say what they are doing, then wait. Start the fight only if somebody attacks. Talking or sneaking past counts as winning too.`, say: 'They look up, and see you. What do you do?', button: 'Start the fight', do: ['startEncounter', { map: map.id }] });
  if (roll) steps.push({ learn: 'roll', title: 'Give them something to try', text: `If it fits what they are doing: ${roll.label}.`, button: `Ask: ${roll.label}`, do: ['askRoll', { ...roll, heroIds: tokens.filter((t) => t.heroId).map((t) => t.heroId) }], skip: `roll:${roll.label}` });
  const note = map.scene?.letters?.find((l) => !skipped.has(`letter:${l.title}`) && !(game.letters ?? []).some((x) => x.title === l.title));
  if (note && !roll) steps.push({ learn: 'letter', title: 'Hand them something to read', text: `When it fits the story: ${note.title}.`, button: `Send: ${note.title}`, do: ['sendLetter', note], skip: `letter:${note.title}` });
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
  if (!alive.length && !roll && (map.told || !map.scene?.read)) steps.push(next ? { learn: 'travel', title: `Travel to ${next.name}`, say: 'You catch your breath, pack your bags and set off.', button: `Go to ${next.name}`, do: ['showMap', { map: next.id }], go: { map: next.id } } : { learn: 'end', title: 'You made it to the end', text: map.scene ? 'The reward is in Only for you. Ask everyone for their favourite moment, then give the heroes a long rest.' : 'Ask everyone for their favourite moment, or pick a new adventure.', button: 'Pick an adventure', go: { dialog: 'adventures' } });
  else if (next && alive.length) steps.push({ title: 'Did they get past without a fight?', button: `Go to ${next.name}`, do: ['showMap', { map: next.id }], go: { map: next.id } });
  // Things nobody wants must not hold up the story, so they come last.
  if (loot && !found.gold) steps.push(loot);
  return steps;
}

/** One line of "what now?" for a player. `mine` is their piece's id, `waiting` the rolls they still owe. */
export function playerNext(game, hero, mine, waiting) {
  const e = game.encounter, now = game.map?.tokens[e?.turn];
  if (waiting.length) return { title: 'Time to roll!', text: `The Dungeon Master asked for ${waiting[0].label}. Press the gold bar at the top.` };
  if (hero.hp <= 0) return { title: 'You are down', text: hero.death?.bad >= 3 ? 'Your hero has slipped away for now. The Dungeon Master will say what happens next.' : hero.death?.good >= 3 ? 'You are safe, and asleep. A friend can wake you by healing you.' : 'Hold on! On your turn you roll a death save: 10 or more is good. Three good ones and you are safe. A friend can heal you.' };
  if (e && !e.started) return { title: 'A fight is starting', text: 'Wait for everyone to roll. The highest number goes first.' };
  if (e && now && e.turn === mine) return { title: 'Your turn!', text: 'Press a bright square on the map to walk there. Press one of your attacks. Then press I am done.' };
  if (e) return { title: now ? `${game.heroes[now.heroId]?.name ?? now.name} is playing` : 'Something is happening', text: 'Plan your next move while you wait.' };
  if (!game.map) return { title: 'Get to know your hero', text: 'Read your special powers. The map appears when the Dungeon Master opens it.' };
  return { title: 'What do you want to do?', text: 'Press a square on the map to walk there, and tell the Dungeon Master your idea. They will ask for a roll if it is tricky.' };
}

// The tours. `at` matches a data-tour attribute on the page, and `tab` is opened first.
export const dmTour = (map) => [
  { title: 'Welcome, Dungeon Master', text: 'You tell the story and play the monsters. This look around takes about a minute, and changes nothing in your game.' },
  { at: 'guide', tab: 'table', title: 'Always start here', text: 'This box tells you the next thing to do, with words to read out. If you are lost, press its gold button.' },
  { at: 'maps', title: 'Pick a story', text: 'Adventures has stories ready to play, with maps and monsters. New map lets you draw your own.' },
  { at: 'map', title: 'This is the table', text: 'Drag a piece to move it. Press one to hurt it, heal it or make it attack.' },
  ...(map ? [{ at: 'tools', title: 'Hide the surprises', text: 'Fog covers the map on the players’ screens. It clears as the heroes look around. Pick Clear fog to rub away more yourself.' }] : []),
  { at: 'join', tab: 'party', title: 'Get the players in', text: 'Open this address on each tablet or phone, on the same Wi-Fi. Each player makes a hero there.' },
  { at: 'monsters', tab: 'monsters', title: 'Add monsters', text: 'Every monster has a picture and a short description. Add puts it in the middle of your map.' },
  { at: 'ask', tab: 'table', title: 'Ask for a roll', text: 'Is a hero trying something tricky? This sends the question to their screen. They can roll real dice or use the app.' },
  { at: 'music', title: 'Set the mood', text: 'Pick background music, or choose Follow the story and let the game change it for you.' },
  { at: 'help', title: 'Not sure what something does?', text: 'Press this, then press anything on the screen. It gets explained, and nothing else happens. To see this tour again, open Settings.' },
];
export const playerTour = (hero, { magic, next }) => [
  { title: `Hello, ${hero.name}!`, text: 'Here is a quick look at your screen. It does not change anything.' },
  ...(next ? [{ at: 'next', tab: 'hero', title: 'What now?', text: 'Look here when you are not sure what to do. In a fight, tips take you through your turn. You can turn them off at the bottom of this page.' }] : []),
  { at: 'hp', tab: 'hero', title: 'Your health', text: 'Press Ouch when you get hurt, and Heal when you feel better. The number in the middle says how much.' },
  { at: 'attacks', tab: 'hero', title: 'Fight!', text: 'Press an attack to use it. Roll your own dice and tap the number, or let the app roll for you.' },
  { at: 'skills', tab: 'hero', title: 'Try something clever', text: 'Sneaking, climbing, spotting: press one to roll it. Bigger numbers are better.' },
  ...(magic ? [{ at: 'magic', tab: 'magic', title: 'Your magic', text: 'Your spells live here. Press a name to see what it does.' }] : []),
  { at: 'bag', tab: 'bag', title: 'Your bag', text: 'Your gold, your things and your notes. You can add a picture of your hero here too.' },
  { at: 'map', tab: 'map', title: 'The map', text: 'Press a square to walk there, or drag your hero. Pinch to zoom in and out. In a fight, the bright squares show how far you can go.' },
  { at: 'help', tab: 'hero', title: 'What is this?', text: 'Press the question mark, then press anything. It gets explained, and nothing else happens. To see this again, press Show me around at the bottom of your Hero page.' },
];
