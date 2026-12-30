// Aiming a spell on the map, and what is still going on: spells that last, and conditions that end by themselves.
import { html, useEffect, useRef, useState } from './vendor/preact-htm.js';
import { act, toast } from './ui.js';
import * as R from './rules.js';
import { areaOf, breathsOf, caughtIn, covers, coversFrom, leftWords } from './spells.js';

const list = (names) => (names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`);
const nameIn = (game) => (t) => game.heroes[t.heroId]?.name ?? t.name;
const isDown = (game) => (t) => (t.heroId ? game.heroes[t.heroId].hp <= 0 : R.out({ ...t, friend: false }));

/**
 * Shows which squares a spell covers before anybody casts it.
 * For the Game Master, breathe(token, breath) does the same for a monster.
 * begin({ hero, attack | spell, aim }) is false when the spell has no shape, and then it goes the usual way. roll starts the damage. aim: a piece to start on.
 */
export function useAim({ game, map, srd, roll }) {
  const [now, setNow] = useState(null), box = useRef(null), hero = now && game?.heroes[now.hero], me = hero && Object.values(map?.tokens ?? {}).find((t) => t.heroId === hero.id), beast = now && map?.tokens[now.token], key = now?.key, spell = srd.spells[key], area = now && (now.breath ?? areaOf(key, spell)), on = !!(now?.breath ? beast && (beast.hp <= 0) === !!now.breath.dying : me && area && hero.hp > 0);
  useEffect(() => { if (now && !on) setNow(null); }, [!!now, on]);
  useEffect(() => { if (on) box.current?.scrollIntoView({ block: 'nearest' }); }, [on]);
  const begin = (f) => {
    const k = f.spell ?? (f.attack?.spell && f.attack.id), from = Object.values(map?.tokens ?? {}).find((t) => t.heroId === f.hero?.id);
    if (!k || !from || !areaOf(k, srd.spells[k])) return false;
    const foes = Object.values(map.tokens).filter((t) => !t.heroId && !t.friend && !isDown(game)(t) && R.sees(map, from, t)).sort((a, b) => R.feet(from, a) - R.feet(from, b)), to = map.tokens[f.aim] ?? foes[0];
    setNow({ key: k, hero: f.hero.id, attack: f.attack, at: to ? { x: to.x + to.size / 2, y: to.y + to.size / 2 } : { x: Math.min(map.cols - 0.5, from.x + 3.5), y: from.y + 0.5 } });
    return true;
  };
  const breathe = (token, b) => { const foe = Object.values(map.tokens).filter((t) => t.heroId && !isDown(game)(t)).sort((x, y) => R.feet(token, x) - R.feet(token, y))[0]; setNow({ breath: b, token: token.id, at: foe ? { x: foe.x + 0.5, y: foe.y + 0.5 } : { x: Math.min(map.cols - 0.5, token.x + token.size + 2.5), y: token.y + 0.5 } }); };
  if (!on) return { begin, breathe, shades: [], bar: null };
  if (now.breath) {
    const b = now.breath, cells = coversFrom(map, b, beast, now.at), hit = caughtIn(map, cells, isDown(game)).filter((t) => t.id !== beast.id && (!b.enemies || t.heroId || t.friend)), name = nameIn(game), mates = hit.filter((t) => !t.heroId && !t.friend), far = b.reach && R.feet(beast, { x: Math.floor(now.at.x), y: Math.floor(now.at.y) }) > b.reach, stop = () => setNow(null);
    return {
      begin, breathe, shades: [{ id: 'aim', cells, tone: far ? 'far' : 'aim' }], onAim: b.shape === 'Emanation' ? null : (at) => setNow({ ...now, at }),
      bar: html`<section class="aim-bar" ref=${box} aria-label=${`Aim ${b.name}`}><div role="status"><p><strong>${beast.name}: ${b.name}.</strong> ${b.shape === 'Emanation' ? 'It fills the squares all round.' : 'Press or drag on the map to aim it.'} ${b.dice} ${b.type.toLowerCase()} damage, and ${b.dc} or more on a ${R.ABILITIES[b.save]} save to ${b.half ? 'take half' : 'take none'}.</p>
        <p>${hit.length ? `In it: ${list(hit.map(name))}.` : 'Nobody is in it.'}${mates.length ? ` ${list(mates.map(name))} ${mates.length > 1 ? 'are' : 'is'} on its own side.` : ''}${far ? ' That is too far away.' : ''}</p></div>
        <div class="row"><button type="button" class="btn btn--primary" disabled=${far} onClick=${async () => { if (await act('breathe', { token: beast.id, breath: b.name, at: now.at })) stop(); }}>Do it here</button><button type="button" class="btn" disabled=${far} data-tip="You roll real dice for the damage." onClick=${() => { roll({ attack: b, token: beast, breath: b.name, at: now.at, caught: hit.map(name) }); stop(); }}>Use my own dice</button><button type="button" class="btn" onClick=${stop}>Not now</button></div></section>`,
    };
  }
  const cells = covers(map, area, me, now.at), hit = caughtIn(map, cells, isDown(game)), name = nameIn(game), foes = hit.filter((t) => !t.heroId && !t.friend), pals = hit.filter((t) => t.heroId || t.friend);
  const reach = R.spellReach(spell), far = !area.own && R.feet(me, { x: Math.floor(now.at.x), y: Math.floor(now.at.y) }) > reach, blind = !area.own && !R.sees(map, me, { x: Math.floor(now.at.x), y: Math.floor(now.at.y) }), no = far || blind, stop = () => setNow(null);
  const go = async () => {
    if (now.attack) roll({ attack: now.attack, hero, at: now.at, caught: hit.map(name) });
    else if (await act('castSpell', { hero: hero.id, spell: key, at: now.at })) toast(`${hero.name} casts ${spell.name}! Tell the Game Master what you want it to do.`);
    stop();
  };
  return {
    begin, breathe, shades: [{ id: 'aim', cells, tone: no ? 'far' : 'aim' }], onAim: area.shape === 'Emanation' ? null : (at) => setNow({ ...now, at }),
    bar: html`<section class="aim-bar" ref=${box} aria-label=${`Aim ${spell.name}`}><div role="status"><p><strong>${spell.name}.</strong> ${area.shape === 'Emanation' ? 'It fills the squares around you.' : 'Press or drag on the map to aim it.'}</p>
      <p>${hit.length ? `In it: ${list(hit.map(name))}.` : 'Nobody is in it.'}${foes.length && pals.length ? ` Careful: ${list(pals.map(name))} ${pals.length > 1 ? 'are' : 'is'} on your side.` : ''}${far ? ` That is too far: this spell reaches ${reach / 5} squares.` : blind ? ' You cannot see that spot from here. Something is in the way.' : ''}</p></div>
      <div class="row"><button type="button" class="btn btn--primary" disabled=${no} onClick=${go}>Cast it here</button><button type="button" class="btn" onClick=${stop}>Not now</button></div></section>`,
  };
}

/** What to colour in on the map: places where a spell still works, and the one that is going off now. */
export function shadesOn(game, map) {
  const last = game.rolls.at(-1), going = last?.cells && last.map === map?.id && (last.kind === 'attack' ? !last.damageDone : last.kind === 'damage' && last.caught.some((k) => !last.applied.includes(k) && map.tokens[k]));
  return [...(game.lasting ?? []).filter((x) => x.cells && x.map === map?.id).map((x) => ({ id: x.id, cells: x.cells, tone: 'lasting', label: x.name })), ...(going ? [{ id: 'blast', cells: last.cells, tone: 'blast', label: last.label }] : [])];
}

const line = (x, game) => `${x.condition ? `${x.to} is ${x.name.toLowerCase()}` : `${x.name}${x.to ? ` on ${x.to}` : ''}`}: ${leftWords(x)}`;
/** Spells and conditions that are still going. hero: only theirs. table: one line, to read from far away. */
export function Lasting({ game, hero, table, teach }) {
  const all = (game.lasting ?? []).filter((x) => !hero || x.hero === hero.id || (x.token && Object.values(game.map?.tokens ?? {}).some((t) => t.id === x.token && t.heroId === hero.id)));
  if (!all.length) return null;
  const by = (x) => !hero && game.heroes[x.hero]?.name;
  if (table) return html`<p class="lasting-line" role="status"><strong>Still going:</strong> ${all.map((x) => line(x, game)).join('. ')}.</p>`;
  return html`<section class="block lasting" aria-label="Still going"><h2>Still going</h2>
    ${teach && html`<p class="lesson"><strong>Concentration</strong> ${hero ? 'Some spells need all your attention. You can keep one going at a time. When something hurts you, the app asks for a roll to hold on to it.' : 'A hero can hold on to one of these spells at a time. When something hurts them, the app asks for a Constitution save: 10, or half the damage if that is more. With real dice and paper, put a coin on the spell and move it each round.'}</p>`}
    <ul class="waiting">${all.map((x) => html`<li key=${x.id}><span>${x.condition ? `${x.to} is ${x.name.toLowerCase()}` : `${x.name}${x.to ? ` on ${x.to}` : ''}`}<span class="skill-help">${[[by(x), leftWords(x), x.conc && 'needs concentration'].filter(Boolean).join(', '), x.condition && R.CONDITION_HELP[x.condition]].filter(Boolean).join('. ')}</span></span>${!x.condition && html`<button type="button" class="btn" aria-label=${`End ${x.name}`} onClick=${() => act('endSpell', { spell: x.id, ...(hero && { hero: hero.id }) })}>End it</button>`}</li>`)}</ul></section>`;
}
/** Says so when something ends by itself. hero: only what is theirs. */
export function useFaded(game, hero) {
  const last = useRef(undefined), x = game?.faded;
  useEffect(() => {
    if (!game) return;
    if (last.current !== undefined && x && x.id !== last.current && (!hero || x.hero === hero)) toast(`${x.name} has ended: ${x.why}.`);
    last.current = x?.id ?? null;
  }, [!!game, x?.id]);
}
/** How long each condition on a piece goes on for. */
export function Timers({ game, token: t, conditions, srd }) {
  return conditions.length > 0 && html`<div class="row">${conditions.map((c) => { const now = (game.lasting ?? []).find((x) => x.token === t.id && x.condition === c); return html`<label class="field" key=${c} data-tip="The app takes it off by itself, and tells you."><span>${srd.conditions[c].name} ends</span><select name=${`ends-${c}`} value=${now ? 'now' : ''} onChange=${(e) => e.target.value !== 'now' && act('timeCondition', { token: t.id, condition: c, rounds: Number(e.target.value) || null })}>${now && html`<option value="now">${leftWords(now)}</option>`}<option value="">When I take it off</option><option value="1">After its next turn</option><option value="2">After 2 turns</option><option value="10">After a minute (10 turns)</option></select></label>`; })}</div>`;
}
