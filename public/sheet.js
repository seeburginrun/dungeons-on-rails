// The hero sheet, split into the parts both screens show.
import { html, useState } from './vendor/preact-htm.js';
import * as R from './rules.js';
import { ClassGuide } from './classes.js';
import * as G from './grow.js';
import { saveHero } from './keep.js';
import { Magic } from './library.js';
import { printHero } from './paper.js';
import { PrintCards } from './cards.js';
import { usePower } from './turn.js';
import { Aloud } from './aloud.js';
import { Once } from './help.js';
import { act, Confirm, DeathSaves, Face, Star, Hp, More, NumberField, Pills, Rules, Thing, toast, uploadPicture, useGame } from './ui.js';

const save = (h, patch) => act('updateHero', { hero: h.id, patch });
export const heroLine = (h, srd) => `${srd.species[h.species].name} ${srd.classes[h.class].name.toLowerCase()}, level ${h.level}`;

export function PhotoButton({ label, onDone }) {
  const [busy, setBusy] = useState(false);
  return html`<label class=${`btn file ${busy ? 'is-busy' : ''}`}>${busy ? 'Sending' : label}<input type="file" name="photo" accept="image/*" disabled=${busy} onChange=${async (e) => {
    const f = e.target.files[0];
    e.target.value = '';
    if (!f) return;
    setBusy(true);
    const pic = await uploadPicture(f, 512, true);
    setBusy(false);
    if (pic) onDone(pic.name);
  }} /></label>`;
}

/** What this sheet shows, and the button that opens up the rest. The Game Master always sees it all. */
function usePlay(h, dm) {
  const [all, setAll] = useState(false), own = R.PLAY[h.play] ?? R.PLAY.adult;
  return [dm || all ? R.PLAY.adult : own, !dm && own !== R.PLAY.adult && html`<button type="button" class="btn btn--quiet" onClick=${() => setAll(!all)}>${all ? 'Show me less' : 'Show me everything'}</button>`];
}

/** Part of the page that a player opens when they want it. This device remembers which ones are open. The Game Master sees them all. */
function Fold({ id, title, dm, children, ...rest }) {
  const at = `dor.open.${id}`;
  return dm ? html`<section class="block" ...${rest}><h2>${title}</h2>${children}</section>` : html`<details class="block fold" data-read ...${rest} open=${localStorage.getItem(at) === 'yes'} onToggle=${(e) => { if (e.target === e.currentTarget) localStorage.setItem(at, e.target.open ? 'yes' : 'no'); }}><summary><h2>${title}</h2></summary><${Aloud} />${children}</details>`;
}

