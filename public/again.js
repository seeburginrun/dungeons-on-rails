// "Continue": where the story stopped, shown when the Dungeon Master comes back after a break.
import { html } from './vendor/preact-htm.js';
import { Dialog, Face } from './ui.js';
import { heroLine } from './sheet.js';
import { chain, maxHp } from './rules.js';
import { KINDS, lastPlayed, recapDue, sentence, since } from './journal.js';

export function Again({ game, srd, onGo, onOther, onClose }) {
  const map = game.maps[game.activeMap], parts = map.scene ? chain(game.maps, map) : [], heroes = Object.values(game.heroes), last = (game.journal ?? []).filter((e) => Object.hasOwn(KINDS, e.kind) || e.text).slice(-2);
  const shut = (then) => (e) => { e.target.closest('dialog').close(); then(recapDue(game)); };
  return html`<${Dialog} title="Welcome back" onClose=${onClose}><div class="stack again"><p>You last played <strong>${game.name}</strong> ${since(lastPlayed(game))}.</p>
    <section class="block"><h2>${map.name}</h2>${parts.length > 1 && html`<p class="muted">Part ${parts.indexOf(map) + 1} of ${parts.length}${map.from ? ` of ${map.from}` : ''}</p>`}${map.scene?.goal && html`<p><strong>Their goal:</strong> ${map.scene.goal}</p>`}${game.encounter && html`<p class="note">You stopped in the middle of a fight, in round ${game.encounter.round}. Everything is where you left it.</p>`}
      ${last.length > 0 && html`<ul class="gains">${last.map((e) => html`<li key=${e.id}>${sentence(e.text)}</li>`)}</ul>`}</section>
    ${heroes.length > 0 && html`<ul class="again-heroes">${heroes.map((h) => html`<li key=${h.id}><${Face} who=${h} /><span><strong>${h.name}</strong><span>${heroLine(h, srd)}. ${h.hp} of ${maxHp(h, srd)} HP</span></span></li>`)}</ul>`}
    <div class="row"><button type="button" class="btn btn--primary" onClick=${shut(onGo)}>Continue</button><button type="button" class="btn" data-tip="Your other campaigns, or a new one." onClick=${shut(onOther)}>Play something else</button></div></div></${Dialog}>`;
}
