import { html, render, useEffect, useRef, useState } from './vendor/preact-htm.js';
import { act, AddUp, ADV, api, Confirm, connect, Dialog, DiceTray, Face, Hp, Ideas, loadSrd, Logo, More, Motion, NumberField, Pills, Plate, post, Rich, RollFlow, RollLine, Star, Theme, toast, uploadPicture, useGame, useMusic, useSounds, useSrd } from './ui.js';
import { HeroBag, HeroMagic, HeroMain, heroLine, toggle } from './sheet.js';
import { MapView } from './map.js';
import { Lasting, shadesOn, Timers, useAim, useFaded } from './aim.js';
import { breathsOf } from './spells.js';
import { NearPins, PickedSpot, Surprises } from './spots.js';
import { LESSONS } from './lessons.js';
import { heard, nextMove, outing, owed, playerIdea, reply, STYLES, suggest } from './practice.js';
import * as R from './rules.js';
import { playSounds } from './sfx.js';
import { decideFirst, dmTour, ideasFor, nextSteps } from './guide.js';
import { goNext, goNow, options } from './options.js';
import { Tray } from './turn.js';
import { QrCode } from './qr.js';
import { Pictures } from './pictures.js';
import { HelpButton, Once, Tour, useTour } from './help.js';
import { Adventures, Brain, Campaigns, SaveAdventure, Ladder, SceneEditor, worldPills } from './build.js';
import { About } from './about.js';
import { Backups, BringHero } from './keep.js';
import { Accounts } from './account.js';
import { Bring } from './bring.js';
import { Books } from './library.js';
import { Teaching, Welcome } from './progress.js';
import { JournalBlock, TellRecap } from './story.js';
import { PrintMap, PrintStory } from './atlas.js';
import { HouseRules } from './house.js';
import { ShopBlock, ShopKeeper } from './shop.js';
import { PaperEvening } from './evening.js';
import { FightSheet } from './fightsheet.js';
import { printPage } from './paper.js';
import { ScreensDown, StartDown } from './down.js';
import { Again } from './again.js';
import { awayLong } from './journal.js';
import { HowToPlay } from './primer.js';
import { FirstTalk, FolkBlock, Paused, People } from './folk.js';
import { Farewell, Shelf } from './tale.js';
import { Stuck } from './stuck.js';
import { RoadBlock, StartRoad } from './trek.js';
import { DM_BADGES, dmBadges } from './badges.js';
import { Rises } from './levelup.js';
import { special } from './grow.js';
import { LetterMaker, nameOfProp, PickedThing, SentLetters, Things } from './things.js';
import { dress, dressMonsters, terrainNames } from './worlds.js';

function Login({ pinSet, onIn }) {
  const [pin, setPin] = useState('');
  return html`<main class="page"><${Logo} size=${72} /><h1>Game Master</h1><p>${pinSet ? 'Type your PIN to open the screen.' : 'Choose a PIN so the kids cannot peek. Use at least 4 characters.'}</p>
    <form class="row" onSubmit=${async (e) => { e.preventDefault(); try { await post('/api/login', { pin }); onIn(); } catch (err) { toast(err.message); } }}>
      <label class="field"><span>PIN</span><input type="password" name="pin" autocomplete=${pinSet ? 'current-password' : 'new-password'} minlength="4" maxlength="64" required value=${pin} onInput=${(e) => setPin(e.target.value)} /></label><button type="submit" class="btn btn--primary">${pinSet ? 'Open' : 'Set PIN'}</button></form></main>`;
}

function AskRoll({ game, srd, onClose }) {
  const heroes = Object.values(game.heroes), [who, setWho] = useState(heroes.map((h) => h.id)), [key, setKey] = useState('skill:perception');
  const [dc, setDc] = useState(15), [showDc, setShowDc] = useState(false), [adv, setAdv] = useState('normal'), [text, setText] = useState({ success: '', fail: '' });
  return html`<${Dialog} title="Ask for a roll" wide onClose=${onClose}><form class="stack" onSubmit=${async (e) => { e.preventDefault(); const d = e.target.closest('dialog'); if (await act('askRoll', { heroIds: who, key, dc, showDc, adv, ...text })) d.close(); }}>
    <fieldset class="pills"><legend>Who rolls?</legend>${heroes.map((h) => html`<button type="button" class="pill" key=${h.id} aria-pressed=${who.includes(h.id)} onClick=${() => setWho(toggle(who, h.id))}>${h.name}</button>`)}</fieldset>
    <label class="field"><span>What for?</span><select name="key" value=${key} onChange=${(e) => setKey(e.target.value)}>
      <optgroup label="Skills">${Object.entries(srd.skills).map(([k, s]) => html`<option value=${`skill:${k}`}>${s.name}</option>`)}</optgroup>
      <optgroup label="Saves">${Object.entries(R.ABILITIES).map(([k, n]) => html`<option value=${`save:${k}`}>${n} save</option>`)}<option value="death">Death save</option></optgroup>
      <optgroup label="Abilities">${Object.entries(R.ABILITIES).map(([k, n]) => html`<option value=${`ability:${k}`}>${n}</option>`)}</optgroup><optgroup label="Other"><option value="none">Plain d20, nothing added</option></optgroup></select></label>
    ${key !== 'death' && html`<${Pills} label="How hard?" options=${[[null, 'Just tell me the number', 'No target. You decide what the number means.'], [10, 'Easy 10', 'Most heroes manage this.'], [15, 'Medium 15', 'A good target if you are not sure.'], [20, 'Hard 20', 'Only a hero who is good at it is likely to manage.']]} value=${dc} onPick=${setDc} />
      ${dc != null && html`<div class="row"><${NumberField} label="Target number" min=${1} max=${40} value=${dc} onSave=${setDc} /><label class="check"><input type="checkbox" name="showdc" checked=${showDc} onChange=${(e) => setShowDc(e.target.checked)} /> Tell the kids the number</label></div>`}`}
    <${Pills} label="Luck" options=${ADV} value=${adv} onPick=${setAdv} />
    ${(dc != null || key === 'death') && html`<div class="two"><label class="field"><span>If it works, they read</span><textarea name="success" rows="3" maxlength="500" value=${text.success} onInput=${(e) => setText({ ...text, success: e.target.value })}></textarea></label>
      <label class="field"><span>If it fails, they read</span><textarea name="fail" rows="3" maxlength="500" value=${text.fail} onInput=${(e) => setText({ ...text, fail: e.target.value })}></textarea></label></div>`}
    <div class="row row--end"><button type="submit" class="btn btn--primary">Send to their screens</button></div></form></${Dialog}>`;
}

function NewMap({ onClose, onMade }) {
  const [kind, setKind] = useState('draw'), [name, setName] = useState(''), [cols, setCols] = useState(24), [rows, setRows] = useState(16), [fogOn, setFogOn] = useState(true), [file, setFile] = useState(null), [busy, setBusy] = useState(false);
  const make = async (e) => {
    e.preventDefault();
    const d = e.target.closest('dialog');
    if (kind === 'picture' && !file) return toast('Pick a picture first.');
    setBusy(true);
    const pic = kind === 'picture' ? await uploadPicture(file, 4096) : null;
    const size = pic ? Math.max(5, Math.min(R.MAX_SIDE, Math.round((cols * pic.height) / pic.width))) : rows;
    const out = kind === 'picture' && !pic ? null : await act('addMap', { name: name || 'New map', cols, rows: size, fogOn, image: pic?.name ?? null });
    setBusy(false);
    if (out) { onMade(out.map); d.close(); }
  };
  return html`<${Dialog} title="New map" onClose=${onClose}><form class="stack" onSubmit=${make}>
    <${Pills} label="Start from" options=${[['draw', 'Draw my own'], ['picture', 'A picture']]} value=${kind} onPick=${setKind} />
    <label class="field"><span>Name (only you see it)</span><input name="map-name" autocomplete="off" maxlength="40" value=${name} onInput=${(e) => setName(e.target.value)} /></label>
    ${kind === 'picture' && html`<label class="field"><span>Map picture</span><input type="file" name="map-picture" accept="image/png,image/jpeg,image/webp" onChange=${(e) => setFile(e.target.files[0] ?? null)} /></label><p class="muted">Count the squares across the picture. If it has a grid, the pieces will line up with it.</p>`}
    <div class="row"><${NumberField} label="Squares across" min=${5} max=${R.MAX_SIDE} value=${cols} onSave=${setCols} />${kind === 'draw' && html`<${NumberField} label="Squares down" min=${5} max=${R.MAX_SIDE} value=${rows} onSave=${setRows} />`}</div>
    <label class="check" data-tip="The players see only what their heroes have seen, and what you clear."><input type="checkbox" name="fog" checked=${fogOn} onChange=${(e) => setFogOn(e.target.checked)} /> Start covered in fog</label>
    <div class="row row--end"><button type="submit" class="btn btn--primary" disabled=${busy}>${busy ? 'Making it' : 'Make map'}</button></div></form></${Dialog}>`;
}

