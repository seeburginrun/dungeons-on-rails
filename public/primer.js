// How to play, to read on any screen or print for the table. Our own words, checked against the free rules (SRD 5.2.1).
import { html, useState } from './vendor/preact-htm.js';
import { Dialog } from './ui.js';
import { printPage } from './paper.js';
import { ABILITIES, ABILITY_HELP, CONDITION_HELP } from './rules.js';

const Pairs = ({ list }) => html`<dl class="pairs">${list.map(([k, v]) => html`<div key=${k}><dt>${k}</dt><dd>${v}</dd></div>`)}</dl>`;
const title = (k) => k[0].toUpperCase() + k.slice(1);
/** Each part has a title and what it says. The last one is for the Game Master. */
export const PARTS = [
  ['What you do', html`<p>You tell a story together. One of you is the Game Master, or GM. The GM describes the world and plays the monsters and everyone you meet. Everybody else plays one hero.</p>
    <p>The GM says what is happening and asks: what do you do? You answer in your own words. If it could go wrong, you roll dice to find out. Then the GM says what changes, and asks again.</p>
    <p>You can try anything your hero could try. Nobody wins or loses the game.</p>`],
  ['The roll that does nearly everything', html`<p>Roll the d20, the die with 20 sides. Add your hero’s number for what you are doing. Reach the target number and it works.</p>
    <p class="say">Fern wants to climb a wet wall. The GM picks 10 as the target. Fern rolls 12, and her Athletics is −1. That makes 11, so up she goes.</p>
    <${Pairs} list=${[['Ability check', 'You try something: climb, sneak, spot a trap, tell a fib.'], ['Attack roll', 'You try to hit somebody. The target is their Armour Class.'], ['Saving throw', 'Something happens to you, such as poison or a falling rock. You roll to dodge it or shake it off.']]} />`],
  ['The dice', html`<p>A “d” and a number means a die with that many sides. The set has a d4, d6, d8, d10, d12 and d20.</p>
    <p><strong>2d6 + 3</strong> means: roll two d6, add them up, then add 3. Rolls of 4 and 2 make 9.</p>
    <p>For a d100, roll two d10s. One gives the tens and the other gives the ones.</p>`],
  ['What your hero is good at', html`<p>Six abilities describe your hero. Each has a score, and the score gives you the number to add.</p>
    <${Pairs} list=${Object.keys(ABILITIES).map((k) => [ABILITIES[k], `${ABILITY_HELP[k]}.`])} />
    <table><thead><tr><th scope="row">Score</th>${['8–9', '10–11', '12–13', '14–15', '16–17', '18–19', '20'].map((x) => html`<td key=${x}>${x}</td>`)}</tr></thead><tbody><tr><th scope="row">Add</th>${['−1', '0', '+1', '+2', '+3', '+4', '+5'].map((x) => html`<td key=${x}>${x}</td>`)}</tr></tbody></table>
    <p>Your hero has trained in some skills, weapons and saves. For those, add your proficiency bonus as well: +2 at level 1, growing to +6 at level 17. Your hero sheet has done this sum for you.</p>`],
  ['Two dice: advantage and disadvantage', html`<p>When something helps you, you have advantage. Roll two d20s and keep the higher. A friend can help you, or your plan can be clever.</p>
    <p>When something gets in your way, you have disadvantage. Roll two and keep the lower. If you have both, they cancel out and you roll one die.</p>
    <p>The GM can also give you Heroic Inspiration for playing your hero well. Spend it to roll one die again. You have to keep the new roll.</p>`],
  ['Your turn in a fight', html`<p>Everyone rolls a d20 and adds their initiative. The highest goes first. You keep that order, round after round, until the fight ends.</p><p>On your turn you can move and do one main thing, called an action. Move before it, after it, or a bit of both. Most heroes move 30 feet, which is 6 squares.</p>
    <${Pairs} list=${[['Attack', 'Hit with a weapon or your fists.'], ['Magic', 'Cast a spell or use a magic item.'], ['Dash', 'Move again, as far as your speed.'], ['Dodge', 'Attacks against you roll two dice and keep the lower.'], ['Disengage', 'Walk away without anybody getting a free hit on you.'], ['Help', 'Give a friend advantage.'], ['Hide', 'Roll Stealth to get out of sight.'], ['Ready', 'Wait for something to happen, then act.']]} />
    <p>Some powers and spells say <strong>bonus action</strong>. You can use one of those on your turn too. A <strong>reaction</strong> is a quick answer between turns, and you get one each round. The usual one: a monster walks away from you, so you take a swing at it.</p>`],
  ['Hitting and getting hurt', html`<p>Roll a d20 and add the attack’s number. If you reach their Armour Class, you hit. Roll the damage dice and take that off their hit points, or HP.</p>
    <p>A 20 on the die always hits, and you roll the damage dice twice. That is a critical hit. A 1 always misses.</p>
    <p>At 0 HP your hero passes out. On each of your turns, roll a d20 and add nothing. 10 or more is a good roll. Three good ones and you are safe. Three bad ones and your hero dies. A 1 counts as two bad rolls. A 20 wakes you up with 1 HP.</p>
    <p>Any healing wakes you up, so tell your friends.</p>`],
  ['Magic', html`<p>Cantrips are small spells. Cast them as often as you like. Bigger spells use up a spell slot, and your hero has a few of those each day. A big slot can make a small spell stronger.</p>
    <p>For some spells you roll to hit. For others the target makes a saving throw against your spell save DC, which is on your sheet.</p>
    <p>If a spell needs <strong>concentration</strong>, you can keep one of those going at a time. When you get hurt, make a Constitution save. The target is 10, or half the damage if that is higher. Miss it and the spell stops.</p>`],
  ['Resting', html`<${Pairs} list=${[['Short rest', 'One hour. Roll some of your hit dice, add your Constitution to each, and get that many HP back. You have one hit die for each level.'], ['Long rest', 'Eight hours, once a day. You get back all your HP, hit dice and spell slots.']]} />`],
  ['When something is wrong with you', html`<${Pairs} list=${Object.entries(CONDITION_HELP).map(([k, v]) => [title(k), v])} />`],
  ['For the Game Master', html`<p>Ask for a roll when it could go either way and both ways are interesting. Otherwise say yes, and move on.</p>
    <table><thead><tr><th scope="row">How hard?</th>${['Very easy', 'Easy', 'Medium', 'Hard', 'Very hard'].map((x) => html`<td key=${x}>${x}</td>`)}</tr></thead><tbody><tr><th scope="row">Target</th>${[5, 10, 15, 20, 25].map((x) => html`<td key=${x}>${x}</td>`)}</tr></tbody></table>
    <p>If you forget a rule, make a fair guess and look it up afterwards. After a bad roll, change the story: the lock opens, but somebody heard.</p>
    <p>End most of your talking with “What do you do?” Start with whoever has been quiet.</p>`],
];

