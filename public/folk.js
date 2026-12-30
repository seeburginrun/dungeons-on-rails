// People the Game Master makes up on the spot, and the talk before the first night.
import { html, useEffect, useRef, useState } from './vendor/preact-htm.js';
import { act, Dialog, Face, Pills, toast } from './ui.js';
import { FACES, somebody, tie, TONES } from './people.js';
import * as R from './rules.js';
import { blows } from './practice.js';
import * as G from './grow.js';

const PARTS = [['name', 'Name', 40], ['job', 'What they do', 60], ['habit', 'A habit to act out', 120], ['want', 'What they want right now', 160], ['secret', 'What they hide', 160]];
const faceOf = (p, book) => ({ name: p.name || '?', icon: book?.[p.face]?.icon, portrait: book?.[p.face]?.portrait });
/** Rolls up a person, and keeps the ones worth meeting again. */
export function People({ game, map, book, teach, onClose }) {
  const kept = game.people ?? [], ahead = game.maps[map?.next]?.name ?? '', fresh = () => somebody([...kept, ...Object.values(game.heroes)].map((p) => p.name), ahead);
  const [p, setP] = useState(fresh), known = kept.find((x) => x.id === p.id), here = map && p.id && Object.values(map.tokens).some((t) => t.person === p.id);
  const save = async (meet, words) => { const out = await act('savePerson', { person: p, ...(meet && { meet: true, ...(map && !here && { map: map.id }) }) }); if (!out) return; toast(words); if (meet) onClose(); else setP(fresh()); };
  return html`<${Dialog} title="Somebody new" wide onClose=${onClose}><div class="stack">
    ${teach && html`<p class="lesson"><strong>Play the want</strong> When the players ask for something, think: does it help this person get what they want? If it does, say yes. If it does not, they say “not unless…”. Do the habit once or twice, and nobody needs a funny voice. Save the secret for players who are kind, clever or nosy.</p>`}
    <div class="person"><${Face} who=${faceOf(p, book)} size="face--xl" /><div class="stack">${PARTS.map(([k, label, most]) => html`<label class="field" key=${k}><span>${label}</span><input name=${`person-${k}`} autocomplete="off" maxlength=${most} value=${p[k]} onInput=${(e) => setP({ ...p, [k]: e.target.value })} /></label>`)}</div></div>
    <div class="row"><button type="button" class="btn" onClick=${() => setP(fresh())}>${known ? 'Make a new one' : 'Someone else'}</button><button type="button" class="btn" data-tip="A different picture for this person." onClick=${() => setP({ ...p, face: FACES[(FACES.indexOf(p.face) + 1) % FACES.length] })}>Another face</button></div>
    <div class="row row--end"><button type="button" class="btn" data-tip="Only you see them, in the list below." disabled=${!p.name.trim()} onClick=${() => save(false, `${p.name} is in your list.`)}>${known ? 'Save the changes' : 'Keep for later'}</button><button type="button" class="btn btn--primary" data-tip="Puts them on the map as a friend, and their name and habit in the journal. What they want and hide stays with you." disabled=${!p.name.trim()} onClick=${() => save(true, `The players have met ${p.name}.`)}>The players meet them</button></div>
    ${kept.length > 0 && html`<section class="block"><h2>People in your story</h2><p class="muted">Bring one back. Players love to be remembered.</p><div class="more">${kept.slice().reverse().map((x) => html`<details key=${x.id}><summary class="learner"><${Face} who=${faceOf(x, book)} size="face--s" /><span>${x.name}${x.job && `, ${x.job}`}${x.met ? '' : ' (not met yet)'}</span></summary>${[x.habit, x.want, x.secret && `Secret: ${x.secret}`].filter(Boolean).map((line) => html`<p key=${line}>${line}.</p>`)}
      <div class="row"><button type="button" class="btn" onClick=${(e) => { setP(x); e.target.closest('dialog').scrollTo(0, 0); }}>Use or change</button><button type="button" class="btn btn--quiet" onClick=${() => act('dropPerson', { person: x.id })}>Take out</button></div></details>`)}</div></section>`}</div></${Dialog}>`;
}

