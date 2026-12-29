// The big moments. The table screen fills up for them, and every screen shows how the story ends.
import { html, useEffect, useRef, useState } from './vendor/preact-htm.js';
import { Face, outcomeText, Party, sums } from './ui.js';
import { Aloud } from './aloud.js';
import { Rolled } from './dice.js';
import { sentence } from './journal.js';
import { momentsFor } from './sfx.js';
import { LastPage } from './tale.js';

/** The newest roll, big enough to see from every side of the table. It goes by itself. */
export function TableRoll({ game }) {
  const seen = useRef(null), [id, setId] = useState(null), last = game.rolls.at(-1), r = game.rolls.find((x) => x.id === id), line = r && outcomeText(r);
  useEffect(() => { if (seen.current !== null && last && last.id !== seen.current && last.total != null) setId(last.id); seen.current = last?.id ?? ''; }, [last?.id]);
  useEffect(() => { if (!id) return; const timer = setTimeout(() => setId(null), 6500); return () => clearTimeout(timer); }, [id]);
  return r && html`<div class="table-roll"><div class="row"><${Face} who=${{ ...game.heroes[r.who.heroId], ...r.who }} /><strong>${r.who.name}: ${r.label}${r.kind === 'damage' ? ' damage' : ''}</strong></div><${Rolled} key=${r.id} roll=${r}><strong class="total">${r.total}</strong><p>${sums(r)}</p>${line && html`<p class="outcome">${line}</p>`}</${Rolled}></div>`;
}

/** Shows the moments one after another. A new place takes over from the name of the last one. Each goes by itself, or when somebody presses it. story: only the ones about where they are in the story, and new badges for the hero called mine, for a player's own screen. hold: something else is open, so wait. on: the pieces act things out first, so the big words wait for them. */
export function Moments({ game, story, mine, hold, on }) {
  const last = useRef(null), [queue, setQueue] = useState([]), now = hold ? null : queue[0], next = () => setQueue((q) => q.slice(1));
  useEffect(() => {
    const was = last.current;
    last.current = game;
    for (const m of was && was !== game ? momentsFor(was, game).filter((m) => (story ? m.story || (mine && m.badge === mine) : !m.quiet)) : []) setTimeout(() => setQueue((q) => [...(m.story && !m.party ? q.filter((x) => !x.story || x.party) : q), m]), (m.wait + (m.acted && on ? 1.3 : 0)) * 1000);
  }, [game]);
  useEffect(() => { if (!now) return; const timer = setTimeout(next, now.story ? 7000 : 4500); return () => clearTimeout(timer); }, [now]);
  return html`<div role="status">${now && html`<button type="button" class="moment" key=${now.title + now.text} onClick=${next}>${now.party && html`<${Party} />`}${now.who && html`<${Face} who=${now.who} size="face--moment" />`}<strong>${now.title}</strong><span>${now.text}</span></button>`}</div>`;
}

/** The end of the story, or of today's part of it, on every screen. mine: this player's hero, who comes first. */
export function Ending({ game, mine, onClose }) {
  // A phone does not show that there is more below, so this says so until they get there.
  const page = useRef(null), [more, setMore] = useState(false), look = () => { const el = page.current; if (el) setMore(el.scrollHeight - el.scrollTop - el.clientHeight > 60); };
  useEffect(() => { look(); addEventListener('resize', look); return () => removeEventListener('resize', look); });
  const e = game.ending, [closed, setClosed] = useState(() => localStorage.getItem('dor.ending'));
  if (!e || closed === e.id) return null;
  const me = e.done && e.heroes.find((h) => h.id === mine), heroes = [...e.heroes].sort((a, b) => (b.id === mine) - (a.id === mine)), loot = [...(e.gold ? [`${e.gold} gold`] : []), ...e.items];
  return html`<section class="ending" ref=${page} onScroll=${look} aria-labelledby="ending-title">${e.done && html`<${Party} />`}<div class="ending-page" data-read><${Aloud} /><h1 id="ending-title" tabindex="-1">${e.done ? 'You did it!' : 'That is all for today'}</h1><p>${e.title ?? game.name}</p>
    ${[heroes.filter((h) => h.id === mine), heroes.filter((h) => h.id !== mine)].map((some, i) => html`<div class="loose" key=${i}>${some.length > 0 && html`<ul class="ending-heroes">${some.map((h) => html`<li key=${h.id} class=${h.id === mine ? 'is-mine' : ''}><${Face} who=${game.heroes[h.id] ?? h} size="face--xl" /><strong>${h.name}</strong><span>${h.text}</span>${h.after && html`<span class="after">After that, ${h.name} ${sentence(h.after)}</span>`}</li>`)}</ul>`}
    ${i === 0 && me && html`<div class="ending-ask" key=${me.after ?? ''}>${me.after ? html`<details><summary>Change what you do</summary><${LastPage} hero=${me} was=${me.after} /></details>` : html`<h2>What do you do now?</h2><${LastPage} hero=${me} />`}</div>`}</div>`)}
    ${loot.length > 0 && html`<div><h2>What you found</h2><p>${loot.join(', ')}</p></div>`}
    ${e.next && html`<div><h2>Next time…</h2><p class="ending-next">${e.next}</p></div>`}
    <button type="button" class="btn btn--primary" onClick=${() => { localStorage.setItem('dor.ending', e.id); setClosed(e.id); onClose?.(); }}>Close</button></div>${more && html`<button type="button" class="btn more-below" onClick=${() => page.current.scrollBy({ top: page.current.clientHeight * 0.7, behavior: 'smooth' })}>There is more below</button>`}</section>`;
}