/** The next thing to do, up to two other choices, and an idea for when the story slows down. */
/** While practising: what the pretend players say, and buttons to slow them down or stop. */
function Practice({ game, map, says, setSays, paused, setPaused, teach }) {
  const [ending, setEnding] = useState(false), [idea, setIdea] = useState(null), fresh = !game.encounter && idea?.says === says ? idea : null;
  // The box starts with words to say. said is null until the Game Master changes them.
  const [typed, setSaid] = useState(null), [last, setLast] = useState(null), [chat, setChat] = useState([]), ready = teach && map ? suggest(game, map, last, chat) : '', said = typed ?? ready, roll = owed(game, map, last), [busy, setBusy] = useState(false), model = game.ai?.model;
  const askNow = async () => { const { who, open, ...ask } = roll; if (await act('askRoll', ask)) { setIdea(null); setSaid(null); } };
  const show = async (next, words) => { setLast({ ...next, map: map.id, since: game.rolls.at(-1)?.id }); setIdea(next); setSays(next.says); setChat([...chat, ...heard(words, next)].slice(-40)); const who = Object.values(game.heroes).find((h) => next.says.startsWith(`${h.name}:`)); if (who && who.id !== game.spot) act('spotlight', { hero: who.id }); for (const a of next.acts ?? []) if (!(await act(...a))) break; };
  // The AI does the talking. Walking about stays with the built-in rules, and so does everything when the AI does not answer.
  const speak = async (words) => {
    const own = words ? reply(game, map, words, words === ready, chat) : playerIdea(game, map, chat);
    // Nobody is there to hear it, so the story waits.
    if (!own.how) return toast(own.says);
    if (words) setSaid(null);
    if (!model || own.went) return show(own, words);
    setBusy(true); setIdea(null);
    try {
      const line = await post('/api/ai/talk', { map: map.id, said: words, chat, ready: words === ready }), me = Object.values(map.tokens).find((t) => t.heroId === line.hero), trip = line.goes && me && outing(game, map, me, chat, line.goes);
      show({ ...line, ...(trip && { acts: trip.acts, went: trip.went }) }, words);
    } catch (e) { toast(`${e.message} The built-in players answered instead.`); show(own, words); }
    setBusy(false);
  };
  // Asking for the roll is not a line for the players to answer: it puts the dice out, once.
  const send = (e) => {
    e.preventDefault();
    if (roll && (said === ready || /\b(can|could|please)\b.*\broll\b|\broll\b.*\b(for|please)\b/i.test(said))) { if (roll.open) toast(`Wait for the dice. ${roll.who} is rolling.`); else askNow(); } else if (said.trim()) speak(said.trim()); else toast('Type what you would say to the players.');
  };
  return html`<section class="block practice" aria-label="Practice"><h2>Practice</h2><p class="muted">Your real game is safe. Nothing here is kept.</p>${chat.length > 1 && html`<details><summary>What was said</summary><ul class="said">${chat.map((c, i) => html`<li key=${i}>${c.who === 'dm' ? `You: ${c.text}` : c.text}</li>`)}</ul></details>`}<p role="status">${busy ? 'The players are thinking.' : says}</p>${teach && fresh?.how && html`<p class="lesson"><strong>How to answer</strong> ${fresh.how}</p>`}
    ${!game.encounter && roll && !roll.open && html`<button type="button" class="btn" onClick=${askNow}>Ask ${roll.who} to roll: ${roll.label}, ${roll.dc} or more</button>`}
    ${!game.encounter && map && html`<form class="stack" onSubmit=${send}><label class="field"><span>What do you say to them?</span><textarea name="said" rows="5" maxlength="1500" value=${said} onInput=${(e) => setSaid(e.target.value)}></textarea></label><button type="submit" class="btn" disabled=${busy || (roll?.open && said === ready)}>${roll?.open && said === ready ? 'Waiting for the dice' : 'Say it'}</button></form>`}
    <div class="row">${!game.encounter && html`<button type="button" class="btn" disabled=${busy} data-tip="One of them walks somewhere, or asks you something. Answer as you would on the night." onClick=${() => speak('')}>What do the players do?</button>`}<button type="button" class="btn" aria-pressed=${paused} onClick=${() => setPaused(!paused)}>${paused ? 'Let them carry on' : 'Pause the players'}</button><button type="button" class="btn" onClick=${() => setEnding(true)}>End practice</button></div>
    <details><summary>Who plays how</summary><div class="stack">${Object.values(game.heroes).map((h) => html`<label class="field" key=${h.id}><span>${h.name}</span><select name=${`style-${h.id}`} value=${game.practice.styles[h.id] ?? 'helpful'} onChange=${(e) => act('practiceStyle', { hero: h.id, style: e.target.value })}>${Object.entries(STYLES).map(([k, [n, about]]) => html`<option key=${k} value=${k}>${n}: ${about}</option>`)}</select></label>`)}</div></details>
    <${Brain} game=${game} />
    ${ending && html`<${Confirm} title="End the practice?" text="Your real game comes back as it was. Everything from the practice goes." action="End practice" onClose=${() => setEnding(false)} onYes=${() => act('endPractice')} />`}</section>`;
}
function StartPractice({ game, onClose }) {
  const go = async (party, e) => { const dialog = e.target.closest('dialog'); if (await act('startPractice', { party })) dialog.close(); };
  return html`<${Dialog} title="Practise on your own" onClose=${onClose}><div class="stack"><p>You run the story and the monsters. The app plays the heroes: they answer rolls, move, fight, heal and ask awkward questions.</p><p>It runs on a copy, so your real game is safe. Tablets and phones that are signed in show the practice too.</p>
    <div class="row">${Object.keys(game.heroes).length > 0 && html`<button type="button" class="btn btn--primary" onClick=${(e) => go('mine', e)}>Use our heroes</button>`}<button type="button" class="btn" data-tip="A fighter, a cleric, a rogue and a wizard." onClick=${(e) => go('ready', e)}>Use four ready-made heroes</button></div></div></${Dialog}>`;
}

/** Where you are in the story, and what is left on this map. */
function Trail({ game, map }) {
  const p = R.progress(game, map), row = (ok, text) => html`<li class=${ok ? 'is-done' : ''}>${ok ? 'Done: ' : 'To do: '}${text}</li>`;
  const next = p.list[p.at], mark = (finished) => act('updateMap', { map: map.id, finished });
  return html`<section class=${`trail ${p.done ? 'is-done' : ''}`} aria-label="Where you are in the story"><h2>${p.done ? `${map.name} is finished` : p.of > 1 ? `Part ${p.at} of ${p.of}: ${map.name}` : map.name}</h2>${map.scene?.goal && html`<p><strong>${p.done ? 'Goal reached:' : 'Their goal:'}</strong> ${map.scene.goal}</p>`}
    ${p.of > 1 && html`<ol>${p.list.map((m, i) => html`<li key=${m.id} aria-current=${m === map ? 'step' : null} class=${i + 1 < p.at || (m === map && p.done) ? 'is-done' : ''}>${m.name}</li>`)}</ol>`}
    <ul>${!p.done && map.scene?.read && row(p.told, 'tell the story')}${!p.done && p.foes > 0 && row(p.beaten === p.foes, `monsters, ${p.beaten} of ${p.foes} beaten`)}${p.loot > 0 && row(p.opened === p.loot, `treasure, ${p.opened} of ${p.loot} opened (extra)`)}</ul>
    <p class="muted">${p.done ? (next ? `Next: ${next.name}. The gold button above takes everyone there.` : 'This was the last map. The gold button above finishes the story.') : 'They do not have to beat every monster. Tricks, kind words and sneaking count too.'}</p>
    ${!p.done ? html`<button type="button" class="btn" data-tip="Every screen then says so, and shows the way to the next place. Monsters that are left no longer count." onClick=${() => mark(true)}>They reached the goal</button>` : map.finished && p.beaten < p.foes && html`<button type="button" class="btn btn--quiet" onClick=${() => mark(false)}>Not finished after all</button>`}</section>`;
}
/** What the one whose turn it is has left. */
function TurnTray({ game, book, srd, teach }) {
  const e = game.encounter, map = game.maps[e?.mapId ?? game.activeMap], t = e ? map?.tokens[e.turn] : goNow(game, map), h = game.heroes[t?.heroId], next = goNext(game, map);
  const ideas = h && t && teach && html`<p>If they are not sure, offer two of these. Their own idea is always better.</p><${Ideas} list=${options(game, map, t, srd)} />`;
  if (R.fightWon(game)) return null;
  if (!e) return h && !R.progress(game, map).done && html`<div class="turn-tray"><p class="whose"><${Face} who=${h} /><strong>${h.name}'s go</strong></p>${ideas}${next && html`<button type="button" class="btn" data-tip="Go round the table, so that everybody gets to play. Every screen shows whose go it is. The others can still join in." onClick=${() => act('spotlight', { hero: next.heroId })}>Ask ${game.heroes[next.heroId].name} next</button>`}</div>`;
  if (!t || (h ?? t).hp <= 0 || t.friend) return null;
  const facts = book?.[t.monster], move = teach && h && special(h, srd, { ...game, map }, t);
  return html`<div class="turn-tray"><p class="whose"><${Face} who=${h ?? t} /><strong>${h?.name ?? t.name}'s turn</strong></p><${Tray} t=${R.turnLeft(e, map, t, h ? R.reachNow(h, srd, e) : R.monsterSpeed(t, facts), h ? R.heroHits(h, srd) : R.monsterHits(facts), h ? '' : R.easyFor(facts))} />${move && html`<p>Remind them: <strong>${move.name}.</strong> ${move.text}</p>`}${ideas}</div>`;
}

function Guide({ game, map, book, srd, go, lessons, setLessons }) {
  const [main, ...rest] = nextSteps(game, map, book, srd), [idea, setIdea] = useState(null), [busy, setBusy] = useState(false), ideas = ideasFor(game, map);
  // Somebody else can change this box just as the Game Master presses it. That press was meant for the old one.
  const box = useRef(null), mine = useRef(false), changed = useRef({}), now = [main.title, main.button, ...rest.map((s) => s.button)].join('|');
  if (changed.current.now !== now) changed.current = { now, at: Date.now() };
  useEffect(() => { if (mine.current && box.current.getBoundingClientRect().top < 60) box.current.scrollIntoView({ block: 'start' }); mine.current = false; }, [now]);
  // With I decide first, the suggestion waits until they have made up their own mind.
  const judge = game.coach?.first ? decideFirst(game, map, main) : null, [mind, setMind] = useState(null), mine_ = judge && mind?.key === judge.key ? mind : null, words = (k) => judge.picks.find(([id]) => id === k)[1];
  const lesson = !lessons.off && !lessons.done.includes(main.learn) && LESSONS[main.learn];
  const run = async (step) => { if (Date.now() - changed.current.at < 500) return toast('This box just changed. Read it, then press again.'); mine.current = true; setBusy(true); const ok = !step.do || (await act(...step.do)); setBusy(false); setIdea(null); if (ok && step.go) go(step.go); };
  if (judge && !mine_) return html`<section class="guide" data-tour="guide" aria-label="What next?"><div role="status"><h2>${judge.title}</h2></div><p>${judge.ask} You choose first. Then DoR says what it would do.</p><div class="loose">${judge.picks.map(([k, text]) => html`<button type="button" class="btn" key=${k} onClick=${() => setMind({ key: judge.key, pick: k, best: judge.best, why: judge.why })}>${text}</button>`)}</div><button type="button" class="btn btn--quiet" onClick=${() => setMind({ key: judge.key })}>I am not sure. Show me</button></section>`;
  return html`<section class="guide" ref=${box} data-tour="guide" data-help="The next thing to do. The gold button does it for you." aria-label="What next?"><div role="status"><h2>${main.title}</h2></div>${mine_?.pick && html`<p class="lesson"><strong>${mine_.pick === mine_.best ? 'DoR would do the same' : `You chose: ${words(mine_.pick)}. DoR would pick: ${words(mine_.best)}`}</strong> ${mine_.why} ${mine_.pick !== mine_.best && 'If your idea suits the story better, use yours.'}</p>`}${main.text && html`<p>${main.text}</p>`}${main.say && html`<p class="say">${main.say}</p>`}

    ${main.button && html`<button type="button" class=${main.plain ? 'btn' : 'btn btn--primary'} disabled=${busy} onClick=${() => run(main)}>${main.button}</button>`}
    ${main.skip && html`<button type="button" class="btn btn--quiet" data-tip="Leaves this out, and shows the next step." disabled=${busy} onClick=${() => run({ do: ['updateMap', { map: map.id, skip: main.skip }] })}>Skip this</button>`}
    <div class="loose">${rest.filter((s) => s.button).slice(0, main.more ?? 2).map((s) => html`<button type="button" class="btn btn--quiet" key=${s.button} disabled=${busy} onClick=${() => run(s)}>Or: ${s.button}</button>`)}</div>
    ${lesson && html`<div class="lesson"><p><strong>${lesson[0]}</strong> ${lesson[1]}</p><button type="button" class="btn btn--quiet" onClick=${() => setLessons({ ...lessons, done: [...lessons.done, main.learn] })}>Got it</button></div>`}
    <div class="loose">${map && html`<button type="button" class="btn" data-tip="Something to say or do when the story slows down." onClick=${() => setIdea(idea == null ? 0 : (idea + 1) % ideas.length)}>${idea == null ? 'Give me a story idea' : 'Another idea'}</button><button type="button" class="btn" data-tip="The players talk to somebody you did not plan? Get a name, a habit, a want and a secret." onClick=${() => go({ dialog: 'people' })}>They talk to somebody new</button>`}</div>${ideas[idea] && html`<p role="status">${ideas[idea]}</p>`}</section>`;
}

