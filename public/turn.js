// Asks a player what they want to do on their turn, and helps with whatever they pick. They can do things in any order, as in the rules.
import { html } from './vendor/preact-htm.js';
import * as R from './rules.js';
import * as G from './grow.js';
import { act, DeathSaves, Dialog, Ideas, Picks, toast } from './ui.js';
import { Aloud } from './aloud.js';
import { options } from './options.js';
import { useState } from './vendor/preact-htm.js';

/** Tells the Dungeon Master what a player wants to do. */
export async function sendTry(h, text, key) { const ok = await act('tryIt', { hero: h.id, text, key }); if (ok) toast('Good idea! The Dungeon Master can see it.'); return ok; }
/** The player's own idea. ideas: a few to press, for anybody who would rather not type. */
export function TryIt({ h, ideas, onClose }) {
  const [text, setText] = useState(''), send = async (t, key, el) => { if (await sendTry(h, t, key)) el.closest('dialog').close(); };
  return html`<${Dialog} title="I want to try..." onClose=${onClose}><form class="stack" onSubmit=${(e) => { e.preventDefault(); if (text.trim()) send(text, null, e.target); else toast('Write it here, or say it out loud.'); }}>
    <p>Anything you can think of. Talk to it, trick it, climb it, build something.</p>
    <label class="field"><span>What does ${h.name} do?</span><input name="try" autocomplete="off" maxlength="120" placeholder="Offer the rat some cheese" value=${text} onInput=${(e) => setText(e.target.value)} /></label>
    <div class="row"><button type="submit" class="btn btn--primary">Ask the Dungeon Master</button></div>
    ${ideas.length > 0 && html`<h2>Or one of these</h2><ul class="ideas">${ideas.map((o) => html`<li key=${o.text}><button type="button" class="btn" onClick=${(e) => send(o.text, o.key, e.target)}>${o.text}</button></li>`)}</ul>`}</form></${Dialog}>`;
}

/** Does one of the ideas. One that is only words is for saying out loud. */
export async function tryIdea(o, h, startRoll, choose, openThing) {
  if (o.thing) openThing(o.thing);
  else if (o.roll) startRoll({ ...o.roll, hero: h });
  else if (o.what) choose(o.what);
  else if (!o.act) await sendTry(h, o.text, o.key);
  else if ((await act(...o.act)) && o.act[0] === 'knock') toast(`${h.name} asks to open the door.`);
}

/** What to show when a turn starts, or when the hero has just done something. */
export const firstStep = (did) => (did === 'dash' ? 'move' : 'ask');

const marks = (left, most, cls = '') => html`<span class=${`steps-marks ${cls}`} aria-hidden="true">${Array.from({ length: most }, (_, i) => html`<i key=${i} class=${i < left ? '' : 'is-used'}></i>`)}</span>`;
/** What is left of a turn, always in the same place: a mark for each square and each attack. t comes from turnLeft. */
export const Tray = ({ t, plain }) => html`<div class="steps" role="status"><div><strong>${t.mostSteps === 0 ? 'Cannot move' : `Steps: ${t.steps} of ${t.mostSteps} left`}</strong>${marks(t.steps, t.mostSteps)}</div>
  <div><strong>${t.did ? `Did one thing: ${plain ? R.ACTIONS[t.did].plain : R.ACTIONS[t.did].name}` : `${t.mostHits === 1 ? 'Attack' : 'Attacks'}: ${t.hits ? `${t.hits} of ${t.mostHits} left` : 'used'}`}</strong>${marks(t.hits, t.mostHits, 'steps-marks--hits')}</div>${!t.hits && !t.steps && html`<span>Nothing left. End the turn.</span>`}</div>`;

/** Uses a special move. The app does what it can, and says what is left for the player. */
export async function usePower(h, srd, p, startRoll) {
  if (!(await act('power', { hero: h.id, power: p.id }))) return;
  if (p.punches) startRoll({ attack: R.attacks(h, srd).find((a) => a.id === 'unarmed'), hero: h });
  else toast(p.applied ? `${p.name}! ${p.say}` : `${p.name}! Tell the Dungeon Master.`);
}

/** A player pressed a monster on the map: pick what to hit it with. */
export function Target({ h, srd, t, mine, used, onPick, onClose }) {
  const away = mine && R.feet(mine, t), list = R.ranked(h, srd).filter((a) => a.slot !== null), near = (a) => away == null || away <= a.reach;
  return html`<${Dialog} title=${t.name} onClose=${onClose}><div class="stack"><p>${t.status}${away == null ? '' : away <= 5 ? ', right next to you' : `, ${away / 5} squares away`}. What do you use?${used ? ' You have already used your attacks this turn, so ask the Dungeon Master first.' : ''}</p>
    <div class="attacks">${[...list].sort((a, b) => near(b) - near(a)).map((a) => html`<button type="button" class="btn attack" key=${a.id} onClick=${() => onPick(a)}><strong>${a.name}</strong><span>${near(a) ? (a.best ? 'Your best attack' : '') : 'Too far away. Move closer first'}</span><span>${a.dice} ${a.type.toLowerCase()}</span></button>`)}</div></div></${Dialog}>`;
}

