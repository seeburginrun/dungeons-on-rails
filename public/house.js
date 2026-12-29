// The family's own rules: written once, shared by every campaign, and ready to print.
import { html, useState } from './vendor/preact-htm.js';
import { act, Dialog } from './ui.js';
import { printPage } from './paper.js';

/** Rules that many tables like. The second part tells the Dungeon Master what each one is for. */
export const IDEAS = [
  ['Say what your hero does first. Then roll.', 'You can pick the right roll, or say yes without one.'],
  ['A die that lands on the floor gets rolled again.', 'No crawling about under the table to read it.'],
  ['When somebody rolls a 20, everybody cheers, and they say what it looks like.', 'It gives the player a moment that is theirs.'],
  ['A hero only dies if their player says so.', 'The rules let heroes die. A captured or badly hurt hero can make a better story, above all with children.'],
  ['Not sure what to do on your turn? Dodge, and think while the others play.', 'Fights stay quick, and nobody is pushed.'],
  ['If nobody knows a rule, the Dungeon Master decides now. We look it up afterwards.', 'The story keeps moving, and you learn one rule at a time.'],
  ['Everybody may remind a friend what their hero can do. The friend still chooses.', 'New players get help, and nobody plays for them.'],
];
const Paper = ({ rules }) => html`<header class="paper-title"><h1>Our house rules</h1><p>For our table</p></header><ol class="paper-rules">${rules.map((r) => html`<li key=${r.id}>${r.text}</li>`)}</ol><section class="paper-lines"><h2>New ones</h2>${[1, 2, 3, 4, 5].map((i) => html`<i key=${i}></i>`)}</section>`;
/** A button that opens the rules. Players only see it when there are some. */
export function HouseRules({ game, teach, quiet }) {
  const [open, setOpen] = useState(false), [text, setText] = useState(''), rules = game.house ?? [], more = IDEAS.filter(([t]) => !rules.some((r) => r.text === t));
  if (!game.dm && !rules.length) return null;
  const add = async (e) => { e.preventDefault(); if (text.trim() && await act('house', { add: text })) setText(''); };
  return html`<button type="button" class=${quiet ? 'btn btn--quiet' : 'btn'} data-tip="The rules of your own table, to read or print." onClick=${() => setOpen(true)}>House rules</button>
    ${open && html`<${Dialog} title="Our house rules" onClose=${() => setOpen(false)}><div class="stack">${teach && html`<p class="lesson"><strong>Your table, your rules</strong> Every group changes D&D a little. Agree on a change together, write it down, and use it for everybody, monsters too. A short list works best.</p>`}
      ${rules.length ? html`<ol class="waiting house">${rules.map((r) => html`<li key=${r.id}><span>${r.text}</span>${game.dm && html`<button type="button" class="btn btn--quiet" aria-label=${`Take away: ${r.text}`} onClick=${() => act('house', { drop: r.id })}>Take away</button>`}</li>`)}</ol>` : html`<p class="muted">None yet. Write your own, or pick one below.</p>`}
      ${game.dm && html`<form class="stack" onSubmit=${add}><label class="field"><span>A new rule</span><input name="house" autocomplete="off" maxlength="200" placeholder="Whoever is late brings the snacks" value=${text} onInput=${(e) => setText(e.target.value)} /></label><div class="row"><button type="submit" class="btn btn--primary" disabled=${!text.trim()}>Add it</button></div></form>
        ${more.length > 0 && html`<section class="block"><h2>Rules other tables like</h2><ul class="waiting">${more.map(([t, why]) => html`<li key=${t}><span>${t}<span class="skill-help">${why}</span></span><button type="button" class="btn" aria-label=${`Add: ${t}`} onClick=${() => act('house', { add: t })}>Add</button></li>`)}</ul></section>`}`}
      ${rules.length > 0 && html`<div class="row"><button type="button" class="btn" onClick=${() => printPage(html`<${Paper} rules=${rules} />`)}>Print them</button></div>`}</div></${Dialog}>`}`;
}
