// A tablet lying on the table: one shared map for everyone. It gets the players' view, never the Dungeon Master's.
import { html, render, useEffect, useState } from './vendor/preact-htm.js';
import { act, connect, knockOn, LevelUp, loadSrd, StoryLine, useGame, useMusic, useSounds } from './ui.js';
import * as R from './rules.js';
import { Tray } from './turn.js';
import { MapView } from './map.js';
import { Ending, Moments, TableRoll } from './moments.js';
import { OpenThing } from './things.js';

// Browsers only allow this over HTTPS. Without it, the tablet's own Auto-Lock setting decides.
const stayAwake = () => { if (!document.hidden) navigator.wakeLock?.request('screen').catch(() => {}); };

function App({ srd }) {
  const { game, online } = useGame(), [sound, setSound] = useState(() => localStorage.getItem('dor.sound') === 'on'), [thing, setThing] = useState(null);
  useMusic(game?.music.mood ?? null, sound);
  useSounds(srd, sound);
  useEffect(() => { stayAwake(); document.addEventListener('visibilitychange', stayAwake); }, []);
  if (!game) return html`<main class="page"><h1>Dungeons on Rails</h1><p>${online ? 'Opening the table.' : 'Cannot reach the game. Check the Wi-Fi and that DoR is running.'}</p></main>`;
  const e = game.encounter, map = game.map, now = map?.tokens[e?.turn], nameOf = (t) => game.heroes[t?.heroId]?.name ?? t?.name;
  const order = e?.order.filter((o) => o.ready && map.tokens[o.tokenId]) ?? [];
  const strip = (far) => e && html`<div class=${`turns ${far ? 'is-far' : ''} ${now?.heroId ? 'is-mine' : ''}`} aria-hidden=${far ? 'true' : null}><p role=${far ? null : 'status'}><strong>${!e.started ? 'A fight is starting!' : now ? `${nameOf(now)}'s turn` : 'Something is happening'}</strong></p>
    <ol>${order.map((o) => html`<li key=${o.tokenId} aria-current=${o.tokenId === e.turn ? 'step' : null}>${nameOf(map.tokens[o.tokenId])}</li>`)}</ol>
    ${e.cheers?.length > 0 && now && html`<p class="cheers">${e.cheers.map((k) => game.heroes[k]?.name).filter(Boolean).join(' and ')} ${e.cheers.length > 1 ? 'are' : 'is'} ${now.heroId ? `cheering for ${nameOf(now)}!` : `booing the ${nameOf(now)}!`}</p>`}
    ${!far && now?.heroId && html`<button type="button" class="btn" onClick=${() => act('endTurn', { hero: now.heroId })}>${nameOf(now)} is done</button>`}</div>`;
  const guide = (t) => (e?.turn === t.id && game.heroes[t.heroId] ? { from: R.walkStart(map, t, e.from), reach: R.reachNow(game.heroes[t.heroId], srd, e), show: true } : { from: t });
  // Whoever stands nearest is the one who looks inside.
  const closest = (to) => Object.values(map.tokens).filter((t) => t.heroId && game.heroes[t.heroId].hp > 0).sort((a, b) => R.feet(a, to) - R.feet(b, to))[0], seen = map?.props?.[thing], nearest = seen && closest(seen);
  const flip = () => { localStorage.setItem('dor.sound', sound ? 'off' : 'on'); setSound(!sound); };
  // The strip on the far side is upside down, for whoever sits there.
  return html`<main class="table-map">${!online && html`<p class="offline" role="alert">Lost the game. Trying to get back in.</p>`}<h1 class="visually-hidden">Table map</h1>${strip(true)}${!e && html`<${StoryLine} story=${game.story} walk=${game.kidsMove} />`}
    <div class="map-spot"><button type="button" class="btn table-sound" aria-pressed=${sound} onClick=${flip}>${sound ? 'Sound on' : 'Sound off'}</button>${map ? html`<${MapView} key=${game.world} map=${map} heroes=${game.heroes} exit=${!e && game.story?.exit && { ...game.story.exit, name: game.story.next }} turn=${e?.turn} canMove=${(t) => !!t.heroId && game.heroes[t.heroId].hp > 0 && game.kidsMove && (!e?.started || e.turn === t.id)} focus=${R.frame(map, [...Object.values(map.tokens).filter((t) => t.status !== 'Down' && (e || t.heroId)), ...(game.story?.done && game.story.exit ? [game.story.exit] : [])], e ? 2 : 6)} walker=${game.kidsMove && now?.heroId && game.heroes[now.heroId].hp > 0 ? now : null} guide=${guide} onPick=${(t, cell) => { if (t?.kind) setThing(t.id); else if (!t && map.terrain[cell] === 'D') { const who = closest({ x: cell % map.cols, y: Math.floor(cell / map.cols) }); if (who) knockOn(game.heroes[who.heroId], cell); } }} onMove=${(t, x, y) => act('moveToken', { hero: t.heroId, token: t.id, x, y })} />` : html`<div class="empty"><h2>No map yet</h2><p>It shows up here when the Dungeon Master opens one.</p></div>`}</div>${now?.heroId && game.heroes[now.heroId].hp > 0 && html`<${Tray} t=${R.turnLeft(e, map, now, R.reachNow(game.heroes[now.heroId], srd, e), R.heroHits(game.heroes[now.heroId], srd))} plain />`}${strip(false)}${seen && nearest && html`<${OpenThing} key=${seen.id} prop=${seen} game=${game} hero=${game.heroes[nearest.heroId]} me=${nearest} onClose=${() => setThing(null)} />`}<${TableRoll} game=${game} /><${Moments} game=${game} /><${LevelUp} game=${game} /><${Ending} game=${game} /></main>`;
}

const root = document.getElementById('app');
root.textContent = '';
connect();
render(html`<${App} srd=${await loadSrd()} />`, root);
