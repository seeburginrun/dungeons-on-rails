// Dice for a Dungeon Master who does not know what happens next. Every table is six lines long, so one real die does the same job.
import { html, useState } from './vendor/preact-htm.js';
import { Dialog, Pills } from './ui.js';
import { printPage } from './paper.js';

/** What each number means, and what to do with it. */
export const ANSWERS = [
  ['No, and…', 'It gets worse too. The door is locked, and somebody heard them try.'],
  ['No', 'Say what they find instead, so they have something else to try.'],
  ['No, but…', 'They get something. The guard is not asleep, but he is hungry.'],
  ['Yes, but…', 'It costs something. The rope holds, but it will not hold twice.'],
  ['Yes', 'Say what it looks like, and carry on.'],
  ['Yes, and…', 'Something extra comes with it. There is a way in, and nobody is watching it.'],
];
export const ODDS = [['half', 'It could go either way', 'Roll one die.'], ['likely', 'Probably', 'Roll two dice, and keep the higher.'], ['hardly', 'Probably not', 'Roll two dice, and keep the lower.']];
export const TABLES = {
  trouble: ['Something goes wrong', 'For a bad roll, or when things are too easy.', [
    ['A noise', 'It echoes. Somebody, or something, stops to listen.'], ['Something breaks', 'A strap, a lamp, a floorboard. They can fix it, or do without.'], ['No time', 'The tide, the fire, the footsteps. They have to choose quickly.'],
    ['The wrong person walks in', 'Not a fight yet. What do the heroes say?'], ['They get split up', 'A door shuts, or a floor drops. Keep both halves in the story.'], ['It was a trick', 'The thing they trusted is not what it seemed.']]],
  surprise: ['Something happens', 'For when the story has gone quiet.', [
    ['A stranger needs help', 'One small problem, and it has to be now.'], ['A sign of what is coming', 'Smoke, tracks or a warning, from the next place in your story.'], ['Something from a hero’s past', 'Ask that player: who do you recognise, and why?'],
    ['The weather turns', 'Fog, a storm, or a strange stillness.'], ['Something valuable, out of reach', 'They can see it. Getting it is the fun part.'], ['An animal that wants something', 'It steals, follows or leads the way.']]],
  person: ['How does this person feel?', 'For somebody they meet, before you say a word.', [
    ['Angry', 'They want the heroes gone.'], ['Scared', 'They know something, and look over their shoulder.'], ['Busy', 'They will talk, if somebody helps them finish.'],
    ['Curious', 'They ask more questions than they answer.'], ['Friendly', 'They will help, for a small favour.'], ['Delighted', 'They have been waiting for somebody like this.']]],
};
/** Which die counts, out of the two that were rolled. */
export const counts = (odds, [a, b]) => (odds === 'likely' ? Math.max(a, b) : odds === 'hardly' ? Math.min(a, b) : a);

const rows = (list) => html`<ol class="six">${list.map(([t, about]) => html`<li key=${t}><strong>${t}</strong> ${about}</li>`)}</ol>`;
/** All of it on one page, for a night without a screen. */
const Paper = () => html`<header class="paper-title"><h1>When you do not know</h1><p>For the Dungeon Master. You need one six-sided die, or two.</p></header>
  <section><h2>Is it true? Does it work?</h2><p>Ask a question with a yes or no answer, then roll. If the answer is probably yes, roll two dice and keep the higher. If it is probably no, keep the lower.</p>${rows(ANSWERS)}</section>
  ${Object.values(TABLES).map(([title, when, list]) => html`<section key=${title}><h2>${title}</h2><p>${when}</p>${rows(list)}</section>`)}`;

/** start: the table to open on. */
export function Stuck({ start = 'ask', teach, onClose }) {
  const [what, setWhat] = useState(start), [odds, setOdds] = useState('half'), [got, setGot] = useState(null), [, about, list] = what === 'ask' ? ['', 'Think of a question with a yes or no answer. Is the door locked? Does the guard believe them?', ANSWERS] : TABLES[what], line = got && list[got.n - 1];
  const d6 = () => 1 + Math.floor(Math.random() * 6), roll = () => { const dice = [d6(), d6()]; setGot({ n: what === 'ask' ? counts(odds, dice) : dice[0], dice: what === 'ask' && odds !== 'half' ? dice : dice.slice(0, 1), at: Date.now() }); };
  const pick = (set) => (v) => { set(v); setGot(null); };
  return html`<${Dialog} title="I am stuck" onClose=${onClose}><div class="stack">
    ${teach && html`<p class="lesson"><strong>Nobody knows everything</strong> Every Dungeon Master gets stuck. Say “let me think”, roll, and use the first idea it gives you. If you do not like the answer, ignore it: now you know what you wanted. If the players have a better idea than yours, use theirs.</p>`}
    <${Pills} label="What do you need?" options=${[['ask', 'Yes or no'], ...Object.entries(TABLES).map(([k, [title]]) => [k, title])]} value=${what} onPick=${pick(setWhat)} />
    <p>${about}</p>
    ${what === 'ask' && html`<${Pills} label="How likely is a yes?" options=${ODDS} value=${odds} onPick=${pick(setOdds)} /><p class="muted">${ODDS.find(([k]) => k === odds)[2]}</p>`}
    <div class="row"><button type="button" class="btn btn--primary" onClick=${roll}>${got ? 'Roll again' : 'Roll for me'}</button></div>
    <div role="status">${got && html`<div class="roll-out" key=${got.at}><p>${got.dice.length > 1 ? `You rolled ${got.dice.join(' and ')}. Use the ${got.n}.` : `You rolled ${got.n}.`}</p><p><strong class="stuck-line">${line[0]}</strong></p><p>${line[1]}</p></div>`}</div>
    <details open=${!teach}><summary>With a real die</summary>${rows(list)}</details>
    <div class="row"><button type="button" class="btn" data-tip="All four tables on one sheet of paper. With it, you do not need this screen." onClick=${() => printPage(html`<${Paper} />`)}>Print these tables</button></div></div></${Dialog}>`;
}