export function HeroMain({ h, srd, dm, startRoll }) {
  const [p, playButton] = usePlay(h, dm), { game } = useGame();
  const max = R.maxHp(h, srd), [amount, setAmount] = useState(1), cls = srd.classes[h.class], species = srd.species[h.species];
  // What is used up goes in one line, so that every button does something.
  const all = [R.ranked(h, srd), R.heals(h, srd, game?.resting), G.powers(h)], now = (x) => dm || !(x.slot === null || x.left <= 0 || x.slots?.length === 0 || (x.rest && !game?.resting) || (x.id === 'rage' && h.raging)), [atks, heals, moves] = all.map((l) => l.filter(now)), later = all.flat().filter((x) => !now(x) && x.id !== 'rage').map((x) => x.name);
  return html`<div class="sheet">
    <header class="sheet-head"><${Face} who=${h} size="face--l" /><div><h1>${h.name}${h.star && html` <${Star} />`}</h1><p>${heroLine(h, srd)}</p>${R.heartWords(h) && html`<p class="heart">${R.heartWords(h)}</p>`}${h.player && html`<p class="muted">Played by ${h.player}</p>`}</div></header>
    <section class="block" data-tour="hp" data-help="HP is your health. At 0 you fall down."><${Hp} hp=${h.hp} max=${max} temp=${h.tempHp} />
      ${h.hp <= 0 && html`<p class="note">${h.name} is down. A friend can help. On your turn you roll a death save.</p><${DeathSaves} h=${h} />`}
      <details class="by-hand" open=${!!dm}><summary>Change HP by hand</summary><p class="muted">Fights and healing do this for you. Use it for anything else, such as falling down a hole.</p>
      <div class="row hp-row"><button type="button" class="btn" data-tip="Take this many HP away." onClick=${() => act('hp', { hero: h.id, delta: -amount })}>Lose HP</button>
        <div class="stepper" role="group" aria-label="How many HP"><button type="button" class="btn" aria-label="One less" onClick=${() => setAmount(Math.max(1, amount - 1))}>−</button><output>${amount}</output><button type="button" class="btn" aria-label="One more" onClick=${() => setAmount(Math.min(200, amount + 1))}>+</button></div>
        <button type="button" class="btn btn--heal" data-tip="Get this many HP back." onClick=${() => act('hp', { hero: h.id, delta: amount })}>Get HP</button></div></details>
      <dl class="stats"><div data-tip="How hard you are to hit. Baddies need this number or more."><dt>${p.brief ? 'Armour' : 'Armour Class'}</dt><dd>${R.armorClass(h, srd)}</dd></div><div data-tip="How far you can move in one turn. One square on the map is 5 feet."><dt>Speed</dt><dd>${species.speed} ft</dd></div><div data-tip="Added to your d20 when a fight starts. A high roll goes first."><dt>${p.brief ? 'Go first' : 'Initiative'}</dt><dd>${R.signed(R.initiative(h, srd))}</dd></div><div data-tip="What you notice without trying. The Game Master checks it for hidden things."><dt>${p.brief ? 'Spotting' : 'Passive Perception'}</dt><dd>${10 + R.skillBonus(h, srd, 'perception')}</dd></div></dl>
      ${h.conditions.length > 0 && html`<${More} brief=${p.brief} items=${h.conditions.map((c) => ({ ...srd.conditions[c], short: R.CONDITION_HELP[c] }))} />`}</section>
    <section class="block" data-tour="attacks" data-read><div class="row row--between"><h2>Attacks</h2><${Aloud} /></div>${all[0].length === 0 && html`<p class="muted">No attacks yet. Add a weapon in Bag.</p>`}
      ${!dm && !p.brief && atks.length > 0 && html`<${Once} id="numbers"><strong>How to read these.</strong> +5 to hit: roll a d20 and add 5. 1d8+3 slashing: if you hit, roll a d8 and add 3. Slashing, piercing and bludgeoning mean cuts, stabs and heavy blows. For any other number, press the question mark, and then the number.</${Once}>`}
      <div class="attacks">${atks.map((a) => html`<button type="button" class="btn attack" key=${a.id} data-tip=${a.save ? `They try to dodge. If they fail, roll ${a.dice} for damage.` : `Roll a d20 and add ${R.signed(a.bonus)}. If you hit, roll ${a.dice} for damage.`} onClick=${() => startRoll({ attack: a, hero: h })}><strong><${Thing} id=${a.id} spell=${a.spell} />${a.name}</strong>${p.few ? html`<span>${a.slot === null ? 'No magic left. Sleep brings it back.' : a.best ? 'Your best attack' : a.slot ? 'Uses up some magic' : ''}</span><span>${a.far ? 'From far away' : 'Right next to you'}</span>` : html`<span>${a.slot === null ? 'No slots left' : a.save ? `${R.ABILITIES[a.save]} save ${a.dc}` : `${R.signed(a.bonus)} to hit`}</span><span>${a.dice} ${a.type.toLowerCase()}</span>`}</button>`)}</div></section>
    ${heals.length > 0 && html`<section class="block"><h2>Healing</h2><div class="attacks">${heals.map((x) => html`<button type="button" class="btn attack" key=${x.id} data-tip="Pick who, then roll. The HP goes back on by itself." onClick=${() => startRoll({ heal: x, hero: h })}><strong>${x.name}</strong><span>${x.slots?.length === 0 ? 'No slots left' : x.left <= 0 ? 'Used up' : `${R.healDice(h, srd, x, x.slots?.[0])}${x.id === 'hit-die' ? `, ${x.left} left` : ''}`}</span></button>`)}</div></section>`}
    ${moves.length > 0 && html`<section class="block" data-read><div class="row row--between"><h2>Special moves</h2><${Aloud} /></div><div class="moves">${moves.map((m) => html`<div key=${m.id}><p><strong>${m.name}</strong> ${m.say}</p><div class="row"><button type="button" class="btn" disabled=${m.left <= 0} onClick=${() => usePower(h, srd, m, startRoll)}>${m.left <= 0 ? 'Used up' : 'Use it'}</button>${m.most && html`<span class="muted">${m.left <= 0 ? 'A rest brings it back.' : `${m.left} of ${m.most} left`}</span>`}</div></div>`)}</div></section>`}
    ${later.length > 0 && html`<p class="muted">After a rest: ${[...new Set(later)].join(', ')}.</p>`}
    <${Fold} id="abilities" dm=${dm} title="Abilities"><p class="muted">Tap one to roll it.</p>
      <div class="abilities">${Object.entries(R.ABILITIES).map(([k, name]) => html`<button type="button" class="btn ability" key=${k} data-tip=${`${R.ABILITY_HELP[k]}. Roll a d20 and add ${R.signed(R.mod(h.abilities[k]))}.`} onClick=${() => startRoll({ check: `ability:${k}`, label: name, hero: h })}><span>${name}</span><strong>${R.signed(R.mod(h.abilities[k]))}</strong>${!p.few && html`<span class="muted">score ${h.abilities[k]}</span>`}${p.help && html`<span class="muted">${R.ABILITY_HELP[k]}</span>`}</button>`)}</div></${Fold}>
    <${Fold} id="skills" dm=${dm} data-tour="skills" title=${p.few ? 'What you are good at' : 'Skills'}><ul class="skills">${Object.entries(srd.skills).filter(([k]) => !p.few || h.skills.includes(k) || h.expertise.includes(k)).map(([k, s]) => html`<li key=${k}><button type="button" class=${`skill ${h.skills.includes(k) || h.expertise.includes(k) ? 'is-good' : ''}`} data-tip=${p.help ? null : R.SKILL_HELP[k]} onClick=${() => startRoll({ check: `skill:${k}`, label: s.name, hero: h })}><span>${s.name}${p.few ? '' : h.expertise.includes(k) ? ' (expert)' : h.skills.includes(k) ? ' (trained)' : ''}${p.help && html`<span class="skill-help">${p.brief ? R.SKILL_HELP[k] : s.text}</span>`}</span><strong>${R.signed(R.skillBonus(h, srd, k))}</strong></button></li>`)}</ul></${Fold}>
    ${!p.few && html`<${Fold} id="saves" dm=${dm} title="Saves" data-help="Saves are for dodging, resisting and holding on when something happens to you.">${p.help && html`<p class="muted">For dodging, resisting and holding on when something happens to you.</p>`}<ul class="skills">${Object.entries(R.ABILITIES).map(([k, name]) => html`<li key=${k}><button type="button" class=${`skill ${cls.saves.includes(k) ? 'is-good' : ''}`} onClick=${() => startRoll({ check: `save:${k}`, label: `${name} save`, hero: h })}><span>${name}${cls.saves.includes(k) ? ' (trained)' : ''}</span><strong>${R.signed(R.saveBonus(h, srd, k))}</strong></button></li>`)}</ul></${Fold}>`}
    <${Fold} id="powers" dm=${dm} title="Special powers"><${More} brief=${p.brief} items=${[...cls.features.filter((f) => f.level <= h.level && !/Subclass$/.test(f.name)), ...(h.styles ?? []).map((k) => ({ name: G.STYLES[k][0], short: G.STYLES[k][1], text: srd.feats[k].text })), ...R.traitsOf(h, srd), ...G.featsOf(h, srd)]} /></${Fold}>
    <div class="row">${playButton}<${ClassGuide} k=${h.class} srd=${srd} level=${h.level} /><button type="button" class="btn btn--quiet" data-tip="One page with every number, to play with real dice and no screens." onClick=${() => printHero(h, srd)}>Print this hero</button><${PrintCards} h=${h} srd=${srd} /><button type="button" class="btn btn--quiet" data-tip="A file with this hero inside, to keep, or to take to another game." onClick=${() => saveHero(h)}>Save this hero</button></div>${dm && html`<${DmEdits} h=${h} srd=${srd} />`}</div>`;
}

