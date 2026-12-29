// Something small for the players who are waiting: a plan for their next turn, and one thing to spot.
import { html, useState } from './vendor/preact-htm.js';
import { goodWord, plans, spotting } from './options.js';
import { Picks } from './ui.js';

/** plan: what they chose, or null. It comes first when their turn starts. */
export function Waiting({ game, me, plan, setPlan }) {
  const list = plans(game, me), mine = list.find((p) => p.key === plan), at = `${game.encounter.round}:${game.encounter.turn}`, [done, setDone] = useState({}), ask = mine && spotting(game, me), now = done.at === at ? done : {};
  if (!mine) return list.length > 0 && html`<h3>What will you do on your next turn?</h3><${Picks} list=${list} onPick=${(p) => setPlan(p.key)} />`;
  return html`<p>Your plan: <strong>${mine.text}</strong>. <button type="button" class="btn btn--quiet" onClick=${() => setPlan(null)}>Change it</button></p>
    ${now.right ? html`<p role="status"><strong>${goodWord(game)}</strong> ${now.why}</p>` : ask && html`<h3>${ask.ask}</h3>${now.wrong && html`<p role="status">Not that one. Look at the map again.</p>`}<div class="row">${ask.choices.map((c) => html`<button type="button" class="btn" key=${c} onClick=${() => setDone(c === ask.right ? { at, right: true, why: ask.why } : { at, wrong: true })}>${c}</button>`)}</div>`}`;
}
