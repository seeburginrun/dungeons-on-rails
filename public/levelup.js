// Going up a level: what the hero gets, and what the player picks.
import { html, useState } from './vendor/preact-htm.js';
import * as R from './rules.js';
import * as G from './grow.js';
import { act, Dialog, Rules, toast } from './ui.js';
import { SpellPicker, toggle } from './sheet.js';

export function LevelChoice({ h, srd, onClose }) {
  const play = R.PLAY[h.play] ?? R.PLAY.adult, ready = (feat) => G.readyPicks(h, srd, feat);
  // At 8+ good choices are already made, and any of them can be changed.
  const [picks, setPicks] = useState(() => (play.few ? ready() : G.NO_PICKS)), g = G.levelGains(h, srd, picks), choices = Object.values(g.need).some(Boolean), [busy, setBusy] = useState(false), set = (k, v) => setPicks({ ...picks, [k]: v });
  const go = async (e) => {
    const d = e.target.closest('dialog'), problem = G.levelProblem(h, srd, picks);
    if (problem) return toast(problem);
    setBusy(true);
    if (await act('levelUp', { hero: h.id, picks })) d.close(); else setBusy(false);
  };
  // Another feat brings other questions, so the answers to the old ones go.
  const setFeat = (feat) => setPicks(play.few ? ready(feat) : { ...picks, feat: [feat], boost: [], skills: [], list: [], minor: [], first: [], styles: [] });
  const left = (k) => { const n = g.need[k] - picks[k].length; return html`<p class="muted" role="status">${n > 0 ? `${n} more to pick.` : 'All picked.'}</p>`; };
  const cards = (k, options) => html`<div class="cards">${options.map(([id, name, text]) => html`<button type="button" class="card" key=${id} aria-pressed=${picks[k].includes(id)} disabled=${picks[k].length >= g.need[k] && !picks[k].includes(id)} onClick=${() => set(k, toggle(picks[k], id))}><strong>${name}</strong><span>${text}</span></button>`)}</div>`;
  const spells = (k, level, cls = h.class) => { const at = picks[k].filter((id) => srd.spells[id].level === level).length; return html`<${SpellPicker} cls=${cls} srd=${srd} brief=${play.brief} level=${level} skip=${h.spells} chosen=${picks[k]} max=${at + g.need[k] - picks[k].length} onToggle=${(id) => set(k, toggle(picks[k], id))} />`; };
  const foldIn = (words, body) => (play.few ? html`<details><summary>${words}</summary>${body}</details>` : body), fold = (k, body) => foldIn(`${picks[k].map((id) => srd.spells[id].name).join(', ') || 'Pick your own'}. Press to change.`, body);
  const slots = g.slots.flatMap((n, i) => (n > 0 ? [`${n} more level ${i + 1} spell ${n === 1 ? 'slot' : 'slots'}`] : []));
  const boosted = { ...h, abilities: G.levelled(h, picks, srd).abilities }, hp = R.maxHp({ ...boosted, level: g.level }, srd) - R.maxHp(h, srd);
  return html`<${Dialog} title=${`${h.name} can go up to level ${g.level}!`} wide onClose=${onClose}><div class="stack">
    <section class="stack"><h2>What you get</h2><ul class="gains"><li><strong>${hp} more HP.</strong> You can take more hits.</li>
      ${g.subclass && html`<li><strong>You are ${/^[AEIOU]/.test(g.subclass) ? 'an' : 'a'} ${g.subclass}.</strong> This is your own kind of ${srd.classes[h.class].name.toLowerCase()}.</li>`}${g.hits > 0 && html`<li><strong>${g.hits} attacks each turn.</strong></li>`}${slots.map((x) => html`<li key=${x}><strong>${x}.</strong></li>`)}</ul>
      ${g.features.length > 0 && html`<div class="more">${g.features.map((f) => html`<details key=${f.name}><summary>${f.name}</summary><${Rules} text=${f.text} brief=${play.brief} /></details>`)}</div>`}</section>
    ${choices && html`<div class="row"><h2>What you choose</h2><button type="button" class="btn" onClick=${() => setPicks(ready(picks.feat[0]))}>Pick good ones for me</button></div>`}
    ${g.need.feat > 0 && html`<section class="stack"><h3>${g.level < 19 ? 'What is new about you?' : 'You are a legend. What is your great gift?'}</h3><p class="muted">Pick one. The rule book calls this ${g.level < 19 ? 'a feat' : 'an epic boon. You can take a smaller feat instead'}.</p>${foldIn(g.feat ? `${G.FEATS[g.feat][0]}. Press to change.` : 'Pick your own', html`<div class="cards" role="group" aria-label="Feats">${g.from.feat.map((k) => html`<button type="button" class="card" key=${k} aria-pressed=${g.feat === k} onClick=${() => setFeat(k)}><strong>${G.FEATS[k][0]}</strong><span>${G.FEATS[k][1]}</span></button>`)}</div>`)}
      ${g.feat && !play.brief && html`<details><summary>Read the full rule</summary><${Rules} text=${srd.feats[g.feat].text} /></details>`}</section>`}
    ${g.need.skills > 0 && html`<section class="stack"><h3>Which 3 skills did you learn?</h3>${left('skills')}${cards('skills', g.from.skills.map((k) => [k, srd.skills[k].name, play.brief ? R.SKILL_HELP[k] : srd.skills[k].text]))}</section>`}
    ${g.need.list > 0 && html`<section class="stack"><h3>Whose magic did you learn?</h3><div class="pills" role="group" aria-label="Whose magic">${g.from.list.map((k) => html`<button type="button" class="pill" key=${k} aria-pressed=${picks.list[0] === k} onClick=${() => setPicks({ ...picks, list: [k], minor: [], first: [] })}>${srd.classes[k].name}</button>`)}</div>
      ${picks.list.length > 0 && html`<h4>2 cantrips: free magic</h4>${left('minor')}${fold('minor', spells('minor', 0, picks.list[0]))}<h4>1 spell, free once a day</h4>${left('first')}${fold('first', spells('first', 1, picks.list[0]))}`}</section>`}
    ${g.need.boost > 0 && html`<section class="stack"><h3>What did you get better at?</h3>${left('boost')}<div class="scores">${Object.entries(R.ABILITIES).map(([k, name]) => { const n = picks.boost.filter((x) => x === k).length, now = h.abilities[k] + n; return html`<div class="score" key=${k}><strong>${name}</strong><div class="stepper" role="group" aria-label=${name}><button type="button" class="btn" aria-label=${`Take a point off ${name}`} disabled=${!n} onClick=${() => set('boost', picks.boost.toSpliced(picks.boost.indexOf(k), 1))}>−</button><output>${now}</output><button type="button" class="btn" aria-label=${`Add a point to ${name}`} disabled=${picks.boost.length >= g.need.boost || !g.from.boost.includes(k) || now >= g.most} onClick=${() => set('boost', [...picks.boost, k])}>+</button></div><p class="muted">${R.ABILITY_HELP[k]}. ${R.signed(R.mod(now))} on rolls${R.mod(now) > R.mod(h.abilities[k]) ? ', which is better than before!' : ''}</p></div>`; })}</div></section>`}
    ${g.need.expertise > 0 && html`<section class="stack"><h3>What are you an expert in?</h3><p class="muted">You add your training twice.</p>${left('expertise')}${cards('expertise', g.from.expertise.map((k) => [k, srd.skills[k].name, play.brief ? R.SKILL_HELP[k] : srd.skills[k].text]))}</section>`}
    ${g.need.styles > 0 && html`<section class="stack"><h3>How do you like to fight?</h3>${left('styles')}${cards('styles', g.from.styles.map((k) => [k, ...G.STYLES[k]]))}</section>`}
    ${g.need.cantrips > 0 && html`<section class="stack"><h3>New cantrips: free magic</h3>${left('cantrips')}${fold('cantrips', spells('cantrips', 0))}</section>`}
    ${g.need.spells > 0 && html`<section class="stack"><h3>New spells</h3>${left('spells')}${fold('spells', Array.from({ length: g.top }, (_, i) => g.top - i).map((l) => html`<div key=${l}><h4>Level ${l}</h4>${spells('spells', l)}</div>`))}</section>`}
    <div class="row row--end"><button type="button" class="btn btn--primary" disabled=${busy} onClick=${go}>Go up to level ${g.level}</button></div></div></${Dialog}>`;
}