/** plan: what they chose while they waited. step: 'ask', or the thing they picked: 'move', 'attack', 'heal', 'cast' or 'more'. go(tab) changes page. */
export function TurnCoach({ onTry, h, srd, game, piece, magic, at, wide, step, setStep, go, startRoll, tipsOff, plan }) {
  // Help gets shorter once they have done a thing a few times. They can ask for it back.
  const [again_, setLong] = useState(false), [early, setEarly] = useState(0), knows = (what) => !again_ && G.knows(h, what), faded = !again_ && ['turn', 'move', 'attack', 'cast'].some((k) => G.knows(h, k));
  const { from, did, hurry, round } = game.encounter, brief = (R.PLAY[h.play] ?? R.PLAY.adult).brief, stuck = h.conditions.find((c) => R.NO_MOVE.includes(c));
  const reach = R.reachNow(h, srd, game.encounter), moved = R.walk(game.map, R.walkStart(game.map, piece, from))[piece.y * game.map.cols + piece.x], prone = h.conditions.includes('prone'), left = prone ? Math.max(0, reach - moved) : reach - moved;
  const tray = R.turnLeft(game.encounter, game.map, piece, reach, R.heroHits(h, srd)), again = tray.hits > 0;
  const btn = (label, onClick, cls = 'btn') => html`<button type="button" class=${cls} onClick=${onClick}>${label}</button>`, main = 'btn btn--primary';
  const choose = async (what) => { if (await act('turnAction', { hero: h.id, what })) { const { check, name } = R.ACTIONS[what]; if (check) startRoll({ check, label: name, hero: h }); } };
  // Younger players lose a turn by pressing this too soon, so the first press only asks.
  const finish = () => { if (brief && !did && h.hp > 0 && early !== round && Object.values(game.map.tokens).some((t) => !t.heroId && !R.out(t))) { setEarly(round); toast('You can still do one thing. To finish anyway, press I am done again.'); } else act('endTurn', { hero: h.id }); };
  const done = btn('I am done', finish, !again || h.hp <= 0 ? main : 'btn'), back = btn('Back', () => setStep('ask'), 'btn btn--quiet');
  const canAttack = !did || (did === 'attack' && again), lost = stuck && `You cannot move: you are ${srd.conditions[stuck].name.toLowerCase()}.`, toMap = !stuck && game.kidsMove && !wide && at !== 'map';

  const heals = R.heals(h, srd).filter((x) => !x.slow && x.slots?.length !== 0 && x.left !== 0 && !(did && x.action));

  // Three things to pick from is plenty. Healing joins them only when somebody needs it.
  const others = heals.some((x) => !x.self), hurt = Object.values(game.heroes).some((x) => (others || x.id === h.id) && x.hp <= R.maxHp(x, srd) / 2);
  const move = G.special(h, srd, game, piece);
  const ideas = options(game, game.map, piece, srd, plan).filter((o) => o.act?.[0] !== 'endTurn'), pick = (o) => (o.power ? usePower(h, srd, o.power, startRoll) : tryIdea(o, h, startRoll, choose));
  const picks = [...ideas.slice(0, move?.power ? 2 : 3), ...(move?.power ? [{ text: `Use ${move.name}`, pic: 'spark', power: move.power }] : [])];
  const choices = html`${!stuck && left !== 0 && btn('Move', () => { setStep('move'); if (toMap) go('map'); })}${canAttack && btn(did ? 'Attack again' : 'Attack', () => setStep('attack'))}${heals.length > 0 && (did || hurt) && btn('Heal', () => setStep('heal'))}${!did && btn('Something else', () => setStep('more'))}`;
  let body;
  if (h.hp <= 0) body = html`<p>You are down. Roll your death save when it pops up: 10 or more is good. Three good ones and you are safe. A friend can heal you.</p><${DeathSaves} h=${h} />${done}`;
  else if (step === 'move') body = html`<p role="status">${lost ? lost : prone ? `You are on the floor. Getting up uses half your steps, so you can go ${left / 5} ${moved ? 'more' : 'squares'}. ${left ? 'Move, and you get up first.' : 'You can get up next turn.'}` : !game.kidsMove ? 'Tell the Dungeon Master where you want to go. They move the pieces.' : left < 0 ? `That is ${-left / 5} squares too far. Move back a bit, or ask the Dungeon Master.` : moved ? `You have moved ${moved / 5}. You can go ${left / 5} more. Going back is free until you press I am done.` : knows('move') ? `You can go ${reach / 5} squares.` : `Press a bright square on the map, or drag your hero there. You can go ${reach / 5} squares, which is ${reach} feet.`}</p>
      <div class="row">${toMap && btn('Go to the map', () => go('map'), main)}${moved ? btn('Next', () => setStep('ask'), toMap ? 'btn' : main) : back}</div>`;
  else if (step === 'attack') body = html`${!knows('attack') && html`<p>Pick one. Swords and axes only reach the next square. Bows and many spells go further.</p>`}
      <div class="row">${R.ranked(h, srd).filter((a) => a.slot !== null).map((a, i) => btn(a.best && brief ? `${a.name}: your best attack` : a.name, () => startRoll({ attack: a, hero: h }), i ? 'btn' : main))}${back}</div>`;
  else if (step === 'heal' && heals.length) body = html`<p>Pick one. The HP goes back on by itself.</p><div class="row">${heals.map((x) => btn(x.name, () => { setStep('ask'); startRoll({ heal: x, hero: h }); }))}${back}</div>`;
  else if (step === 'cast') body = html`<p>${knows('cast') ? 'Pick a spell and press Cast it.' : 'Pick a spell from your Magic page, read it out, and press Cast it. It uses up a slot by itself. Cantrips are free.'}</p>
      <div class="row">${at !== 'magic' && btn('Show my magic', () => go('magic'), main)}${back}</div>`;
  else if (step === 'more') body = html`<ul class="coach-list">${magic && html`<li>${btn('Cast a spell', () => { setStep('cast'); go('magic'); })}<span>Pick one from your Magic page.</span></li>`}${heals.length > 0 && html`<li>${btn('Heal', () => setStep('heal'))}<span>Give somebody HP back.</span></li>`}<li>${btn('Something of my own', onTry)}<span>Swing on a rope, throw sand, make a deal.</span></li>${Object.entries(R.ACTIONS).filter(([, a]) => a.about).map(([k, a]) => html`<li key=${k}>${btn(brief ? a.plain : a.name, () => choose(k))}<span>${a.about}</span></li>`)}</ul>${back}`;
  // On a phone the map needs the room. The choices are one press away.
  else if (!wide && at === 'map') body = html`<div class="row">${btn('What can I do?', () => go('hero'), again ? main : 'btn')}${done}</div>`;
  else body = html`<p role="status">${did ? `You chose: ${brief ? R.ACTIONS[did].plain : R.ACTIONS[did].name}. ` : ''}${lost ? `${lost} ${did ? '' : 'You can still do one thing.'}` : prone ? `You are on the floor.${left ? ` Move to get up: you can go ${left / 5} squares.` : ' You can get up next turn.'}` : left < 0 ? `You moved ${-left / 5} squares too far. Move back a bit, or ask the Dungeon Master.` : left > 0 ? `You can ${did ? 'still ' : ''}move ${left / 5} squares${did ? '' : ' and do one thing'}.` : did ? '' : 'You can still do one thing.'}${did === 'attack' && again ? ` You can attack ${tray.hits === 1 ? 'once' : `${tray.hits} times`} more.` : ''}${brief || knows('turn') ? '' : ' If a power or spell says Bonus Action, you can use one of those too.'}</p>${!brief && move && (move.power || !knows('turn') || !/Is there one/.test(move.text)) && html`<div class="special"><p><strong>${move.name}</strong> ${knows('turn') && move.power ? '' : move.text}</p>${move.power && btn('Use it', () => usePower(h, srd, move.power, startRoll))}</div>`}${brief ? html`<${Picks} list=${picks} onPick=${pick} lead=${plan} gold=${again} /><div class="row">${done}</div><details class="more-choices" key=${round}><summary>More choices</summary><div class="row">${choices}${btn('Turn tips off', tipsOff, 'btn btn--quiet')}</div></details>` : html`<${Ideas} list=${ideas} onPick=${pick} /><div class="row">${choices}${done}</div>`}`;

  const title = h.hp <= 0 ? 'Hold on!' : { move: 'Move', attack: 'Attack', heal: heals.length ? 'Heal' : null, cast: 'Cast a spell', more: 'Something else' }[step] ?? (did || moved ? 'What else do you want to do?' : `${h.name}, what do you want to do?`);
  return html`<section class="coach" aria-label="Your turn" data-read><div class="row row--between"><h2>${title}</h2><div class="row"><${Aloud} />${faded && !brief && btn('Explain more', () => setLong(true), 'btn btn--quiet')}${!brief && btn('Turn tips off', tipsOff, 'btn btn--quiet')}</div></div>${hurry && html`<p class="hurry" role="status">The Dungeon Master asks: are you finished? Do one more thing, or press I am done.</p>`}${!wide && at !== 'map' && html`<${Tray} t=${tray} plain=${brief} />`}${body}</section>`;
}