/** Story, notes and ready-made rolls that came with this map. */
function Scene({ game, map, edit }) {
  const here = Object.values(map.tokens).filter((t) => t.heroId).map((t) => t.heroId), heroIds = here.length ? here : Object.keys(game.heroes), over = R.progress(game, map).done, { read, notes, rolls = [], letters = [] } = map.scene ?? {};
  return html`<section class="block"><h2>${map.name}</h2>
    ${read && html`<details open=${!!map.told && !over}><summary>Read this out</summary><${Rich} text=${read} /></details>`}
    ${notes && html`<details><summary>Only for you</summary><${Rich} text=${notes} /></details>`}
    ${rolls.length > 0 && html`<details open=${!over}><summary>Rolls to ask for</summary><ul class="waiting">${rolls.map((q) => html`<li key=${q.label}><span>${q.label}${q.dc != null && html`<span class="skill-help">${q.dc} or more</span>`}</span><button type="button" class="btn" data-tip="Sends this roll to the heroes on the map." aria-label=${`Ask for: ${q.label}`} disabled=${!heroIds.length} onClick=${() => act('askRoll', { ...q, heroIds })}>Ask</button></li>`)}</ul></details>`}${letters.length > 0 && html`<details open=${!over}><summary>Letters to hand out</summary><ul class="waiting">${letters.map((l) => html`<li key=${l.title}><span>${l.title}</span><button type="button" class="btn" data-tip="Opens it on every player’s screen." aria-label=${`Send: ${l.title}`} onClick=${() => act('sendLetter', l)}>${(game.letters ?? []).some((x) => x.title === l.title) ? 'Send again' : 'Send'}</button></li>`)}</ul></details>`}<button type="button" class="btn btn--quiet" data-tip="What to read out, your notes, rolls, music and where they go next." onClick=${edit}>${map.scene ? 'Change the story' : 'Write the story'}</button></section>`;
}

function Monsters({ list, map, centre }) {
  const [find, setFind] = useState(''), [open, setOpen] = useState(null), [count, setCount] = useState(1), [hidden, setHidden] = useState(false), [own, setOwn] = useState({ name: '', ac: 12, hp: 10 });
  if (!list) return html`<p class="muted">Loading monsters.</p>`;
  const words = find.toLowerCase().trim(), found = Object.entries(list).filter(([, m]) => m.name.toLowerCase().includes(words) || m.type === words).sort((a, b) => !!b[1].local - !!a[1].local || a[1].cr - b[1].cr || a[1].name.localeCompare(b[1].name));
  const add = (extra) => act('addMonster', { map: map.id, count, hidden, ...centre.current(), ...extra });
  if (!map) return html`<p class="muted">Make a map first, then add monsters to it.</p>`;
  return html`<div class="stack" data-tour="monsters"><label class="field" data-tip="Type a name, or a kind such as dragon or undead."><span>Find a monster</span><input type="search" name="find" autocomplete="off" value=${find} onInput=${(e) => setFind(e.target.value)} /></label>
    <div class="row"><${NumberField} label="How many" tip="How many to add each time you press Add." min=${1} max=${12} value=${count} onSave=${setCount} /><label class="check" data-tip="Only you see it until you press Show to kids."><input type="checkbox" name="hidden" checked=${hidden} onChange=${(e) => setHidden(e.target.checked)} /> Hidden from the kids</label></div>
    <ul class="monsters">${found.slice(0, 40).map(([k, m]) => html`<li key=${k}><div class="monster"><${Face} who=${m} size="face--m" /><div><div class="row row--between"><button type="button" class="linky" aria-expanded=${open === k} onClick=${() => setOpen(open === k ? null : k)}>${m.name}</button><span class="muted" data-tip="How tough it is. One of these is a fair fight for four heroes of the same level.">level ${fraction(m.cr)}</span><button type="button" class="btn" aria-label=${`Add ${m.name}`} onClick=${() => add({ monster: k })}>Add</button></div><p class="muted">${m.about}</p></div></div>${open === k && html`<${MonsterFacts} m=${m} />`}</li>`)}</ul>
    ${found.length > 40 && html`<p class="muted">${found.length - 40} more. Type a name to narrow it down.</p>`}${!found.length && html`<p class="muted">No monster has that name. Make your own below.</p>`}
    <details class="own"><summary>Make your own</summary><form class="row" onSubmit=${(e) => { e.preventDefault(); add(own); }}><label class="field"><span>Name</span><input name="own-name" autocomplete="off" maxlength="40" required value=${own.name} onInput=${(e) => setOwn({ ...own, name: e.target.value })} /></label><${NumberField} label="Armour" min=${1} max=${40} value=${own.ac} onSave=${(ac) => setOwn({ ...own, ac })} /><${NumberField} label="HP" min=${1} max=${2000} value=${own.hp} onSave=${(hp) => setOwn({ ...own, hp })} /><button type="submit" class="btn">Add</button></form></details></div>`;
}
const fraction = (n) => ({ 0.125: '1/8', 0.25: '1/4', 0.5: '1/2' })[n] ?? n;
const MonsterFacts = ({ m }) => html`<div class="facts"><p>Armour ${m.ac}, ${m.hp} HP, speed ${m.speed}</p><p class="muted">${Object.keys(R.ABILITIES).map((k, i) => `${k[0].toUpperCase()}${k.slice(1)} ${m.stats[i]} (${R.signed(R.mod(m.stats[i]))})`).join(', ')}</p><${More} items=${m.notes} /></div>`;

function Picked({ token: t, game, srd, list, startRoll, breathe, openHero, onClose }) {
  const [n, setN] = useState(5), h = game.heroes[t.heroId], fighting = game.encounter && !game.encounter.order.some((o) => o.tokenId === t.id);
  const hurt = (delta) => (h ? act('hp', { hero: h.id, delta }) : act('updateToken', { token: t.id, delta }));
  return html`<section class="picked" aria-label=${`Selected: ${h?.name ?? t.name}`}><div class="row row--between"><h2>${h?.name ?? t.name}</h2><button type="button" class="btn btn--quiet" onClick=${onClose}>Close</button></div>
    <${Hp} hp=${h?.hp ?? t.hp} max=${h ? R.maxHp(h, srd) : t.maxHp} temp=${h?.tempHp} />
    <div class="row"><button type="button" class="btn" data-tip="Take this many HP away." onClick=${() => hurt(-n)}>Hurt</button><${NumberField} label="HP" min=${1} max=${500} value=${n} onSave=${setN} /><button type="button" class="btn btn--heal" data-tip="Give this many HP back." onClick=${() => hurt(n)}>Heal</button></div>
    ${h ? html`<button type="button" class="btn" onClick=${() => openHero(h.id)}>Open sheet</button><${Timers} game=${game} token=${t} conditions=${h.conditions} srd=${srd} />` : html`${list?.[t.monster] && html`<div class="monster"><${Face} who=${t} size="face--l" /><p>${t.stand ? `DoR does not have this one. It borrows the numbers of the ${list[t.monster].name}. You decide what it looks like, so make it strange.` : list[t.monster].about}</p></div>`}<p data-tip="Attacks need this number or more to hit.">Armour ${t.ac}</p>
      ${t.attacks.length > 0 && html`<div class="attacks">${t.attacks.map((a, i) => html`<button type="button" class="btn attack" key=${i} data-tip=${`Roll a d20 and add ${R.signed(a.bonus)}. If it hits, roll ${a.dice} for damage.`} onClick=${() => startRoll({ attack: a, index: i, token: t, targets: Object.values(game.maps).find((m) => m.tokens[t.id]) })}><strong>${a.name}</strong><span>${R.signed(a.bonus)} to hit</span><span>${a.dice}</span></button>`)}</div>`}
      ${breathsOf(list?.[t.monster]).filter((b) => (t.hp <= 0) === b.dying).map((b) => html`<div class="attacks" key=${b.name}><button type="button" class="btn attack" data-tip="Shows on the map who is in it, before you roll." onClick=${() => breathe(t, b)}><strong>${b.name}</strong><span>${t.spent?.includes(b.name) ? 'Used. A 5 or 6 brings it back' : `${b.size} feet, ${{ Cone: 'a cone', Line: 'a line', Emanation: 'all round', Sphere: 'a ball' }[b.shape] ?? 'a block'}`}</span><span>${b.dice}</span></button></div>`)}
      <fieldset class="pills"><legend>Conditions</legend>${Object.entries(srd.conditions).map(([k, c]) => html`<button type="button" class="pill" key=${k} data-tip=${R.CONDITION_HELP[k]} aria-pressed=${t.conditions.includes(k)} onClick=${() => act('updateToken', { token: t.id, conditions: toggle(t.conditions, k) })}>${c.name}</button>`)}</fieldset>
      <${Timers} game=${game} token=${t} conditions=${t.conditions} srd=${srd} />
      ${t.monster && list?.[t.monster] && html`<details><summary>Everything it can do</summary><${MonsterFacts} m=${list[t.monster]} /></details>`}`}
    <div class="row">${!h && html`<button type="button" class="btn" data-tip=${t.hidden ? 'The players see it from now on.' : 'Takes it off the players’ screens. You still see it.'} onClick=${() => act('updateToken', { token: t.id, hidden: !t.hidden })}>${t.hidden ? 'Show to kids' : 'Hide from kids'}</button>${t.hp > 0 && html`<button type="button" class="btn" data-tip=${t.friend ? 'It can fight again.' : 'It stops fighting, and counts as beaten.'} onClick=${() => act('befriend', { tokens: [t.id], on: !t.friend })}>${t.friend ? 'Not a friend any more' : 'It is a friend now'}</button>`}`}
      ${fighting && html`<button type="button" class="btn" data-tip="Gives it a place in the turn order." onClick=${() => act('joinEncounter', { token: t.id })}>Join the fight</button>`}<button type="button" class="btn" data-tip="Removes the piece. A hero keeps their sheet." onClick=${() => { act('removeToken', { token: t.id }); onClose(); }}>Take off map</button></div></section>`;
}

