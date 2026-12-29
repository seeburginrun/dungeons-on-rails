// A tablet lying on the table: one shared map for everyone. It gets the players' view, never the Dungeon Master's.
import { html, render, useEffect, useMemo, useState } from './vendor/preact-htm.js';
import { act, art, connect, Face, Ideas, knockOn, LevelUp, loadSrd, Logo, Plate, StoryLine, toast, useGame, useMusic, useSounds, useSrd } from './ui.js';
import * as R from './rules.js';
import { RoadLine } from './trek.js';
import { Tray } from './turn.js';
import { MapView } from './map.js';
import { Cabinet, heroCase } from './progress.js';
import { goNow, options, upNext } from './options.js';
import { Ending, Moments, TableRoll } from './moments.js';
import { Stage } from './stage.js';
import { Journal, Recap } from './story.js';
import { OpenThing } from './things.js';

// Browsers only allow this over HTTPS. Without it, the tablet's own Auto-Lock setting decides.
const stayAwake = () => { if (!document.hidden) navigator.wakeLock?.request('screen').catch(() => {}); };

// The table is a show for everybody, so its pieces move unless somebody turns that off here.
const page = document.documentElement;
page.dataset.motion = localStorage.getItem('dor.motion') ?? 'on';
/** Whether the page fills the screen. An iPhone cannot do it, and there the button stays away. */
const big = () => !!(document.fullscreenElement ?? document.webkitFullscreenElement), canBig = !!(page.requestFullscreen ?? page.webkitRequestFullscreen) && (document.fullscreenEnabled ?? document.webkitFullscreenEnabled);
const grow = async () => {
  try { await (big() ? (document.exitFullscreen ?? document.webkitExitFullscreen).call(document) : (page.requestFullscreen ?? page.webkitRequestFullscreen).call(page)); } catch { toast('This browser would not open the full screen. Try Add to Home Screen instead.'); }
};

