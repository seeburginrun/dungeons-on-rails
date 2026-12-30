// Surprises on the floor: traps, stairs and messages that go off when a hero steps there, and the Game Master's own pins.
import { html, useState } from './vendor/preact-htm.js';
import { act, NumberField, Pills, toast } from './ui.js';
import * as R from './rules.js';

export const SPOTS = {
  trap: ['Trap', 'Add a trap', 'A hero who steps there stops, and rolls to get out of the way.'],
  message: ['Message', 'Add a message', 'Words that open on the players’ screens when a hero steps there.'],
  stairs: ['Stairs', 'Add stairs', 'They lead to another map, up or down.'],
  pin: ['Pin', 'Pin a note', 'Your own note, on the spot where you need it. The players never see it.'],
};
const TYPES = ['Piercing', 'Bludgeoning', 'Slashing', 'Fire', 'Cold', 'Poison', 'Acid', 'Lightning', 'Thunder', 'Necrotic', 'Psychic', 'Force', 'Radiant'];
export const spotName = (p) => p.title || SPOTS[p.what][0];
/** What a surprise does, in one line for the Game Master. */
export const spotWords = (p, maps = {}) => ({
  trap: `${R.ABILITIES[p.key?.slice(5)]} save, ${p.dc} or more${p.dice ? `, or ${p.dice} ${(p.harm ?? '').toLowerCase()} damage${p.half ? ' (half if they make it)' : ''}` : ''}`,
  message: p.only ? 'Only the hero who steps there gets it' : 'Everybody gets it', stairs: maps[p.to] ? `To ${maps[p.to].name}` : 'They lead nowhere yet', pin: 'Only for you',
}[p.what]);

/** Part of the Things tab: put one on the map, or find one again. */
export function Surprises({ game, map, centre, teach, onPick }) {
  const here = Object.values(map?.spots ?? {}), add = async (what) => { const next = what === 'stairs' && map.next, out = await act('addSpot', { map: map.id, what, ...centre.current(), ...(next && { to: next }) }); if (out) onPick(out.spot); };
  return map && html`<section class="block"><h2>Surprises and pins</h2><p>Press one, then drag it into place. Only you see where they are.</p>
    ${teach && html`<p class="lesson"><strong>A fair trap</strong> Give a hint before it goes off: a cold draught, scratches on the floor. If somebody looks for traps, let them roll, and press They spotted it. A trap nobody could see coming feels like a trick.</p>`}
    <div class="row">${Object.entries(SPOTS).map(([k, [, label, tip]]) => html`<button type="button" class="btn" key=${k} data-tip=${tip} onClick=${() => add(k)}>${label}</button>`)}</div>
    ${here.length > 0 && html`<ul class="waiting">${here.map((p) => html`<li key=${p.id}><span>${spotName(p)}<span class="skill-help">${p.done ? 'It has gone off. ' : ''}${spotWords(p, game.maps)}</span></span><button type="button" class="btn btn--quiet" aria-label=${`Open ${spotName(p)}`} onClick=${() => onPick(p.id)}>Open</button></li>`)}</ul>`}</section>`;
}

