// The journal on every screen, on paper, and "Last time" at the start of an evening.
import { html, useState } from './vendor/preact-htm.js';
import { act, Dialog, Pills, Rich } from './ui.js';
import { KINDS, lastTime, recapWords, sentence, sittings, WRITTEN } from './journal.js';
import { printPage } from './paper.js';
import { HouseRules } from './house.js';
import { HowToPlay } from './primer.js';
import { Agreed } from './folk.js';

const day = (t) => new Date(t).toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' });
const goalOf = (game) => (game.dm ? game.maps[game.activeMap]?.told && game.maps[game.activeMap].scene?.goal : game.story?.goal && !game.story.done && game.story.goal) || '';
// People and clues have a list of their own, so the evenings leave them out.
const evenings = (game) => sittings(game.journal).map((s) => s.filter((e) => !['person', 'clue'].includes(e.kind))).filter((s) => s.length);
const shelf = (game, kinds) => (game.journal ?? []).filter((e) => kinds.includes(e.kind));

/** The whole story on paper, with lines at the end for the players to carry on by hand. */
function Paper({ game }) {
  const people = shelf(game, ['person']), clues = shelf(game, ['clue']), goal = goalOf(game);
  return html`<header class="paper-title"><h1>${game.name}</h1><p>The journal of ${Object.values(game.heroes).map((h) => h.name).join(', ').replace(/, ([^,]*)$/, ' and $1')}</p></header>
    ${goal && html`<section><h2>Our goal</h2><p>${goal}</p></section>`}
    <${Agreed} talk=${game.talk} />
    ${people.length > 0 && html`<section><h2>People we met</h2>${people.map((e) => html`<p key=${e.id}>${sentence(e.text)}</p>`)}</section>`}
    ${clues.length > 0 && html`<section><h2>Clues</h2>${clues.map((e) => html`<p key=${e.id}>${sentence(e.text)}</p>`)}</section>`}
    ${evenings(game).map((s) => html`<section class="paper-day" key=${s[0].id}><h2>${day(s[0].t)}</h2>${s.map((e) => html`<p key=${e.id}>${sentence(e.text)}</p>`)}</section>`)}
    <section class="paper-lines"><h2>What happened next</h2>${Array.from({ length: 9 }, (_, i) => html`<i key=${i}></i>`)}</section>`;
}

