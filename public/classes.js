// The guide to a class, to read or print.
import { html, useState } from './vendor/preact-htm.js';
import { Dialog } from './ui.js';
import { printPage } from './paper.js';
import { GUIDES } from './guides.js';
import { READY_SPELLS } from './rules.js';

function Guide({ k, srd, level = 1 }) {
  const g = GUIDES[k], first = (READY_SPELLS[k] ?? []).map((s) => srd.spells[s]?.name).filter(Boolean), next = g.later.filter(([l]) => l > level);
  return html`<p><strong>Is this you?</strong> ${g.like}</p>
    <section><h2>On your turn in a fight</h2><ol>${g.turn.map((x) => html`<li key=${x}>${x}</li>`)}</ol></section>
    <section><h2>Watch out</h2><p>${g.care}</p></section>
    <section><h2>With your friends</h2><p>${g.friends}</p></section>
    ${first.length > 0 && html`<section><h2>Good first spells</h2><p>${first.join(', ')}.</p></section>`}
    ${next.length > 0 && html`<section><h2>What you get later</h2><dl class="pairs">${next.map(([l, name, what]) => html`<div key=${name}><dt>Level ${l}: ${name}</dt><dd>${what}</dd></div>`)}</dl></section>`}`;
}
/** A button that opens the guide to one class. */
export function ClassGuide({ k, srd, level }) {
  const [open, setOpen] = useState(false), cls = srd.classes[k], title = `How to play a ${cls.name.toLowerCase()}`.replace(/ a (?=[aeiou])/, ' an ');
  if (!GUIDES[k]) return null;
  return html`<button type="button" class="btn btn--quiet" data-tip="What to do on a turn, what to watch for, and what you get later." onClick=${() => setOpen(true)}>${title}</button>
    ${open && html`<${Dialog} title=${title} onClose=${() => setOpen(false)}><div class="stack class-guide"><${Guide} k=${k} srd=${srd} level=${level} /><div class="row"><button type="button" class="btn" onClick=${() => printPage(html`<header class="paper-title"><h1>${title}</h1><p>From Dungeons on Rails</p></header><${Guide} k=${k} srd=${srd} level=${level} />`)}>Print this guide</button></div></div></${Dialog}>`}`;
}