/** The panel for one of them. */
export function PickedSpot({ spot: p, game, map, onClose }) {
  const set = (patch) => act('updateSpot', { spot: p.id, ...patch }), others = Object.values(game.maps).filter((m) => m !== map), heroes = Object.values(map.tokens).filter((t) => t.heroId).map((t) => game.heroes[t.heroId]), [who, setWho] = useState('');
  const check = (key, label, tip) => html`<label class="check" data-tip=${tip}><input type="checkbox" name=${`spot-${key}`} checked=${!!p[key]} onChange=${(e) => set({ [key]: e.target.checked })} /> ${label}</label>`;
  return html`<section class="picked" aria-label=${`Selected: ${spotName(p)}`}><div class="row row--between"><h2>${SPOTS[p.what][0]}</h2><button type="button" class="btn btn--quiet" onClick=${onClose}>Close</button></div>
    ${p.done && html`<p>It has gone off.</p>`}
    <label class="field"><span>${p.what === 'pin' ? 'Name' : 'What is it called?'}</span><input name="spot-title" autocomplete="off" maxlength="80" placeholder=${{ trap: 'The loose floorboard', message: 'A cold draught', stairs: 'The cellar steps', pin: 'The baker’s secret' }[p.what]} value=${p.title} onChange=${(e) => set({ title: e.target.value })} /></label>
    <label class="field"><span>${{ trap: 'What you say when it goes off', message: 'What the players read', stairs: 'What you say when they get there', pin: 'Your note' }[p.what]}</span><textarea name="spot-text" rows="3" maxlength="1000" value=${p.text} onChange=${(e) => set({ text: e.target.value })}></textarea></label>
    ${p.what === 'trap' && html`<div class="row"><label class="field"><span>They roll</span><select name="spot-key" value=${p.key} onChange=${(e) => set({ key: e.target.value })}>${Object.entries(R.ABILITIES).map(([k, n]) => html`<option key=${k} value=${`save:${k}`}>${n} save</option>`)}</select></label><${NumberField} label="Number to reach" min=${1} max=${30} value=${p.dc} onSave=${(dc) => set({ dc })} />
      <label class="field field--num" data-tip="Leave it empty for a trap that does not hurt."><span>Damage dice</span><input name="spot-dice" autocomplete="off" autocapitalize="off" maxlength="20" value=${p.dice} onChange=${async (e) => { const el = e.target; if (!(await set({ dice: el.value.trim() }))) el.value = p.dice; }} /></label><label class="field"><span>Kind</span><select name="spot-type" value=${p.harm} onChange=${(e) => set({ harm: e.target.value })}>${TYPES.map((k) => html`<option key=${k} value=${k}>${k}</option>`)}</select></label></div>
      <p class="muted">For heroes at levels 1 to 4, 10 to 12 and 1d6 is a scare. 15 and 2d10 can drop somebody.</p>${check('half', 'Half damage if they make it')}`}
    ${p.what === 'stairs' && html`<label class="field"><span>Where do they lead?</span><select name="spot-to" value=${p.to ?? ''} onChange=${(e) => set({ to: e.target.value || null })}><option value="">Nowhere yet</option>${others.map((m) => html`<option key=${m.id} value=${m.id}>${m.name}</option>`)}</select></label><p class="muted">Put stairs on the other map too, leading back here. Then the heroes come out there.</p>${check('seen', 'The players can see them')}`}
    ${p.what === 'message' && check('only', 'Only for the hero who steps there', 'They choose whether to tell the others.')}
    ${p.what !== 'pin' && p.what !== 'stairs' && check('again', 'It can happen again and again')}
    ${p.what !== 'pin' && html`<${Pills} label="How big is it?" options=${[[1, '1 square'], [2, '2 by 2'], [3, '3 by 3']]} value=${p.size} onPick=${(size) => set({ size })} />
      ${heroes.length > 0 && html`<div class="row"><label class="field" data-tip="For a player without a screen, or when you move the pieces."><span>Somebody stepped on it</span><select name="spot-who" value=${who} onChange=${(e) => setWho(e.target.value)}><option value="">Who?</option>${heroes.map((h) => html`<option key=${h.id} value=${h.id}>${h.name}</option>`)}</select></label><button type="button" class="btn" onClick=${() => (who ? act('springSpot', { spot: p.id, hero: who }) : toast('Pick who stepped on it.'))}>It goes off</button></div>`}`}
    <div class="row">${p.what === 'trap' && html`<button type="button" class="btn" data-tip="It shows on every map from now on, so they can walk round it." onClick=${() => set({ seen: !p.seen })}>${p.seen ? 'Hide it again' : 'They spotted it'}</button>`}${p.what !== 'pin' && p.what !== 'stairs' && html`<button type="button" class="btn" onClick=${() => set({ done: !p.done })}>${p.done ? 'Set it again' : 'Switch it off'}</button>`}<button type="button" class="btn" onClick=${() => { act('removeSpot', { spot: p.id }); onClose(); }}>Take off map</button></div></section>`;
}

/** The pins within three squares of a hero, for the Table tab. */
export function NearPins({ map }) {
  const heroes = Object.values(map?.tokens ?? {}).filter((t) => t.heroId), near = Object.values(map?.spots ?? {}).filter((p) => p.what === 'pin' && heroes.some((t) => R.feet(t, p) <= 15));
  return near.length > 0 && html`<section class="block"><h2>Your pins near the heroes</h2>${near.map((p) => html`<p key=${p.id}><strong>${spotName(p)}</strong> ${p.text}</p>`)}</section>`;
}
