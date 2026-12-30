// Showing progress: badges, and what the Game Master could teach next.
import { html, useState } from './vendor/preact-htm.js';
import { act, art, Dialog, Face, Icon } from './ui.js';
import { CONCEPTS } from './concepts.js';
import { CORE, DM_BADGES, DM_SHELVES, dmBadges, GOALS, HERO_BADGES, HERO_SHELVES, heroBadges, readyFor, teachNext } from './badges.js';
import * as R from './rules.js';
import { HowToPlay } from './primer.js';

const Medal = ({ mark, pic }) => { const url = art().items?.[pic]; return html`<span class="medal" aria-hidden="true">${url ? html`<img src=${`/uploads/${url}`} alt="" loading="lazy" />` : mark}</span>`; };
/** One person's cabinet: whose it is, their shelves, the badges they can get, the ones they have, and how many ideas or lessons they know. */
export const heroCase = (h) => ({ id: h.id, name: h.name, who: h, shelves: HERO_SHELVES, list: HERO_BADGES, got: heroBadges(h), known: h.learned?.length ?? 0 });
const dmCase = (game, off) => ({ id: 'dm', name: 'You', shelves: DM_SHELVES, list: DM_BADGES.filter((b) => !off || !b[5]), got: dmBadges(game.coach), known: game.coach?.read?.length ?? 0 });
const having = ({ list, got }) => list.filter(([k]) => got.includes(k)).length;
/** Every badge on its shelf: gold for the ones they have, dim for the ones to come. A full shelf wins a cup. */
export function Cabinet({ cases, onClose }) {
  const [at, setAt] = useState(cases[0].id), [picked, setPicked] = useState(null), one = cases.find((c) => c.id === at) ?? cases[0], { list, got } = one;
  const look = list.find(([k]) => k === picked) ?? list.find(([k]) => !got.includes(k)) ?? list[0], mine = got.includes(look[0]), goal = GOALS[look[0]];
  return html`<${Dialog} title="Trophy cabinet" wide=${true} onClose=${onClose}>
    ${cases.length > 1 && html`<div class="pills" role="group" aria-label="Whose cabinet">${cases.map((c) => html`<button type="button" class="pill cabinet-who" key=${c.id} aria-pressed=${c === one} onClick=${() => { setAt(c.id); setPicked(null); }}>${c.who && html`<${Face} who=${c.who} size="face--s" />`}${c.name} ${having(c)}</button>`)}</div>`}
    <div class="cabinet">${one.shelves.map(([name, keys]) => {
      const here = list.filter(([k]) => keys.includes(k)).sort((a, b) => keys.indexOf(a[0]) - keys.indexOf(b[0])), have = here.filter(([k]) => got.includes(k)).length, full = have === here.length;
      return here.length > 0 && html`<section key=${name}><h2>${name}<span class=${full ? 'cup' : ''}>${full && html`<${Icon} name="del-trophy-cup" />`}${full ? 'Full shelf' : `${have} of ${here.length}`}</span></h2>
        <ul>${here.map(([k, title, , mark, pic]) => html`<li key=${k}><button type="button" class=${got.includes(k) ? '' : 'is-empty'} aria-pressed=${k === look[0]} onClick=${() => setPicked(k)}><${Medal} mark=${mark} pic=${pic} /><span>${title}</span><span class="visually-hidden">${got.includes(k) ? ', won' : ', not yet'}</span></button></li>`)}</ul></section>`; })}</div>
    <div class="plaque" role="status"><strong>${look[1]}${mine ? ': won!' : ''}</strong><p>${look[2]}${!mine && goal > 1 ? ` ${one.known} so far.` : ''}</p></div></${Dialog}>`;
}
/** How many badges so far, the next one to try for, and the way into the cabinet. */
function Badges({ title, cases }) {
  const [open, setOpen] = useState(false), { list, got } = cases[0], n = having(cases[0]), next = list.find(([k]) => !got.includes(k));
  return html`<section class="block"><h2>${title}</h2><p class="learner"><span id="badge-count">${n} of ${list.length}</span><progress max=${list.length} value=${n} aria-labelledby="badge-count"></progress></p><p class="muted">${next ? `Next: ${next[2]}` : 'You have them all!'}</p>
    <button type="button" class="btn" data-tip="Every badge, on its shelf. Fill a shelf to win a cup." onClick=${() => setOpen(true)}><${Icon} name="del-trophy-cup" /> Open the trophy cabinet</button>${open && html`<${Cabinet} cases=${cases} onClose=${() => setOpen(false)} />`}</section>`;
}
export const HeroBadges = ({ h }) => html`<${Badges} title="My badges" cases=${[heroCase(h)]} />`;