function Entries({ entries, rub }) {
  return html`<ul class="waiting">${entries.map((e) => html`<li key=${e.id}><span>${sentence(e.text)}${e.by && html`<span class="skill-help">${e.by} wrote this</span>`}</span>${rub(e) && html`<button type="button" class="btn btn--quiet" aria-label=${`Rub out: ${e.text}`} onClick=${() => act('rubOut', { entry: e.id, ...(rub(e) !== true && { hero: rub(e) }) })}>Rub out</button>`}</li>`)}</ul>`;
}
/** Everything that happened, newest evening first. hero is who is writing. Without one it is the Dungeon Master, or a table that only looks. */
export function Journal({ game, hero, onClose }) {
  const [kind, setKind] = useState('person'), [text, setText] = useState(''), days = evenings(game).reverse(), people = shelf(game, ['person']), clues = shelf(game, ['clue']), goal = goalOf(game), writes = game.dm || hero;
  const rub = (e) => (game.dm ? true : hero && e.hero === hero.id && hero.id);
  const add = async (e) => { e.preventDefault(); if (text.trim() && await act('write', { kind, text, ...(hero && { hero: hero.id }) })) setText(''); };
  return html`<${Dialog} title="Our journal" wide onClose=${onClose}><div class="stack">
    ${goal && html`<p><strong>Our goal:</strong> ${goal}</p>`}
    <${Agreed} talk=${game.talk} />
    ${writes && html`<form class="stack" onSubmit=${add}><${Pills} label="Write something down" options=${WRITTEN.map((k) => [k, { person: 'Somebody we met', clue: 'A clue', note: 'Anything else' }[k]])} value=${kind} onPick=${setKind} />
      <label class="field"><span>${game.dm ? 'Everyone can read this' : 'What do you want to remember?'}</span><input name="journal" autocomplete="off" maxlength="200" placeholder=${KINDS[kind]} value=${text} onInput=${(e) => setText(e.target.value)} /></label><div class="row"><button type="submit" class="btn btn--primary" disabled=${!text.trim()}>Write it down</button></div></form>`}
    ${people.length > 0 && html`<section class="block"><h2>People we met</h2><${Entries} entries=${people} rub=${rub} /></section>`}
    ${clues.length > 0 && html`<section class="block"><h2>Clues</h2><${Entries} entries=${clues} rub=${rub} /></section>`}
    <section class="block"><h2>What happened</h2>${days.length ? html`<div class="more">${days.map((s, i) => html`<details key=${s[0].id} open=${i === 0}><summary>${day(s[0].t)}</summary><${Entries} entries=${s} rub=${rub} /></details>`)}</div>` : html`<p class="muted">Nothing yet. DoR writes down the places you reach, the fights you win and the friends you make.</p>`}</section>
    <div class="row"><button type="button" class="btn" data-tip="The whole story on paper, with empty lines to carry on by hand." onClick=${() => printPage(html`<${Paper} game=${game} />`)}>Print the journal</button><${HowToPlay} /><${HouseRules} game=${game} /></div></div></${Dialog}>`;
}
/** The way in: the newest lines, and a button for the rest. */
export function JournalBlock({ game, hero, children }) {
  const [open, setOpen] = useState(false), latest = (game.journal ?? []).slice(-3).reverse();
  return html`<section class="block"><h2>Our journal</h2>${latest.length ? html`<ul class="gains">${latest.map((e) => html`<li key=${e.id}>${sentence(e.text)}</li>`)}</ul>` : html`<p class="muted">Met somebody? Found a clue? Write it down. DoR adds the big things by itself.</p>`}
    <div class="row"><button type="button" class="btn" data-tip="Who you met, what you found out, and everything that happened. You can print it." onClick=${() => setOpen(true)}>Open the journal</button>${children}</div>${open && html`<${Journal} game=${game} hero=${hero} onClose=${() => setOpen(false)} />`}</section>`;
}

/** For the Dungeon Master: words about last time, to change, read out and show. */
export function TellRecap({ game, teach, onClose }) {
  const [text, setText] = useState(() => recapWords(lastTime(game.journal) ?? sittings(game.journal).at(-1) ?? [], goalOf(game)));
  const go = async (e, data) => { const d = e.target.closest('dialog'); if (await act('recap', data)) d.close(); };
  return html`<${Dialog} title="Last time…" onClose=${onClose}><div class="stack">${teach && html`<p class="lesson"><strong>Let the players go first</strong> Ask: who remembers what happened last time? Give them a minute. What they remember is what they liked. Then read this out to fill in the gaps.</p>`}
    <label class="field"><span>What happened, in your words</span><textarea name="recap" rows="9" maxlength="2000" value=${text} onInput=${(e) => setText(e.target.value)}></textarea></label>
    <div class="row row--end"><button type="button" class="btn" data-tip="Nothing shows on the players’ screens." onClick=${(e) => go(e, { text: '' })}>I have told them</button><button type="button" class="btn btn--primary" disabled=${!text.trim()} onClick=${(e) => go(e, { text })}>Show it on every screen</button></div></div></${Dialog}>`;
}
/** The same words on the players' screens and the table, until each one closes them. */
export function Recap({ game }) {
  const r = game.recap, [closed, setClosed] = useState(() => localStorage.getItem('dor.recap'));
  if (!r || closed === r.id) return null;
  return html`<section class="ending" aria-labelledby="recap-title"><div class="ending-page"><h1 id="recap-title" tabindex="-1">Last time…</h1><div class="recap"><${Rich} text=${r.text} /></div><p>What else do you remember? Tell everyone.</p>
    <button type="button" class="btn btn--primary" onClick=${() => { localStorage.setItem('dor.recap', r.id); setClosed(r.id); }}>We are ready</button></div></section>`;
}