// One round as it sounds at a table: who says it, and the words, the dice and the pencil.
const ROUND = [
  ['Game Master', 'Fern, you rolled 17, so you go first. Two goblins block the path, four squares away. What do you do?'],
  ['Fern', 'I shoot the one with the big hat!', 'She rolls 12 on the d20. Her bow adds 5. “17!”'],
  ['Game Master', 'That hits. Roll your damage.', 'The goblin’s Armour Class is 15, and 17 beats it.'],
  ['Fern', 'Seven!', 'She rolls 4 on a d6, and adds 3.'],
  ['Game Master', 'Your arrow goes straight through the hat. The goblin squeals, and runs at Bo.', 'Crosses out 10 next to Goblin 1, and writes 3. Rolls 9 and adds 4: 13. Bo’s Armour Class is 16, so it misses.'],
  ['Game Master', 'Its blade bounces off your shield. Bo, what do you do?'],
  ['Bo', 'Can I push it into the stream?'],
  ['Game Master', 'Good idea! Try it. Roll Athletics, and you need 12.', 'There is no page for this. It sounds tricky, so 12 is a fair guess.'],
  ['Bo', 'Thirteen!', 'He rolls 8, and his Athletics adds 5.'],
  ['Game Master', 'Splash! It is on its back in the water.', 'Writes “prone” next to Goblin 1. Then Goblin 2 shoots at Fern: 16 and 4 makes 20. Her Armour Class is 14, so it hits. 5 on a d6, and 2 more, is 7 damage.'],
  ['Fern', 'Ow. I am on 2!', 'She had 9 HP. She crosses it out on her page, and writes 2.'],
  ['Game Master', 'That was everybody. Fern, it is your turn again. You are hurt, and one goblin is in the stream. What do you do?', 'Crosses out round 1.'],
];
const Pen = ({ was, now }) => html`<span class="pen">${was && html`<s>${was}</s> `}${now}</span>`;
const RoundWords = () => html`<dl class="round">${ROUND.map(([who, says, does], i) => html`<div key=${i}><dt>${who}</dt><dd>“${says}”${does && html` <em>${does}</em>`}</dd></div>`)}</dl>
  <p>This is the Game Master’s fight sheet afterwards. The slanted words are pencil.</p>
  <table><thead><tr><th scope="col">Rolled</th><th scope="col">Who</th><th scope="col">AC</th><th scope="col">HP</th><th scope="col">Conditions</th></tr></thead><tbody>
    <tr><td><${Pen} now="17" /></td><th scope="row">Fern</th><td>14</td><td><${Pen} was="9" now="2" /></td><td></td></tr>
    <tr><td><${Pen} now="14" /></td><th scope="row">Goblin 1</th><td>15</td><td><${Pen} was="10" now="3" /></td><td><${Pen} now="prone, until its turn" /></td></tr>
    <tr><td><${Pen} now="9" /></td><th scope="row">Bo</th><td>16</td><td>12</td><td></td></tr>
    <tr><td><${Pen} now="5" /></td><th scope="row">Goblin 2</th><td>15</td><td>10</td><td></td></tr></tbody></table>`;