/** The Dungeon Master's side: say when, and help anyone who is stuck. */
export function Rises({ game, teach }) {
  const heroes = Object.values(game.heroes), waiting = heroes.filter((h) => h.rise), low = heroes.filter((h) => !h.rise && h.level < 20);
  if (!heroes.length) return null;
  return html`<section class="block"><h2>Going up a level</h2>${teach && html`<p class="lesson"><strong>When to do it</strong> Go up to level 2 after the first story, then once every two or three sessions. Do it at the end, or before you start, so nobody has to rush. Each player picks on their own screen. Ask them what they chose, and why. At levels 4, 8, 12 and 16 they pick a feat, and at 19 an epic boon. A feat they have to remember, such as rolling damage twice, is yours to remember too.</p>`}
    ${waiting.length > 0 && html`<ul class="waiting">${waiting.map((h) => html`<li key=${h.id}><span>${h.name} is choosing level ${h.level + 1}</span><button type="button" class="btn" data-tip="Takes good choices for them. For a hero whose player is not here." onClick=${() => act('levelUp', { hero: h.id, ready: true })}>Choose for them</button></li>`)}</ul>`}
    <div class="row">${low.length > 0 && html`<button type="button" class="btn" disabled=${!!game.encounter} onClick=${() => act('offerLevel', { on: true })}>${waiting.length ? 'Let the others go up too' : 'Everyone can go up a level'}</button>`}${waiting.length > 0 && html`<button type="button" class="btn btn--quiet" onClick=${() => act('offerLevel', { on: false })}>Not yet after all</button>`}</div></section>`;
}