/** What people left lying on the tavern table, at the edges of the map. */
const Tavern = () => html`<div class="tavern" aria-hidden="true">${['candle', 'plate', 'quill', 'mug', 'coins', 'dice', 'keys'].map((k) => art().decor?.[`tavern-${k}`] && html`<img key=${k} class=${`tavern-${k}`} src=${`/uploads/${art().decor[`tavern-${k}`]}`} alt="" />`)}</div>`;
function App({ srd: plain }) {
  const { game, online } = useGame(), srd = useSrd(plain, game), [sound, setSound] = useState(() => localStorage.getItem('dor.sound') === 'on'), [thing, setThing] = useState(null), [motion, setMotion] = useState(page.dataset.motion === 'on'), [full, setFull] = useState(big), [cups, setCups] = useState(false), [book, setBook] = useState(false), [spin, setSpin] = useState(() => localStorage.getItem('dor.spin') === 'on');
  // Seen from the other side of the table. The game keeps its own squares, so everything is turned back on the way out.
  const shown = useMemo(() => (spin && game?.map ? R.turned(game.map) : game?.map), [spin, game?.map]);
  useEffect(() => { const look = () => setFull(big()), names = ['fullscreenchange', 'webkitfullscreenchange']; names.forEach((n) => document.addEventListener(n, look)); return () => names.forEach((n) => document.removeEventListener(n, look)); }, []);
  useMusic(game?.music.mood ?? null, sound);
  useSounds(srd, sound);
  useEffect(() => { stayAwake(); document.addEventListener('visibilitychange', stayAwake); }, []);
  if (!game) return html`<main class="page"><${Logo} size=${72} /><h1>Dungeons on Rails</h1><p>${online ? 'Opening the table.' : 'Cannot reach the game. Check the Wi-Fi and that DoR is running.'}</p></main>`;
  const won = !!game.encounter?.won, e = won ? null : game.encounter, map = game.map, now = map?.tokens[e?.turn], nameOf = (t) => game.heroes[t?.heroId]?.name ?? t?.name;
  const order = e?.order.filter((o) => o.ready && map.tokens[o.tokenId]) ?? [];
  // Outside a fight it is still somebody's go to say what they do.
  const go = now ?? goNow(game, map), up = upNext(e, map, (t) => (t.heroId ? game.heroes[t.heroId].hp <= 0 : R.out(t))), who = game.heroes[go?.heroId], ideas = who && R.tipsFor(game.tips, who.play) ? options(game, map, go, srd) : [];
  const calm = (far) => !e && !game.road && who && !game.story?.done && html`<div class=${`turns is-mine ${far ? 'is-far' : ''}`} aria-hidden=${far ? 'true' : null}><p class="whose" role=${far ? null : 'status'}><${Face} who=${who} /><strong>${who.name}, what do you want to do?</strong></p>${!far && html`<${Ideas} list=${ideas} />`}</div>`;
  const idea = game.tries?.at(-1), answer = !idea && game.reply, about = idea ?? answer, asks = (far) => about && !won && game.heroes[about.hero] && html`<div class=${`turns is-mine ${far ? 'is-far' : ''}`} aria-hidden=${far ? 'true' : null}><p class="whose" role=${far ? null : 'status'}><${Face} who=${game.heroes[about.hero]} /><strong>${idea ? `${game.heroes[about.hero].name} wants to try:` : { yes: 'Yes, it works!', but: 'Yes, but...', no: 'Not this time.' }[about.how]}</strong><span>${about.text}</span></p></div>`;
  const cheer = (far) => won && html`<div class=${`turns is-mine ${far ? 'is-far' : ''}`} aria-hidden=${far ? 'true' : null}><p class="whose" role=${far ? null : 'status'}><strong>You won the fight!</strong><span>Look at the Dungeon Master.</span></p></div>`;
  const strip = (far) => e && html`<div class=${`turns ${far ? 'is-far' : ''} ${now?.heroId ? 'is-mine' : ''}`} aria-hidden=${far ? 'true' : null}><p class="whose" role=${far ? null : 'status'}>${now && html`<${Face} who=${who ?? now} />`}<strong>${!e.started ? 'A fight is starting!' : now ? `${nameOf(now)}'s turn` : 'Something is happening'}</strong>${up && html`<span>Next: ${nameOf(up)}</span>`}</p>
    <ol>${order.map((o) => html`<li key=${o.tokenId} aria-current=${o.tokenId === e.turn ? 'step' : null}>${nameOf(map.tokens[o.tokenId])}</li>`)}</ol>
    ${e.cheers?.length > 0 && now && html`<p class="cheers">${e.cheers.map((k) => game.heroes[k]?.name).filter(Boolean).join(' and ')} ${e.cheers.length > 1 ? 'are' : 'is'} ${now.heroId ? `cheering for ${nameOf(now)}!` : `booing the ${nameOf(now)}!`}</p>`}
    ${!far && html`<${Ideas} list=${ideas} />`}
    ${!far && now?.heroId && html`<button type="button" class="btn" onClick=${() => act('endTurn', { hero: now.heroId })}>${nameOf(now)} is done</button>`}</div>`;
  const guide = (t) => (e?.turn === t.id && game.heroes[t.heroId] ? { from: R.walkStart(shown, t, spot(e.from, t.size)), reach: R.reachNow(game.heroes[t.heroId], srd, e), show: true } : { from: t });
  // Whoever stands nearest is the one who looks inside.
  const closest = (to) => Object.values(map.tokens).filter((t) => t.heroId && game.heroes[t.heroId].hp > 0).sort((a, b) => R.feet(a, to) - R.feet(b, to))[0], seen = map?.props?.[thing], nearest = seen && closest(seen);
  const flipMap = () => { localStorage.setItem('dor.spin', spin ? 'off' : 'on'); setSpin(!spin); }, spot = (p, size = 1) => (spin && p ? { ...p, x: map.cols - size - p.x, y: map.rows - size - p.y } : p);
  const flip = () => { localStorage.setItem('dor.sound', sound ? 'off' : 'on'); setSound(!sound); };
  const flipMotion = () => { page.dataset.motion = motion ? 'off' : 'on'; localStorage.setItem('dor.motion', page.dataset.motion); setMotion(!motion); };
  // The strip on the far side is upside down, for whoever sits there.
  return html`<main class="table-map">${!online && html`<p class="offline" role="alert">Lost the game. Trying to get back in.</p>`}<h1 class="visually-hidden">Table map</h1>${cheer(true)}${strip(true)}${asks(true) || calm(true)}<${RoadLine} game=${game} />${!e && html`<${StoryLine} story=${game.story} walk=${game.kidsMove} />`}
    <div class="map-spot"><${Plate} name="Map" /><${Tavern} /><div class="table-tools"><button type="button" class="btn" onClick=${flip}>${sound ? 'Turn sound off' : 'Turn sound on'}</button><button type="button" class="btn" onClick=${flipMotion}>${motion ? 'Stop the moving' : 'Make it move'}</button><button type="button" class="btn" aria-pressed=${spin} onClick=${flipMap}>Turn the map round</button>${canBig && html`<button type="button" class="btn" onClick=${grow}>${full ? 'Leave full screen' : 'Full screen'}</button>`}${Object.keys(game.heroes).length > 0 && html`<button type="button" class="btn" onClick=${() => setCups(true)}>Trophies</button><button type="button" class="btn" onClick=${() => setBook(true)}>Journal</button>`}</div>${book && html`<${Journal} game=${game} onClose=${() => setBook(false)} />`}${cups && html`<${Cabinet} cases=${Object.values(game.heroes).map(heroCase)} onClose=${() => setCups(false)} />`}${map ? html`<${MapView} key=${`${game.world} ${motion} ${spin}`} map=${shown} heroes=${game.heroes} exit=${!e && game.story?.exit && { ...spot(game.story.exit), name: game.story.next }} turn=${e?.turn} canMove=${(t) => !!t.heroId && game.heroes[t.heroId].hp > 0 && game.kidsMove && (!e?.started || e.turn === t.id)} focus=${R.frame(shown, [...Object.values(shown.tokens).filter((t) => !R.out(t) && (e || t.heroId)), ...(game.story?.done && game.story.exit ? [spot(game.story.exit)] : [])], e ? 2 : 6)} walker=${game.kidsMove && now?.heroId && game.heroes[now.heroId].hp > 0 ? shown.tokens[now.id] : null} guide=${guide} onPick=${(t, at) => { const cell = spin ? map.terrain.length - 1 - at : at; if (t?.kind) setThing(t.id); else if (!t && map.terrain[cell] === 'D') { const who = closest({ x: cell % map.cols, y: Math.floor(cell / map.cols) }); if (who) knockOn(game.heroes[who.heroId], cell); } }} onMove=${(t, x, y) => act('moveToken', { hero: t.heroId, token: t.id, ...spot({ x, y }, t.size) })} />` : html`<div class="empty"><h2>No map yet</h2><p>It shows up here when the Dungeon Master opens one.</p></div>`}<${Stage} key=${spin} game=${{ ...game, map: shown }} on=${motion} /></div>${now?.heroId && game.heroes[now.heroId].hp > 0 && html`<${Tray} t=${R.turnLeft(e, map, now, R.reachNow(game.heroes[now.heroId], srd, e), R.heroHits(game.heroes[now.heroId], srd))} plain />`}${cheer(false)}${strip(false)}${asks(false) || calm(false)}${seen && nearest && html`<${OpenThing} key=${seen.id} prop=${seen} game=${game} hero=${game.heroes[nearest.heroId]} me=${nearest} onClose=${() => setThing(null)} />`}<${TableRoll} game=${game} /><${Moments} game=${game} on=${motion} /><${LevelUp} game=${game} /><${Recap} game=${game} /><${Ending} game=${game} /></main>`;
}

const root = document.getElementById('app');
root.textContent = '';
connect();
render(html`<${App} srd=${await loadSrd()} />`, root);
