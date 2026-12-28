// How to play D&D, to read on any screen or print for the table. Our own words, checked against the free rules (SRD 5.2.1).
import { html, useState } from './vendor/preact-htm.js';
import { Dialog } from './ui.js';
import { printPage } from './paper.js';
import { ABILITIES, ABILITY_HELP, CONDITION_HELP } from './rules.js';

const Pairs = ({ list }) => html`<dl class="pairs">${list.map(([k, v]) => html`<div key=${k}><dt>${k}</dt><dd>${v}</dd></div>`)}</dl>`;
const title = (k) => k[0].toUpperCase() + k.slice(1);
/** Each part has a title and what it says. The last one is for the Dungeon Master. */
export const PARTS = [
  ['What you do', html`<p>You tell a story together. One of you is the Dungeon Master, or DM. The DM describes the world and plays the monsters and everyone you meet. Everybody else plays one hero.</p>
    <p>The DM says what is happening and asks: what do you do? You answer in your own words. If it could go wrong, you roll dice to find out. Then the DM says what changes, and asks again.</p>
    <p>You can try anything your hero could try. Nobody wins or loses the game.</p>`],
  ['The roll that does nearly everything', html`<p>Roll the d20, the die with 20 sides. Add your hero’s number for what you are doing. Reach the target number and it works.</p>
    <p class="say">Fern wants to climb a wet wall. The DM picks 10 as the target. Fern rolls 12, and her Athletics is −1. That makes 11, so up she goes.</p>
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
    <p>The DM can also give you Heroic Inspiration for playing your hero well. Spend it to roll one die again. You have to keep the new roll.</p>`],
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
  ['For the Dungeon Master', html`<p>Ask for a roll when it could go either way and both ways are interesting. Otherwise say yes, and move on.</p>
    <table><thead><tr><th scope="row">How hard?</th>${['Very easy', 'Easy', 'Medium', 'Hard', 'Very hard'].map((x) => html`<td key=${x}>${x}</td>`)}</tr></thead><tbody><tr><th scope="row">Target</th>${[5, 10, 15, 20, 25].map((x) => html`<td key=${x}>${x}</td>`)}</tr></tbody></table>
    <p>If you forget a rule, make a fair guess and look it up afterwards. After a bad roll, change the story: the lock opens, but somebody heard.</p>
    <p>End most of your talking with “What do you do?” Start with whoever has been quiet.</p>`],
];

const Paper = () => html`<header class="paper-title"><h1>How to play D&D</h1><p>From Dungeons on Rails</p></header>
  <div class="paper-columns">${PARTS.map(([name, body]) => html`<section key=${name}><h2>${name}</h2>${body}</section>`)}</div>
  <p class="paper-credit">Includes material from the System Reference Document 5.2.1 by Wizards of the Coast LLC (dndbeyond.com/srd), licensed under CC BY 4.0 (creativecommons.org/licenses/by/4.0/legalcode). DoR changed the wording.</p>`;
/** A button that opens the guide. */
export function HowToPlay({ quiet }) {
  const [open, setOpen] = useState(false);
  return html`<button type="button" class=${quiet ? 'btn btn--quiet' : 'btn'} data-tip="The rules in plain words, to read or print." onClick=${() => setOpen(true)}>How to play</button>
    ${open && html`<${Dialog} title="How to play D&D" wide onClose=${() => setOpen(false)}><div class="stack primer"><div class="more">${PARTS.map(([name, body], i) => html`<details key=${name} open=${i < 2}><summary>${name}</summary>${body}</details>`)}</div>
      <div class="row"><button type="button" class="btn btn--primary" onClick=${() => printPage(html`<${Paper} />`, 'paper--guide')}>Print the guide</button></div></div></${Dialog}>`}`;
}