function DmEdits({ h, srd }) {
  const [gone, setGone] = useState(false);
  const cycle = (k) => (h.expertise.includes(k) ? save(h, { expertise: h.expertise.filter((x) => x !== k), skills: h.skills.filter((x) => x !== k) }) : h.skills.includes(k) ? save(h, { expertise: [...h.expertise, k] }) : save(h, { skills: [...h.skills, k] }));
  return html`<section class="block"><h2>Game Master changes</h2>
    <${Pills} label="Play level: how much their screen shows" options=${Object.entries(R.PLAY).map(([k, p]) => [k, p.name, `${p.about}.`])} value=${h.play ?? 'adult'} onPick=${(play) => save(h, { play })} /><p class="muted">${(R.PLAY[h.play] ?? R.PLAY.adult).about}. The hero stays the same.</p>
    <div class="row"><${NumberField} label="Level" min=${1} max=${20} value=${h.level} tip="For putting it right by hand. On the Party tab the players can choose what they get." onSave=${(level) => save(h, { level })} /><${NumberField} label="Extra armour" min=${-10} max=${20} value=${h.acBonus} tip="From magic items or a spell. Added to their armour." onSave=${(acBonus) => save(h, { acBonus })} /><${NumberField} label="Extra max HP" min=${-200} max=${500} value=${h.hpBonus} tip="Raises the most HP they can have." onSave=${(hpBonus) => save(h, { hpBonus })} /><${NumberField} label="Temporary HP" max=${500} value=${h.tempHp} tip="Extra HP that is lost first and cannot be healed." onSave=${(tempHp) => save(h, { tempHp })} /></div>
    <div class="row">${Object.entries(R.ABILITIES).map(([k, name]) => html`<${NumberField} key=${k} label=${name} min=${1} max=${30} value=${h.abilities[k]} onSave=${(n) => save(h, { abilities: { ...h.abilities, [k]: n } })} />`)}</div>
    <fieldset class="pills"><legend>Conditions</legend>${Object.entries(srd.conditions).map(([k, c]) => html`<button type="button" class="pill" key=${k} data-tip=${R.CONDITION_HELP[k]} aria-pressed=${h.conditions.includes(k)} onClick=${() => save(h, { conditions: toggle(h.conditions, k) })}>${c.name}</button>`)}</fieldset>
    <fieldset class="pills"><legend>Skills: press once for trained, twice for expert</legend>${Object.entries(srd.skills).map(([k, s]) => html`<button type="button" class="pill" key=${k} aria-pressed=${h.skills.includes(k) || h.expertise.includes(k)} onClick=${() => cycle(k)}>${s.name}${h.expertise.includes(k) ? ' ×2' : ''}</button>`)}</fieldset>
    <button type="button" class="btn" onClick=${() => setGone(true)}>Delete ${h.name}</button>
    ${gone && html`<${Confirm} title=${`Delete ${h.name}?`} text="The sheet, the bag and the notes go for good. Press Save this hero first if you might want them back." action="Delete hero" onClose=${() => setGone(false)} onYes=${() => act('deleteHero', { hero: h.id })} />`}</section>`;
}
export const toggle = (list, k) => (list.includes(k) ? list.filter((x) => x !== k) : [...list, k]);

