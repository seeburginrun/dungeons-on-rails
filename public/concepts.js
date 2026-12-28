// The big ideas of D&D, one at a time. A player meets each one when it first happens to their hero, and keeps it.
import { html, useState } from './vendor/preact-htm.js';

const mine = (game, h) => game.rolls.filter((r) => r.who.heroId === h.id);
/** Each has a key, a title, words for the player, and when it is happening. waiting: the rolls they still owe. Most urgent first. */
export const CONCEPTS = [
  ['down', 'Out cold', 'At 0 HP your hero falls asleep. They are not dead. On each of your turns you roll a death save, and 10 or more is good. A friend who heals you wakes you up.', (g, h) => h.hp <= 0],
  ['save', 'Saving throws', 'Something is happening to you! This roll is your hero trying to dodge it, shake it off or stay brave. You do not choose it, but everyone gets a chance.', (g, h, w) => w.some((q) => q.key.startsWith('save:')) || mine(g, h).some((r) => / save$/.test(r.label) && r.kind === 'check' && r.label !== 'Death save')],
  ['initiative', 'Initiative', 'When a fight starts, everyone rolls. The highest number goes first, and then you go round in that order until the fight is over.', (g) => !!g.encounter],
  ['star', 'Heroic Inspiration', 'The Dungeon Master gave you a star for playing your hero well. When a roll goes badly, use the star to roll again. You must keep the new roll. You can hold one star at a time.', (g, h) => !!h.star],
  ['advantage', 'Advantage', 'A friend helped you, or you had a clever plan. You roll two d20s and keep the higher one.', (g, h, w) => [...w, ...mine(g, h)].some((r) => r.adv === 'advantage')],
  ['disadvantage', 'Disadvantage', 'Something is in your way, such as the dark or a monster next to you when you shoot. You roll two d20s and keep the lower one.', (g, h, w) => [...w, ...mine(g, h)].some((r) => r.adv === 'disadvantage')],
  ['friends', 'Not every monster is an enemy', 'You made a friend instead of a fight. That counts as winning too.', (g) => Object.values(g.map?.tokens ?? {}).some((t) => t.friend)],
  ['crit', 'A natural 20', 'You rolled a 20 on the die. An attack always hits, and you roll all its damage dice twice. Players call this a critical hit.', (g, h) => mine(g, h).some((r) => r.crit && r.kind === 'attack')],
  ['roleplay', 'Being your hero', 'You can talk to anyone you meet, even a rat. Use your hero’s voice, or say it like a story: “Fern offers it some cheese.” The Dungeon Master answers for everyone else.', (g) => !g.encounter && Object.values(g.map?.tokens ?? {}).some((t) => !t.heroId && t.status !== 'Down')],
  ['armour', 'Armour Class', 'To hit somebody, your d20 and your bonus have to reach their Armour Class. Heavy armour and quick feet make that number higher.', (g, h) => mine(g, h).some((r) => r.kind === 'attack' && r.total != null)],
  ['check', 'Ability checks', 'When you try something that could go wrong, you roll a d20 and add what your hero is good at. A low roll makes the story change. It does not end it.', (g, h) => mine(g, h).some((r) => r.kind === 'check' && r.label !== 'Initiative')],
  ['slots', 'Spell slots', 'Cantrips are free, but bigger spells use up a slot. When the slots are gone, your hero needs a long rest to get them back. Save one for a hard moment.', (g, h) => h.slotsUsed.some(Boolean)],
  ['rest', 'Resting', 'In a short rest you roll dice to get HP back. After a long rest, which is a night’s sleep, you get everything back.', (g) => !!g.resting],
];

const keyFor = (h) => `dor.learned.${h.id}`, read = (h) => JSON.parse(localStorage.getItem(keyFor(h)) ?? '[]');
/** The new idea to show now, or null. */
export const newIdea = (game, h, waiting, known) => CONCEPTS.find(([k, , , now]) => !known.includes(k) && now(game, h, waiting)) ?? null;
/** What this hero's player has learned on this device: [keys, add]. */
export function useLearned(h) {
  const [, look] = useState(0);
  return [h ? read(h) : [], (k) => { localStorage.setItem(keyFor(h), JSON.stringify([...new Set([...read(h), k])])); look((n) => n + 1); }];
}
export const NewIdea = ({ idea: [key, title, text], onDone }) => html`<section class="learned-card" aria-label="Something new"><p class="learned-lead">New idea</p><h2>${title}</h2><p>${text}</p><button type="button" class="btn" onClick=${() => onDone(key)}>Got it</button></section>`;
export const Learned = ({ known }) => { const got = CONCEPTS.filter(([k]) => known.includes(k)); return got.length > 0 && html`<section class="block"><h2>Things I have learned</h2><p class="muted">${got.length === CONCEPTS.length ? 'You know them all. You can play D&D anywhere.' : `${got.length} of ${CONCEPTS.length}. The others turn up when they happen to you.`}</p><div class="more">${got.map(([k, title, text]) => html`<details key=${k}><summary>${title}</summary><p>${text}</p></details>`)}</div></section>`; };