/** The way to the real goal: the same game with paper and dice, and no screens. */
function OffTheRails({ game, heroes, onPaper }) {
  const done = game.coach?.deeds?.includes('rails'), ready = readyFor(heroes, (h) => R.tipsFor(game.tips, h.play)), ideas = CONCEPTS.filter(([k]) => CORE.includes(k)).map(([, title]) => title);
  return html`<section class="trail" aria-label="Off the rails"><h2>The goal: play without screens</h2><p>${done ? 'You did it. DoR is here when you want it, but you do not need it.' : 'DoR teaches everyone the game. Then you put the tablets and phones away and play with paper, pencils and dice.'}</p>
    ${!done && html`<ul><li class=${ready === heroes.length ? 'is-done' : ''}>Know the six ideas every game needs: ${ready} of ${heroes.length} players</li><li>Find some dice. One set is enough to share. No dice yet? Keep one phone out, open at its Dice tab</li><li>Print each hero, from the bottom of their page, and the guide: <${HowToPlay} quiet /></li><li>Print the maps, with paper monsters: open Map tools, then press Print the whole story</li><li>Play one evening with the screens off</li></ul><details><summary>The six ideas</summary><p>${ideas.join(', ')}.</p></details>`}<button type="button" class="btn" data-tip="Type in the HP, the gold and what happened, so DoR knows where you are." onClick=${onPaper}>We played on paper</button></section>`;
}

/** For the Game Master: one idea to teach next, how far each player is, and their own badges. off: they already know how to run a game. */
export function Teaching({ game, off, onPaper }) {
  const [n, setN] = useState(0), heroes = Object.values(game.heroes).filter((h) => R.tipsFor(game.tips, h.play)), next = teachNext(heroes), one = next[n % (next.length || 1)];
  return html`${Object.keys(game.heroes).length > 0 && html`<${OffTheRails} onPaper=${onPaper} game=${game} heroes=${Object.values(game.heroes)} />`}${heroes.length > 0 && html`<section class="trail" aria-label="Teaching the players">${one ? html`<div role="status"><h2>Teach this next: ${one.title}</h2><p>${one.how}</p><p class="muted">New to ${one.who.join(', ')}.</p></div>` : html`<h2>They know every idea you can plan for</h2><p>The rest is up to the dice.</p>`}${next.length > 1 && html`<button type="button" class="btn btn--quiet" onClick=${() => setN(n + 1)}>Another idea</button>`}</section>
    <section class="block"><h2>What they have learned</h2><div class="more">${heroes.map((h) => { const known = CONCEPTS.filter(([k]) => h.learned?.includes(k)), badges = HERO_BADGES.filter(([k]) => heroBadges(h).includes(k)); return html`<details key=${h.id}><summary class="learner"><${Face} who=${h} size="face--s" /><span id=${`learner-${h.id}`}>${h.name}: ${known.length} of ${CONCEPTS.length} ideas</span><progress max=${CONCEPTS.length} value=${known.length} aria-labelledby=${`learner-${h.id}`}></progress></summary><p>${known.length ? `Knows: ${known.map(([, title]) => title).join(', ')}.` : 'Nothing yet. Ideas turn up on their screen the first time each one happens.'}</p>${badges.length > 0 && html`<p>Badges: ${badges.map(([, title]) => title).join(', ')}.</p>`}</details>`; })}</div></section>`}
    <${Badges} title="Your badges" cases=${[dmCase(game, off), ...Object.values(game.heroes).map(heroCase)]} />`;
}

/** Asked once, before the first game. Closing it means yes to lessons. */
export function Welcome() {
  const say = (off) => act('coach', { off });
  return html`<${Dialog} title="Have you run a game before?" onClose=${() => say(false)}><div class="stack"><button type="button" class="card choice" onClick=${() => say(false)}><strong>No, teach me as I go</strong><span>You get a short lesson next to each step, and badges for what you learn.</span></button>
    <button type="button" class="card choice" onClick=${() => say(true)}><strong>Yes, I know how to run a game</strong><span>No lessons for you. The players still learn the game on their own screens, and you see what to teach them next.</span></button><p class="muted">You can change this in Settings at any time.</p></div></${Dialog}>`;
}