export function SpellPicker({ cls, srd, level, chosen, onToggle, max, brief, skip = [] }) {
  const options = Object.entries(srd.spells).filter(([k, s]) => s.level === level && s.classes.includes(cls) && !skip.includes(k)).sort((a, b) => a[1].name.localeCompare(b[1].name));
  const n = options.filter(([k]) => chosen.includes(k)).length;
  return html`<ul class="spell-list">${options.map(([k, s]) => html`<li key=${k}><details><summary><${Thing} id=${k} spell />${s.name}</summary><${SpellText} s=${s} brief=${brief} /></details><button type="button" class="pill" aria-pressed=${chosen.includes(k)} aria-label=${`${chosen.includes(k) ? 'Remove' : 'Learn'} ${s.name}`} disabled=${max != null && n >= max && !chosen.includes(k)} onClick=${() => onToggle(k)}>${chosen.includes(k) ? 'Learned' : 'Learn'}</button></li>`)}</ul>`;
}
const SpellText = ({ s, brief }) => html`<p class="muted">${s.time}, range ${s.range.toLowerCase()}, lasts ${s.duration.toLowerCase()}${s.conc ? ', needs concentration' : ''}${s.from ? `. From ${s.from}` : ''}</p><${Rules} text=${s.text} brief=${brief} />`;

