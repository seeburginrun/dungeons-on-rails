// Making a hero, one question at a time.
import { html, useEffect, useState } from './vendor/preact-htm.js';
import * as R from './rules.js';
import { GUIDES } from './guides.js';
import { ClassGuide } from './classes.js';
import { act, api, Face, Icon, toast, useGame } from './ui.js';
import { HelpButton } from './help.js';
import { PhotoButton, SpellPicker, toggle } from './sheet.js';

const some = (list, n) => list.map((x) => [Math.random(), x]).sort((a, b) => a[0] - b[0]).slice(0, n).map(([, x]) => x);
const d6 = () => 1 + (crypto.getRandomValues(new Uint32Array(1))[0] % 6);
const fourDice = () => { const d = [d6(), d6(), d6(), d6()].sort(); return d[1] + d[2] + d[3]; };
/** The usual choices first, then a heading for each extra book. draw gets [id, thing] pairs. */
const byBook = (options, draw) => html`<div class="stack">${[...new Set(Object.values(options).map((o) => o.from ?? ''))].sort().map((from) => [from && html`<h2>From ${from}</h2>`, draw(Object.entries(options).filter(([, o]) => (o.from ?? '') === from))])}</div>`;
const Cards = ({ options, value, onPick, blurbs, icons }) => byBook(options, (list) => html`<div class="cards">${list.map(([k, o]) => html`<button type="button" class=${`card ${icons ? 'card--icon' : ''}`} key=${k} aria-pressed=${value === k} onClick=${() => onPick(k)}>${icons && html`<${Icon} name=${k} />`}<strong>${o.name}</strong><span>${blurbs[k]}</span></button>`)}</div>`);

const blurbs = (table, plain) => Object.fromEntries(Object.entries(table).map(([k, x]) => [k, x.blurb ?? plain[k]]));

