// "What next?" for the Dungeon Master: reads the table and suggests the next step. Pure functions, no imports.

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
 * The steps that make sense now, best first. Each has a title, and may have:
 * text (advice), say (words to read out), button with do: [action, data], or go: { tab | dialog | pick | map }.
 */
export function nextSteps(game, map) {
  const heroes = Object.values(game.heroes), e = game.encounter, name = (t) => game.heroes[t.heroId]?.name ?? t.name, steps = [];
  if (!heroes.length) return [{ title: 'Get your heroes', text: 'Open the address in the Party tab on each tablet, and make a hero there.', button: 'Show me the address', go: { tab: 'party' } }];
  if (!map) return [{ title: 'Pick an adventure', text: 'The story, maps and monsters come ready to play.', button: 'Pick an adventure', go: { dialog: 'adventures' } }];

  const last = game.rolls.at(-1), waiting = game.requests.map((q) => [q, q.heroIds.filter((h) => !q.results[h])]);
  const place = Object.values(game.maps).find((m) => m.tokens[last?.target?.tokenId]);
  if (last?.kind === 'damage' && !last.applied.length && place) steps.push({ title: `${last.target.name} was hit for ${last.total}`, ...(last.save && { text: `First ${last.target.name} rolls to dodge: ${last.saveDc} or more. If it works, use Half in the list of rolls.` }), button: `Take ${last.total} off ${last.target.name}`, do: ['applyDamage', { roll: last.id, target: last.target.tokenId }] });
  for (const [q, who] of waiting) steps.push({ title: `Wait for ${list(who.map((h) => game.heroes[h].name))} to roll ${q.label}`, text: 'The question is on their screen. You can also roll for them below.' });

  if (e) {
    const field = game.maps[e.mapId], pieces = e.order.map((o) => field.tokens[o.tokenId]), now = field.tokens[e.turn];
    if (map.id !== e.mapId) return [{ title: `The fight is in ${field.name}`, button: 'Go there', go: { map: field.id } }];
    if (pieces.some((t) => t.heroId) && pieces.filter((t) => t.heroId).every((t) => game.heroes[t.heroId].hp <= 0)) steps.unshift({ title: 'Every hero is down', text: 'This does not have to be the end. They could wake up as prisoners, or a friend could rescue them.', say: 'Everything goes dark. Then, slowly, you hear a voice.', button: 'End the fight', do: ['endEncounter', {}] });
    else if (!pieces.some((t) => !t.heroId && t.hp > 0)) steps.unshift({ title: 'The fight is won!', say: 'The dust settles, and it is quiet again. You did it!', button: 'End the fight', do: ['endEncounter', {}] });
    else if (!now) { if (!waiting.length) steps.push({ title: 'Everyone has rolled', say: 'Here they come!', button: 'Begin the first turn', do: ['endTurn', {}] }); }
    else if (now.heroId) steps.push({ title: `It is ${name(now)}'s turn`, say: game.heroes[now.heroId].hp > 0 ? `${name(now)}, what do you do?` : `${name(now)} is down. Who can help?`, button: 'Next turn', do: ['endTurn', {}] });
    else steps.push({ title: `${now.name} is up`, text: now.attacks.length ? 'Select it to see its attacks. Move it, attack the nearest hero, then press Next turn.' : 'Move it and say what it does, then press Next turn.', button: `Select ${now.name}`, go: { pick: now.id } }, { title: `${now.name} is finished`, button: 'Next turn', do: ['endTurn', {}] });
    return steps;
  }

  if (map.id !== game.activeMap) return [...steps, { title: `The players cannot see ${map.name} yet`, button: 'Show it to them', do: ['showMap', { map: map.id }] }];
  const tokens = Object.values(map.tokens), foes = tokens.filter((t) => !t.heroId), alive = foes.filter((t) => t.hp > 0), hidden = alive.filter((t) => t.hidden);
  if (!tokens.some((t) => t.heroId)) return [...steps, { title: 'Put the heroes on the map', button: 'Add heroes', do: ['addHeroes', { map: map.id, ...map.start }] }];
  if (map.scene?.read && !map.told) steps.push({ title: 'Tell the story', say: map.scene.read, button: 'I have read it out', do: ['updateMap', { map: map.id, told: true }] });
  // shortcut: a roll counts as used while it is in the last 100 rolls; store it on the scene if long sessions repeat suggestions.
  const used = new Set([...game.rolls.map((r) => r.label), ...game.requests.map((q) => q.label)]), roll = map.scene?.rolls.find((q) => !used.has(q.label));
  if (roll) steps.push({ title: 'Give them something to try', text: `If it fits what they are doing: ${roll.label}.`, button: `Ask: ${roll.label}`, do: ['askRoll', { ...roll, heroIds: tokens.filter((t) => t.heroId).map((t) => t.heroId) }] });
  if (alive.length) steps.push({ title: hidden.length === alive.length ? 'Something is hiding' : 'Trouble ahead', text: `${list([...new Set(alive.map((t) => t.base ?? t.name))])}${hidden.length ? `. ${hidden.length} still hidden from the players` : ''}. Start when they meet. Talking or sneaking past counts too.`, button: 'Start the fight', do: ['startEncounter', { map: map.id }] });
  const next = game.maps[map.next];
  // A scene that began with monsters is over when they are gone. One without them is over once the story is told.
  if (!alive.length && !roll && (map.told || !map.scene?.read)) steps.push(next ? { title: `Travel to ${next.name}`, say: 'You catch your breath, pack your bags and set off.', button: `Go to ${next.name}`, do: ['showMap', { map: next.id }], go: { map: next.id } } : { title: 'You made it to the end', text: map.scene ? 'The reward is in Only for you. Ask everyone for their favourite moment, then give the heroes a long rest.' : 'Ask everyone for their favourite moment, or pick a new adventure.', button: 'Pick an adventure', go: { dialog: 'adventures' } });
  else if (next && alive.length) steps.push({ title: 'Did they get past without a fight?', button: `Go to ${next.name}`, do: ['showMap', { map: next.id }], go: { map: next.id } });
  return steps;
}
