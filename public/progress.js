// Showing progress: badges, and what the Dungeon Master could teach next.
import { html, useState } from './vendor/preact-htm.js';
import { act, art, Dialog, Face } from './ui.js';
import { CONCEPTS } from './concepts.js';
import { CORE, DM_BADGES, dmBadges, HERO_BADGES, heroBadges, readyFor, teachNext } from './badges.js';
import * as R from './rules.js';

const Medal = ({ mark, pic }) => { const url = art().items?.[pic]; return html`<span class="medal" aria-hidden="true">${url ? html`<img src=${`/uploads/${url}`} alt="" loading="lazy" />` : mark}</span>`; };
const Row = ({ b: [, title, how, mark, pic] }) => html`<li><${Medal} mark=${mark} pic=${pic} /><span><strong>${title}</strong><span class="muted">${how}</span></span></li>`;
/** Badges they have, then the next one to try for. The rest wait behind a button, so the list stays short. */
export function Badges({ title, list, got }) {
  const have = list.filter(([k]) => got.includes(k)), left = list.filter(([k]) => !got.includes(k));
  return html`<section class="block"><h2>${title}</h2><p class="muted">${have.length} of ${list.length}${left.length ? `. Next: ${left[0][2]}` : '. You have them all!'}</p>${have.length > 0 && html`<ul class="badges">${have.map((b) => html`<${Row} key=${b[0]} b=${b} />`)}</ul>`}
    ${left.length > 1 && html`<details class="badges-left"><summary>Badges still to get</summary><ul class="badges">${left.map((b) => html`<${Row} key=${b[0]} b=${b} />`)}</ul></details>`}</section>`;
}
export const HeroBadges = ({ h }) => html`<${Badges} title="My badges" list=${HERO_BADGES} got=${heroBadges(h)} />`;

/** The way to the real goal: the same game with paper and dice, and no screens. */
function OffTheRails({ game, heroes }) {
  const done = game.coach?.deeds?.includes('rails'), ready = readyFor(heroes, (h) => R.tipsFor(game.tips, h.play)), ideas = CONCEPTS.filter(([k]) => CORE.includes(k)).map(([, title]) => title);
  return html`<section class="trail" aria-label="Off the rails"><h2>The goal: play without screens</h2><p>${done ? 'You did it. DoR is here when you want it, but you do not need it.' : 'DoR teaches everyone the game. Then you put the tablets away and play with paper, pencils and dice.'}</p>
    ${!done && html`<ul><li class=${ready === heroes.length ? 'is-done' : ''}>Know the six ideas every game needs: ${ready} of ${heroes.length} players</li><li>Find some dice. One set is enough to share. No dice yet? Keep one phone out, open at its Dice tab</li><li>Print each hero, from the bottom of their page</li><li>Play one evening with the screens off</li></ul><details><summary>The six ideas</summary><p>${ideas.join(', ')}.</p></details><button type="button" class="btn" data-tip="Gives everyone the last badge." onClick=${() => act('offRails')}>We played without screens</button>`}</section>`;
}

/** For the Dungeon Master: one idea to teach next, how far each player is, and their own badges. off: they already know how to run a game. */
export function Teaching({ game, off }) {
  const [n, setN] = useState(0), heroes = Object.values(game.heroes).filter((h) => R.tipsFor(game.tips, h.play)), next = teachNext(heroes), one = next[n % (next.length || 1)];
  return html`${Object.keys(game.heroes).length > 0 && html`<${OffTheRails} game=${game} heroes=${Object.values(game.heroes)} />`}${heroes.length > 0 && html`<section class="trail" aria-label="Teaching the players">${one ? html`<div role="status"><h2>Teach this next: ${one.title}</h2><p>${one.how}</p><p class="muted">New to ${one.who.join(', ')}.</p></div>` : html`<h2>They know every idea you can plan for</h2><p>The rest is up to the dice.</p>`}${next.length > 1 && html`<button type="button" class="btn btn--quiet" onClick=${() => setN(n + 1)}>Another idea</button>`}</section>
    <section class="block"><h2>What they have learned</h2><div class="more">${heroes.map((h) => { const known = CONCEPTS.filter(([k]) => h.learned?.includes(k)), badges = HERO_BADGES.filter(([k]) => heroBadges(h).includes(k)); return html`<details key=${h.id}><summary class="learner"><${Face} who=${h} size="face--s" /><span id=${`learner-${h.id}`}>${h.name}: ${known.length} of ${CONCEPTS.length} ideas</span><progress max=${CONCEPTS.length} value=${known.length} aria-labelledby=${`learner-${h.id}`}></progress></summary><p>${known.length ? `Knows: ${known.map(([, title]) => title).join(', ')}.` : 'Nothing yet. Ideas turn up on their screen the first time each one happens.'}</p>${badges.length > 0 && html`<p>Badges: ${badges.map(([, title]) => title).join(', ')}.</p>`}</details>`; })}</div></section>`}
    <${Badges} title="Your badges" list=${DM_BADGES.filter((b) => !off || !b[5])} got=${dmBadges(game.coach)} />`;
}

/** Asked once, before the first game. Closing it means yes to lessons. */
export function Welcome() {
  const say = (off) => act('coach', { off });
  return html`<${Dialog} title="Have you run a game before?" onClose=${() => say(false)}><div class="stack"><button type="button" class="card choice" onClick=${() => say(false)}><strong>No, teach me as I go</strong><span>You get a short lesson next to each step, and badges for what you learn.</span></button>
    <button type="button" class="card choice" onClick=${() => say(true)}><strong>Yes, I know how to run a game</strong><span>No lessons for you. The players still learn the game on their own screens, and you see what to teach them next.</span></button><p class="muted">You can change this in Settings at any time.</p></div></${Dialog}>`;
}
