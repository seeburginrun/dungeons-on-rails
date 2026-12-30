// A fight on one sheet of paper, for the Game Master: turn order, HP, rounds, and what is still going.
import { html } from './vendor/preact-htm.js';
import { numbered } from './tiles.js';
import { armorClass, CONDITION_HELP, initiative, maxHp, signed } from './rules.js';

const ROUNDS = Array.from({ length: 10 }, (_, i) => i + 1);
/** One line for each hero and monster on this map. In a fight, they come in turn order with the HP they have now. */
export function linesFor({ map, game, srd }) {
  const e = game.encounter?.mapId === map.id ? game.encounter : null, on = Object.values(map.tokens ?? {}), standing = on.filter((t) => t.heroId).map((t) => t.heroId), foes = numbered(map);
  const heroes = Object.values(game.heroes).filter((h) => !standing.length || standing.includes(h.id));
  const holds = (h) => (game.lasting ?? []).filter((x) => x.hero === h.id && x.conc).map((x) => `${x.name}${x.left != null ? `, ${x.left} rounds left` : ''}`);
  const all = [
    ...heroes.map((h) => { const t = on.find((x) => x.heroId === h.id); return { id: t?.id ?? h.id, name: h.name, plus: signed(initiative(h, srd)), ac: armorClass(h, srd), most: maxHp(h, srd), hp: h.hp, notes: [...(h.conditions ?? []), ...holds(h)] }; }),
    ...foes.map(({ n, name, token: t }) => ({ id: t.id, name: `${n}. ${name}${t.hidden ? ' (hidden)' : ''}${t.friend ? ' (friend)' : ''}`, plus: signed(t.dex ?? 0), ac: t.ac, most: t.maxHp, hp: t.hp, notes: t.conditions ?? [] })),
  ];
  if (!e) return all;
  const at = (x) => e.order.findIndex((o) => o.tokenId === x.id), place = (x) => (at(x) < 0 ? 99 : at(x));
  return all.map((x) => ({ ...x, init: e.order[at(x)]?.init ?? null })).sort((a, b) => place(a) - place(b));
}

export function FightSheet({ map, game, srd }) {
  const lines = linesFor({ map, game, srd }), round = game.encounter?.mapId === map.id ? game.encounter.round : 1;
  return html`<section class="paper-sheet"><header class="paper-title"><h1>Fight sheet: ${map.name}</h1><p>Only for the Game Master.</p></header>
    <p class="paper-rounds"><strong>Round</strong> ${ROUNDS.map((n) => html`<i key=${n}>${n + round - 1}</i>`)}</p>
    <table class="paper-fight"><thead><tr><th scope="col">Rolled</th><th scope="col">Who</th><th scope="col">Adds</th><th scope="col">AC</th><th scope="col">HP</th><th scope="col">Conditions, spells and when they end</th></tr></thead>
      <tbody>${lines.map((x) => html`<tr key=${x.id}><td>${x.init ?? ''}</td><th scope="row">${x.name}</th><td>${x.plus}</td><td>${x.ac}</td><td>${x.hp < x.most ? `${x.hp} of ${x.most}` : x.most}</td><td>${x.notes.join('. ')}</td></tr>`)}
        ${[1, 2, 3].map((i) => html`<tr key=${`blank-${i}`}><td></td><th scope="row"></th><td></td><td></td><td></td><td></td></tr>`)}</tbody></table>
    <section><h2>How to use it</h2><ol class="paper-rules"><li>Everybody rolls a d20 and adds the number under Adds. Write the total under Rolled. The highest goes first.</li><li>When somebody is hurt, cross out their HP and write the new number next to it.</li><li>When a condition or a spell starts, write it down with the round it ends in.</li><li>After the last turn, cross out the round. Look for anything that ends now.</li><li>A hero can concentrate on one spell. If they are hurt, they make a Constitution save: 10, or half the damage if that is more. If they miss it, cross out the spell.</li></ol></section>
    <section><h2>Conditions</h2><p>${Object.entries(CONDITION_HELP).map(([k, v]) => html`<span key=${k}><strong>${k[0].toUpperCase() + k.slice(1)}.</strong> ${v} </span>`)}</p></section></section>`;
}
