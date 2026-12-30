// A hero's spells and magic items as cards to cut out and hold.
import { html } from './vendor/preact-htm.js';
import { useMagic } from './library.js';
import { printPage } from './paper.js';
import { ABILITIES, RARITY } from './rules.js';
import { Thing } from './ui.js';

/** Longer rules than this get a card of double width, to fold in the middle. */
const LONG = 850;
const Card = ({ id, spell, name, kind, facts = [], text }) => html`<article class=${text.length > LONG ? 'is-wide' : ''}><header><${Thing} id=${id} name=${spell ? '' : name} spell=${spell} /><div><h2>${name}</h2><p>${kind}</p></div></header>${facts.length > 0 && html`<p class="card-facts">${facts.map(([k, v]) => html`<span key=${k}><strong>${k}</strong> ${v}</span>`)}</p>`}<div class="card-text">${text.split('\n').filter((l) => l.trim()).map((l, i) => html`<p key=${i}>${l}</p>`)}</div></article>`;
function Cards({ h, srd, items }) {
  const spells = [...new Set(h.spells)].filter((k) => srd.spells[k]).sort((a, b) => srd.spells[a].level - srd.spells[b].level || srd.spells[a].name.localeCompare(srd.spells[b].name));
  return html`<header class="paper-title"><h1>Cards for ${h.name}</h1><p>Cut along the lines. Fold the wide ones in the middle.</p></header><div class="paper-cards">
    ${spells.map((k) => { const s = srd.spells[k]; return html`<${Card} key=${k} id=${k} spell name=${s.name} kind=${s.level ? `Level ${s.level} spell. Uses a slot.` : 'Cantrip. Use it any time.'} facts=${[['Time', s.time], ['Range', s.range], ['Lasts', `${s.duration}${s.conc && !/concentration/i.test(s.duration) ? ', concentration' : ''}`], ...(s.dice ? [['Roll', `${s.dice}${s.type ? ` ${s.type.toLowerCase()}` : ''}`]] : []), ...(s.save ? [['They save with', ABILITIES[s.save]]] : [])]} text=${s.text} />`; })}
    ${items.map((i) => html`<${Card} key=${i.name} name=${i.name} kind=${`${RARITY[i.rare]} ${i.kind.toLowerCase()}.${i.bond ? ' Bond with it in a short rest first.' : ''}`} text=${i.text} />`)}</div>`;
}
/** Only there when the hero has something to put on a card. */
export function PrintCards({ h, srd }) {
  const magic = useMagic(), items = magic.filter((i) => h.gear.some((g) => g.name.toLowerCase() === i.name.toLowerCase()));
  return items.length || h.spells.some((k) => srd.spells[k]) ? html`<button type="button" class="btn btn--quiet" data-tip="A card for each spell and each magic item, to hold in your hand at the table." onClick=${() => printPage(html`<${Cards} h=${h} srd=${srd} items=${items} />`, 'paper--cards')}>Print my cards</button>` : null;
}
