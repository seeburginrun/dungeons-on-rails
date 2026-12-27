// Walks a player through their turn: move, do one thing, finish. The steps can be done in any order, as in the rules.
import { html } from './vendor/preact-htm.js';
import * as R from './rules.js';
import { act } from './ui.js';

const STEPS = [['move', 'Move'], ['act', 'Do one thing'], ['end', 'Finish']];
/** The step to show when a turn starts, or when the hero has just done something. */
export const firstStep = (did) => (!did || did === 'dash' ? 'move' : 'end');

/** step is one of STEPS, or 'cast' or 'more' inside "Do one thing". go(tab) changes page. */
export function TurnCoach({ h, srd, game, piece, magic, at, wide, step, setStep, go, startRoll, tipsOff }) {
  const { from, did } = game.encounter, brief = (R.PLAY[h.play] ?? R.PLAY.adult).brief, stuck = h.conditions.find((c) => R.NO_MOVE.includes(c));
  const reach = R.speedNow(h, srd) * (did === 'dash' ? 2 : 1), moved = from ? R.feet(from, piece) : 0, left = reach - moved;
  const again = srd.classes[h.class].features.some((f) => f.level <= h.level && f.name === 'Extra Attack');
  const btn = (label, onClick, cls = 'btn') => html`<button type="button" class=${cls} onClick=${onClick}>${label}</button>`, main = 'btn btn--primary';
  const choose = async (what) => { if (await act('turnAction', { hero: h.id, what })) { const { check, name } = R.ACTIONS[what]; if (check) startRoll({ check, label: name, hero: h }); } };
  const done = btn('I am done', () => act('endTurn', { hero: h.id }), main);

  let body;
  if (h.hp <= 0) body = html`<p>You are down, so you cannot do much. The Dungeon Master may ask for a death save. A friend can heal you.</p>${done}`;
  else if (step === 'move') body = html`<p role="status">${stuck ? `You cannot move: you are ${srd.conditions[stuck].name.toLowerCase()}.` : !game.kidsMove ? 'Tell the Dungeon Master where you want to go. They move the pieces.' : left < 0 ? `That is ${-left} feet too far. Move back a bit, or ask the Dungeon Master.` : moved ? `You have moved ${moved} feet. You can go ${left} more.` : `Drag your hero on the map. You can go ${reach} feet, which is ${reach / 5} squares.`}</p>
      <div class="row">${!stuck && game.kidsMove && !wide && at !== 'map' && btn('Go to the map', () => go('map'), main)}${btn(moved ? 'Next' : 'Stay here', () => setStep(did ? 'end' : 'act'), !stuck && game.kidsMove && !wide && at !== 'map' ? 'btn' : main)}</div>`;
  else if (step === 'act') body = html`<p>Pick one. Swords and axes only reach the next square. Bows and many spells go further.</p>
      <div class="row">${R.attacks(h, srd).map((a) => btn(a.name, () => startRoll({ attack: a, hero: h })))}</div>
      <div class="row">${magic && btn('Cast a spell', () => { setStep('cast'); go('magic'); })}${btn('Something else', () => setStep('more'))}${btn('Nothing', () => setStep('end'), 'btn btn--quiet')}</div>`;
  else if (step === 'cast') body = html`<p>Pick a spell from your Magic page and read it out. If it is not a cantrip, press one Ready slot to use it up.</p>
      <div class="row">${btn('I have cast it', () => choose('cast'), main)}${at !== 'magic' && btn('Show my magic', () => go('magic'))}${btn('Back', () => setStep('act'), 'btn btn--quiet')}</div>`;
  else if (step === 'more') body = html`<ul class="coach-list">${Object.entries(R.ACTIONS).filter(([, a]) => a.about).map(([k, a]) => html`<li key=${k}>${btn(brief ? a.plain : a.name, () => choose(k))}<span>${a.about}</span></li>`)}</ul>${btn('Back', () => setStep('act'), 'btn btn--quiet')}`;
  else body = html`<p role="status">${did ? `You chose: ${brief ? R.ACTIONS[did].plain : R.ACTIONS[did].name}.` : 'You have not done your one thing yet.'}${left > 0 && !stuck ? ` You can still move ${left} feet.` : ''}${did === 'attack' && again ? ' You have Extra Attack, so you can attack again.' : ''}${brief ? '' : ' If a power or spell says Bonus Action, you can use one of those too.'}</p>
      <div class="row">${done}${!did && btn('Do one thing', () => setStep('act'))}${did === 'attack' && again && btn('Attack again', () => setStep('act'))}</div>`;

  const now = STEPS.some(([k]) => k === step) ? step : 'act';
  return html`<section class="coach" aria-label="Your turn"><div class="row row--between"><h2>Your turn!</h2>${btn('Turn tips off', tipsOff, 'btn btn--quiet')}</div>
    ${h.hp > 0 && html`<div class="coach-steps" role="group" aria-label="Steps">${STEPS.map(([k, name], i) => html`<button type="button" key=${k} aria-current=${k === now ? 'step' : null} onClick=${() => setStep(k)}>${i + 1}. ${name}</button>`)}</div>`}${body}</section>`;
}
