// After an evening on paper: write down what changed, so the heroes and the journal stay up to date.
import { html, useState } from './vendor/preact-htm.js';
import { act, Dialog, Face, toast } from './ui.js';
import { linesOf, thingsOf } from './journal.js';
import { printPage } from './paper.js';
import * as R from './rules.js';

/** One page to write on during the game. */
export const EveningPage = ({ game, srd }) => html`<header class="paper-title"><h1>Our evening on paper</h1><p>Fill this in as you play. Copy it into DoR afterwards, if you like.</p></header>
  <table class="paper-evening"><thead><tr><th scope="col">Hero</th><th scope="col">HP at the end</th><th scope="col">Gold at the end</th><th scope="col">New things</th></tr></thead><tbody>${Object.values(game.heroes).map((h) => html`<tr key=${h.id}><th scope="row">${h.name}</th><td>of ${R.maxHp(h, srd)}</td><td>was ${h.gold}</td><td></td></tr>`)}</tbody></table>
  <section class="paper-lines"><h2>What happened</h2>${Array.from({ length: 14 }, (_, i) => html`<i key=${i}></i>`)}</section>`;

/** scene: only one scene was on paper, so it does not count as the whole evening. */
export function PaperEvening({ game, srd, teach, scene, onClose }) {
  const heroes = Object.values(game.heroes), [rows, setRows] = useState(() => Object.fromEntries(heroes.map((h) => [h.id, { hp: h.hp, gold: h.gold, things: '' }]))), [text, setText] = useState(''), [rails, setRails] = useState(!scene), [busy, setBusy] = useState(false);
  const set = (id, patch) => setRows({ ...rows, [id]: { ...rows[id], ...patch } });
  const save = async (e) => {
    e.preventDefault();
    const d = e.target.closest('dialog');
    setBusy(true);
    const ok = await act('evening', { heroes: Object.fromEntries(heroes.filter((h) => rows[h.id]).map((h) => [h.id, { hp: Number(rows[h.id].hp), gold: Number(rows[h.id].gold), items: thingsOf(rows[h.id].things) }])), lines: linesOf(text), rails });
    setBusy(false);
    if (ok) { toast('The heroes and the journal are up to date.'); d.close(); }
  };
  const number = (h, key, label, max) => html`<label class="field field--num"><span>${label}</span><input type="number" inputmode="numeric" name=${`${key}-${h.id}`} autocomplete="off" required min="0" max=${max} value=${rows[h.id]?.[key]} onInput=${(e) => set(h.id, { [key]: e.target.value })} /></label>`;
  return html`<${Dialog} title=${scene ? 'What changed on paper?' : 'After an evening on paper'} wide onClose=${onClose}><form class="stack" onSubmit=${save}>
    ${teach && html`<p class="lesson"><strong>Let the players tell it</strong> Ask each of them for one thing they remember, and write that down. Next time, read it out before you start.</p>`}
    ${heroes.map((h) => html`<fieldset class="evening" key=${h.id}><legend><${Face} who=${h} size="face--s" />${h.name}</legend>${number(h, 'hp', `HP, of ${R.maxHp(h, srd)}`, R.maxHp(h, srd))}${number(h, 'gold', 'Gold', 999999)}<label class="field"><span>New things</span><input name=${`things-${h.id}`} autocomplete="off" maxlength="600" placeholder="Silver key, 2 torches" value=${rows[h.id]?.things} onInput=${(e) => set(h.id, { things: e.target.value })} /></label></fieldset>`)}
    <label class="field"><span>What happened? Start a new line for each thing.</span><textarea name="evening" rows="6" maxlength="3000" value=${text} onInput=${(e) => setText(e.target.value)}></textarea></label>
    ${!scene && html`<label class="check" data-tip="Gives everyone the last badge."><input type="checkbox" name="rails" checked=${rails} onChange=${(e) => setRails(e.target.checked)} /> We played with the screens off</label>`}
    <p class="muted">Everybody can read this in the journal. ${!scene && 'Did they sleep at the end? Press Rest at the top of your screen afterwards.'}</p>
    <div class="row"><button type="submit" class="btn btn--primary" disabled=${busy}>Save it</button>${!scene && html`<button type="button" class="btn" data-tip="An empty page with every hero on it, to write on while you play." onClick=${() => printPage(html`<${EveningPage} game=${game} srd=${srd} />`)}>Print a page to fill in</button>`}</div></form></${Dialog}>`;
}