function HowHard({ game, map, list }) {
  const tokens = Object.values(map?.tokens ?? {}), foes = tokens.filter((t) => !t.heroId && !R.out(t)), rated = foes.filter((t) => list?.[t.monster]);
  const here = tokens.filter((t) => t.heroId).map((t) => game.heroes[t.heroId]), party = here.length ? here : Object.values(game.heroes), own = foes.length - rated.length;
  if (!list || !foes.length || !party.length) return null;
  const levels = party.map((h) => h.level), extra = game.encounter ? [] : R.tooMany(levels, R.wave(map), list), soft = !game.encounter && R.softBy(levels, R.wave(map), list) < 1, weak = foes.some((t) => t.was), f = R.fightLevel(levels, rated.map((t) => list[t.monster].cr)), swamped = extra.length > 0 && (f.word === 'Easy' || f.word === 'Medium'), ASIDE = { Easy: 'A scary moment or two. The heroes should win.', Medium: 'It could go badly without healing.', Hard: 'A hero could die. They need good tactics.', 'Too hard': 'This is past the top of the rules. Take some monsters away.' };
  return html`<div role="status">${rated.length > 0 && html`<p><strong>${swamped ? 'Harder than it looks' : f.word} for ${party.length === 1 ? party[0].name : `these ${party.length} heroes`}.</strong> ${swamped ? 'There are more monsters than small heroes can handle.' : ASIDE[f.word]}</p><p class="muted">${f.xp} XP of monsters. Hard stops at ${f.high}.${weak ? ' You made some of them weaker, so it is easier than that.' : ''}</p>`}${own > 0 && html`<p class="muted">${own === 1 ? 'One monster you made is' : `${own} monsters you made are`} not counted.</p>`}
    ${(extra.length > 0 || soft) && html`<button type="button" class="btn" data-tip="Takes the weakest ones off the map, and makes one that is too strong weaker, until the fight is fair. You can change it back." onClick=${() => act('fitFight', { map: map.id })}>Make it fit${extra.length ? `: set ${extra.length} aside` : ''}</button>`}</div>`;
}

function Fight({ game, map, srd, list, find, setPicked }) {
  const e = game.encounter, on = e ? game.maps[e.mapId] : map;
  const sheet = on && html`<button type="button" class="btn btn--quiet" data-tip="Turn order, HP, rounds, conditions and spells on one page. In the middle of a fight, it starts from where you are." onClick=${() => printPage(html`<${FightSheet} map=${on} game=${game} srd=${srd} />`, 'paper--atlas')}>Print a fight sheet</button>`;
  if (!e) return html`<section class="block"><h2>Fight</h2><p class="muted">Monsters roll for themselves. The kids get asked to roll.</p><${HowHard} game=${game} map=${map} list=${list} />${map && (map.spare?.length > 0 || Object.values(map.tokens).some((t) => t.was)) && html`<button type="button" class="btn btn--quiet" data-tip="Puts the monsters you set aside back on the map, and makes them all as strong as they were." onClick=${() => act('fitFight', { map: map.id, back: true })}>${map.spare?.length > 0 ? `Bring back ${map.spare.length} set aside` : 'Make the monsters strong again'}</button>`}<button type="button" class="btn" data-tip="Monsters roll for their place, and each player is asked to roll for theirs." disabled=${!map} onClick=${() => act('startEncounter', { map: map.id })}>Start a fight on this map</button>${sheet}</section>`;
  return html`<section class="block"><div class="row row--between"><h2>Round ${e.round}</h2><button type="button" class="btn btn--quiet" data-tip="Clears the turn order. Everyone stays on the map." onClick=${() => act('endEncounter')}>End fight</button></div>
    <details><summary>Change who goes when</summary><ol class="order">${e.order.map((o) => { const t = find(o.tokenId), h = game.heroes[t.heroId]; return html`<li key=${o.tokenId} aria-current=${e.turn === o.tokenId ? 'step' : null}><${Face} who=${h ?? t} size="face--s" /><button type="button" class="linky" onClick=${() => setPicked(t.id)}>${h?.name ?? t.name}${(h?.hp ?? t.hp) <= 0 ? ' (down)' : ''}</button><input type="number" data-tip="Initiative. The highest number goes first." name=${`init-${t.id}`} autocomplete="off" aria-label=${`Initiative for ${h?.name ?? t.name}`} placeholder="Roll" value=${o.init ?? ''} onChange=${(ev) => ev.target.value !== '' && act('setInitiative', { token: t.id, init: Number(ev.target.value) })} /></li>`; })}</ol></details>${sheet}</section>`;
}

/** Whose turn it is and who comes next, above the map for as long as the fight lasts. */
function TurnStrip({ e, game, find, setPicked }) {
  const list = useRef();
  useEffect(() => { list.current.querySelector('[aria-current]')?.scrollIntoView({ block: 'nearest', inline: 'center' }); }, [e.turn]);
  return html`<div class="turn-strip" role="group" aria-label="Turn order"><strong>Round ${e.round}</strong><ol ref=${list}>${e.order.map((o) => { const t = find(o.tokenId), h = game.heroes[t.heroId], down = (h?.hp ?? t.hp) <= 0; return html`<li key=${o.tokenId} aria-current=${e.turn === o.tokenId ? 'step' : null}><button type="button" class=${down ? 'is-down' : ''} onClick=${() => setPicked(t.id)}><${Face} who=${h ?? t} size="face--s" />${h?.name ?? t.name}${down ? ' (down)' : o.init == null ? ' (still rolling)' : ''}</button></li>`; })}</ol>
    <button type="button" class="btn" data-tip="Moves on to the next name in the list." onClick=${() => act('endTurn')}>${e.turn ? 'Next turn' : 'Begin the first turn'}</button></div>`;
}

function Damage({ r, map, game }) {
  const tokens = Object.values(map?.tokens ?? {}), [to, setTo] = useState(r.target?.tokenId ?? r.caught?.find((k) => !r.applied.includes(k)) ?? ''), name = (t) => game.heroes[t.heroId]?.name ?? t.name;
  if (!tokens.length) return null;
  const go = (half) => (to ? act('applyDamage', { roll: r.id, target: to, half }) : toast('Pick who takes it.'));
  return html`<div class="row"><label class="field"><span class="visually-hidden">Who takes the damage</span><select name="to" value=${to} onChange=${(e) => setTo(e.target.value)}><option value="">Who takes it?</option>${tokens.map((t) => html`<option key=${t.id} value=${t.id}>${name(t)}${r.applied.includes(t.id) ? ' (done)' : ''}</option>`)}</select></label>
    <button type="button" class="btn" disabled=${r.applied.includes(to)} data-tip="Takes the damage off their HP." onClick=${() => go(false)}>Take ${r.total}</button><button type="button" class="btn" disabled=${r.applied.includes(to)} data-tip="For when they dodged part of it." onClick=${() => go(true)}>Half</button></div>`;
}

/** QR codes for the players and for the tablet on the table. */
function Join({ host }) {
  const [table, setTable] = useState(false), [n, setN] = useState(() => Math.max(0, host.indexOf(localStorage.getItem('dor.address')))), at = host[n], url = `${at}${table ? '/table' : ''}`;
  if (!at) return html`<p>This computer is not on a network yet. Join the Wi-Fi, then reload this page.</p>`;
  return html`<${Pills} label="What is it for?" options=${[[false, 'A player'], [true, 'The map on the table']]} value=${table} onPick=${setTable} />
    <div class="join"><${QrCode} text=${url} label=${`QR code for ${url}`} /><div class="stack"><p>${table ? 'Point the camera of the table’s tablet at this.' : 'Point each tablet or phone’s camera at this, then press the link.'} Use the same Wi-Fi.</p><p class="address">${url.replace('http://', '')}</p>
      ${host.length > 1 && html`<button type="button" class="btn btn--quiet" data-tip="This computer has more than one address, and only some reach your tablets and phones." onClick=${() => { const next = (n + 1) % host.length; localStorage.setItem('dor.address', host[next]); setN(next); }}>It does not open. Try another (${n + 1} of ${host.length})</button>`}</div></div>`;
}

function Music({ game, here, setHere, onClose }) {
  const { mood = null, volume = 0.6, effects = 0.7 } = game.music ?? {}, now = R.moodNow(game);
  return html`<${Dialog} title="Music and sounds" onClose=${onClose}><div class="stack">
    <${Pills} label="When" options=${[[null, 'Off', 'Silence.'], ['auto', 'Follow the story', 'Battle music in a fight. The rest of the time, music that suits the map the players see.']]} value=${mood} onPick=${(m) => act('music', { mood: m })} />
    <${Pills} label="Or pick a mood" options=${Object.entries(R.MOODS).map(([k, [n, about]]) => [k, n, about])} value=${mood} onPick=${(m) => act('music', { mood: m })} />
    <p role="status">${now ? `Playing: ${R.MOODS[now][0]}.` : 'Nothing is playing.'}</p>
    <label class="field"><span>Music volume</span><input type="range" name="volume" min="0" max="1" step="0.05" value=${volume} onChange=${(e) => act('music', { volume: Number(e.target.value) })} /></label>
    <label class="field" data-tip="Dice, footsteps, doors, hits and spells. All the way down turns them off on every screen."><span>Sound effects volume</span><input type="range" name="effects" min="0" max="1" step="0.05" value=${effects} onChange=${async (e) => { if (await act('music', { effects: Number(e.target.value) })) setTimeout(() => playSounds([{ name: 'Slashing', at: 0 }]), 200); }} /></label>
    <label class="check" data-tip="Turn this off if the tablet on the table plays the music and sounds."><input type="checkbox" name="here" checked=${here} onChange=${(e) => setHere(e.target.checked)} /> Play on this screen</label></div></${Dialog}>`;
}

