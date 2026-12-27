import { html, render, useEffect, useState } from './vendor/preact-htm.js';
import { act, connect, DiceTray, Face, loadSrd, RollFlow, RollLine, useGame } from './ui.js';
import { HeroBag, HeroMagic, HeroMain, heroLine } from './sheet.js';
import { CreateHero } from './create.js';
import { MapView } from './map.js';

const KEY = 'questboard.hero', wideQuery = matchMedia('(min-width: 56rem)');

function App({ srd }) {
  const { game, online } = useGame();
  const [heroId, setHeroId] = useState(() => localStorage.getItem(KEY)), [making, setMaking] = useState(false), [tab, setTab] = useState('hero');
  const [flow, setFlow] = useState(null), [later, setLater] = useState([]), [wide, setWide] = useState(wideQuery.matches);
  useEffect(() => { const fn = () => setWide(wideQuery.matches); wideQuery.addEventListener('change', fn); return () => wideQuery.removeEventListener('change', fn); }, []);
  const pick = (id) => { if (id) localStorage.setItem(KEY, id); else localStorage.removeItem(KEY); setHeroId(id); setTab('hero'); setFlow(null); scrollTo(0, 0); };

  const h = game?.heroes[heroId], waiting = h ? game.requests.filter((q) => q.heroIds.includes(h.id) && !q.results[h.id]) : [];
  const fresh = waiting.find((q) => !later.includes(q.id));
  useEffect(() => { if (fresh && !flow && !making) setFlow({ request: fresh, hero: h }); }, [fresh?.id, flow, making]);

  if (!game) return html`<main class="page"><h1>Questboard</h1><p>${online ? 'Opening the table.' : 'Cannot reach the game. Check the Wi-Fi and that Questboard is running.'}</p></main>`;
  if (making) return html`<${CreateHero} srd=${srd} onCancel=${() => setMaking(false)} onDone=${(id) => { setMaking(false); pick(id); }} />`;
  if (!h) {
    const heroes = Object.values(game.heroes);
    return html`<main class="page"><h1>${heroes.length ? 'Who are you today?' : 'Make your first hero'}</h1><p>${game.name}</p>
      <div class="heroes">${heroes.map((x) => html`<button type="button" class="card hero-card" key=${x.id} onClick=${() => pick(x.id)}><${Face} who=${x} size="face--l" /><strong>${x.name}</strong><span>${heroLine(x, srd)}</span>${x.player && html`<span class="muted">${x.player}</span>`}</button>`)}</div>
      <button type="button" class="btn btn--primary" onClick=${() => setMaking(true)}>Make a new hero</button></main>`;
  }

  const e = game.encounter, map = game.map, mine = map && Object.values(map.tokens).find((t) => t.heroId === h.id), myTurn = !!e?.turn && e.turn === mine?.id;
  const tabs = [['hero', 'Hero'], ...(srd.classes[h.class].levels[h.level - 1].slots.some(Boolean) ? [['magic', 'Magic']] : []), ['bag', 'Bag'], ...(wide ? [] : [['map', 'Map']]), ['dice', 'Dice']];
  const at = tabs.some(([k]) => k === tab) ? tab : 'hero';
  const targets = map ? Object.values(map.tokens).filter((t) => !t.heroId && t.status !== 'Down') : [];
  const startRoll = (f) => setFlow({ ...f, targets });
  const nameOf = (id) => game.heroes[map.tokens[id]?.heroId]?.name ?? map.tokens[id]?.name;

  const mapPart = html`<section class="map-part" aria-label="Map">
    ${e && html`<div class=${`turns ${myTurn ? 'is-mine' : ''}`}><p role="status"><strong>${!e.started ? 'A fight is starting!' : myTurn ? 'Your turn!' : e.turn ? `${nameOf(e.turn)}'s turn` : 'Something is happening'}</strong></p>
      <ol>${e.order.filter((o) => o.ready).map((o) => html`<li key=${o.tokenId} aria-current=${o.tokenId === e.turn ? 'step' : null}>${nameOf(o.tokenId)}</li>`)}</ol>
      ${myTurn && html`<button type="button" class="btn" onClick=${() => act('endTurn', { hero: h.id })}>I am done</button>`}</div>`}
    ${map ? html`<${MapView} map=${map} heroes=${game.heroes} turn=${e?.turn} canMove=${(t) => t.heroId === h.id && game.kidsMove && (!e?.turn || myTurn)} onMove=${(t, x, y) => act('moveToken', { hero: h.id, token: t.id, x, y })} />` : html`<div class="empty"><h2>No map yet</h2><p>It shows up here when the Dungeon Master opens one.</p></div>`}</section>`;

  return html`<div class=${`player tab-${at}`}>
    ${!online && html`<p class="offline" role="alert">Lost the game. Trying to get back in.</p>`}
    ${waiting.length > 0 && !flow && html`<button type="button" class="ask-bar" onClick=${() => setFlow({ request: waiting[0], hero: h })}>The Dungeon Master wants a roll: ${waiting[0].label}</button>`}
    ${myTurn && !wide && at !== 'map' && html`<button type="button" class="ask-bar" onClick=${() => setTab('map')}>It is your turn! Go to the map</button>`}
    <nav class="tabs" aria-label="Your things">${tabs.map(([k, name]) => html`<button type="button" key=${k} aria-current=${k === at ? 'page' : null} onClick=${() => { setTab(k); scrollTo(0, 0); }}>${name}</button>`)}</nav>
    ${at !== 'map' && html`<main class="pane" key=${at}>
      ${at === 'hero' && html`<${HeroMain} h=${h} srd=${srd} startRoll=${startRoll} /><button type="button" class="btn btn--quiet" onClick=${() => pick(null)}>I am someone else</button>`}
      ${at === 'magic' && html`<${HeroMagic} h=${h} srd=${srd} />`}
      ${at === 'bag' && html`<${HeroBag} h=${h} srd=${srd} />`}
      ${at === 'dice' && html`<${DiceTray} hero=${h} /><section class="block"><h2>What happened</h2>${game.rolls.length ? html`<ul class="rolls">${game.rolls.slice(-20).reverse().map((r) => html`<${RollLine} key=${r.id} r=${r} />`)}</ul>` : html`<p class="muted">Every roll shows up here.</p>`}</section>`}</main>`}
    ${(wide || at === 'map') && mapPart}
    ${flow && html`<${RollFlow} key=${flow.request?.id ?? flow.check ?? flow.attack?.id} flow=${flow} onClose=${() => { if (flow.request) setLater([...later, flow.request.id]); setFlow(null); }} />`}</div>`;
}

const root = document.getElementById('app');
connect();
loadSrd().then((srd) => { root.textContent = ''; render(html`<${App} srd=${srd} />`, root); }, (e) => { root.textContent = e.message; });
