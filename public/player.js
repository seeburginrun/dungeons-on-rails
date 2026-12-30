import { html, render, useEffect, useRef, useState } from './vendor/preact-htm.js';
import { BringHero } from './keep.js';
import { KeepHero, MyHeroes, useAccount } from './account.js';
import { act, AddUp, connect, DiceTray, Face, Hp, Ideas, knockOn, TurnFace, LevelUp, loadSrd, Logo, Motion, Pills, Plate, RollFlow, RollLine, StoryLine, Theme, toast, useGame, useSounds, useSrd } from './ui.js';
import { HelpButton, Once, Tour, useTour } from './help.js';
import { playerNext, playerTour } from './guide.js';
import * as R from './rules.js';
import { seasoned } from './grow.js';
import { LevelChoice } from './levelup.js';
import { firstStep, Target, Tray, tryIdea, TryIt, TurnCoach } from './turn.js';
import { options, tries } from './options.js';
import { CONCEPTS, Learned, NewIdea, newIdea } from './concepts.js';
import { HeroBadges } from './progress.js';
import { HeroBag, HeroMagic, HeroMain, heroLine } from './sheet.js';
import { CreateHero } from './create.js';
import { MapView } from './map.js';
import { Lasting, shadesOn, useAim, useFaded } from './aim.js';
import { Ending, Moments } from './moments.js';
import { JournalBlock, Recap } from './story.js';
import { Shelf } from './tale.js';
import { Trek } from './trek.js';
import { HouseRules } from './house.js';
import { ShopFront } from './shop.js';
import { Aloud, showAloud } from './aloud.js';
import { Waiting } from './wait.js';
import { HowToPlay } from './primer.js';
import { Paused, PauseButton, Quiet } from './folk.js';
import { FaceDown } from './down.js';
import { Eye } from './eye.js';
import { forHero, Letters, NewLetter, OpenThing } from './things.js';
import { dress } from './worlds.js';

const KEY = 'questboard.hero', wideQuery = matchMedia('(min-width: 56rem)');