/** Closes the story, or stops for today, with a page on every screen. */
function EndStory({ game, map, done, teach, onClose }) {
  const heroes = Object.values(game.heroes), [best, setBest] = useState({}), [next, setNext] = useState((done && map?.scene?.teaser) || ''), [over, setOver] = useState(done), [up, setUp] = useState(done), [title, setTitle] = useState(map?.from || map?.name || game.name);
  const go = async (e) => { const d = e.target.closest('dialog'); if (await act('endStory', { done: over, title, best, next, up })) d.close(); };
  return html`<${Dialog} title="Finish the story" onClose=${onClose}><div class="stack">${teach && html`<p class="lesson"><strong>Ask before you press</strong> Go round the table: what was your favourite moment? Type their own words below. If they are shy, the app has picked the best thing each hero did.</p>`}
    <${Pills} label="How does it stop?" options=${[[true, 'The story is over'], [false, 'We are stopping for today']]} value=${over} onPick=${setOver} />
    ${over && html`<label class="field" data-tip="It goes on the front of the story you can print."><span>What is this story called?</span><input name="tale-title" autocomplete="off" maxlength="80" value=${title} onInput=${(e) => setTitle(e.target.value)} /></label>`}
    ${heroes.map((h) => html`<label class="field" key=${h.id}><span>${h.name}’s best moment</span><input name=${`best-${h.id}`} autocomplete="off" maxlength="160" value=${best[h.id] ?? h.best?.text ?? ''} placeholder=${R.NO_DEED} onInput=${(e) => setBest({ ...best, [h.id]: e.target.value })} /></label>`)}
    <label class="field" data-tip="One line that makes them want to come back. A question works well."><span>Next time… (you can leave this empty)</span><textarea name="next" rows="2" maxlength="300" placeholder="Who sent the letter with the black seal?" value=${next} onInput=${(e) => setNext(e.target.value)}></textarea></label>
    <label class="check" data-tip="Each player then picks what they get. About one level for each finished story is a good pace."><input type="checkbox" name="level-up" checked=${up} onChange=${(e) => setUp(e.target.checked)} /> Everyone goes up a level</label>
    <p class="muted">The heroes also get a long rest, so they start next time with all their HP and magic.</p>
    <div class="row row--end"><button type="button" class="btn btn--primary" disabled=${!heroes.length || !!game.encounter} onClick=${go}>Show it on every screen</button></div></div></${Dialog}>`;
}

function Rest({ game, onClose, stop }) {
  const go = async (e, type) => { const d = e.target.closest('dialog'); if (await act(type)) d.close(); };
  return html`<${Dialog} title="Rest" onClose=${onClose}><div class="stack"><h2>Short rest: an hour</h2><p>Hurt heroes roll dice on their own screens to get some HP back. Each hero has one die for each level until they sleep.</p>
    <div class="row">${game.resting ? html`<button type="button" class="btn" onClick=${(e) => go(e, 'endRest')}>The rest is over</button>` : html`<button type="button" class="btn" disabled=${!!game.encounter} onClick=${(e) => go(e, 'shortRest')}>Take a short rest</button>`}</div>
    <h2>Long rest: a night’s sleep</h2><p>Every hero gets all their HP, spells and dice back. Once a day in the story is plenty.</p><div class="row"><button type="button" class="btn" onClick=${(e) => go(e, 'longRest')}>Rest until morning</button></div>
    <h2>Stop for today</h2><p>Show everyone their best moments and a hint of what comes next. Your place in the story is kept.</p><div class="row"><button type="button" class="btn" disabled=${!!game.encounter} onClick=${(e) => { e.target.closest('dialog').close(); setTimeout(stop); }}>Finish for today</button>${game.ending && html`<button type="button" class="btn btn--quiet" onClick=${(e) => go(e, 'closeStory')}>Take the ending off the screens</button>`}</div></div></${Dialog}>`;
}