PARTS.splice(-1, 0, ['One round on paper', html`<${RoundWords} />`]);
/** The same round on a page of its own, for the booklet. */
export const RoundOnPaper = () => html`<section class="paper-sheet"><header class="paper-title"><h1>One round on paper</h1><p>What everybody says, rolls and writes down.</p></header><${RoundWords} /></section>`;

const Paper = () => html`<header class="paper-title"><h1>How to play</h1><p>From Dungeons on Rails</p></header>
  <div class="paper-columns">${PARTS.map(([name, body]) => html`<section key=${name}><h2>${name}</h2>${body}</section>`)}</div>
  <p class="paper-credit">Includes material from the System Reference Document 5.2.1 by Wizards of the Coast LLC (dndbeyond.com/srd), licensed under CC BY 4.0 (creativecommons.org/licenses/by/4.0/legalcode). DoR changed the wording.</p>`;
/** A button that opens the guide. */
export function HowToPlay({ quiet }) {
  const [open, setOpen] = useState(false);
  return html`<button type="button" class=${quiet ? 'btn btn--quiet' : 'btn'} data-tip="The rules in plain words, to read or print." onClick=${() => setOpen(true)}>How to play</button>
    ${open && html`<${Dialog} title="How to play" wide onClose=${() => setOpen(false)}><div class="stack primer"><div class="more">${PARTS.map(([name, body], i) => html`<details key=${name} open=${i < 2}><summary>${name}</summary>${body}</details>`)}</div>
      <div class="row"><button type="button" class="btn btn--primary" onClick=${() => printPage(html`<${Paper} />`, 'paper--guide')}>Print the guide</button></div></div></${Dialog}>`}`;
}
