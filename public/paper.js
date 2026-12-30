// A hero on one sheet of paper, for a night with real dice and no screens.
import { html, render } from './vendor/preact-htm.js';
import * as R from './rules.js';
import * as G from './grow.js';
import { Face } from './ui.js';

const boxes = (n) => html`<span class="paper-boxes">${Array.from({ length: Math.min(n, 20) }, (_, i) => html`<i key=${i}></i>`)}</span>`;
export function Paper({ h, srd }) {
  const cls = srd.classes[h.class], slots = R.slots(h, srd), spells = h.spells.filter((k) => srd.spells[k]), sign = R.signed, heals = R.heals({ ...h, slotsUsed: Array(9).fill(0), used: {} }, srd).filter((x) => !x.item), trained = (k) => (h.expertise.includes(k) ? '◆' : h.skills.includes(k) ? '●' : '○');
  const facts = [['Armour Class', R.armorClass(h, srd)], ['Initiative', sign(R.initiative(h, srd))], ['Speed', `${srd.species[h.species].speed} ft`], ['Proficiency', sign(R.prof(h.level))], ['Passive Perception', 10 + R.skillBonus(h, srd, 'perception')], ...(R.spellAbility(h, srd) ? [['Spell save DC', R.spellDc(h, srd)]] : [])];
  return html`<header><${Face} who=${h} size="face--l" /><div><h1>${h.name}</h1><p>${srd.species[h.species].name} ${cls.name.toLowerCase()}, level ${h.level}. ${srd.backgrounds[h.background].name}.${h.player ? ` Played by ${h.player}.` : ''}</p></div>
      <div class="paper-hp"><strong>HP</strong><span>most ${R.maxHp(h, srd)}</span></div></header>
    <dl class="paper-facts">${facts.map(([k, v]) => html`<div key=${k}><dt>${k}</dt><dd>${v}</dd></div>`)}</dl>
    <div class="paper-cols"><div>
      <section><h2>Abilities and saves</h2><table><thead><tr><th scope="col">Ability</th><th scope="col">Score</th><th scope="col">Roll</th><th scope="col">Save</th></tr></thead><tbody>${Object.entries(R.ABILITIES).map(([k, n]) => html`<tr key=${k}><th scope="row">${n}</th><td>${h.abilities[k]}</td><td>${sign(R.mod(h.abilities[k]))}</td><td>${sign(R.saveBonus(h, srd, k))}</td></tr>`)}</tbody></table></section>
      <section><h2>Skills</h2><ul class="paper-skills">${Object.entries(srd.skills).map(([k, s]) => html`<li key=${k}><span>${trained(k)} ${s.name}</span><strong>${sign(R.skillBonus(h, srd, k))}</strong></li>`)}</ul><p>● trained, ◆ expert</p></section></div>
    <div><section><h2>Attacks</h2><table><thead><tr><th scope="col">With</th><th scope="col">To hit</th><th scope="col">Damage</th></tr></thead><tbody>${R.ranked({ ...h, raging: false }, srd).map((a) => html`<tr key=${a.id}><th scope="row">${a.name}</th><td>${a.save ? `${R.ABILITIES[a.save]} save` : sign(a.bonus)}</td><td>${a.dice} ${a.type.toLowerCase()}</td></tr>`)}</tbody></table>${h.class === 'rogue' && html`<p><strong>Sneak Attack:</strong> ${G.sneakDice(h)}d6 more, once a turn, when a friend is next to the target or you have advantage.</p>`}</section>
      ${heals.length > 0 && html`<section><h2>Healing</h2>${heals.map((x) => html`<p key=${x.id}><strong>${x.name}:</strong> ${x.pool ? `${x.left} HP to share out each day` : `${R.healDice(h, srd, x, x.slots?.[0])} HP back`} ${x.left && !x.pool ? boxes(x.left) : ''}</p>`)}</section>`}
      ${G.powers(h).length > 0 && html`<section><h2>Special moves</h2>${G.powers(h).map((p) => html`<p key=${p.id}><strong>${p.name}</strong> ${p.most ? boxes(p.most) : ''} ${p.say}</p>`)}</section>`}
      ${spells.length > 0 && html`<section><h2>Magic</h2>${slots.map((n, i) => n > 0 && html`<p key=${i}>Level ${i + 1} slots ${boxes(n)}</p>`)}<p>${[...spells].sort((a, b) => srd.spells[a].level - srd.spells[b].level).map((k) => `${srd.spells[k].name}${srd.spells[k].level ? ` (${srd.spells[k].level})` : ''}`).join(', ')}</p></section>`}
      <section><h2>Powers</h2><p>${[...cls.features.filter((f) => f.level <= h.level && !/Subclass$|^Ability Score Improvement$|Fighting Style$/.test(f.name)).map((f) => f.name.replace(/ Whenever .*/, '')), ...(h.styles ?? []).map((k) => `${G.STYLES[k][0]} (fighting style)`), ...R.traitsOf(h, srd).map((t) => t.name), ...G.featsOf(h, srd).map((f) => f.name)].join(', ')}</p></section>
      <section><h2>Bag</h2><p>${[...(h.armor ? [srd.armors[h.armor]?.name] : []), ...(h.shield ? ['Shield'] : []), ...h.gear.map((g) => (g.qty > 1 ? `${g.qty} ${g.name}` : g.name)), `${h.gold} gold`].filter(Boolean).join(', ')}</p></section></div></div>
    <section class="paper-how"><h2>How to play without a screen</h2><p>Say what you do. The Game Master picks the skill. Roll a d20, add the number next to it, and say the total. To attack, add the “to hit” number: you hit if you reach their Armour Class. Then roll the damage. On your turn you can move and do one main thing.</p></section>
    <section class="paper-notes"><h2>Notes</h2></section>`;
}

/** Opens the print window with this on it. The rest of the page is hidden while it prints (see styles.css). */
export async function printPage(content, kind = '') {
  const old = document.getElementById('paper'), page = old ?? Object.assign(document.createElement('div'), { id: 'paper', className: 'paper' });
  if (!old) document.body.append(page);
  page.className = `paper ${kind}`;
  render(content, page);
  // Nothing here is on the screen, so a picture that waits to be seen would never load.
  for (const i of page.querySelectorAll('img')) i.loading = 'eager';
  await Promise.all([...page.querySelectorAll('img')].map((i) => i.decode().catch(() => {})));
  window.print();
}
export const printHero = (h, srd) => printPage(html`<${Paper} h=${h} srd=${srd} />`);
