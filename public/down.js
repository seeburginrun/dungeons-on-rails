// Ten minutes in the middle of a story with every screen face down. A small step towards an evening on paper.
import { html, useState } from './vendor/preact-htm.js';
import { act, Dialog, Rich } from './ui.js';
import { Locked } from './folk.js';
import { Paper, printPage } from './paper.js';
import { ABILITIES, armorClass, maxHp, mod, saveBonus, signed, skillBonus } from './rules.js';

/** What a roll is called on paper, and what one hero adds to it. */
const rollName = (key, srd) => { const [kind, k] = key.split(':'); return kind === 'skill' ? srd.skills[k].name : `${ABILITIES[k] ?? 'Dice'}${kind === 'save' ? ' save' : ''}`; };
const adds = (h, key, srd) => { const [kind, k] = key.split(':'); return kind === 'skill' ? signed(skillBonus(h, srd, k)) : !ABILITIES[k] ? '' : signed(kind === 'save' ? saveBonus(h, srd, k) : mod(h.abilities[k])); };
const lines = (text) => (text ?? '').split('\n').filter((x) => x.trim()).map((x, i) => html`<p key=${i}>${x}</p>`);

/** The Game Master's page for one scene without screens. */
export function ScenePage({ map, game, srd }) {
  const p = map.scene?.paper, keys = [...new Set((p?.rolls ?? []).map((q) => q.key))], heroes = Object.values(game.heroes);
  if (!p) return null;
  return html`<section class="paper-sheet"><header class="paper-title"><h1>${p.title}</h1><p>Only for the Game Master. About ten minutes, in ${map.name}, with every screen face down.</p></header>
    <div><h2>Read this out</h2>${lines(p.read)}<p><strong>What do you do?</strong></p></div>
    ${p.notes && html`<div><h2>Your notes</h2>${lines(p.notes)}</div>`}
    ${p.rolls.length > 0 && html`<div><h2>Rolls to ask for, if it fits what they do</h2><table><thead><tr><th scope="col">They try to</th><th scope="col">Roll</th><th scope="col">If it works</th><th scope="col">If not</th></tr></thead><tbody>${p.rolls.map((q) => html`<tr key=${q.label}><th scope="row">${q.label}</th><td>d20 + ${rollName(q.key, srd)}, ${q.dc} or more</td><td>${q.success}</td><td>${q.fail}</td></tr>`)}</tbody></table></div>`}
    ${heroes.length > 0 && html`<div><h2>The heroes</h2><table><thead><tr><th scope="col">Who</th><th scope="col">AC</th><th scope="col">HP</th>${keys.map((k) => html`<th scope="col" key=${k}>${rollName(k, srd)}</th>`)}<th scope="col">What changed</th></tr></thead><tbody>${heroes.map((h) => html`<tr key=${h.id}><th scope="row">${h.name}</th><td>${armorClass(h, srd)}</td><td>${h.hp} of ${maxHp(h, srd)}</td>${keys.map((k) => html`<td key=${k}>${adds(h, k, srd)}</td>`)}<td class="paper-blank"></td></tr>`)}</tbody></table></div>`}
    ${p.end && html`<div><h2>How it ends</h2>${lines(p.end)}</div>`}</section>`;
}
const sheets = (game, srd) => Object.values(game.heroes).map((h) => html`<section class="paper-sheet paper-hero" key=${h.id}><${Paper} h=${h} srd=${srd} /></section>`);
const Prints = ({ map, game, srd }) => html`<div class="row">${map.scene?.paper && html`<button type="button" class="btn" onClick=${() => printPage(html`<${ScenePage} map=${map} game=${game} srd=${srd} />`, 'paper--atlas')}>Print my page</button>`}<button type="button" class="btn" onClick=${() => printPage(html`${sheets(game, srd)}`, 'paper--atlas')}>Print the heroes</button></div>`;
/** The scene on the Game Master's own screen, for a table without a printer. */
const SceneWords = ({ map, srd }) => { const p = map.scene?.paper; return p && html`<div class="more"><details><summary>Read this out</summary><${Rich} text=${p.read} /></details><details><summary>Only for you</summary><${Rich} text=${p.notes} /></details><details><summary>Rolls to ask for</summary>${p.rolls.map((q) => html`<p key=${q.label}><strong>${q.label}:</strong> ${rollName(q.key, srd)}, ${q.dc} or more. If it works: ${q.success} If not: ${q.fail}</p>`)}</details><details><summary>How it ends</summary><${Rich} text=${p.end} /></details></div>`; };

/** Getting ready, before the screens go down. */
export function StartDown({ map, game, srd, teach, onClose }) {
  const [busy, setBusy] = useState(false), p = map.scene?.paper;
  const go = async (e) => { const d = e.target.closest('dialog'); setBusy(true); const ok = await act('screensDown', { map: map.id }); setBusy(false); if (ok) d.close(); };
  return html`<${Dialog} title="Ten minutes without screens" onClose=${onClose}><div class="stack"><p>${p ? html`<strong>${p.title}.</strong> A short scene in ${map.name}, on paper.` : 'Play the next bit of the story on paper. Everybody puts their screen face down, and DoR waits.'}</p>
    ${teach && html`<p class="lesson"><strong>Small steps</strong> Ten minutes is enough to find out what everybody still looks up on a screen. Read your page once before you start. If you forget a number, say 10 for easy and 15 for tricky.</p>`}
    <ol class="how"><li>Print your page, and one for each hero. No printer? Copy each hero’s HP, Armour Class and best three skills onto paper.</li><li>Put dice and pencils on the table. No dice? Keep one phone open at its Dice tab.</li><li>Press the gold button. Every screen says to put it face down.</li></ol>
    <${Prints} map=${map} game=${game} srd=${srd} /><${SceneWords} map=${map} srd=${srd} />
    <div class="row row--end"><button type="button" class="btn btn--primary" disabled=${busy} onClick=${go}>Put the screens down</button></div></div></${Dialog}>`;
}

/** Over the Game Master's screen while the others are face down. */
export function ScreensDown({ game, srd, teach, onUp }) {
  const map = game.maps[game.away?.map];
  if (!game.away) return null;
  return html`<${Locked} key=${game.away.id} title="The screens are down"><p>${map?.scene?.paper ? html`You are playing <strong>${map.scene.paper.title}</strong> on paper.` : 'You are playing on paper.'} Turn yours over too, as soon as you can.</p>
    ${teach && html`<p class="lesson"><strong>Say it, roll it, write it</strong> Say what happens, and ask what they do. They roll, add their number and tell you the total. When HP, gold or a bag changes, the player writes it down.</p>`}
    ${map && html`<${SceneWords} map=${map} srd=${srd} /><${Prints} map=${map} game=${game} srd=${srd} />`}
    <p>Finished? The next box asks what changed, so DoR catches up.</p>
    <div class="row row--end"><button type="button" class="btn btn--primary" onClick=${async () => { if (await act('screensUp')) onUp(); }}>Screens up again</button></div></${Locked}>`;
}

/** Over a player's screen and the table. Somebody without a printed page can still look at theirs. */
export function FaceDown({ game }) {
  const [peek, setPeek] = useState(null);
  return game.away && peek !== game.away && html`<${Locked} key=${game.away} title="Put this screen face down"><p>The next bit is on paper. Look at the Game Master, and listen.</p><p>Say what you do. Roll a d20, add your number and say the total. Write down what changes.</p>
    <div class="row row--center"><button type="button" class="btn btn--quiet" onClick=${() => setPeek(game.away)}>I have no paper or dice. Show my screen</button></div></${Locked}>`;
}