export function HeroMagic({ h, srd, dm, startRoll, aim }) {
  // Spells that hit or heal start their roll. The rest are cast at once.
  const blows = R.attacks(h, srd), cures = R.heals(h, srd), cast = (k) => {
    const attack = blows.find((a) => a.id === k), heal = cures.find((x) => x.id === k), slot = R.slotFor(h, srd, srd.spells[k].level, k);
    if ((attack || heal) && !startRoll) return null;
    return html`<button type="button" class="btn btn--primary" disabled=${slot === null} onClick=${async () => { if (attack || heal) startRoll({ ...(attack ? { attack } : { heal }), hero: h }); else if (aim?.({ spell: k, hero: h })) return; else if (await act('castSpell', { hero: h.id, spell: k })) toast(`${h.name} casts ${srd.spells[k].name}! Tell the Game Master what you want it to do.`); }}>${slot === null ? 'No slots left' : 'Cast it'}</button>`;
  };
  const [p, playButton] = usePlay(h, dm);
  const cls = srd.classes[h.class], now = cls.levels[h.level - 1], slots = R.slots(h, srd), top = slots.findLastIndex((n) => n > 0) + 1;
  const [adding, setAdding] = useState(null), known = h.spells.filter((k) => srd.spells[k]), at = (l) => known.filter((k) => srd.spells[k].level === l);
  const gift = h.initiate?.spells ?? [], own = known.filter((k) => !gift.includes(k)), cantrips = own.filter((k) => srd.spells[k].level === 0).length, free = gift.at(-1);
  const levels = [...(now.cantrips || gift.length ? [0] : []), ...Array.from({ length: Math.max(top, gift.length ? 1 : 0) }, (_, i) => i + 1)];
  return html`<div class="sheet"><section class="block" data-tour="magic" data-help="Cantrips are free, so use them as often as you like. Other spells use up a slot."><h1>Magic</h1>
      ${!p.few && html`<p>${p.brief ? `To beat your spells, baddies need ${R.spellDc(h, srd)} or more on a save. You add ${R.signed(R.spellAttack(h, srd))} to spell attacks.` : `Spell save DC ${R.spellDc(h, srd)}, spell attack ${R.signed(R.spellAttack(h, srd))}.`}</p>`}
      ${!dm && !p.brief && html`<${Once} id="spell-dc"><strong>Two numbers for magic.</strong> Your spell save DC is what a monster has to roll to dodge or shake off your spell. Your spell attack is what you add to a d20 when a spell has to hit.</${Once}>`}
      ${cls.casting && html`<p class="muted">You can know ${now.cantrips} cantrips (you have ${cantrips}) and have ${now.prepared} spells ready (you have ${own.length - cantrips}).</p>`}
      ${srd.spells[free] && html`<p class="muted">Magic Initiate gave you ${gift.map((k) => srd.spells[k]?.name).filter(Boolean).join(', ')}. ${R.freeCast(h, free) ? `Your first ${srd.spells[free].name} today is free.` : `You have used your free ${srd.spells[free].name}. A long rest brings it back.`}</p>`}</section>
    ${levels.map((l) => html`<section class="block" key=${l}><div class="row row--between"><h2>${l === 0 ? 'Cantrips: use them any time' : `Level ${l} spells`}</h2>${cls.casting && html`<button type="button" class="btn" onClick=${() => setAdding(adding === l ? null : l)}>${adding === l ? 'Finished' : 'Choose spells'}</button>`}</div>
      ${l > 0 && slots[l - 1] > 0 && html`<p class="muted">You can cast ${slots[l - 1] - h.slotsUsed[l - 1]} more from this level. Each spell uses one slot by itself. ${h.class === 'warlock' ? 'Any rest' : 'A long rest'} brings them back.</p><div class="slots" role="group" aria-label=${`Level ${l} spell slots`}>${Array.from({ length: slots[l - 1] }, (_, i) => { const used = i < h.slotsUsed[l - 1]; return html`<button type="button" class="slot" key=${i} data-tip="Casting a spell uses one slot by itself. Press one to change it by hand. A long rest brings them back." aria-pressed=${used} onClick=${() => save(h, { slotsUsed: h.slotsUsed.map((n, j) => (j === l - 1 ? n + (used ? -1 : 1) : n)) })}>${used ? 'Used' : 'Ready'}</button>`; })}</div>`}
      ${adding === l ? html`<${SpellPicker} cls=${h.class} srd=${srd} brief=${p.brief} level=${l} chosen=${h.spells} onToggle=${(k) => save(h, { spells: toggle(h.spells, k) })} />`
        : at(l).length ? html`<div class="more">${at(l).map((k) => html`<details key=${k}><summary><${Thing} id=${k} spell />${srd.spells[k].name}</summary><${SpellText} s=${srd.spells[k]} brief=${p.brief} />${cast(k)}</details>`)}</div>` : html`<p class="muted">Nothing here yet.</p>`}</section>`)}${playButton}</div>`;
}

