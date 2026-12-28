// Asks a player what they want to do on their turn, and helps with whatever they pick. They can do things in any order, as in the rules.
import { html } from './vendor/preact-htm.js';
import * as R from './rules.js';
import { act, DeathSaves } from './ui.js';

/** What to show when a turn starts, or when the hero has just done something. */
export const firstStep = (did) => (did === 'dash' ? 'move' : 'ask');

/** How many squares are left this turn: one foot-mark for each. */
export const Steps = ({ left, most, name }) => html`<div class="steps" role="status"><strong>${most === 0 ? 'You cannot move this turn' : left > 0 ? `You can move ${left} more ${left === 1 ? 'square' : 'squares'}` : 'No steps left'}</strong><span class="steps-marks" aria-hidden="true">${Array.from({ length: most }, (_, i) => html`<i key=${i} class=${i < left ? '' : 'is-used'}></i>`)}</span>${left > 0 && html`<span>Press a bright square, or drag ${name}.</span>`}</div>`;

/** step: 'ask', or the thing they picked: 'move', 'attack', 'heal', 'cast' or 'more'. go(tab) changes page. */
export function TurnCoach({ h, srd, game, piece, magic, at, wide, step, setStep, go, startRoll, tipsOff }) {
  const { from, did } = game.encounter, brief = (R.PLAY[h.play] ?? R.PLAY.adult).brief, stuck = h.conditions.find((c) => R.NO_MOVE.includes(c));
  const reach = R.reachNow(h, srd, did), moved = R.walk(game.map, R.walkStart(game.map, piece, from))[piece.y * game.map.cols + piece.x], left = reach - moved;
  const again = srd.classes[h.class].features.some((f) => f.level <= h.level && f.name === 'Extra Attack');
  const btn = (label, onClick, cls = 'btn') => html`<button type="button" class=${cls} onClick=${onClick}>${label}</button>`, main = 'btn btn--primary';
  const choose = async (what) => { if (await act('turnAction', { hero: h.id, what })) { const { check, name } = R.ACTIONS[what]; if (check) startRoll({ check, label: name, hero: h }); } };
  const done = btn('I am done', () => act('endTurn', { hero: h.id }), did || h.hp <= 0 ? main : 'btn'), back = btn('Back', () => setStep('ask'), 'btn btn--quiet');
  const canAttack = !did || (did === 'attack' && again), lost = stuck && `You cannot move: you are ${srd.conditions[stuck].name.toLowerCase()}.`, toMap = !stuck && game.kidsMove && !wide && at !== 'map';

  const heals = R.heals(h, srd).filter((x) => !x.slow && x.slots?.length !== 0 && x.left !== 0 && !(did && x.action));

  let body;
  if (h.hp <= 0) body = html`<p>You are down. Roll your death save when it pops up: 10 or more is good. Three good ones and you are safe. A friend can heal you.</p><${DeathSaves} h=${h} />${done}`;
  else if (step === 'move') body = html`<p role="status">${lost ? lost : !game.kidsMove ? 'Tell the Dungeon Master where you want to go. They move the pieces.' : left < 0 ? `That is ${-left / 5} squares too far. Move back a bit, or ask the Dungeon Master.` : moved ? `You have moved ${moved / 5}. You can go ${left / 5} more. Going back is free until you press I am done.` : `Press a bright square on the map, or drag your hero there. You can go ${reach / 5} squares, which is ${reach} feet.`}</p>
      <div class="row">${toMap && btn('Go to the map', () => go('map'), main)}${moved ? btn('Next', () => setStep('ask'), toMap ? 'btn' : main) : back}</div>`;
  else if (step === 'attack') body = html`<p>Pick one. Swords and axes only reach the next square. Bows and many spells go further.</p>
      <div class="row">${R.ranked(h, srd).filter((a) => a.slot !== null).map((a, i) => btn(a.best && brief ? `${a.name}: your best attack` : a.name, () => startRoll({ attack: a, hero: h }), i ? 'btn' : main))}${back}</div>`;
  else if (step === 'heal' && heals.length) body = html`<p>Pick one. The HP goes back on by itself.</p><div class="row">${heals.map((x) => btn(x.name, () => { setStep('ask'); startRoll({ heal: x, hero: h }); }))}${back}</div>`;
  else if (step === 'cast') body = html`<p>Pick a spell from your Magic page, read it out, and press Cast it. It uses up a slot by itself. Cantrips are free.</p>
      <div class="row">${at !== 'magic' && btn('Show my magic', () => go('magic'), main)}${back}</div>`;
  else if (step === 'more') body = html`<ul class="coach-list">${Object.entries(R.ACTIONS).filter(([, a]) => a.about).map(([k, a]) => html`<li key=${k}>${btn(brief ? a.plain : a.name, () => choose(k))}<span>${a.about}</span></li>`)}</ul>${back}`;
  else body = html`<p role="status">${did ? `You chose: ${brief ? R.ACTIONS[did].plain : R.ACTIONS[did].name}. ` : ''}${lost ? `${lost} ${did ? '' : 'You can still do one thing.'}` : left < 0 ? `You moved ${-left / 5} squares too far. Move back a bit, or ask the Dungeon Master.` : left > 0 ? `You can ${did ? 'still ' : ''}move ${left / 5} squares${did ? '' : ' and do one thing'}.` : did ? '' : 'You can still do one thing.'}${did === 'attack' && again ? ' You have Extra Attack, so you can attack again.' : ''}${brief ? '' : ' If a power or spell says Bonus Action, you can use one of those too.'}</p>
      <div class="row">${!stuck && left !== 0 && btn('Move', () => { setStep('move'); if (toMap) go('map'); })}${canAttack && btn(did ? 'Attack again' : 'Attack', () => setStep('attack'))}${!did && magic && btn('Cast a spell', () => { setStep('cast'); go('magic'); })}${heals.length > 0 && btn('Heal', () => setStep('heal'))}${!did && btn('Something else', () => setStep('more'))}${done}</div>`;

  const title = h.hp <= 0 ? 'Hold on!' : { move: 'Move', attack: 'Attack', heal: heals.length ? 'Heal' : null, cast: 'Cast a spell', more: 'Something else' }[step] ?? (did || moved ? 'What else do you want to do?' : `${h.name}, what do you want to do?`);
  return html`<section class="coach" aria-label="Your turn"><div class="row row--between"><h2>${title}</h2>${btn('Turn tips off', tipsOff, 'btn btn--quiet')}</div>${body}</section>`;
}