export function CreateHero({ srd, onDone, onCancel }) {
  // Picking by picture is the quick way. `slow` asks every question instead.
  const [step, setStep] = useState(0), [busy, setBusy] = useState(false), [slow, setSlow] = useState(false), [faces, setFaces] = useState({}), { game } = useGame(), pool = R.NAMES[game?.world] ?? R.NAMES.fantasy, [names, setNames] = useState(() => some(pool, 4)), [made, setMade] = useState(null);
  useEffect(() => { api('/api/faces').then(setFaces, () => {}); }, []);
  const [d, setD] = useState({ play: '11', name: '', player: '', colour: 'red', portrait: null, loves: '', fears: '', knows: '', species: null, kind: null, class: null, background: null, own: false, scores: null, skills: [], spells: [] });
  const set = (patch) => setD((old) => ({ ...old, ...patch }));
  const cls = srd.classes[d.class], species = srd.species[d.species], bg = srd.backgrounds[d.background], start = cls?.levels[0];
  const kinds = Object.entries(species?.kinds ?? {});
  const ready = cls && Object.fromEntries(Object.keys(R.ABILITIES).map((k, i) => [k, R.READY_SCORES[d.class][i]]));
  const play = R.PLAY[d.play], scores = d.own && !play.few ? d.scores : ready;
  const cantrips = d.spells.filter((k) => srd.spells[k].level === 0).length, spells = d.spells.length - cantrips;
  const skillPool = cls?.skills.from.filter((k) => !bg?.skills.includes(k)) ?? [];
  const need = Math.min(cls?.skills.choose ?? 0, skillPool.length);

  const few = play.few || !slow, pickSkills = () => R.readySkills(cls, bg, scores, srd), pickSpells = () => R.READY_SPELLS[d.class] ?? [];

  const ready_ = (c, s = R.READY_LOOK[c][0]) => ({ class: c, species: s, kind: R.readyKind(s, srd), background: R.READY_LOOK[c][1], own: false, skills: [], spells: [] }), on = (patch) => { set(patch); setStep(step + 1); scrollTo(0, 0); };
  const picture = (c, s, name, about) => html`<button type="button" class="card hero-card" key=${`${c}-${s}`} aria-pressed=${d.class === c && d.species === s} onClick=${() => on(ready_(c, s))}><${Face} who=${{ name, class: c, stock: faces[`${c}-${s}`] }} size="face--xl" /><strong>${name}</strong><span>${about}</span></button>`;
  // Without a name to start from, the bards pull one out of a hat.
  const grand = () => { const again = made?.own === d.player, seed = again ? made.seed : d.player.trim() || String(Math.random()), go = again ? made.go + 1 : 0, name = R.legend(seed, game?.world, go); setMade({ own: d.player, seed, go, name }); set({ name }); };
  const who = { title: 'Who is your hero?', ok: () => (d.name.trim() ? null : 'Give your hero a name.'), body: () => html`<div class="who"><${Face} who=${{ name: d.name || '?', colour: d.colour, portrait: d.portrait, class: d.class, stock: faces[`${d.class}-${d.species}`] }} size="face--xl" /><div class="stack">
        <label class="field"><span>Your name</span><input name="player-name" autocomplete="off" maxlength="40" value=${d.player} onInput=${(e) => set({ player: e.target.value })} /></label>
        <label class="field"><span>Hero name</span><input name="hero-name" autocomplete="off" maxlength="40" value=${d.name} onInput=${(e) => set({ name: e.target.value })} /></label>
        <div class="pills name-ideas" role="group" aria-label="Ideas for a name">${names.map((n) => html`<button type="button" class="pill" key=${n} aria-pressed=${d.name === n} onClick=${() => set({ name: n })}>${n}</button>`)}<button type="button" class="btn btn--quiet" onClick=${() => setNames(some(pool.filter((n) => !names.includes(n)), 4))}>More names</button></div>
        <button type="button" class="btn" onClick=${grand}>${made?.own === d.player ? 'Make another legend name' : d.player.trim() ? 'Turn my name into a legend' : 'Make me a legend name'}</button>
        <p class="muted" role="status">${made && made.name === d.name ? html`${made.own.trim() ? `${made.own.trim()}, the bards call you ` : 'The bards call you '}<strong>${made.name}</strong>.` : 'Pick a name, type your own, or let the bards make one from your name.'}</p>
        <${PhotoButton} label=${d.portrait ? 'Change the picture' : 'Add a drawing or photo'} onDone=${(portrait) => set({ portrait })} /></div></div>
        <fieldset class="pills" data-help="This only changes how much your screen shows. Your hero is just as strong."><legend>How much do you want to see?</legend>${Object.entries(R.PLAY).map(([k, o]) => html`<button type="button" class="pill" key=${k} aria-pressed=${d.play === k} onClick=${() => set({ play: k })}>${o.name}</button>`)}</fieldset><p class="muted">${play.about}. The Dungeon Master can change this later.</p>
        ${!slow && !play.few && kinds.length > 0 && html`<fieldset class="pills"><legend>Which kind of ${species.name.toLowerCase()}?</legend>${kinds.map(([k, o]) => html`<button type="button" class="pill" key=${k} aria-pressed=${d.kind === k} onClick=${() => set({ kind: k })}>${o.name.replace(/^.*: /, '')}</button>`)}</fieldset>`}
        <fieldset class="pills"><legend>Colour</legend>${R.COLOURS.map((c) => html`<button type="button" class=${`swatch face--${c}`} key=${c} aria-pressed=${d.colour === c} onClick=${() => set({ colour: c })}>${c}</button>`)}</fieldset>` };
  // Three small things that make a hero easy to play. All of them can stay empty.
  const others = Object.keys(game?.heroes ?? {}).length > 0, heart = { title: `What is ${d.name.trim() || 'your hero'} like?`, ok: () => null, body: () => html`<p>These help you decide what your hero would do. Pick one, write your own or leave it empty.</p>${Object.entries(R.HEART).filter(([k]) => k !== 'knows' || others).map(([k, [ask, picks]]) => html`<section class="heart-ask" key=${k}><label class="field"><span>${ask}</span><input name=${k} autocomplete="off" maxlength="80" value=${d[k]} onInput=${(e) => set({ [k]: e.target.value })} /></label><div class="pills" role="group" aria-label=${ask}>${picks.map((x) => html`<button type="button" class="pill" key=${x} aria-pressed=${d[k] === x} onClick=${() => set({ [k]: d[k] === x ? '' : x })}>${x}</button>`)}</div></section>`)}` };
  const quick = [
    { title: 'Pick a hero', ok: () => (d.class ? null : 'Press the one you like.'), body: () => html`<div class="heroes heroes--faces">${Object.entries(srd.classes).map(([k, c]) => picture(k, R.READY_LOOK[k][0], c.name, c.blurb ?? R.CLASS_BLURB[k]))}</div>
        <button type="button" class="btn btn--quiet" data-tip="Choose every part yourself: what you are, what you did before, your scores, skills and spells." onClick=${() => { setSlow(true); setStep(0); scrollTo(0, 0); }}>I want to build my own, step by step</button>` },
    { title: `Which ${cls?.name.toLowerCase()} are you?`, ok: () => null, body: () => byBook(srd.species, (list) => html`${GUIDES[d.class] && html`<p>${GUIDES[d.class].like} <${ClassGuide} k=${d.class} srd=${srd} /></p>`}<div class="heroes heroes--faces">${list.map(([k, s]) => picture(d.class, k, s.name, s.blurb ?? R.SPECIES_BLURB[k]))}</div>`) },
    who,
    heart,
  ];
  const steps = !slow ? quick : [
    who,
    { title: 'What are you?', ok: () => (!d.species ? 'Pick one.' : kinds.length && !d.kind ? 'Pick which kind.' : null), body: () => html`<${Cards} options=${srd.species} value=${d.species} blurbs=${blurbs(srd.species, R.SPECIES_BLURB)} onPick=${(k) => set({ species: k, kind: null })} />
        ${kinds.length > 0 && html`<fieldset class="pills"><legend>Which kind?</legend>${kinds.map(([k, o]) => html`<button type="button" class="pill" key=${k} aria-pressed=${d.kind === k} onClick=${() => set({ kind: k })}>${o.name.replace(/^.*: /, '')}</button>`)}</fieldset>`}` },
    { title: 'What do you do best?', ok: () => (d.class ? null : 'Pick one.'), body: () => html`<${Cards} options=${srd.classes} value=${d.class} icons blurbs=${blurbs(srd.classes, R.CLASS_BLURB)} onPick=${(k) => set({ class: k, skills: [], spells: [], own: false })} />` },
    { title: 'What did you do before?', ok: () => (d.background ? null : 'Pick one.'), body: () => html`<${Cards} options=${srd.backgrounds} value=${d.background} blurbs=${blurbs(srd.backgrounds, R.BACKGROUND_BLURB)} onPick=${(k) => set({ background: k, skills: [] })} />` },
    // At 8+ the game fills in good scores, skills and spells.
    ...(play.few ? [] : [{ title: 'How strong, quick and clever?', ok: () => (Object.values(scores).every((n) => Number.isInteger(n) && n >= 3 && n <= 18) ? null : 'Each score goes from 3 to 18.'), body: () => {
      const final = R.boostAbilities(scores, bg);
      return html`<fieldset class="pills"><legend>Your scores</legend><button type="button" class="pill" aria-pressed=${!d.own} data-tip="Scores that suit this kind of hero. The easy choice." onClick=${() => set({ own: false })}>Good ones for a ${cls.name.toLowerCase()}</button><button type="button" class="pill" aria-pressed=${d.own} data-tip="Roll dice for each score. You could be very strong, or very unlucky." onClick=${() => set({ own: true, scores: d.scores ?? ready })}>I will roll my own</button></fieldset>
        ${d.own && html`<p>For each one, roll four d6 and add up the best three.</p><button type="button" class="btn" onClick=${() => set({ scores: Object.fromEntries(Object.keys(R.ABILITIES).map((k) => [k, fourDice()])) })}>Roll them all for me</button>`}
        <div class="scores">${Object.entries(R.ABILITIES).map(([k, name]) => html`<div class="score" key=${k}><label class="field"><span>${name}</span>${d.own ? html`<input type="number" inputmode="numeric" name=${k} autocomplete="off" min="3" max="18" value=${scores[k]} onInput=${(e) => set({ scores: { ...scores, [k]: e.target.value === '' ? null : Number(e.target.value) } })} />` : html`<output>${scores[k]}</output>`}</label><p class="muted">${R.ABILITY_HELP[k]}${final[k] > scores[k] ? `. Being a ${bg.name.toLowerCase()} makes it ${final[k]}` : ''}</p></div>`)}</div>`;
    } },
    { title: `Pick ${need} skills`, ok: () => (d.skills.length === need ? null : `Pick ${need}. You have ${d.skills.length}.`), body: () => html`<p>You already know ${bg.skills.map((k) => srd.skills[k].name).join(' and ')}.</p><button type="button" class="btn" onClick=${() => set({ skills: pickSkills() })}>Pick good ones for me</button><div class="cards">${skillPool.map((k) => html`<button type="button" class="card" key=${k} aria-pressed=${d.skills.includes(k)} disabled=${d.skills.length >= need && !d.skills.includes(k)} onClick=${() => set({ skills: toggle(d.skills, k) })}><strong>${srd.skills[k].name}</strong><span>${srd.skills[k].text}</span></button>`)}</div>` },
    ...(start && (start.cantrips || start.prepared) ? [{ title: 'Choose your magic', ok: () => null, body: () => html`<p>Tap a name to read about it. You can change these later.</p><button type="button" class="btn" onClick=${() => set({ spells: pickSpells() })}>Pick good ones for me</button>
        ${start.cantrips > 0 && html`<h2>Cantrips: ${cantrips} of ${start.cantrips}</h2><${SpellPicker} cls=${d.class} srd=${srd} brief=${play.brief} level=${0} chosen=${d.spells} max=${start.cantrips} onToggle=${(k) => set({ spells: toggle(d.spells, k) })} />`}
        ${start.prepared > 0 && html`<h2>Level 1 spells: ${spells} of ${start.prepared}</h2><${SpellPicker} cls=${d.class} srd=${srd} brief=${play.brief} level=${1} chosen=${d.spells} max=${start.prepared} onToggle=${(k) => set({ spells: toggle(d.spells, k) })} />`}` }]   : [])]),
    heart,
  ];
  const now = steps[step], last = step === steps.length - 1;
  const next = async () => {
    const problem = now.ok();
    if (problem) return toast(problem);
    if (!last) { setStep(step + 1); scrollTo(0, 0); return; }
    setBusy(true);
    const out = await act('createHero', { loves: d.loves, fears: d.fears, knows: d.knows, play: d.play, name: d.name, player: d.player, colour: d.colour, portrait: d.portrait, species: d.species, kind: d.kind, class: d.class, background: d.background, abilities: scores, skills: few ? pickSkills() : d.skills, spells: few ? pickSpells() : d.spells });
    setBusy(false);
    if (out) onDone(out.hero);
  };
  return html`<main class="page"><p class="muted">Step ${step + 1} of ${!slow || cls || play.few ? steps.length : 7}</p><h1>${now.title}</h1>${now.body()}
    <div class="page-foot"><button type="button" class="btn" onClick=${() => (step ? setStep(step - 1) : slow ? setSlow(false) : onCancel())}>Back</button><${HelpButton} class="btn btn--quiet">What's this?</${HelpButton}><button type="button" class="btn btn--primary" disabled=${busy} onClick=${next}>${last ? 'Start the adventure' : 'Next'}</button></div></main>`;
}
