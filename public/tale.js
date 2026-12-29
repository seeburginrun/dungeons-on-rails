// What becomes of the heroes when a story is over, and the finished stories, kept to print and read again.
import { html, useState } from './vendor/preact-htm.js';
import { act, Dialog, Face } from './ui.js';
import { sentence } from './journal.js';
import { printPage } from './paper.js';

const IDEAS = ['goes home, and sleeps for three days', 'opens a small inn with a very large kitchen', 'sets off alone, to find the edge of the map', 'teaches the village children everything', 'buys a boat, and only then learns to sail', 'writes it all down, and makes it sound braver', 'goes back for the friends they made on the way', 'hangs up their boots, and takes them down again a week later', 'keeps one small thing from the adventure in a pocket', 'cannot sleep, because one question was never answered', 'visits everyone who helped, with a cake', 'follows a rumour about something far worse'];
const some = (n) => IDEAS.map((x) => [Math.random(), x]).sort((a, b) => a[0] - b[0]).slice(0, n).map(([, x]) => x);

/** One hero's last page. The player writes it, or the Dungeon Master does it for them. */
export function LastPage({ hero, was = '', dm }) {
  const [text, setText] = useState(was), [ideas, setIdeas] = useState(() => some(3)), same = text.trim() === was;
  const send = (e) => { e.preventDefault(); if (text.trim() && !same) act('epilogue', { hero: hero.id, text }); };
  return html`<form class="stack last-page" onSubmit=${send}><label class="field"><span>After that, ${hero.name}…</span><input name=${`after-${hero.id}`} autocomplete="off" maxlength="200" value=${text} onInput=${(e) => setText(e.target.value)} /></label>
    <div class="pills" role="group" aria-label=${`Ideas for ${hero.name}`}>${!dm && ideas.map((x) => html`<button type="button" class="pill" key=${x} aria-pressed=${text === x} onClick=${() => setText(x)}>${x}</button>`)}<button type="button" class="btn btn--quiet" onClick=${() => { const next = some(3); setIdeas(next); if (dm) setText(next[0]); }}>${dm ? 'Idea' : 'Other ideas'}</button></div>
    <div class="row"><button type="submit" class="btn btn--primary" disabled=${!text.trim() || same}>${was ? 'Change it' : dm ? 'Write it down' : 'That is my ending'}</button></div></form>`;
}

/** A finished story on paper: how it went, then a page for each hero. */
function Paper({ tale: t }) {
  const found = [...(t.gold ? [`${t.gold} gold`] : []), ...t.items];
  return html`<header class="paper-title"><h1>${t.title}</h1><p>${t.heroes.map((h) => h.name).join(', ').replace(/, ([^,]*)$/, ' and $1')}. ${new Date(t.t).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' })}</p></header>
    ${t.lines.length > 0 && html`<section><h2>What happened</h2><p class="paper-tale">${t.lines.map(sentence).join(' ')}</p></section>`}
    ${found.length > 0 && html`<section><h2>What they found</h2><p>${sentence(found.join(', '))}</p></section>`}
    <section><h2>What became of them</h2>${t.heroes.map((h) => html`<article class="paper-day" key=${h.id}><h3>${h.name}${h.about ? `, ${h.about}` : ''}</h3><p>Best moment: ${sentence(h.text)}</p>${h.after ? html`<p>After that, ${h.name} ${sentence(h.after)}</p>` : html`<p>After that…</p><div class="paper-lines"><i></i><i></i></div>`}</article>`)}</section>
    ${t.next && html`<section><h2>But…</h2><p>${t.next}</p></section>`}`;
}
export const printTale = (tale) => printPage(html`<${Paper} tale=${tale} />`);

/** For the Dungeon Master: go round the table once more. */
export function Farewell({ game, teach }) {
  const e = game.ending, tale = (game.tales ?? []).find((t) => t.id === e?.id);
  if (!e?.done || !tale) return null;
  const heroes = tale.heroes.filter((h) => game.heroes[h.id]), left = heroes.filter((h) => !h.after), all = !left.length;
  return html`<section class="block"><h2>What becomes of them?</h2>${teach && html`<p class="lesson"><strong>Say goodbye properly</strong> Ask each player in turn: what does your hero do now? Do not decide it for them. Repeat what they say in your story voice, and add one good detail. Then stop. The last word belongs to a player.</p>`}
    <p class="say">${all ? `And that is the story of ${tale.title}. The end.` : `The story is over. ${left[0].name}, what do you do now?`}</p>
    <p class="muted">Players can write it on their own screens. You can write it here for anyone who would sooner say it.</p>
    ${heroes.map((h) => html`<${LastPage} key=${h.id + (h.after ?? '')} hero=${h} was=${h.after} dm />`)}
    <div class="row"><button type="button" class="btn" data-tip="How it went, and what became of each hero. An empty page gets lines to write on by hand." onClick=${() => printTale(tale)}>Print the story</button></div></section>`;
}

/** Every story they finished. */
export function Shelf({ game }) {
  const [open, setOpen] = useState(null), tales = (game.tales ?? []).slice().reverse(), t = tales.find((x) => x.id === open);
  return tales.length > 0 && html`<section class="block"><h2>Stories we finished</h2><ul class="waiting">${tales.map((x) => html`<li key=${x.id}><button type="button" class="linky" onClick=${() => setOpen(x.id)}>${x.title}</button><span class="muted">${new Date(x.t).toLocaleDateString()}</span></li>`)}</ul>
    ${t && html`<${Dialog} title=${t.title} onClose=${() => setOpen(null)}><div class="stack">${t.lines.length > 0 && html`<p>${t.lines.map(sentence).join(' ')}</p>`}
      ${t.heroes.map((h) => html`<div class="person" key=${h.id}><${Face} who=${game.heroes[h.id] ?? h} size="face--l" /><div><h2>${h.name}</h2><p>${sentence(h.text)}</p>${h.after && html`<p>After that, ${h.name} ${sentence(h.after)}</p>`}</div></div>`)}
      <div class="row"><button type="button" class="btn" onClick=${() => printTale(t)}>Print the story</button></div></div></${Dialog}>`}</section>`;
}