export function HeroBag({ h, srd }) {
  const [item, setItem] = useState(''), setQty = (i, d) => save(h, { gear: h.gear.map((g, j) => (j === i ? { ...g, qty: Math.max(0, g.qty + d) } : g)).filter((g) => g.qty > 0) });
  return html`<div class="sheet"><section class="block" data-tour="bag"><h1>Bag</h1><${NumberField} label="Gold" tip="Type the new total when you find or spend some." value=${h.gold} onSave=${(gold) => save(h, { gold })} />
      <ul class="gear">${h.gear.map((g, i) => html`<li key=${g.name}><${Thing} name=${g.name} /><div><span>${g.name}</span><${Magic} name=${g.name} brief=${(R.PLAY[h.play] ?? R.PLAY.adult).brief} /></div><div class="stepper"><button type="button" class="btn" aria-label=${`One less ${g.name}`} onClick=${() => setQty(i, -1)}>−</button><output>${g.qty}</output><button type="button" class="btn" aria-label=${`One more ${g.name}`} onClick=${() => setQty(i, 1)}>+</button></div></li>`)}</ul>
      <form class="row" onSubmit=${async (e) => { e.preventDefault(); if (!item.trim()) return toast('Type what you found.'); if (await save(h, { gear: [...h.gear, { name: item, qty: 1 }] })) setItem(''); }}><label class="field"><span>What did you find?</span><input name="item" autocomplete="off" maxlength="60" value=${item} onInput=${(e) => setItem(e.target.value)} /></label><button type="submit" class="btn">Add it</button></form></section>
    <section class="block" data-help="Weapons you hold turn into attacks on your Hero page. Armour and a shield make you harder to hit."><h2>Holding and wearing</h2>
      <ul class="gear">${[[h.armor, srd.armors[h.armor]?.name], [h.shield && 'shield', 'Shield']].map(([k, n]) => k && html`<li key=${k}><${Thing} id=${k} /><span>${n}</span><span class="muted">Wearing</span></li>`)}${h.weapons.map((k) => html`<li key=${k}><${Thing} id=${k} /><span>${srd.weapons[k].name}</span><button type="button" class="btn" onClick=${() => save(h, { weapons: h.weapons.filter((x) => x !== k) })}>Put away</button></li>`)}</ul>
      <label class="field"><span>Get out a weapon</span><select name="weapon" value="" onChange=${(e) => { const k = e.target.value; e.target.value = ''; if (k) save(h, { weapons: [...h.weapons, k] }); }}><option value="">Pick one</option>${Object.entries(srd.weapons).filter(([k]) => !h.weapons.includes(k)).map(([k, w]) => html`<option key=${k} value=${k}>${w.name}</option>`)}</select></label>
      <label class="field"><span>Armour</span><select name="armor" value=${h.armor ?? ''} onChange=${(e) => save(h, { armor: e.target.value || null })}><option value="">None</option>${Object.entries(srd.armors).map(([k, a]) => html`<option key=${k} value=${k}>${a.name}</option>`)}</select></label>
      <label class="check" data-tip="Adds 2 to your armour. You need a free hand."><input type="checkbox" name="shield" checked=${h.shield} onChange=${(e) => save(h, { shield: e.target.checked })} /> Carrying a shield</label></section>
    <section class="block" data-help="The Game Master and the other players can open your sheet, so do not write real secrets."><h2>My notes</h2><label class="field"><span>Secrets, clues and friends</span><textarea name="notes" rows="6" maxlength="5000" onChange=${(e) => save(h, { notes: e.target.value })}>${h.notes}</textarea></label></section>
    <section class="block"><h2>What I am like</h2><p>Use these when you say what your hero does.</p>${Object.entries(R.HEART).map(([k, [ask, some]]) => html`<label class="field" key=${k}><span>${ask}</span><input name=${k} autocomplete="off" maxlength="80" placeholder=${some[0]} value=${h[k] ?? ''} onChange=${(e) => save(h, { [k]: e.target.value })} /></label>`)}</section>
    <section class="block"><h2>My picture</h2><p>Draw your hero on paper, then take a photo of it.</p><div class="row"><${PhotoButton} label="Take or pick a photo" onDone=${(portrait) => save(h, { portrait })} />${h.portrait && html`<button type="button" class="btn" onClick=${() => save(h, { portrait: null })}>Remove it</button>`}</div>
      <${Pills} label="My colour" options=${R.COLOURS.map((c) => [c, c[0].toUpperCase() + c.slice(1)])} value=${h.colour} onPick=${(colour) => save(h, { colour })} /></section></div>`;
}