function App({ srd: plain }) {
  const { game, online } = useGame(), srd = dress(useSrd(plain, game), game?.world), account = useAccount();
  const [heroId, setHeroId] = useState(() => localStorage.getItem(KEY)), [making, setMaking] = useState(false), [tab, setTab] = useState('hero');
  const [flow, setFlow] = useState(null), [later, setLater] = useState([]), [wide, setWide] = useState(wideQuery.matches);
  const [ownTips, setTips] = useState(() => localStorage.getItem('dor.tips') !== 'off'), [step, setStep] = useState('ask'), [thing, setThing] = useState(null);
  // The level they said Later to. The bar at the top brings it back.
  const [laterLevel, setLaterLevel] = useState(null), [, look] = useState(0);
  // aim: the monster they pressed. peek: counts My view opening and shutting. whole: they want their full page, even on their turn.
  const [aim, setAim] = useState(null), [peek, setPeek] = useState(0), [whole, setWhole] = useState(false), [trying, setTrying] = useState(false), [shopping, setShopping] = useState(false);
  const [touring, startTour, endTour] = useTour('dor.tour.player');
  useEffect(() => { const fn = () => setWide(wideQuery.matches); wideQuery.addEventListener('change', fn); return () => wideQuery.removeEventListener('change', fn); }, []);
  const [sound, setSound] = useState(() => localStorage.getItem('dor.effects') !== 'off');
  useSounds(srd, sound, heroId);
  // The youngest get the speaker buttons unless somebody turns them off. Everyone else can turn them on.
  const [aloud, setAloud] = useState(() => localStorage.getItem('dor.aloud')), reads = aloud ? aloud === 'on' : !!R.PLAY[game?.heroes[heroId]?.play]?.few;
  useEffect(() => showAloud(reads), [reads]);
  const pick = (id) => { if (id) localStorage.setItem(KEY, id); else localStorage.removeItem(KEY); setHeroId(id); setTab('hero'); setFlow(null); scrollTo(0, 0); };

  const h = game?.heroes[heroId], waiting = h ? game.requests.filter((q) => q.heroIds.includes(h.id) && !q.results[h.id]) : [];
  const fresh = waiting.find((q) => !later.includes(q.id));
  useEffect(() => { if (fresh && !flow && !making && !touring) setFlow({ request: fresh, hero: h }); }, [fresh?.id, flow, making, touring]);

  const known = h?.learned ?? [], learn = (k) => act('learn', { hero: h.id, keys: [k] }), fight = game?.encounter, fightPiece = game?.map?.tokens[fight?.turn], isMine = !!h && fightPiece?.heroId === h.id;
  useEffect(() => { setStep(firstStep(fight?.did)); }, [isMine, fight?.round, fight?.did]);
  // What they chose to do while they waited. It lasts for one turn of theirs.
  const [plan, setPlan] = useState(null), played = useRef(false);
  useEffect(() => { if (played.current && !isMine) setPlan(null); played.current = isMine; }, [isMine]);
  useEffect(() => { if (isMine && fight.hurry) toast('Are you finished? Do one more thing, or press I am done.'); }, [isMine && fight.hurry]);

  // What they learned used to be kept on this device. Now it belongs to the hero.
  useEffect(() => {
    const at = `dor.learned.${h?.id}`, old = h && !game.practice && JSON.parse(localStorage.getItem(at) ?? 'null');
    if (old) act('learn', { hero: h.id, keys: old.filter((k) => CONCEPTS.some(([key]) => key === k)) }).then((ok) => { if (ok) localStorage.removeItem(at); });
  }, [h?.id, game?.practice]);

  // When the table turns to them, the question has to be on the screen.
  const asked_ = isMine || (!!h && game.spot === h.id);
  useEffect(() => { if (asked_) { document.querySelector('.pane')?.scrollTo(0, 0); scrollTo(0, 0); } }, [asked_]);
  useEffect(() => { setWhole(false); setAim(null); if (isMine && wide) setTab('hero'); }, [isMine, fight?.round]);

  // Say so when health changes, whoever changed it. This is a tip, so it stops when tips do.
  const health = useRef(null);
  useEffect(() => {
    const was = health.current, lost = h && was?.id === h.id && ownTips && R.tipsFor(game.tips, h.play) ? was.hp + was.tempHp - h.hp - h.tempHp : 0;
    health.current = h && { id: h.id, hp: h.hp, tempHp: h.tempHp };
    if (lost > 0) toast(`Ouch! You lost ${lost} HP. ${h.hp ? `You have ${h.hp} left.` : 'You are down.'}`);
    if (lost < 0) toast(`You got ${-lost} HP back. You have ${h.hp} now.`);
  }, [h?.id, h?.hp, h?.tempHp]);

  // The Game Master has said how a roll went. The open roll box shows it, or this does.
  const held = useRef(new Set()), dodging = useRef(new Set()), cheers = useRef(0);
  useEffect(() => {
    for (const r of game?.rolls ?? []) if (r.who.heroId === heroId) { if (r.held) held.current.add(r.id); else if (held.current.delete(r.id) && !flow) toast(`${r.label}: ${r.outcome === 'success' ? 'you did it!' : 'not this time.'} ${r.text}`.trim());
      if (r.kind === 'damage' && r.save && r.target) { if (!r.applied.length) dodging.current.add(r.id); else if (dodging.current.delete(r.id) && !flow) toast(R.dodged(r)); } }
    const list = isMine ? fight.cheers ?? [] : [];
    if (list.length > cheers.current) toast(`${list.map((k) => game.heroes[k]?.name).filter(Boolean).join(' and ')} ${list.length > 1 ? 'are' : 'is'} cheering for you!`);
    cheers.current = list.length;
  }, [game]);

  // The answer to their idea, and a star, are worth looking up for.
  const said = R.replyTo(game, heroId), starred = useRef(null);
  useEffect(() => { if (said) toast(`${{ yes: 'Yes, it works!', but: 'Yes, but...', no: 'Not this time.' }[said.how]} ${said.text}`); }, [said?.id]);
  useEffect(() => { if (h && starred.current?.id === h.id && h.star && !starred.current.star) toast('You got a star! Use it to roll a bad d20 again.'); starred.current = h && { id: h.id, star: !!h.star }; }, [h?.id, h?.star]);

  const find = game?.find?.hero === heroId ? game.find : null, foundWas = useRef(undefined);
  useEffect(() => { if (game && foundWas.current !== undefined && find && find.id !== foundWas.current) toast(`You found this: ${find.item}. It is in your bag.`); if (game) foundWas.current = find?.id ?? null; }, [game, find?.id]);

  const aiming = useAim({ game, map: game?.map, srd, roll: (f) => setFlow({ ...f, targets: [] }) });
  useFaded(game, heroId);
  if (!game) return html`<main class="page"><${Logo} size=${72} /><h1>Dungeons on Rails</h1><p>${online ? 'Opening the table.' : 'Cannot reach the game. Check the Wi-Fi and that DoR is running.'}</p></main>`;
  if (making) return html`<${CreateHero} srd=${srd} onCancel=${() => setMaking(false)} onDone=${(id) => { setMaking(false); pick(id); }} />`;
  if (!h) {
    const heroes = Object.values(game.heroes);
    return html`${game.practice && html`<p class="practice-bar">The Game Master is practising. Nothing here is kept.</p>`}<main class="page"><${Logo} size=${72} /><${Plate} name="Player" /><h1>${heroes.length ? 'Who are you today?' : 'Make your first hero'}</h1><p>${game.name}</p>
      <div class="heroes">${heroes.map((x) => html`<button type="button" class="card hero-card" key=${x.id} onClick=${() => pick(x.id)}><${Face} who=${x} size="face--l" /><strong>${x.name}</strong><span>${heroLine(x, srd)}</span>${x.player && html`<span class="muted">${x.player}</span>`}</button>`)}</div>
      <button type="button" class="btn btn--primary" onClick=${() => setMaking(true)}>Make a new hero</button> <${BringHero} onDone=${pick} />${!game.practice && html`<${MyHeroes} account=${account} srd=${srd} onPick=${pick} />`}</main>`;
  }

  // Once the fight is won, nobody waits for a turn any more.
  const won = !!game.encounter?.won, e = won ? null : game.encounter, map = game.map, mine = map && Object.values(map.tokens).find((t) => t.heroId === h.id), myTurn = !!e?.turn && e.turn === mine?.id;
  const tabs = [['hero', 'Hero'], ...(srd.classes[h.class].levels[h.level - 1].slots.some(Boolean) || h.initiate ? [['magic', 'Magic']] : []), ['bag', 'Bag'], ...(wide ? [] : [['map', 'Map']]), ['dice', 'Dice']];
  const at = tabs.some(([k]) => k === tab) ? tab : 'hero';
  const targets = map ? Object.values(map.tokens).filter((t) => !t.heroId && t.status !== 'Down') : [];
  // A spell with a shape goes to the map first, to see who is in it.
  const toMapFirst = (f) => { const yes = aiming.begin(f); if (yes && !wide) setTab('map'); return yes; };
  const startRoll = (f) => !(f.attack && toMapFirst(f)) && setFlow({ ...f, targets: mine ? targets.sort((a, b) => (b.id === f.aim) - (a.id === f.aim) || !!a.friend - !!b.friend || R.feet(mine, a) - R.feet(mine, b)) : targets });
  const nameOf = (id) => game.heroes[map.tokens[id]?.heroId]?.name ?? map.tokens[id]?.name;

  const letters = forHero(game.letters, h.id), seen = map?.props?.[thing];
  const allowed = R.tipsFor(game.tips, h.play), walking = !!game.road && !game.encounter, tips = ownTips && allowed && !walking;
  const switchTips = (on) => { localStorage.setItem('dor.tips', on ? 'on' : 'off'); setTips(on); }, go = (k) => { setTab(k); scrollTo(0, 0); };
  // The choices leave the map while a player aims at it, because they would squeeze it to a strip.
  const coach = tips && myTurn && !(aiming.bar && !(wide && at === 'hero' && !whole)) && html`<${TurnCoach} onTry=${() => setTrying(true)} h=${h} srd=${srd} game=${game} piece=${mine} magic=${tabs.some(([k]) => k === 'magic')} at=${at} wide=${wide} step=${step} setStep=${setStep} go=${go} startRoll=${startRoll} tipsOff=${() => switchTips(false)} plan=${plan} />`;
  // On a wide screen their turn fills the page: who they are, how they are, and what they can do.
  const calm = wide && at === 'hero' && !!coach && !whole, foe = map?.tokens[aim];
  const stranger = mine && targets.filter((t) => !t.friend).sort((a, b) => R.feet(mine, a) - R.feet(mine, b))[0], asked = (game.tries ?? []).some((t) => t.hero === h.id), fresh_ = allowed && !flow && !myTurn && newIdea(game, h, waiting, known);
  const tryBtn = mine && h.hp > 0 && !won && (!e?.started || myTurn) && !waiting.length && html`<button type="button" class="btn btn--try" disabled=${asked} data-tip="Your own idea. The Game Master says what happens." onClick=${() => setTrying(true)}>${asked ? 'The Game Master is thinking' : 'I want to try...'}</button>`;
  const todo = playerNext(game, h, mine?.id, waiting);
  const guide = (t) => (myTurn ? { from: R.walkStart(map, t, e.from), reach: R.reachNow(h, srd, e), show: true } : { from: t });
  const free = h.hp > 0 && game.kidsMove && (!e?.started || myTurn);
  const tray = myTurn && mine && h.hp > 0 && R.turnLeft(e, map, mine, R.reachNow(h, srd, e), R.heroHits(h, srd));
  const other = e?.started && !myTurn && map.tokens[e.turn], cheered = e?.cheers?.includes(h.id), cheer = other && html`<button type="button" class="btn" disabled=${cheered} data-tip="Everyone hears it. Once each turn." onClick=${() => act('cheer', { hero: h.id })}>${cheered ? 'They heard you!' : other.heroId ? `Cheer for ${nameOf(other.id)}` : `Boo the ${other.name}`}</button>`;
  // Every press on the map gets an answer, even when it does nothing.
  const press = (t, cell) => {
    if (t?.what && free && (t.what === 'stairs' || t.done)) return;
    if (t?.what) return toast(t.what === 'stairs' ? 'Stairs. Walk onto them, and the Game Master asks if everybody goes.' : t.done ? `${t.title || 'A trap'}. It has gone off already.` : `${t.title || 'A trap'}! Walk round it, or say how you would stop it.`);
    if (t?.kind) return setThing(t.id);
    if (t?.heroId) { const x = game.heroes[t.heroId]; return x && toast(x.id === h.id ? 'That is you!' : `${x.name} has ${x.hp} of ${R.maxHp(x, srd)} HP.`); }
    if (t) return t.status === 'Down' ? toast(`${t.name} is down.`) : h.hp <= 0 ? toast('You are down. A friend has to help you first.') : e?.started && !myTurn ? toast('Wait for your turn, then press it to attack.') : setAim(t.id);
    if (map.terrain[cell] === 'D') return knockOn(h, cell);
    if (!free) toast(!mine ? 'You are not on the map yet. The Game Master puts you there.' : h.hp <= 0 ? 'You are down. A friend has to help you first.' : e?.started && !myTurn ? `It is ${nameOf(e.turn) ?? 'somebody else'}'s turn. You can move on yours.` : 'The Game Master moves the pieces. Say where you want to go.');
  };
  const waits = tips && e?.started && !myTurn && mine && h.hp > 0;
  const mapPart = html`<section class="map-part" aria-label="Map" data-tour="map">${!wide && html`<${Plate} name="Player" />`}${!calm && coach}${tips && !myTurn && map && (e || !free || !mine || !(h.done?.turn >= 5)) && html`<p class="map-hint">${e || !free || !mine ? todo.text : 'Press a square to walk there, or drag your hero. Go as far as you like. Next to a shut door? Press it.'}</p>`}${!wide && !myTurn && html`<div class="row">${tryBtn}</div>`}
    ${e && html`<div class=${`turns ${myTurn ? 'is-mine' : ''}`}><p role="status"><strong>${!e.started ? 'A fight is starting!' : myTurn ? 'Your turn!' : e.turn ? `${nameOf(e.turn)}'s turn` : 'Something is happening'}</strong></p>
      <ol>${e.order.filter((o) => o.ready && map.tokens[o.tokenId]).map((o) => { const t = map.tokens[o.tokenId], who = game.heroes[t.heroId]; return html`<${TurnFace} key=${o.tokenId} who=${who ?? t} name=${nameOf(o.tokenId)} now=${o.tokenId === e.turn} down=${who ? who.hp <= 0 : R.out(t)} />`; })}</ol>
      ${cheer}${myTurn && !tips && html`<button type="button" class="btn" data-tip="Ends your turn, so the next one can play." onClick=${() => act('endTurn', { hero: h.id })}>I am done</button>`}</div>`}
    ${tray && html`<${Tray} t=${tray} plain=${(R.PLAY[h.play] ?? R.PLAY.adult).brief} />`}${!e && html`<${StoryLine} story=${game.story} from=${mine} walk=${free} />`}
    ${map?.dark && mine && h.hp > 0 && html`<div class="row torch"><button type="button" class="btn" aria-pressed=${!!h.lit} data-tip="A torch lights the squares around you. Everybody can see by it, and so can the monsters." onClick=${() => act('light', { hero: h.id, on: !h.lit })}>${h.lit ? 'Put out the torch' : 'Light a torch'}</button>${tips && html`<span>${R.nightEyes(h, srd) ? `You can see in the dark, as far as ${R.nightEyes(h, srd)} squares.` : h.lit ? 'Everybody can see by your torch.' : 'It is dark, and you need a light to see.'}</span>`}</div>`}
    ${aiming.bar}
    ${map ? html`<${MapView} key=${game.world} points=${game.points} onPoint=${(x, y) => act('point', { hero: h.id, x, y })} shades=${[...shadesOn(game, map), ...aiming.shades]} onAim=${aiming.onAim} map=${map} heroes=${game.heroes} exit=${!e && game.story?.exit && { ...game.story.exit, name: game.story.next }} turn=${e?.turn} canMove=${(t) => t.heroId === h.id && free} walker=${free ? mine : null} guide=${guide} picked=${aim} own=${mine} peek=${peek} focus=${mine && (wide ? R.frame(map, [mine, ...(game.story?.done && game.story.exit ? [game.story.exit] : [])], 6) : { x: mine.x - 4, y: mine.y - 4, w: 9, h: 9 })} onPick=${press} onMove=${async (t, x, y) => { const slow = myTurn && R.slowOn(map, t, { x, y }); if (await act('moveToken', { hero: h.id, token: t.id, x, y }) && slow) toast(R.SLOW_HELP[slow].player); }} />${mine && !map.image && html`<${Eye} onFlip=${() => setPeek(peek + 1)} key=${`${map.id} ${game.world}`} map=${map} piece=${mine} heroes=${game.heroes} onWalk=${free ? (x, y) => act('moveToken', { hero: h.id, token: mine.id, x, y }) : null} />`}` : html`<div class="empty"><h2>No map yet</h2><p>It shows up here when the Game Master opens one.</p></div>`}</section>`;

  // Down, and still part of the game.
  const fell = e && !myTurn && e.down[h.id], ears = fell && !fell.shout ? Object.values(map.tokens).map((t) => game.heroes[t.heroId]).filter((x) => x?.hp > 0 && !x.star) : [];
  const shout = ears.length > 0 && html`<div class="stack"><p>Your friends can still hear you. Shout something to one of them, and they get a star. A star lets them roll a bad d20 again.</p><div class="row">${ears.map((x) => html`<button type="button" class="btn" key=${x.id} onClick=${() => act('shout', { hero: h.id, to: x.id })}>Shout to ${x.name}</button>`)}</div></div>`;
  const canRise = h.rise && !e, rising = canRise && laterLevel !== h.level && !flow && !seen && !touring && (!game.ending || localStorage.getItem('dor.ending') === game.ending.id);
  return html`<div class=${`player tab-${at}`}>
    ${game.practice && html`<p class="practice-bar">The Game Master is practising. Nothing here is kept.</p>`}
    ${!online && html`<p class="offline" role="alert">Lost the game. Trying to get back in.</p>`}
    ${waiting.length > 0 && !flow && html`<button type="button" class="ask-bar" onClick=${() => setFlow({ request: waiting[0], hero: h })}>The Game Master wants a roll: ${waiting[0].label}</button>`}
    ${canRise && !rising && !flow && html`<button type="button" class="ask-bar" onClick=${() => setLaterLevel(null)}>You can go up to level ${h.level + 1}! Choose what you get</button>`}
    ${myTurn && !tips && !wide && at !== 'map' && html`<button type="button" class="ask-bar" onClick=${() => setTab('map')}>It is your turn! Go to the map</button>`}
    ${game.shop && !e && !flow && html`<button type="button" class="ask-bar" onClick=${() => setShopping(true)}>${game.shop.name} is open. Look at the shelves</button>`}
    ${game.shop && !e && !flow && shopping && html`<${ShopFront} shop=${game.shop} hero=${h} brief=${(R.PLAY[h.play] ?? R.PLAY.adult).brief} onClose=${() => setShopping(false)} />`}
    ${game.resting && h.hp < R.maxHp(h, srd) && !flow && R.heals(h, srd, true)[0].left > 0 && html`<button type="button" class="ask-bar" onClick=${() => startRoll({ heal: R.heals(h, srd, true)[0], hero: h })}>You are resting. Roll to get HP back</button>`}
    <nav class="tabs" aria-label="Your things">${tabs.map(([k, name]) => html`<button type="button" key=${k} aria-current=${k === at ? 'page' : null} onClick=${() => { setTab(k); scrollTo(0, 0); }}>${name}</button>`)}<button type="button" class="tabs-help" aria-label="Pause the game" data-tip="Stops the game for everybody. It does not say who pressed it, and you do not have to say why." onClick=${() => act('pause')}><span class="pause-bars" aria-hidden="true"></span></button><${HelpButton} class="tabs-help">?</${HelpButton}></nav>
    ${at !== 'map' && html`<main class="pane" key=${at}><${Plate} name="Player" />${!wide && coach}
      ${calm && html`<section class="my-turn"><header><${Face} who=${h} size="face--turn" /><div><h1>${h.name}</h1><${Hp} hp=${h.hp} max=${R.maxHp(h, srd)} temp=${h.tempHp} /></div></header>${coach}<button type="button" class="btn btn--quiet" onClick=${() => { setWhole(true); setStep('ask'); }}>Show my whole page</button></section>`}
      ${at === 'hero' && html`<${Trek} key=${game.road?.day} game=${game} hero=${h} />`}
      ${at === 'hero' && !calm && html`${wide && coach && html`<button type="button" class="btn btn--quiet" onClick=${() => setWhole(false)}>Back to my turn</button>`}${tips && !myTurn && html`<section class="now" data-tour="next" data-read><div class="row row--between"><h2>${todo.title}</h2><${Aloud} /></div>${waits ? html`<${Waiting} game=${game} me=${mine} plan=${plan} setPlan=${setPlan} />` : html`<p>${todo.text}</p>`}${!game.encounter && mine && !game.story?.done && !waiting.length && html`<${Ideas} list=${options(game, map, mine, srd)} onPick=${(o) => tryIdea(o, h, startRoll, null, setThing)} />`}${shout}${!e && tryBtn}${!wide && cheer}</section>`}${fresh_ && html`<${NewIdea} key=${fresh_[0]} idea=${fresh_} onDone=${learn} />`}${seasoned(h) && html`<${Once} id="paper" on=${allowed}><strong>You know how to play now.</strong> Want to try it the old way? Print this hero at the bottom of the page, get real dice, and leave the screens in another room.</${Once}>`}<${Lasting} game=${game} hero=${h} teach=${allowed} /><${HeroMain} h=${h} srd=${srd} startRoll=${startRoll} />${allowed && html`<${Learned} known=${known} />`}<${HeroBadges} h=${h} />${!game.practice && html`<${KeepHero} account=${account} h=${h} srd=${srd} onPick=${pick} />`}<div class="row">${allowed && html`<button type="button" class="btn btn--quiet" data-tip="Help with what to do now, and with each step of your turn." onClick=${() => switchTips(!tips)}>${tips ? 'Turn tips off' : 'Turn tips on'}</button>`}<button type="button" class="btn btn--quiet" onClick=${startTour}>Show me around</button><${HowToPlay} quiet /><${HouseRules} game=${game} quiet /><${Quiet} /><${PauseButton} /><button type="button" class="btn btn--quiet" data-tip="Go back and pick a different hero." onClick=${() => pick(null)}>I am someone else</button></div><details class="fold"><summary>Change how this screen looks and sounds</summary><${Pills} label="Speaker buttons that read things out" options=${[[true, 'On'], [false, 'Off']]} value=${reads} onPick=${(on) => { localStorage.setItem('dor.aloud', on ? 'on' : 'off'); setAloud(on ? 'on' : 'off'); }} /><${Theme} /><${Motion} /><${Pills} label="Sounds on this screen" options=${[[true, 'On'], [false, 'Off']]} value=${sound} onPick=${(on) => { localStorage.setItem('dor.effects', on ? 'on' : 'off'); setSound(on); }} /></details>`}
      ${at === 'magic' && html`<${Once} id="magic" on=${tips}><strong>Your spells live here.</strong> Press a name to read it, then Cast it. Cantrips are free. The others use up a slot, and sleeping brings slots back.</${Once}><${Lasting} game=${game} hero=${h} /><${HeroMagic} h=${h} srd=${srd} startRoll=${startRoll} aim=${toMapFirst} />`}
      ${at === 'bag' && html`<${Once} id="bag" on=${tips}><strong>Your gold and your things.</strong> What you find goes in here by itself. You can add a picture of your hero too.</${Once}><${HeroBag} h=${h} srd=${srd} /><${JournalBlock} game=${game} hero=${h} /><${Shelf} game=${game} /><${Letters} letters=${letters} />`}
      ${at === 'dice' && html`<${Once} id="dice" on=${tips}><strong>Dice for anything.</strong> For most rolls, press the thing you want to do on your Hero page instead. It adds your bonus for you.</${Once}><${AddUp} /><${DiceTray} hero=${h} /><section class="block"><h2>What happened</h2>${game.rolls.length ? html`<ul class="rolls">${game.rolls.slice(-20).reverse().map((r) => html`<${RollLine} key=${r.id} r=${r} />`)}</ul>` : html`<p class="muted">Every roll shows up here.</p>`}</section>`}</main>`}
    ${(wide || at === 'map') && mapPart}
    ${flow && html`<${RollFlow} key=${flow.request?.id ?? flow.check ?? flow.attack?.id} flow=${flow} onClose=${() => { if (flow.request) setLater([...later, flow.request.id]); setFlow(null); }} />`}
    ${foe && !flow && html`<${Target} key=${foe.id} h=${h} srd=${srd} t=${foe} mine=${mine} used=${tray && !tray.hits} onPick=${(attack) => { setAim(null); startRoll({ attack, hero: h, aim: foe.id }); }} onClose=${() => setAim(null)} />`}
    ${trying && html`<${TryIt} h=${h} ideas=${tries(h, stranger)} onClose=${() => setTrying(false)} />`}
    ${seen && !flow && html`<${OpenThing} key=${seen.id} prop=${seen} game=${game} hero=${h} me=${mine} onClose=${() => setThing(null)} />`}
    <${NewLetter} letters=${letters} busy=${!!flow || !!seen || touring || !!rising} />${rising && html`<${LevelChoice} key=${`${h.id}-${h.level}`} h=${h} srd=${srd} onClose=${() => setLaterLevel(h.level)} />`}
    <${LevelUp} game=${game} mine=${h.id} /><${Moments} game=${game} story mine=${h.id} hold=${!!flow || !!seen || touring} />${!flow && !touring && html`<${Recap} game=${game} /><${Ending} game=${game} mine=${h.id} onClose=${() => look((n) => n + 1)} />`}
    <${FaceDown} game=${game} /><${Paused} game=${game} />${touring && !flow && html`<${Tour} steps=${playerTour(h, { next: tips && !myTurn })} onStep=${(s) => { if (s.tab && !(s.tab === 'map' && wide)) setTab(s.tab); }} onClose=${() => { endTour(); setTab('hero'); scrollTo(0, 0); }} />`}</div>`;
}

const root = document.getElementById('app');
connect();
loadSrd().then((srd) => { root.textContent = ''; render(html`<${App} srd=${srd} />`, root); }, (e) => { root.textContent = e.message; });