const toneWords = (t) => TONES.find(([k]) => k === t.tone)?.slice(1).join('. ') ?? '';
/** What the table agreed, for everybody. */
export const Agreed = ({ talk }) => talk?.done && (talk.tone || talk.out || talk.soft || talk.rules) && html`<section class="block"><h2>What we agreed</h2><ul class="gains">${talk.tone && html`<li>Our story is: ${toneWords(talk)}</li>`}${talk.out && html`<li>Not in our story: ${talk.out}</li>`}${talk.soft && html`<li>It can happen, but we do not describe it: ${talk.soft}</li>`}${talk.rules && html`<li>${talk.rules}</li>`}</ul></section>`;
/** The talk before a first game: five short steps, with what to say. */
export function FirstTalk({ game, srd, teach, onClose }) {
  const heroes = Object.values(game.heroes), old = game.talk ?? {}, [at, setAt] = useState(0), [t, setT] = useState({ tone: old.tone ?? '', out: old.out ?? '', soft: old.soft ?? '', rules: old.rules ?? 'If we are not sure of a rule, the Game Master decides, and we look it up afterwards.', ties: old.ties ? { ...old.ties } : Object.fromEntries(heroes.filter((h) => h.knows).map((h) => [h.id, h.knows])) });
  const set = (k) => (e) => setT({ ...t, [k]: e.target.value }), field = (k, label, eg) => html`<label class="field"><span>${label}</span><input name=${`talk-${k}`} autocomplete="off" maxlength="200" placeholder=${eg} value=${t[k]} onInput=${set(k)} /></label>`;
  const best = (h) => { const skill = [...h.skills].sort((a, b) => R.skillBonus(h, srd, b) - R.skillBonus(h, srd, a))[0], power = G.powers(h)[0]?.name ?? h.spells.map((k) => srd.spells[k]?.name).filter(Boolean)[0]; return [(blows(h, srd)[0] ?? R.attacks(h, srd)[0])?.name, skill && srd.skills[skill].name, power].filter(Boolean).join(', '); };
  const steps = [
    ['What kind of story?', 3, 'What do you want this story to feel like? One sentence each.', 'It tells you what to add more of. If they do not agree, mix two: most good stories are brave, with some funny.', html`<${Pills} label="Our story is mostly" options=${TONES} value=${t.tone} onPick=${(tone) => setT({ ...t, tone })} /><p class="muted" role="status">${toneWords(t).split('. ').slice(1).join('. ') || 'Press one to see what it means.'}</p>`],
    ['What do we leave out?', 3, 'Is there anything you do not want in our story? You can also tell me quietly, on your own screen. And anybody can press Pause, at any time.', 'Go first, with one of your own. Nobody has to say why. On each hero’s page there is a button for telling you quietly, and one that pauses the game. Show them both. Neither says who pressed it.', html`${field('out', 'Never in our story', 'Spiders, hurt animals')}${field('soft', 'It can happen, but we do not describe it', 'Blood')}${game.limits?.length > 0 && html`<div><strong>Told to you quietly, so keep these to yourself</strong><ul class="gains">${game.limits.map((l) => html`<li key=${l.id}>${l.text}</li>`)}</ul></div>`}`],
    ['Why are you together?', 4, 'How does your hero know the hero on your left?', 'Heroes who know each other help each other. One small thing is enough. Press Idea if somebody is stuck.', heroes.length > 1 ? heroes.map((h, i) => html`${i === 0 && !old.ties && heroes.some((x) => x.knows) && html`<p class="muted">What players said while they made their heroes is filled in. Ask them who they meant.</p>`}<div class="tie" key=${h.id}><label class="field"><span>${h.name}…</span><input name=${`tie-${h.id}`} autocomplete="off" maxlength="150" value=${t.ties[h.id] ?? ''} onInput=${(e) => setT({ ...t, ties: { ...t.ties, [h.id]: e.target.value } })} /></label><button type="button" class="btn" aria-label=${`An idea for ${h.name}`} onClick=${() => setT({ ...t, ties: { ...t.ties, [h.id]: tie(heroes[(i + 1) % heroes.length].name) } })}>Idea</button></div>`) : html`<p>With one hero, ask: who does your hero miss from home?</p>`],
    ['Meet your hero', 3, 'Find three things on your page: what you hit with, what you are best at, and one special thing you can do.', 'Let each player say their three things out loud. If they get lost, here is what to look for.', html`<ul class="gains">${heroes.map((h) => html`<li key=${h.id}><strong>${h.name}:</strong> ${best(h)}</li>`)}</ul>`],
    ['How we play', 2, 'We take turns to talk, and we help each other. When do we stop tonight?', 'Agree when you stop, and when you have a break. About 2 hours is plenty for a first night.', field('rules', 'Our rule for rules', '')],
  ], [title, mins, say, why, body] = steps[at], last = at === steps.length - 1;
  const done = async (e) => { const d = e.target.closest('dialog'); if (await act('talk', { talk: t })) d.close(); };
  return html`<${Dialog} title="Before you start" onClose=${onClose}><div class="stack"><p class="muted">Step ${at + 1} of ${steps.length}, about ${mins} minutes. The whole talk takes 15.</p><h2 tabindex="-1">${title}</h2><p class="say">${say}</p>${teach && html`<p class="lesson"><strong>Why ask?</strong> ${why}</p>`}${body}
    <div class="row row--end">${at > 0 && html`<button type="button" class="btn" onClick=${() => setAt(at - 1)}>Back</button>`}${last ? html`<button type="button" class="btn btn--primary" onClick=${done}>We are ready to play</button>` : html`<button type="button" class="btn btn--primary" onClick=${() => setAt(at + 1)}>Next</button>`}</div></div></${Dialog}>`;
}
/** A player tells the Game Master, and nobody else, what they do not want in the story. */
export function Quiet() {
  const [open, setOpen] = useState(false), [text, setText] = useState('');
  const send = async (e) => { e.preventDefault(); const d = e.target.closest('dialog'); if (text.trim() && await act('limit', { text })) { setText(''); toast('The Game Master knows. It does not say who told them.'); d.close(); } };
  return html`<button type="button" class="btn btn--quiet" data-tip="Tell only the Game Master. It does not say it was you." onClick=${() => setOpen(true)}>Leave something out</button>
    ${open && html`<${Dialog} title="Leave something out" onClose=${() => setOpen(false)}><form class="stack" onSubmit=${send}><p>Is there something you do not want in the story? Only the Game Master sees this, and it does not say who wrote it. You do not have to say why.</p><label class="field"><span>Please leave out</span><input name="limit" autocomplete="off" maxlength="200" value=${text} onInput=${(e) => setText(e.target.value)} /></label><div class="row row--end"><button type="submit" class="btn btn--primary" disabled=${!text.trim()}>Tell the Game Master</button></div></form></${Dialog}>`}`;
}
/** Stops the game on every screen. It never says who pressed it. */
export const PauseButton = ({ cls = 'btn btn--quiet', label = 'Pause' }) => html`<button type="button" class=${cls} data-tip="Stops the game for everybody. It does not say who pressed it, and you do not have to say why." onClick=${() => act('pause')}>${label}</button>`;
/** Over everything, on every screen, until the Game Master says they carry on. */
export function Paused({ game, teach }) {
  return game.paused && html`<${Hold} key=${game.paused} game=${game} teach=${teach} />`;
}
/** A box that Escape cannot close. The game waits for the Game Master. */
export function Locked({ title, children }) {
  const ref = useRef();
  useEffect(() => { ref.current.showModal(); }, []);
  return html`<dialog class="paused" ref=${ref} aria-label=${title} onCancel=${(e) => e.preventDefault()} onKeyDown=${(e) => { if (e.key === 'Escape') e.preventDefault(); }}><h1 tabindex="-1" autofocus>${title}</h1>${children}</dialog>`;
}
function Hold({ game, teach }) {
  return html`<${Locked} title="The game is paused">
    ${game.dm ? html`<p class="say">Let’s stop for a moment. Does anybody want a drink, or a change in the story?</p>${teach && html`<p class="lesson"><strong>Somebody needed that</strong> Thank everybody, and do not ask who it was or why. Then pick one: take five minutes, say “that scene is over, and the next morning…”, or take one thing out of the story. If a player wants to tell you more, let them do it alone with you.</p>`}
      ${game.limits?.length > 0 && html`<div><strong>Told to you quietly</strong><ul class="gains">${game.limits.map((l) => html`<li key=${l.id}>${l.text}</li>`)}</ul></div>`}
      <div class="row row--end"><button type="button" class="btn btn--primary" onClick=${() => act('carryOn')}>Everybody is ready. Carry on</button></div>` : html`<p>Everything stays where it is. You do not have to say why. The Game Master starts the game again when everybody is ready.</p>`}</${Locked}>`;
}
/** On the Notes tab: the way into both, and what players asked for quietly. */
export const FolkBlock = ({ game, open }) => html`<section class="block"><h2>People and promises</h2><div class="row"><button type="button" class="btn" data-tip="A name, a habit, a want and a secret, for when the players talk to somebody you did not plan." onClick=${() => open('people')}>Somebody new</button><button type="button" class="btn" data-tip="15 minutes before a first game: what kind of story, what to leave out, and why the heroes are together." onClick=${() => open('talk')}>Talk before you start</button><${PauseButton} cls="btn" label="Pause the game" /></div>
  ${game.limits?.length > 0 && html`<h3>Leave these out</h3><p class="muted">Players told you quietly. Only you see this.</p><ul class="waiting">${game.limits.map((l) => html`<li key=${l.id}><span>${l.text}</span><button type="button" class="btn btn--quiet" aria-label=${`Take off the list: ${l.text}`} onClick=${() => act('dropLimit', { limit: l.id })}>Take off</button></li>`)}</ul>`}</section>`;