const TOOLS = [['move', 'Move', 'Drag pieces and look around the map. Press a door to open or shut it.'], ['reveal', 'Clear fog', 'Rub away the fog, so the players can see.'], ['cover', 'Add fog', 'Hide part of the map from the players again.'], ['paint', 'Paint', 'Draw walls, water, grass and more.']];
// The same width as in styles.css, where the page turns into one column.
const narrowQuery = matchMedia('(max-width: 64rem)');
function App({ srd: plain, me }) {
  const { game, online } = useGame(), srd = dress(useSrd(plain, game), game?.world), centre = useRef(() => ({ x: 1, y: 1 }));
  const [tools, setTools] = useState(false), [mapId, setMapId] = useState(() => sessionStorage.getItem('dor.map')), [mode, setMode] = useState('move'), [size, setSize] = useState(3), [ground, setGround] = useState('#'), [tab, setTab] = useState('table'), [pickedId, setPicked] = useState(null);
  // A refresh keeps the map the Game Master was looking at.
  useEffect(() => { if (mapId) sessionStorage.setItem('dor.map', mapId); else sessionStorage.removeItem('dor.map'); }, [mapId]);
  const [dialog, setDialog] = useState(null), [flow, setFlow] = useState(null), [book, setBook] = useState(null), list = dressMonsters(book, game?.world);
  const [narrow, setNarrow] = useState(narrowQuery.matches);
  useEffect(() => { const fn = () => setNarrow(narrowQuery.matches); narrowQuery.addEventListener('change', fn); return () => narrowQuery.removeEventListener('change', fn); }, []);
  const [touring, startTour, endTour] = useTour('dor.tour.dm');
  const [here, setHere] = useState(() => localStorage.getItem('dor.sound') !== 'off');
  useMusic(game?.dm ? R.moodNow(game) : null, here);
  useSounds(srd, here);
  const loadBook = () => api('/api/monsters').then(setBook, (e) => toast(e.message));
  useEffect(() => { loadBook(); }, []);
  // off: no lessons at all. done: the ones they pressed Got it on.
  const lessons = { off: false, done: [], ...game?.coach }, setLessons = ({ off, done, path = [] }) => act('coach', { off, done, path });
  // These used to be kept on this device. Now they belong to the table.
  const [old, setOld] = useState(() => JSON.parse(localStorage.getItem('dor.lessons') ?? 'null'));
  useEffect(() => {
    if (game?.dm && old) act('coach', { ...(old.off && { off: true }), done: (old.done ?? []).filter((k) => Object.hasOwn(LESSONS, k)), path: old.path ?? [] }).then((ok) => { if (ok) { localStorage.removeItem('dor.lessons'); setOld(null); } });
  }, [game?.dm]);
  const mine = game?.dm ? dmBadges(game.coach) : null, had = useRef(null);
  useEffect(() => {
    const fresh = had.current && mine ? DM_BADGES.filter(([k, , , , , learn]) => mine.includes(k) && !had.current.includes(k) && !(learn && lessons.off)) : [];
    if (mine) had.current = mine;
    if (fresh.length) toast(`A badge for you: ${fresh.map((b) => b[1]).join(', ')}. See the Party tab.`);
  }, [mine?.join()]);
  // path: how far along they are from running a story to writing one.
  const path = lessons.path ?? [], climb = (k) => { if (k && !path.includes(k)) setLessons({ ...lessons, path: [...path, k] }); };
  const here_ = game?.maps[mapId] ?? game?.maps[game?.activeMap], ended = !!here_ && !game.encounter && R.progress(game, here_).done;
  useEffect(() => { if (ended && here_.scene?.read) climb('run'); }, [ended, here_?.id]);
  // Coming back after a break: where they stopped, one press away.
  const back = useRef(false);
  useEffect(() => { if (!game?.dm || back.current) return; back.current = true; if (!touring && awayLong(game) && sessionStorage.getItem('dor.back') !== String(game.name)) setDialog({ kind: 'again' }); }, [game?.dm]);
  // A monster's turn is the Game Master's turn: say so, and bring up the box that says what it can do.
  const turnId = game?.dm ? game.encounter?.turn : null;
  useEffect(() => {
    const t = turnId && game.maps[game.encounter.mapId].tokens[turnId];
    if (!t || t.heroId) return;
    setTab('table');
    setMapId(game.encounter.mapId);
    toast(`Your turn: ${t.name}`);
  }, [turnId, game?.encounter?.round]);
  // The panel of a piece sits above What next, so it goes when the turn moves on or the fight is over.
  const over = game?.dm && R.fightWon(game);
  useEffect(() => setPicked(null), [turnId, over]);
  // A knock has to be noticed, wherever they are looking.
  const knock = game?.dm ? game.maps[game.activeMap]?.knocks?.at(-1) : null;
  useEffect(() => { if (knock) { setTab('table'); toast(`${game.heroes[knock.hero]?.name ?? 'Somebody'} wants to open a door`); } }, [knock?.hero, knock?.cell]);
  const idea = game?.dm ? game.tries?.at(-1) : null;
  useEffect(() => { if (idea) { setTab('table'); toast(`${game.heroes[idea.hero]?.name ?? 'Somebody'} wants to try: ${idea.text}`); } }, [idea?.id]);
  // Pretend players act one step at a time, slowly enough to follow.
  const [says, setSays] = useState(''), [paused, setPaused] = useState(false);
  useEffect(() => {
    const move = game?.practice && !paused && !game.paused && !game.away && nextMove(game, srd);
    if (!move) return;
    const hero = game.heroes[move.act[1].hero], turn = game.encounter?.turn;
    const timer = setTimeout(async () => {
      if (move.says) setSays(`${hero.name}: ${move.says}`);
      // If something is refused, they finish their turn instead of getting stuck.
      if (!(await act(...move.act)) && turn && move.act[0] !== 'endTurn' && move.act[0] !== 'answer') act('endTurn', { hero: hero.id });
    }, 1600);
    return () => clearTimeout(timer);
  }, [game, paused]);
  const shownMap = game?.dm ? game.maps[mapId] ?? game.maps[game.activeMap] ?? null : null, aiming = useAim({ game, map: shownMap?.id === game?.activeMap ? shownMap : null, srd, roll: (f) => setFlow({ ...f, targets: [] }) });
  useFaded(game?.dm ? game : null);
  if (!game) return html`<main class="page"><h1>Dungeons on Rails</h1><p>Opening the table.</p></main>`;
  if (!game.dm) return html`<main class="page"><h1>Signed out</h1><a href="/gm">Sign in again</a></main>`;

  const heroes = Object.values(game.heroes), map = game.maps[mapId] ?? game.maps[game.activeMap] ?? null, close = () => setDialog(null);
  const find = (id) => { for (const m of Object.values(game.maps)) if (m.tokens[id]) return m.tokens[id]; };
  const picked = map?.tokens[pickedId], thing = map?.props?.[pickedId], spot = map?.spots?.[pickedId], hero = dialog?.hero && game.heroes[dialog.hero];
  // Who an attack can aim at: the other side first, then whoever is still up, then the nearest.
  const startRoll = (f) => {
    if (f.hero && f.attack && aiming.begin(f)) return close();
    const all = Object.values((f.token ? f.targets : map)?.tokens ?? {}), from = f.token ?? all.find((t) => t.heroId === f.hero?.id), hp = (t) => game.heroes[t.heroId]?.hp ?? t.hp;
    const rank = (t) => (t.id === f.aim ? -1e4 : 0) + (!!t.heroId === !!f.token ? 0 : 2000) + (hp(t) > 0 ? 0 : 1000) + (from ? R.feet(from, t) : 0);
    setFlow({ ...f, targets: all.filter((t) => t !== from && t.id !== from?.id).sort((a, b) => rank(a) - rank(b)).map((t) => ({ id: t.id, name: game.heroes[t.heroId]?.name ?? t.name })) });
  };
  // Making maps and playing are different jobs, so the map tools stay folded away once there are heroes on a map.
  const building = tools || !map || !Object.values(map.tokens).some((t) => t.heroId);
  const tool = mode === 'reveal' ? { layer: 'fog', value: '1', size } : mode === 'cover' ? { layer: 'fog', value: '0', size } : mode === 'paint' ? { layer: 'terrain', value: ground, size } : null;
  const rolls = game.rolls.slice(-40).reverse().map((r) => html`<${RollLine} key=${r.id} r=${r}>${r.kind === 'damage' && html`<${Damage} r=${r} map=${map} game=${game} />`}</${RollLine}>`);
  const trail = map && !game.encounter && html`<${Trail} game=${game} map=${map} />`;
  const host = location.hostname === 'localhost' || location.hostname === '127.0.0.1' ? me.addresses.map((a) => `http://${a}:${location.port}`) : [location.origin];

  // On a tablet the map fills the screen, so the box that says what to do goes above it.
  const guide = (!game.road || game.encounter || game.rolls.some((r) => r.held) || game.requests.length > 0) && html`<${Guide} game=${game} map=${map} book=${list} srd=${srd} lessons=${lessons} setLessons=${setLessons} go=${(to) => { if (to.tab) setTab(to.tab); if (to.dialog) setDialog({ kind: to.dialog }); if (to.pick) setPicked(to.pick); if (to.damage) setFlow({ damage: to.damage }); if (to.attack) startRoll({ attack: to.attack.token.attacks[to.attack.index], ...to.attack, targets: game.maps[game.encounter.mapId] }); if (to.map) { setMapId(to.map); setPicked(null); } }} />`;
  return html`<div class="dm">${!online && html`<p class="offline" role="alert">Lost the server. Trying to reconnect.</p>`}
    <header class="bar"><div class="brand"><${Logo} size=${34} /><h1>${game.name}</h1><${Plate} name="Game Master" /></div><div class="row"><button type="button" class="btn btn--primary" data-tour="ask" data-tip="Send a question to the players’ screens, such as: can you spot the trap?" disabled=${!heroes.length} onClick=${() => setDialog({ kind: 'ask' })}>Ask for a roll</button><button type="button" class="btn" data-tip="Roll any dice. You can keep it secret." onClick=${() => setDialog({ kind: 'dice' })}>Dice</button><button type="button" class="btn" data-tip="A short break, or a whole night’s sleep. Both give HP back." disabled=${!heroes.length} onClick=${() => setDialog({ kind: 'rest' })}>Rest</button><button type="button" class="btn" data-tour="music" data-tip="Background music, and how loud the sound effects are." onClick=${() => setDialog({ kind: 'music' })}>Music</button><button type="button" class="btn" data-tip="The adventure’s name, who can move, and the tour." onClick=${() => setDialog({ kind: 'settings' })}>Settings</button><${HelpButton}>What's this?</${HelpButton}></div></header>
    <main class="stage">${narrow && guide}<div class="stage-bar" data-tour="maps">
        <label class="field field--inline" data-tip="Which map you are looking at. The players and the table stay on theirs until you press Show to kids or Add heroes."><span>Map</span><select name="map" value=${map?.id ?? ''} onChange=${(e) => { setMapId(e.target.value); setPicked(null); }}>${!map && html`<option value="">No maps yet</option>`}${Object.values(game.maps).map((m) => html`<option key=${m.id} value=${m.id}>${m.name}${m.id === game.activeMap ? ' (kids see this)' : ''}</option>`)}</select></label>
        ${map && (building ? tools : true) && html`<button type="button" class="btn btn--quiet" aria-expanded=${tools} data-tip="New maps, adventures, fog and painting." onClick=${() => { setTools(!tools); setMode('move'); }}>${tools ? 'Put the tools away' : 'Map tools'}</button>`}
        ${building && html`<button type="button" class="btn" data-tip="Draw one, or use a picture." onClick=${() => setDialog({ kind: 'map' })}>New map</button><button type="button" class="btn" data-tip="Stories ready to play, with maps and monsters." onClick=${() => setDialog({ kind: 'adventures' })}>Adventures</button>
        ${map && html`<button type="button" class="btn" data-tip="Puts every hero on this map." onClick=${() => act('addHeroes', { map: map.id, ...(map.start ?? centre.current()) })}>Add heroes</button><button type="button" class="btn" data-tip="For a table without screens: the map in big squares, a page of secrets for you, and pieces to cut out." onClick=${() => setDialog({ kind: 'print' })}>Print this map</button><button type="button" class="btn" data-tip="Every map, secret and hero in one go, to run the whole story without a screen." onClick=${() => setDialog({ kind: 'booklet' })}>Print the whole story</button><button type="button" class="btn btn--quiet" data-tip="Asks you first. It cannot be undone." onClick=${() => setDialog({ kind: 'delmap' })}>Delete map</button>`}`}</div>
      ${map && game.maps[game.activeMap] && map.id !== game.activeMap && html`<div class="elsewhere" role="status"><p><strong>Only you can see ${map.name}.</strong> The players and the table are on ${game.maps[game.activeMap].name}.</p><button type="button" class="btn btn--primary" data-tip="Puts this map on every player’s screen, and on the table." onClick=${() => act('showMap', { map: map.id })}>Show to kids</button></div>`}
      ${game.encounter && html`<${TurnStrip} e=${game.encounter} game=${game} find=${find} setPicked=${setPicked} />`}
      ${map ? html`${building && html`<div class="stage-bar" data-tour="tools"><${Pills} label="Tool" options=${map.fogOn ? TOOLS : TOOLS.filter(([k]) => k === 'move' || k === 'paint')} value=${mode} onPick=${setMode} />
          ${mode !== 'move' && html`<${Pills} label="Brush" options=${[[1, 'Small'], [3, 'Medium'], [5, 'Large']]} value=${size} onPick=${setSize} />`}
          ${mode === 'paint' && html`<label class="field field--inline"><span>Ground</span><select name="ground" value=${ground} onChange=${(e) => setGround(e.target.value)}>${Object.entries(terrainNames(R.TERRAIN, game.world)).map(([k, n]) => html`<option key=${k} value=${k}>${n}</option>`)}</select></label>`}${mode === 'paint' && !lessons.off && R.SLOW_HELP[ground] && html`<p class="lesson">${R.SLOW_HELP[ground].dm}</p>`}
          <label class="check" data-tip="Turn it off, and the players see the whole map."><input type="checkbox" name="fog-on" checked=${map.fogOn} onChange=${(e) => { act('updateMap', { map: map.id, fogOn: e.target.checked }); setMode('move'); }} /> Fog</label>
          <label class="check" data-tip="Night, or deep underground. The players see only what a light or good eyes can show them, and monsters stay hidden in the dark."><input type="checkbox" name="dark" checked=${!!map.dark} onChange=${(e) => act('updateMap', { map: map.id, dark: e.target.checked })} /> Dark</label>${(map.walls || map.noWalls) && html`<label class="check" data-tip="The walls that came with this picture. Clear it if the file had them in the wrong place."><input type="checkbox" name="walls" checked=${!!map.walls} onChange=${(e) => act('updateMap', { map: map.id, walls: e.target.checked })} /> Walls</label>`}
          ${map.fogOn && html`<button type="button" class="btn btn--quiet" data-tip="Shows the players the whole map." onClick=${() => act('updateMap', { map: map.id, fogAll: true })}>Clear it all</button><button type="button" class="btn btn--quiet" data-tip="Hides the whole map from the players." onClick=${() => act('updateMap', { map: map.id, fogAll: false })}>Cover it all</button>`}</div>`}
        ${mode !== 'move' && map.fogOn && html`<${Once} id="fog" on=${!lessons.off}><strong>Fog hides the surprises.</strong> The players see only the clear part, and it clears by itself as heroes look around. Rub away more here when your story shows them something.</${Once}>`}
        ${aiming.bar}<div class="map-spot" data-tour="map"><${MapView} key=${game.world} map=${map} heroes=${game.heroes} exit=${map.exit && { ...map.exit, name: R.storyFor(game, map).next }} dm tool=${tool} canMove=${() => true} picked=${pickedId} turn=${game.encounter?.turn} centre=${centre} onPick=${(t, cell) => { setPicked(t?.id ?? null); if (!t && 'DO'.includes(map.terrain[cell] ?? ' ')) act('door', { map: map.id, cell }); }}
          points=${map.id === game.activeMap ? game.points : []} onPoint=${tool ? null : (x, y) => act('point', { map: map.id, x, y })} shades=${[...shadesOn(game, map), ...aiming.shades]} onAim=${aiming.onAim}
          onMove=${(t, x, y) => (t.what ? act('updateSpot', { spot: t.id, x, y }) : t.kind ? act('updateProp', { prop: t.id, x, y }) : act('moveToken', { token: t.id, x, y }))} onPaint=${(t, cells) => act('paint', { map: map.id, layer: t.layer, value: t.value, cells })} /></div>`
        : html`<div class="empty" data-tour="map"><h2>Your table is empty</h2><p>Start with a ready-made adventure, or make your own map.</p><button type="button" class="btn btn--primary" onClick=${() => setDialog({ kind: 'adventures' })}>Pick an adventure</button><button type="button" class="btn" onClick=${() => setDialog({ kind: 'map' })}>Make my own map</button></div>`}</main>
    <aside class="side" aria-label="Table">
      ${picked && html`<${Picked} key=${picked.id} token=${picked} game=${game} srd=${srd} list=${list} startRoll=${startRoll} breathe=${map.id === game.activeMap ? (t, b) => { setPicked(null); aiming.breathe(t, b); } : () => toast('Show this map to the players first.')} openHero=${(id) => setDialog({ kind: 'hero', hero: id, part: 'main' })} onClose=${() => setPicked(null)} />`}
      ${thing && html`<${PickedThing} key=${thing.id} prop=${thing} map=${map} game=${game} teach=${!lessons.off} onClose=${() => setPicked(null)} />`}
      ${spot && html`<${PickedSpot} key=${spot.id} spot=${spot} game=${game} map=${map} onClose=${() => setPicked(null)} />`}
      <nav class="side-tabs" aria-label="Side panel">${[['table', 'Table', 'What to do next, the story, fights and rolls.'], ['party', 'Party', 'The heroes, and how to join from a tablet or phone.'], ['monsters', 'Monsters', 'Find monsters and add them to the map.'], ['things', 'Things', 'Chests, traps, stairs, treasure and your own pins.'], ['notes', 'Notes', 'The journal, your own notes, and letters to send to the players.']].map(([k, n, tip]) => html`<button type="button" key=${k} data-tip=${tip} aria-current=${k === tab ? 'page' : null} onClick=${() => setTab(k)}>${n}</button>`)}</nav>
      ${tab === 'table' && html`${game.practice && html`<${Practice} game=${game} map=${map} teach=${!lessons.off} says=${says} setSays=${setSays} paused=${paused} setPaused=${setPaused} />`}${!ended && !game.road && trail}${!(game.tries?.length || game.victory || (game.road && !game.encounter)) && html`<${TurnTray} game=${game} book=${list} srd=${srd} teach=${!lessons.off} />`}<${Farewell} game=${game} teach=${!lessons.off} /><${RoadBlock} game=${game} next=${game.maps[game.maps[game.activeMap]?.next]} teach=${!lessons.off} stuck=${() => setDialog({ kind: 'stuck', what: 'surprise' })} />${!narrow && guide}<div class="row"><button type="button" class="btn" data-tip="Dice that decide for you: yes or no, something goes wrong, something happens." onClick=${() => setDialog({ kind: 'stuck' })}>I am stuck</button>${map && heroes.length > 0 && !game.encounter && !game.practice && html`<button type="button" class="btn" data-tip="Everybody puts their screen face down, and you play the next bit on paper." onClick=${() => setDialog({ kind: 'down' })}>Ten minutes without screens</button>`}${heroes.length > 0 && !game.road && !game.encounter && html`<button type="button" class="btn" data-tip="A few days of walking between two places: weather, jobs, and what they notice." onClick=${() => setDialog({ kind: 'road' })}>Travel days</button>`}</div>${ended && trail}${ended && !lessons.off && path.length < 3 && html`<${Ladder} done=${path} map=${map} go=${(kind) => setDialog({ kind })} />`}<${Lasting} game=${game} teach=${!lessons.off} /><${NearPins} map=${map} />${map && html`<${Scene} key=${map.id} game=${game} map=${map} edit=${() => setDialog({ kind: 'scene' })} />`}<${Fight} game=${game} srd=${srd} map=${map} list=${list} find=${find} setPicked=${setPicked} />
        ${game.requests.map((q) => html`<section class="block" key=${q.id}><div class="row row--between"><h2>${q.label}${q.dc != null ? `, ${q.dc} or more` : ''}</h2><button type="button" class="btn btn--quiet" data-tip="Takes the question off the players’ screens." onClick=${() => act('closeRequest', { request: q.id })}>Cancel</button></div>${q.slow && !lessons.off && html`<p class="lesson">${R.SLOW_HELP[q.slow].dm}</p>`}
          <ul class="waiting">${q.heroIds.map((id) => { const h = game.heroes[id], r = game.rolls.find((x) => x.id === q.results[id]); return html`<li key=${id}><span>${h.name}</span>${q.results[id] ? html`<strong>${r?.total ?? 'Rolled'}</strong>` : html`<button type="button" class="btn" data-tip="For when a player has no screen, or needs a hand." onClick=${() => setFlow({ request: q, hero: h })}>Roll for them</button>`}</li>`; })}</ul></section>`)}
        <section class="block"><h2>Rolls</h2>${game.rolls.length ? html`<ul class="rolls">${rolls.slice(0, 5)}</ul>${rolls.length > 5 && html`<details><summary>Older rolls</summary><ul class="rolls">${rolls.slice(5)}</ul></details>`}` : html`<p class="muted">Rolls from every screen land here.</p>`}</section>`}
      ${tab === 'party' && html`<section class="block" data-tour="join"><h2>Join from a tablet or phone</h2><${Join} host=${host} /></section>
        <ul class="party">${heroes.map((h) => html`<li key=${h.id}><${Face} who=${h} /><div><button type="button" class="linky" onClick=${() => setDialog({ kind: 'hero', hero: h.id, part: 'main' })}>${h.name}</button><p class="muted">${heroLine(h, srd)}, plays at ${(R.PLAY[h.play] ?? R.PLAY.adult).name}, armour ${R.armorClass(h, srd)}, spotting ${10 + R.skillBonus(h, srd, 'perception')}</p><${Hp} hp=${h.hp} max=${R.maxHp(h, srd)} temp=${h.tempHp} />${R.heartWords(h) && html`<p class="heart">${R.heartWords(h)}</p>`}<button type="button" class="btn btn--quiet" data-tip="Heroic Inspiration, for playing their hero well. It buys one more go at a bad d20." onClick=${() => act('giveStar', { hero: h.id, on: !h.star })}>${h.star ? 'Take the star back' : 'Give a star'}</button>${h.star && html`<${Star} />`}</div></li>`)}</ul><${Rises} game=${game} teach=${!lessons.off} /><div class="row"><${BringHero} /></div><${Teaching} onPaper=${() => setDialog({ kind: 'evening' })} game=${game} off=${lessons.off} />`}
      ${tab === 'monsters' && html`<${Once} id="monsters" on=${!lessons.off}><strong>Every monster has a picture and a short description.</strong> Add puts it in the middle of your map. Press its piece to hurt it, heal it or make it attack.</${Once}><${Monsters} list=${list} map=${map} centre=${centre} /><button type="button" class="btn" data-tip="Whole books of extra monsters and magic items, free to use." onClick=${() => setDialog({ kind: 'books' })}>More from Open5e</button>`}
      ${tab === 'things' && html`<${Things} game=${game} map=${map} centre=${centre} teach=${!lessons.off} onPick=${setPicked} /><${Surprises} game=${game} map=${map} centre=${centre} teach=${!lessons.off} onPick=${setPicked} /><${ShopBlock} game=${game} open=${() => setDialog({ kind: 'shop' })} />`}
      ${tab === 'notes' && html`<${JournalBlock} game=${game}>${game.journal?.length > 0 && html`<button type="button" class="btn" data-tip="A short recap, ready to read out or show." onClick=${() => setDialog({ kind: 'recap' })}>Last time…</button>`}<${HowToPlay} /><${HouseRules} game=${game} teach=${!lessons.off} /></${JournalBlock}><${Shelf} game=${game} /><${FolkBlock} game=${game} open=${(kind) => setDialog({ kind })} /><${SentLetters} game=${game} write=${() => setDialog({ kind: 'letter' })} /><label class="field"><span>Only you can read these</span><textarea name="dm-notes" rows="22" maxlength="50000" onChange=${(e) => act('settings', { notes: e.target.value })}>${game.notes}</textarea></label>`}</aside>
    ${dialog?.kind === 'ask' && html`<${AskRoll} game=${game} srd=${srd} onClose=${close} />`}
    ${dialog?.kind === 'print' && map && html`<${PrintMap} map=${map} game=${game} srd=${srd} book=${list} teach=${!lessons.off} onClose=${close} />`}
    ${dialog?.kind === 'booklet' && map && html`<${PrintStory} map=${map} game=${game} srd=${srd} book=${list} teach=${!lessons.off} onClose=${close} />`}
    ${dialog?.kind === 'shop' && html`<${ShopKeeper} game=${game} teach=${!lessons.off} onClose=${close} />`}
    ${dialog?.kind === 'evening' && html`<${PaperEvening} game=${game} srd=${srd} teach=${!lessons.off} scene=${dialog.scene} onClose=${close} />`}
    ${dialog?.kind === 'down' && map && html`<${StartDown} map=${map} game=${game} srd=${srd} teach=${!lessons.off} onClose=${close} />`}
    ${dialog?.kind === 'paper' && html`<${PrintStory} map=${Object.values(dialog.story.maps)[0]} game=${{ ...game, name: dialog.story.name, maps: dialog.story.maps, encounter: null }} srd=${srd} book=${list} teach=${!lessons.off} only onClose=${close} />`}
    ${dialog?.kind === 'map' && html`<${NewMap} onClose=${close} onMade=${(id) => setMapId(id)} />`}
    ${dialog?.kind === 'adventures' && html`<${Adventures} game=${game} map=${map} path=${!lessons.off && path} onClose=${close} go=${(kind) => setDialog({ kind })} onPaper=${(story) => setDialog({ kind: 'paper', story })} onMade=${(id) => { setMapId(id); setTab('table'); }} />`}
    ${dialog?.kind === 'save' && html`<${SaveAdventure} game=${game} map=${map} onClose=${close} />`}
    ${dialog?.kind === 'scene' && map && html`<${SceneEditor} key=${map.id} game=${game} map=${map} srd=${srd} centre=${centre} teach=${!lessons.off} onSaved=${climb} onClose=${close} />`}
    ${dialog?.kind === 'campaigns' && html`<${Campaigns} game=${game} onClose=${close} onSwap=${() => { setMapId(null); setPicked(null); }} />`}
    ${dialog?.kind === 'bring' && book && html`<${Bring} game=${game} book=${book} onClose=${close} onMade=${(id) => { setMapId(id); setTab('table'); }} />`}
    ${dialog?.kind === 'books' && html`<${Books} onChange=${loadBook} onClose=${close} />`}
    ${dialog?.kind === 'accounts' && html`<${Accounts} onClose=${close} />`}
    ${dialog?.kind === 'backups' && html`<${Backups} onClose=${close} onBack=${() => { setMapId(null); setPicked(null); }} />`}
    ${dialog?.kind === 'about' && html`<${About} version=${me.version} onClose=${close} />`}
    ${dialog?.kind === 'pictures' && html`<${Pictures} world=${game.world} book=${book} onChange=${loadBook} onClose=${close} />`}
    ${dialog?.kind === 'practice' && html`<${StartPractice} game=${game} onClose=${close} />`}
    ${dialog?.kind === 'dice' && html`<${Dialog} title="Your dice" onClose=${close}><${DiceTray} secret /></${Dialog}>`}
    ${dialog?.kind === 'rest' && html`<${Rest} game=${game} onClose=${close} stop=${() => setDialog({ kind: 'ending', done: false })} />`}
    ${dialog?.kind === 'ending' && html`<${EndStory} game=${game} map=${map} done=${dialog.done ?? true} teach=${!lessons.off} onClose=${close} />`}
    ${dialog?.kind === 'people' && html`<${People} game=${game} map=${map} book=${list} teach=${!lessons.off} onClose=${close} />`}
    ${dialog?.kind === 'talk' && html`<${FirstTalk} game=${game} srd=${srd} teach=${!lessons.off} onClose=${close} />`}
    ${dialog?.kind === 'stuck' && html`<${Stuck} start=${dialog.what} teach=${!lessons.off} onClose=${close} />`}
    ${dialog?.kind === 'road' && html`<${StartRoad} teach=${!lessons.off} to=${game.maps[game.maps[game.activeMap]?.next]?.name} onClose=${close} />`}
    ${dialog?.kind === 'again' && html`<${Again} game=${game} srd=${srd} onGo=${(due) => { sessionStorage.setItem('dor.back', game.name); setMapId(game.activeMap); setTab('table'); setDialog(due ? { kind: 'recap' } : null); }} onOther=${() => setDialog({ kind: 'campaigns' })} onClose=${() => { sessionStorage.setItem('dor.back', game.name); setDialog((d) => (d?.kind === 'again' ? null : d)); }} />`}
    ${dialog?.kind === 'recap' && html`<${TellRecap} game=${game} teach=${!lessons.off} onClose=${close} />`}
    ${dialog?.kind === 'letter' && html`<${LetterMaker} game=${game} teach=${!lessons.off} onClose=${close} />`}
    ${dialog?.kind === 'delmap' && map && html`<${Confirm} title=${`Delete ${map.name}?`} text="The map, its fog and every piece on it go for good." action="Delete map" onClose=${close} onYes=${() => act('deleteMap', { map: map.id })} />`}
    ${dialog?.kind === 'music' && html`<${Music} game=${game} here=${here} setHere=${(on) => { localStorage.setItem('dor.sound', on ? 'on' : 'off'); setHere(on); }} onClose=${close} />`}
    ${dialog?.kind === 'settings' && html`<${Dialog} title="Settings" onClose=${close}><div class="stack"><label class="field"><span>Campaign name</span><input name="adventure" autocomplete="off" maxlength="40" value=${game.name} onChange=${(e) => act('settings', { name: e.target.value })} /></label>
      <${Pills} label="World" options=${worldPills()} value=${game.world} onPick=${(world) => act('settings', { world })} />${!game.practice && html`<button type="button" class="btn" data-tip="Start another one, or go back to one you played before." onClick=${(e) => { e.target.closest('dialog').close(); setTimeout(() => setDialog({ kind: 'campaigns' })); }}>Other campaigns</button>`}<button type="button" class="btn" data-tip="Use your own drawings and photos for monsters, heroes, items and maps." onClick=${(e) => { e.target.closest('dialog').close(); setTimeout(() => setDialog({ kind: 'pictures' })); }}>Use our own pictures</button>${!game.practice && html`<button type="button" class="btn" data-tip="Saved copies of the whole game, and how to go back to one." onClick=${(e) => { e.target.closest('dialog').close(); setTimeout(() => setDialog({ kind: 'backups' })); }}>Backups</button>`}<button type="button" class="btn" data-tip="Who keeps their own heroes, and a new code for anybody who forgot theirs." onClick=${(e) => { e.target.closest('dialog').close(); setTimeout(() => setDialog({ kind: 'accounts' })); }}>Players' accounts</button>
      <label class="check" data-tip="Turn it off to move every piece yourself."><input type="checkbox" name="kids-move" checked=${game.kidsMove} onChange=${(e) => act('settings', { kidsMove: e.target.checked })} /> Kids can move their own hero</label><label class="check" data-tip="The map and everything on it is drawn in big pixels. Turn it off for round portraits and painted ground."><input type="checkbox" name="pixels" checked=${game.pixels !== false} onChange=${(e) => act('settings', { pixels: e.target.checked })} /> Pixel art on the map</label><label class="check" data-tip="Outdoor maps turn gold at sunset and blue at night, by the clock on each screen. It only changes the look: nobody is hidden."><input type="checkbox" name="clock" checked=${!!game.clock} onChange=${(e) => act('settings', { clock: e.target.checked })} /> Match the light outside</label><label class="check" data-tip="In round one, a hit that would drop a hero leaves them on 1 HP. Good for first games."><input type="checkbox" name="gentle" checked=${game.gentle !== false} onChange=${(e) => act('settings', { gentle: e.target.checked })} /> Gentle start to fights</label><label class="check" data-tip="Something twinkles on the map. A hero who walks onto it picks up an odd little thing. It gives everyone a reason to explore."><input type="checkbox" name="finds" checked=${game.finds !== false} onChange=${(e) => act('settings', { finds: e.target.checked })} /> Small things to find on maps</label><label class="check" data-tip="Players see their number, then look at you. You say if it worked. Turn it off to show results at once."><input type="checkbox" name="reveal" checked=${game.reveal !== false} onChange=${(e) => act('settings', { reveal: e.target.checked })} /> I tell the players how their rolls went</label><${Pills} label="Help for you" options=${[[false, 'Teach me as I go', 'Short lessons on how to be a Game Master, next to each step.'], [true, 'I know how to run a game', 'Hides the lessons for you. The players still get theirs.']]} value=${lessons.off} onPick=${(off) => setLessons({ ...lessons, off })} /><label class="check" data-tip="On a monster’s turn, and when a player has an idea, you choose before DoR says what it would do. Good practice for running a game on paper."><input type="checkbox" name="first" checked=${!!game.coach?.first} onChange=${(e) => act('coach', { first: e.target.checked })} /> I decide first, then DoR shows its idea</label><${AddUp} />${lessons.done.length > 0 && html`<button type="button" class="btn" onClick=${() => { setLessons({ ...lessons, off: false, done: [] }); toast('Every lesson will show again.'); }}>Show finished lessons again</button>`}<${Pills} label="Who gets turn tips?" options=${[['off', 'Nobody', 'Players see only that it is their turn.'], ['8', '8+ only', 'Heroes made for 8+.'], ['11', 'Up to 11+', 'Heroes made for 8+ and 11+.'], ['14', 'Up to 14+', 'Everyone except adults.'], ['adult', 'Everyone', 'Each player can still turn tips off on their own screen.']]} value=${game.tips ?? 'adult'} onPick=${(tips) => act('settings', { tips })} /><button type="button" class="btn" onClick=${(e) => { e.target.closest('dialog').close(); startTour(); }}>Show me around again</button><${Theme} /><${Motion} />${!game.practice && html`<button type="button" class="btn" onClick=${(e) => { e.target.closest('dialog').close(); setTimeout(() => setDialog({ kind: 'practice' })); }}>Practise on your own</button>`}<button type="button" class="btn" data-tip="Whose work is in DoR, and where it lives on GitHub." onClick=${(e) => { e.target.closest('dialog').close(); setTimeout(() => setDialog({ kind: 'about' })); }}>About DoR</button><button type="button" class="btn" onClick=${async () => { await post('/api/logout', {}); location.reload(); }}>Sign out</button></div></${Dialog}>`}
    ${hero && html`<${Dialog} title=${hero.name} wide onClose=${close}><${Pills} label="Page" options=${[['main', 'Hero'], ...(R.spellAbility(hero, srd) ? [['magic', 'Magic']] : []), ['bag', 'Bag']]} value=${dialog.part} onPick=${(part) => setDialog({ ...dialog, part })} />
      ${dialog.part === 'main' ? html`<${HeroMain} h=${hero} srd=${srd} dm startRoll=${startRoll} />` : dialog.part === 'magic' ? html`<${HeroMagic} h=${hero} srd=${srd} dm />` : html`<${HeroBag} h=${hero} srd=${srd} />`}</${Dialog}>`}
    ${flow && html`<${RollFlow} flow=${flow} onClose=${() => setFlow(null)} />`}
    <${ScreensDown} game=${game} srd=${srd} teach=${!lessons.off} onUp=${() => setDialog({ kind: 'evening', scene: true })} /><${Paused} game=${game} teach=${!lessons.off} />
    ${game.coach?.off === undefined && !old && !touring && !dialog && !flow && html`<${Welcome} />`}
    ${touring && html`<${Tour} steps=${dmTour()} onStep=${(s) => s.tab && setTab(s.tab)} onClose=${() => { endTour(); setTab('table'); }} />`}</div>`;
}

const root = document.getElementById('app');
async function start() {
  const me = await api('/api/me');
  root.textContent = '';
  if (!me.dm) return render(html`<${Login} pinSet=${me.pinSet} onIn=${() => location.reload()} />`, root);
  connect(true);
  render(html`<${App} srd=${await loadSrd()} me=${me} />`, root);
}
start().catch((e) => { root.textContent = e.message; });
