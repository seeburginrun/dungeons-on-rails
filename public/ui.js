// Shared by both screens: live state, dialogs, dice.
import { html, useEffect, useRef, useState } from './vendor/preact-htm.js';
import * as R from './rules.js';
import { ruleText } from './grow.js';
import { HelpButton } from './help.js';
import { Aloud } from './aloud.js';
import { playMood, setEffects } from './music.js';
import { playSounds, soundsFor } from './sfx.js';
import { Rolled } from './dice.js';
import { dress } from './worlds.js';
import { sumHelp, sumOf, sumText } from './maths.js';

let game = null, online = true, wasDm = false;
const listeners = new Set();
const tell = () => listeners.forEach((fn) => fn());
export function useGame() {
  const [, bump] = useState(0);
  useEffect(() => {
    const fn = () => bump((n) => n + 1);
    listeners.add(fn);
    fn(); // An update may have landed before this was listening.
    return () => listeners.delete(fn);
  }, []);
  return { game, online };
}
/** The pictures for this world: { ground, items }, each a list of names and addresses. */
export const art = () => game?.art ?? {};
let source;
export function connect(dm = false) {
  wasDm = dm;
  source?.close();
  source = new EventSource(`/api/events${dm ? '?dm' : ''}`);
  source.onmessage = (e) => { game = JSON.parse(e.data); document.documentElement.dataset.world = game.world; document.documentElement.dataset.sky = game.clock ? 'on' : 'off'; online = true; tell(); };
  source.onerror = () => { online = false; tell(); };
}
// iPads drop the connection when the cover closes, and do not always notice on waking.
let hiddenAt = 0;
document.addEventListener('visibilitychange', () => {
  if (document.hidden) hiddenAt = Date.now();
  else if (source && (source.readyState === EventSource.CLOSED || Date.now() - hiddenAt > 5000)) connect(wasDm);
});

export async function api(path, options = {}) {
  let res;
  try { res = await fetch(path, options); } catch { throw new Error('Cannot reach the game. Check the Wi-Fi.'); }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? 'That did not work. Try again.');
  return data;
}
export const post = (path, data) => api(path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(data) });
/** Runs a game action. Shows the reason and returns null when it is refused. */
export async function act(type, data = {}) {
  try { return await post('/api/action', { ...data, type }); } catch (e) { toast(e.message); return null; }
}

let toastTimer;
export function toast(message) {
  const el = document.getElementById('toast');
  el.textContent = message;
  // Hiding first lifts it above any dialog that opened since.
  el.hidePopover();
  el.showPopover();
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.hidePopover(), 4000);
}

/** Shrinks a photo on the device, then uploads it. Returns the stored file name and its shape. */
export async function uploadPicture(file, max, square, to = '/api/upload', type = 'image/jpeg') {
  let bmp;
  try { bmp = await createImageBitmap(file); } catch { toast('That picture could not be opened. Try a PNG or JPEG.'); return null; }
  const side = Math.min(bmp.width, bmp.height), sw = square ? side : bmp.width, sh = square ? side : bmp.height;
  const k = Math.min(1, max / Math.max(sw, sh)), canvas = document.createElement('canvas');
  canvas.width = Math.round(sw * k);
  canvas.height = Math.round(sh * k);
  canvas.getContext('2d').drawImage(bmp, (bmp.width - sw) / 2, (bmp.height - sh) / 2, sw, sh, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise((ok) => canvas.toBlob(ok, type, 0.86));
  try {
    const said = await api(to, { method: 'PUT', headers: { 'content-type': type }, body: blob });
    return { name: said.file, width: sw, height: sh, said };
  } catch (e) { toast(e.message); return null; }
}

// The closed event can come after the next dialog has opened, when this one is gone from the page. It must not close that one too.
export function Dialog({ title, onClose, wide, children }) {
  const ref = useRef();
  useEffect(() => { ref.current.showModal(); }, []);
  return html`<dialog ref=${ref} data-read class=${wide ? 'is-wide' : ''} aria-labelledby="dialog-title" onClose=${(e) => { if (e.target.isConnected) onClose(e); }}>
    <header class="dialog-head"><h1 id="dialog-title" tabindex="-1" autofocus>${title}</h1><div class="row"><${Aloud} /><${HelpButton} class="btn btn--quiet">What's this?</${HelpButton}><button type="button" class="btn btn--quiet" onClick=${() => ref.current.close()}>Close</button></div></header>
    ${children}
  </dialog>`;
}
export function Confirm({ title, text, action, onYes, onClose }) {
  return html`<${Dialog} title=${title} onClose=${onClose}><p>${text}</p>
    <div class="row row--end"><button type="button" class="btn" onClick=${async () => { await onYes(); onClose(); }}>${action}</button></div></${Dialog}>`;
}

export const Rich = ({ text }) => html`<div class="rich">${text.split('\n').filter((l) => l.trim()).map((line) => html`<p>${line.split('**').map((part, i) => (i % 2 ? html`<strong>${part}</strong>` : part))}</p>`)}</div>`;
/** The opening sentences of a rule, enough to say what it does. */
const opening = (text) => {
  let out = '';
  for (const s of text.split(/\n| • /)[0].split(/(?<=[.!?])\s+/)) if (out.length < 125) out += `${out && ' '}${s}`;
  return out;
};
export function Rules({ text, short, brief }) {
  const start = brief ? short ?? opening(text) : text;
  return html`<${Rich} text=${start} />${start !== text && html`<details class="rest"><summary>Read the full rule</summary><${Rich} text=${text} /></details>`}`;
}
export const More = ({ items, brief }) => html`<div class="more">${items.map((f) => html`<details key=${f.name} data-read><summary>${f.name}</summary><${Aloud} /><${Rules} text=${f.text} short=${f.short} brief=${brief} /></details>`)}</div>`;

/** Plays the game's music on this device while `on` is set. */
export function useMusic(mood, on) {
  const volume = game?.music?.volume ?? 0.6, track = game?.tracks?.[mood];
  useEffect(() => { playMood(on ? mood : null, volume, track && `/uploads/${track}`); }, [mood, on, volume, track]);
}

/** Plays a sound for everything that changes in the game. mine: one hero, on a player's own screen. */
export function useSounds(srd, on, mine) {
  const last = useRef(null), volume = game?.music?.effects ?? 0.7, playing = on && volume > 0;
  useEffect(() => setEffects(playing, volume), [playing, volume]);
  useEffect(() => { const was = last.current; last.current = game; if (playing && game && was !== game) playSounds(soundsFor(was, game, { mine, spells: srd.spells })); }, [game]);
}

/** Which part of the story this is, for the players. */
export const StoryLine = ({ story, from, walk }) => story && (story.of > 1 || story.done || story.goal) && html`<div class=${`story-line ${story.done ? 'is-done' : ''}`} role="status">${story.of > 1 && html`<strong>Part ${story.at} of ${story.of}</strong><span class="steps-marks" aria-hidden="true">${Array.from({ length: story.of }, (_, i) => html`<i key=${i} class=${i + 1 < story.at || (i + 1 === story.at && story.done) ? '' : 'is-used'}></i>`)}</span>`}<span>${R.storyWords(story, from, walk)}</span></div>`;

/** Things a hero could do now. onPick makes them buttons. */
export const Ideas = ({ list, onPick }) => list.length > 0 && html`<ul class="ideas" aria-label="You could">${!onPick && html`<li class="ideas-lead">You could:</li>`}${list.map((o) => html`<li key=${o.text}>${onPick ? html`<button type="button" class="btn" onClick=${() => onPick(o)}>${o.text}</button>` : o.text}</li>`)}</ul>`;

const PICS = {
  walk: 'M8 3c2 0 3 2 3 5s-1 4-1 4H6S5 11 5 8s1-5 3-5zM6 14h4v1.5a2 2 0 0 1-4 0zM16 7c2 0 3 2 3 5s-1 4-1 4h-4s-1-1-1-4 1-5 3-5zM14 18h4v1.5a2 2 0 0 1-4 0z', door: 'M6 21V7a6 4 0 0 1 12 0v14zM13.6 13a1.2 1.2 0 1 0 2.4 0 1.2 1.2 0 0 0-2.4 0z',
  eye: 'M12 5C6 5 2 12 2 12s4 7 10 7 10-7 10-7-4-7-10-7zm0 3a4 4 0 1 1 0 8 4 4 0 0 1 0-8z', flag: 'M5 2h2v20H5zM8 3h11l-3 4 3 4H8z', spark: 'M12 2l2.5 7.5L22 12l-7.5 2.5L12 22l-2.5-7.5L2 12l7.5-2.5z',
  heart: 'M12 21S3 14.5 3 8.5A4.5 4.5 0 0 1 12 6a4.5 4.5 0 0 1 9 2.5C21 14.5 12 21 12 21z', shield: 'M12 2l8 3v6c0 5-3.5 9-8 11-4.5-2-8-6-8-11V5z',
};
/** Things to choose between, one big button each, with a picture for anybody who does not read yet. pic: a hero, a piece or a name from PICS. */
export const Picks = ({ list, onPick, lead, gold }) => list.length > 0 && html`<ul class="picks" aria-label="You could">${list.map((o, i) => html`<li key=${o.text}><button type="button" class=${gold && !i ? 'btn btn--primary' : 'btn'} onClick=${() => onPick(o)}>${typeof o.pic === 'object' ? html`<${Face} who=${o.pic} size="face--m" />` : html`<svg class="pic" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d=${PICS[o.pic] ?? PICS.spark} /></svg>`}<span>${lead && o.about === lead && html`<b>Your plan: </b>`}${o.text}</span></button></li>`)}</ul>`;

export const Star = () => html`<span class="star" role="img" aria-label="Has a star">★</span>`;
/** The DoR badge. It only decorates, so it always sits next to the name. */
/** A small brass plate that says whose screen this is. */
export const Plate = ({ name }) => html`<p class="plate">${name} view</p>`;
export const Logo = ({ size = 32 }) => html`<img class="logo" src="/logo.svg" alt="" width=${size} height=${size} />`;
export const Icon = ({ name }) => html`<svg class="icon" aria-hidden="true"><use href=${`/icons.svg#${name}`} /></svg>`;
export const Face = ({ who, size = '' }) => html`<span class=${`face face--${who.colour ?? 'monster'} ${who.tint ? `tint--${who.tint}` : ''} ${size}`} aria-hidden="true">
  ${who.portrait ?? who.stock ? html`<img src=${`/uploads/${who.portrait ?? who.stock}`} alt="" width="96" height="96" />` : who.icon ?? who.class ? html`<${Icon} name=${who.icon ?? who.class} />` : [...who.name][0]}</span>`;

/** One place in the turn order: a face, with the name written out for whoever is up now. Monsters of one kind get their number. */
export const TurnFace = ({ who, name, now, down }) => html`<li class=${`turn-face ${down ? 'is-down' : ''}`} aria-current=${now ? 'step' : null} title=${name}><${Face} who=${who} size="face--s" />${/ (\d+)$/.test(name) && !now && html`<b aria-hidden="true">${/ (\d+)$/.exec(name)[1]}</b>`}<span class=${now ? '' : 'visually-hidden'}>${name}${down ? ' (down)' : ''}</span></li>`;

/** Who stands on the map: a small pixel character, or the round portrait when there is none. foe, friend or a hero's colour shows in the ring at their feet. */
export const Piece = ({ who }) => (who.piece ? html`<span class=${`face piece face--${who.colour ?? 'monster'}`} aria-hidden="true"><img src=${`/uploads/${who.piece}`} alt="" width="83" height="83" draggable=${false} /></span>` : html`<${Face} who=${who} />`);

/** Whether this screen moves, kept in this browser. Nothing chosen means it does what the device does. */
if (localStorage.getItem('dor.motion')) document.documentElement.dataset.motion ??= localStorage.getItem('dor.motion');
export function Motion() {
  const [own, setOwn] = useState(() => localStorage.getItem('dor.motion'));
  return html`<${Pills} label="Moving pictures on this screen" options=${[[null, 'Same as this device'], ['on', 'Moving'], ['off', 'Still']]} value=${own} onPick=${(v) => { if (v) { localStorage.setItem('dor.motion', v); document.documentElement.dataset.motion = v; } else { localStorage.removeItem('dor.motion'); delete document.documentElement.dataset.motion; } setOwn(v); tell(); }} />`;
}
/** Light or dark, kept in this browser. Nothing chosen means it does what the device does. */
export function Theme() {
  const [own, setOwn] = useState(() => localStorage.getItem('dor.theme'));
  return html`<${Pills} label="Colours on this screen" options=${[[null, 'Same as this device'], ['light', 'Light'], ['dark', 'Dark']]} value=${own} onPick=${(v) => { if (v) localStorage.setItem('dor.theme', v); else localStorage.removeItem('dor.theme'); setOwn(v); dispatchEvent(new Event('dor-theme')); }} />`;
}

/** A small picture of something a hero carries, or of a spell. key wins over name. Nothing when there is no picture. */
export const Thing = ({ id, name, spell }) => { const items = art().items ?? {}, url = spell ? art().spells?.[id] : items[id] ?? items[R.itemPicture(name ?? '', Object.keys(items))]; return url ? html`<img class="thing" src=${`/uploads/${url}`} alt="" width="44" height="44" loading="lazy" />` : null; };

/** A chest, barrel or other thing. Without a picture it is a plain tile with its first letter. */
export const PropFace = ({ kind, open, name, big }) => { const url = (open && kind === 'chest' && art().props?.['chest-open']) || art().props?.[kind]; return html`<span class=${`prop-face ${url ? '' : 'prop-face--plain'} ${big ? 'prop-face--big' : ''} ${open && kind !== 'chest' ? 'is-open' : ''} ${url?.startsWith('pieces/') ? 'prop-face--pixel' : ''}`} aria-hidden="true">${url ? html`<img src=${`/uploads/${url}`} alt="" draggable=${false} />` : name[0]}</span>`; };

export const Hp = ({ hp, max, temp = 0 }) => html`<div class=${`hp hp--${R.heroStatus(hp, max).toLowerCase().replace(' ', '-')}`}>
  <span class="hp-fill" style=${{ transform: `scaleX(${Math.max(0, hp / max)})` }}></span>
  <span class="hp-text"><strong>${hp}</strong> of ${max} HP${temp ? `, ${temp} extra` : ''}</span></div>`;

export function NumberField({ label, value, onSave, min = 0, max = 999999, tip }) {
  return html`<label class="field field--num" data-tip=${tip}><span>${label}</span>
    <input type="number" inputmode="numeric" name=${label} autocomplete="off" min=${min} max=${max} value=${value}
      onChange=${(e) => { const n = Number(e.target.value); if (e.target.value !== '' && Number.isInteger(n) && n >= min && n <= max) onSave(n); else { e.target.value = value; toast(`Use a whole number from ${min} to ${max}.`); } }} /></label>`;
}
export const Pills = ({ label, options, value, onPick }) => html`<fieldset class="pills"><legend>${label}</legend>
  ${options.map(([v, text, tip]) => html`<button type="button" class="pill" key=${v} data-tip=${tip} aria-pressed=${v === value} onClick=${() => onPick(v)}>${text}</button>`)}</fieldset>`;
export const ADV = [['normal', 'Normal', 'Roll one d20.'], ['advantage', 'Advantage', 'Something helps. Roll two d20s and keep the higher.'], ['disadvantage', 'Disadvantage', 'Something gets in the way. Roll two d20s and keep the lower.']];
const ADV_PLAIN = [['normal', 'One die'], ['advantage', 'Two dice, keep the higher'], ['disadvantage', 'Two dice, keep the lower']];

export const outcomeText = (r) => {
  if (r.kind === 'attack') return r.save ? `They roll a ${R.ABILITIES[r.save]} save, ${r.saveDc} or more` : r.crit ? 'Critical hit!' : r.outcome === 'hit' ? 'Hit!' : r.outcome === 'miss' ? `Miss. ${r.who.heroId ? R.missText(r) : ''}`.trim() : 'Tell the Game Master your number';
  if (['damage', 'dice', 'heal', 'cast'].includes(r.kind)) return '';
  const twenty = r.kept === 20 ? 'Natural 20! ' : r.kept === 1 ? 'Natural 1. ' : '';
  return twenty + (r.held ? 'Look at your Game Master!' : r.outcome === 'success' ? 'You did it!' : r.outcome === 'fail' ? `Not this time. ${R.missText(r)}`.trim() : '');
};
export const sums = (r) => {
  const bonus = r.mod ?? r.bonus ?? 0, plus = bonus ? ` ${bonus < 0 ? '−' : '+'} ${Math.abs(bonus)}` : '';
  if (r.kept != null) return `${r.dice.length > 1 ? `best use of ${r.dice.join(' and ')}: ` : ''}${r.kept}${plus}`.replace('best use of', r.adv === 'disadvantage' ? 'lower of' : 'higher of');
  return `${r.dice.join(' + ')}${plus}`;
};

/** Whether this device rolls real dice: [real, change]. The app's dice come first, because not everyone has a set. */
function useRealDice() {
  const [real, setReal] = useState(() => localStorage.getItem('dor.dice') === 'real');
  return [real, (on) => { localStorage.setItem('dor.dice', on ? 'real' : 'app'); setReal(on); }];
}
/** Whether the person at this device adds up their own rolls. DoR checks the sum before it shows what happened. */
const addsUp = () => localStorage.getItem('dor.maths') === 'on';
export function AddUp({ quiet }) {
  const [on, setOn] = useState(addsUp), flip = (next) => { localStorage.setItem('dor.maths', next ? 'on' : 'off'); setOn(next); };
  return html`<label class=${`check ${quiet ? 'check--quiet' : ''}`} data-tip="You say what your roll comes to, and DoR checks it. Good practice for playing on paper."><input type="checkbox" name="maths" checked=${on} onChange=${(e) => flip(e.target.checked)} /> I add up my own rolls</label>`;
}
/** Asks for the total. `where` says which number to add, and where to find it. */
function SumCheck({ roll, where, onRight }) {
  const s = sumOf(roll), [said, setSaid] = useState(''), [help, setHelp] = useState(''), dice = roll.kept != null && roll.dice.length > 1 ? `${roll.dice.join(' and ')}. ${roll.adv === 'disadvantage' ? 'The lower one counts' : 'The higher one counts'}` : s.dice.join(' and ');
  const check = (e) => { e.preventDefault(); const n = Number(said); if (said === '' || !Number.isInteger(n)) return setHelp('Type your total as a number.'); const wrong = sumHelp(roll, n); if (wrong) setHelp(wrong); else onRight(true); };
  return html`<p class="ask">You rolled <strong>${dice}</strong>. ${s.bonus ? where : 'Add them up.'}</p>
    <form class="row row--center" onSubmit=${check}><label class="field field--big"><span>My total</span><input type="number" inputmode="numeric" name="my-total" autocomplete="off" value=${said} onInput=${(e) => setSaid(e.target.value)} /></label><button type="submit" class="btn btn--primary">Check my sum</button></form>
    <p role="status">${help}</p><button type="button" class="btn btn--quiet" onClick=${() => onRight(false)}>Show me the answer</button>`;
}
/** A roll and what it did. With I add up my own rolls, the sum comes first. */
function Result({ roll, box, after, where = 'Now add your number.', children }) {
  const [done, setDone] = useState(() => !addsUp() || !sumOf(roll)), [right, setRight] = useState(null);
  return html`<${Rolled} roll=${roll} box=${done ? box : ''} after=${done && after}>${done ? html`${right != null && html`<p>${right ? 'Your sum is right!' : 'Here is the sum:'} ${sumText(sumOf(roll))}</p>`}${children}` : html`<${SumCheck} roll=${roll} where=${where} onRight=${(ok) => { setRight(ok); setDone(true); }} />`}</${Rolled}>`;
}
/** The app rolls. Somebody with dice can change to them, and this device remembers. */
const AppDice = ({ ask, button, busy, onRoll, toReal }) => html`<p class="ask">${ask}</p><div class="row row--center"><button type="button" class="btn btn--primary" disabled=${busy} onClick=${onRoll}>${button}</button></div>
  <div class="row row--center"><button type="button" class="btn btn--quiet" data-tip="Roll on the table, and tell the app your number." onClick=${toReal}>I have real dice</button></div>`;
const ToApp = ({ onClick }) => html`<div class="row row--center"><button type="button" class="btn btn--quiet" onClick=${onClick}>Always use the app’s dice</button></div>`;

/** The d20 board: tap the number showing on your real die, or let the app roll. */
function D20Board({ adv, onRoll, busy }) {
  const [real, setReal] = useRealDice(), need = adv === 'normal' ? 1 : 2, [picked, setPicked] = useState([]);
  useEffect(() => setPicked([]), [adv]);
  const tap = (n) => {
    const next = [...picked, n];
    setPicked(next);
    if (next.length === need) onRoll(next).then((ok) => ok || setPicked([]));
  };
  if (!real) return html`<${AppDice} ask=${need === 1 ? 'Ready? Roll a d20.' : `Ready? Roll two d20s. The ${adv === 'advantage' ? 'higher' : 'lower'} one counts.`} button=${need === 1 ? 'Roll the d20' : 'Roll both d20s'} busy=${busy} onRoll=${() => onRoll(null)} toReal=${() => setReal(true)} />`;
  return html`<p class="ask">${need === 1 ? 'Roll your d20, then tap its number.' : picked.length ? `First die: ${picked[0]}. Now tap the second.` : 'Roll two d20s, then tap both numbers.'}</p>
    <div class="board" role="group" data-help="Tap the number showing on your real d20. Your bonus is added for you." aria-label="Number on your die">${Array.from({ length: 20 }, (_, i) => i + 1).map((n) => html`
      <button type="button" key=${n} class="die-num" disabled=${busy} aria-pressed=${picked.includes(n)} onClick=${() => tap(n)}>${n}</button>`)}</div>
    <div class="row row--center"><span class="muted">No dice?</span><button type="button" class="btn btn--primary" data-tip="The app rolls for you and adds your bonus." disabled=${busy} onClick=${() => onRoll(null)}>Roll it for me</button></div><${AddUp} quiet /><${ToApp} onClick=${() => setReal(false)} />`;
}

/**
 * Add up real dice, or let the app roll. onRoll(total) gets undefined when the app should roll. */
function SumDice({ dice, crit, busy, onRoll }) {
  const [real, setReal] = useRealDice(), [sum, setSum] = useState(''), d = R.parseDice(dice), bonus = d.bonus && !addsUp() ? ` The ${R.signed(d.bonus)} is added for you.` : '';
  if (!d.dice.length) return html`<p class="ask">No dice this time. It always does ${d.bonus} damage.</p><div class="row row--center"><button type="button" class="btn btn--primary" disabled=${busy} onClick=${() => onRoll()}>Do ${d.bonus} damage</button></div>`;
  if (!real) return html`<${AppDice} ask=${`Roll ${R.diceText(d, crit)}. The app adds them up.`} button="Roll the dice" busy=${busy} onRoll=${() => onRoll()} toReal=${() => setReal(true)} />`;
  return html`<p class="ask">Roll ${R.diceText(d, crit)} and add them up.${bonus}</p>
    <form class="row row--center" onSubmit=${(e) => { e.preventDefault(); const n = Number(sum); if (sum !== '' && Number.isInteger(n) && n >= 0) onRoll(n); else toast('Type what your dice add up to.'); }}>
      <label class="field field--big"><span>My dice add up to</span><input type="number" inputmode="numeric" name="sum" autocomplete="off" min="0" max="999" value=${sum} onInput=${(e) => setSum(e.target.value)} /></label>
      <button type="submit" class="btn" disabled=${busy}>Use my dice</button></form>
    <div class="row row--center"><span class="muted">No dice?</span><button type="button" class="btn btn--primary" disabled=${busy} onClick=${() => onRoll()}>Roll it for me</button></div><${ToApp} onClick=${() => setReal(false)} />`;
}

/** Heal someone: pick who and which slot, then roll. The HP and the slot are taken care of. */
function HealFlow({ flow, onClose }) {
  const { heal, hero } = flow, [who, setWho] = useState([flow.who ?? hero.id]), [slot, setSlot] = useState(heal.slots?.[0]), [roll, setRoll] = useState(null), [busy, setBusy] = useState(false), [much, setMuch] = useState(1);
  const go = async (total) => { setBusy(true); const out = await act('heal', { hero: hero.id, heal: heal.id, heroIds: who, slot, total }); setBusy(false); if (out) setRoll(out.roll); };
  const pick = (id) => setWho(heal.many === 1 ? [id] : who.includes(id) ? who.filter((x) => x !== id) : [...who, id]);
  return html`<${Dialog} title=${heal.name} onClose=${onClose}>${roll ? html`<${Result} key=${roll.id} roll=${roll} where=${`Now add the number after the dice: ${R.healDice(hero, dress(book, game.world), heal, slot)}.`} box="result--success" after=${html`<div class="row row--center"><button type="button" class="btn btn--primary" onClick=${(e) => e.target.closest('dialog').close()}>Done</button></div>`}><strong class="total">${roll.total}</strong>${!heal.pool && html`<p>${sums(roll)}</p>`}<p class="outcome">HP back for ${roll.target.name}</p></${Result}>`
    : heal.slots?.length === 0 ? html`<p class="ask">You have no spell slot left for this. A long rest brings them back.</p>`
    : heal.left <= 0 ? html`<p class="ask">This is used up. A long rest brings it back.</p>`
    : html`${!heal.self && html`<fieldset class="pills"><legend>${heal.many > 1 ? `Who gets healed? Up to ${heal.many}.` : 'Who gets healed?'}</legend>${Object.values(game.heroes).map((x) => html`<button type="button" class="pill" key=${x.id} aria-pressed=${who.includes(x.id)} disabled=${heal.many > 1 && who.length >= heal.many && !who.includes(x.id)} onClick=${() => pick(x.id)}>${x.name}, ${R.heroStatus(x.hp, R.maxHp(x, dress(book, game.world))).toLowerCase()}</button>`)}</fieldset>`}
      ${heal.slots?.length > 1 && html`<${Pills} label="Which spell slot? Bigger ones heal more." options=${heal.slots.map((l) => [l, l ? `Level ${l}` : 'Your free one'])} value=${slot} onPick=${setSlot} />`}
      ${heal.left > 0 && html`<p class="muted">${heal.pool ? `You have ${heal.left} HP to give before a long rest. No dice needed.` : `You can do this ${heal.left === 1 ? 'once' : `${heal.left} times`} more before a long rest.`}</p>`}
      ${heal.pool ? html`<div class="row row--center"><${NumberField} label="HP to give" min=${1} max=${heal.left} value=${Math.min(much, heal.left)} onSave=${setMuch} /><button type="button" class="btn btn--primary" disabled=${busy} onClick=${() => (who.length ? go(Math.min(much, heal.left)) : toast('Pick who to heal.'))}>Heal</button></div>` : html`<${SumDice} dice=${R.healDice(hero, dress(book, game.world), heal, slot)} busy=${busy} onRoll=${(n) => (who.length ? go(n) : toast('Pick who to heal.'))} />`}`}</${Dialog}>`;
}
export const RollFlow = (props) => (props.flow.heal ? html`<${HealFlow} ...${props} />` : html`<${RollSteps} ...${props} />`);

/**
 * One roll from start to finish. `flow` is one of:
 * {request, hero} · {check, label, hero} · {attack, hero | token, targets} · {damage: roll, hero}
 * targets: nearest first. The first one is picked to start with.
 */
const blastWords = (r) => { const on = (game.map ?? game.maps?.[game.activeMap])?.tokens ?? {}; return r.applied.length ? `. ${r.applied.filter((k) => on[k]).map((k) => `${game.heroes[on[k].heroId]?.name ?? on[k].name}: ${r.took[k]}`).join('. ')}.` : r.caught.length ? '. They can still dodge. The Game Master rolls for that.' : '. Nobody was in it.'; };
function RollSteps({ flow, onClose }) {
  const [roll, setRoll] = useState(null), [damageFor, setDamageFor] = useState(flow.damage ?? null), [busy, setBusy] = useState(false);
  const [adv, setAdv] = useState(flow.request?.adv ?? 'normal'), [target, setTarget] = useState(() => { const t = flow.targets?.[0]; return t && (!t.friend || t.id === flow.aim) ? t.id : ''; }), [choosing, setChoosing] = useState(false), [sure, setSure] = useState(false);
  const hero = flow.hero, atk = flow.attack, brief = R.PLAY[hero?.play]?.brief;
  const run = async (type, data) => {
    setBusy(true);
    const out = await act(type, { hero: hero?.id, ...data });
    setBusy(false);
    if (out) { setRoll(out.roll); setDamageFor(null); }
    return !!out;
  };
  // Heroic Inspiration: one more go at a d20 that went badly.
  const [real, setReal] = useState(''), again = async (die) => { setBusy(true); const out = await act('useStar', { hero: hero.id, roll: roll.id, die }); setBusy(false); if (out) setRoll(out.roll); };
  const attack = (dice) => run('attack', { token: flow.token?.id, attack: flow.token ? flow.index : atk.id, breath: flow.breath, target: flow.at ? null : target || null, at: flow.at, adv, dice });
  const title = roll ? (roll.kind === 'damage' ? `${roll.label} damage` : roll.label) : damageFor ? `${damageFor.label} damage` : flow.request?.label ?? flow.label ?? atk.name;

  const rule = hero && !(flow.request?.key === 'none') && ruleText(hero, dress(book, game.world), atk ? { attack: atk } : { check: flow.request?.key ?? flow.check });
  // One line for each odd word, where it first matters. Adults get them for their first few rolls.
  const explain = hero && (R.PLAY[hero.play]?.help || (hero.done?.[atk ? 'attack' : 'check'] ?? 0) < 3), why = { advantage: 'Something is helping you, so you roll two dice and the higher one counts.', disadvantage: 'Something is in your way, so you roll two dice and the lower one counts.' }[adv];
  // The Game Master took the question back, or rolled for them: there is nothing left to answer here.
  const open = flow.request && game.requests.find((q) => q.id === flow.request.id), gone = !!flow.request && !roll && !busy && (!open || !!open.results[hero.id]);
  useEffect(() => { if (gone) { toast(open ? 'That roll was made for you.' : 'You do not need to roll any more.'); onClose(); } }, [gone]);
  const pal = hero && atk && !roll && !damageFor && !sure && !flow.at && flow.targets.find((t) => t.id === target && t.friend);
  let body;
  if (pal) {
    body = html`<p class="ask">${pal.name} is a friend now. If you hurt a friend, they stop being one.</p><div class="row row--center"><button type="button" class="btn btn--primary" onClick=${() => { setTarget(''); setChoosing(true); }}>Leave my friend alone</button><button type="button" class="btn" onClick=${() => setSure(true)}>Attack anyway</button></div>`;
  } else if (damageFor && !roll) {
    body = html`<${SumDice} dice=${damageFor.damage} crit=${damageFor.crit} busy=${busy} onRoll=${(total) => run('damage', { roll: damageFor.id, total })} />`;
  } else if (roll) {
    // The Game Master may tell them the result while this is open.
    const live = game.rolls.find((r) => r.id === roll.id) ?? roll, line = outcomeText(live), dying = roll.save && roll.kind === 'attack', piece = (game.map ?? game.maps?.[game.activeMap])?.tokens[roll.target?.tokenId], beaten = piece && !piece.heroId && R.out(piece), more = roll.kind === 'attack' && roll.outcome !== 'miss';
    const star = hero && game.heroes[hero.id]?.star && ['check', 'attack'].includes(roll.kind) && roll.dice.length > 0 && !roll.again && !['Initiative', 'Death save'].includes(roll.label) && (live.held || !['success', 'hit'].includes(live.outcome)) && game.rolls.findLast((r) => r.who.heroId === hero.id)?.id === roll.id;
    const key = flow.request?.key ?? flow.check ?? '', [kind, k] = key.split(':'), what = kind === 'skill' ? book.skills[k]?.name : `${R.ABILITIES[k] ?? ''}${kind === 'save' ? ' save' : ''}`;
    const where = roll.kind === 'damage' ? 'Now add the number that comes after the dice.' : roll.kind === 'attack' ? `Now add the “to hit” number of your ${roll.label}.` : key === 'initiative' ? 'Now add your Initiative. It is on your hero’s page.' : what.trim() ? `Now add your ${what}. The number is on your hero’s page.` : 'Now add your number.';
    body = html`<${Result} key=${roll.id} roll=${roll} where=${where} box=${`result--${(!live.held && live.outcome) || 'plain'}`} after=${html`
      <div class="row row--center">${more ? html`<button type="button" class="btn btn--primary" onClick=${() => { setDamageFor(roll); setRoll(null); }}>Roll damage</button>` : html`<button type="button" class="btn btn--primary" onClick=${(e) => e.target.closest('dialog').close()}>Done</button>`}</div>${star && html`<div class="star-box"><p><${Star} /> <strong>You have a star.</strong> Roll again? You must keep the new roll.</p><div class="row row--center"><button type="button" class="btn" disabled=${busy} onClick=${() => again()}>Use my star</button><label class="field field--inline"><span>Real die</span><input type="number" inputmode="numeric" name="star-die" autocomplete="off" min="1" max="20" value=${real} onInput=${(e) => setReal(e.target.value)} /></label>${real && html`<button type="button" class="btn" disabled=${busy} onClick=${() => again(Number(real))}>I rolled ${real}</button>`}</div></div>`}`}>
        ${dying ? null : html`<strong class="total">${roll.total}</strong><p>${sums(roll)}</p>`}
        ${line && html`<p class="outcome">${line}</p>`}${roll.extra?.map((x) => html`<p class="story" key=${x.name}><strong>${x.name}!</strong> ${x.why} Roll ${x.dice} more damage.</p>`)}${!live.held && live.text && html`<p class="story">${live.text}</p>`}
        ${roll.kind === 'damage' && html`<p class="outcome">${roll.type} damage${roll.target ? ` to ${roll.target.name}` : ''}${live.caught ? blastWords(live) : live.save && live.target ? `. ${R.dodged(live) ?? 'They can still dodge. The Game Master rolls for that.'}` : roll.applied?.length ? (beaten ? `. ${roll.target.name} is down!` : '. It is off their HP.') : ''}</p>`}</${Result}>`;
  } else {
    body = html`${explain && flow.request?.key === 'initiative' && html`<p class="ask">This roll is called initiative. It says who goes first in the fight, and the highest number starts.</p>`}${rule && html`<p class="rule">${rule}</p>`}${flow.request?.dc != null && html`<p class="ask">You need ${flow.request.dc} or more.</p>`}${flow.at && html`<p class="ask">${flow.caught.length ? `In it: ${flow.caught.join(', ')}.` : 'Nobody is in it.'}</p>`}${hero && atk && !flow.at && !flow.targets.length && html`<p class="ask">Nobody is here to hit, so this one is only for practice.</p>`}
      ${atk && !flow.at && flow.targets.length > 0 && target && !choosing && html`<div class="row row--between"><p>Aiming at <strong>${flow.targets.find((t) => t.id === target)?.name}</strong></p><button type="button" class="btn btn--quiet" onClick=${() => setChoosing(true)}>Somebody else</button></div>`}
      ${atk && !flow.at && flow.targets.length > 0 && (choosing || !target) && html`<label class="field" data-tip="Pick a target, and the app says if you hit."><span>Who are you aiming at?</span><select name="target" value=${target} onChange=${(e) => setTarget(e.target.value)}>
        <option value="">Nobody on the map</option>${flow.targets.map((t) => html`<option key=${t.id} value=${t.id}>${t.name}${t.friend ? ' (a friend)' : ''}</option>`)}</select></label>`}
      ${atk?.save ? html`<p class="ask">No d20 needed. They try to dodge it with a ${R.ABILITIES[atk.save]} save.</p><div class="row row--center"><button type="button" class="btn btn--primary" disabled=${busy} onClick=${() => attack(null)}>${flow.breath ? 'Do it' : 'Cast it'}</button></div>`
        : html`${!flow.request && html`<${Pills} label="How are you rolling?" options=${brief ? ADV_PLAIN : ADV} value=${adv} onPick=${setAdv} />${explain && html`<p class="muted" role="status">${why ? `${why} This is called ${adv}.` : 'Leave it like this, unless the Game Master says you get two dice.'}</p>`}`}
          ${flow.request && adv !== 'normal' && html`<p class="ask">${explain ? `${why} This is called ${adv}.` : `You have ${adv}.`}</p>`}
          <${D20Board} adv=${adv} busy=${busy} onRoll=${(dice) => (atk ? attack(dice) : flow.request ? run('answer', { request: flow.request.id, dice }) : run('check', { key: flow.check, adv, dice }))} />`}`;
  }
  return html`<${Dialog} title=${hero && !flow.request ? title : `${hero ? `${hero.name}: ` : ''}${title}`} onClose=${onClose}>${body}</${Dialog}>`;
}

export function DiceTray({ hero, secret }) {
  const [expr, setExpr] = useState('1d6'), [last, setLast] = useState(null), [hidden, setHidden] = useState(false);
  const roll = async (dice) => { const out = await act('dice', { hero: hero?.id, dice, secret: hidden }); if (out) setLast(out.roll); };
  return html`<section class="block"><h2>Dice</h2>
    <div class="tray">${[4, 6, 8, 10, 12, 20, 100].map((n) => html`<button type="button" class="die" key=${n} data-tip=${`Roll one die with ${n} sides.`} onClick=${() => roll(`1d${n}`)}>d${n}</button>`)}</div>
    <form class="row" onSubmit=${(e) => { e.preventDefault(); roll(expr); }}><label class="field" data-tip="2d6+3 means roll two six-sided dice, add them up, then add 3."><span>Or write your own</span><input name="dice" autocomplete="off" autocapitalize="off" maxlength="40" value=${expr} onInput=${(e) => setExpr(e.target.value)} /></label><button type="submit" class="btn">Roll</button></form>
    ${secret && html`<label class="check" data-tip="Only you see the result."><input type="checkbox" name="secret" checked=${hidden} onChange=${(e) => setHidden(e.target.checked)} /> Keep it secret from the kids</label>`}
    ${last && html`<${Rolled} key=${last.id} roll=${last}><strong class="total">${last.total}</strong><p>${last.label}: ${sums(last)}</p></${Rolled}>`}</section>`;
}

export const RollLine = ({ r, children }) => html`<li class=${`roll roll--${r.outcome ?? 'plain'}`}>
  <div class="roll-top"><${Face} who=${{ ...game.heroes[r.who.heroId], ...r.who }} size="face--s" /><div class="roll-words"><strong>${r.who.name}</strong> ${r.label}${r.kind === 'damage' ? ' damage' : ''}${r.target ? ` ${r.kind === 'heal' ? 'for' : 'on'} ${r.target.name}` : ''}
    <div class="muted">${r.kind === 'cast' ? (r.power ? 'Special move' : 'Cast a spell') : r.save && r.kind === 'attack' ? outcomeText(r) : `${sums(r)}${r.manual ? ' (real dice)' : ''}`}</div></div>
    ${r.total != null && html`<strong class="roll-total">${r.total}</strong>`}</div>
  ${r.outcome && html`<p class="roll-out">${r.outcome === 'success' ? 'Success' : r.outcome === 'fail' ? 'Fail' : r.crit ? 'Critical hit' : r.outcome === 'hit' ? 'Hit' : 'Miss'}${r.held ? ' (only you can see this yet)' : ''}${r.kind === 'check' && r.dc != null ? ` against ${r.dc}` : ''}${r.text ? `: ${r.text}` : ''}</p>`}${r.raged && html`<p class="muted">${r.raged} is raging, so it only hurt half as much.</p>`}${r.caught && r.kind !== 'attack' && html`<p class="muted">${r.kind === 'damage' ? `In it${blastWords(r)}` : `In it: ${r.caught.map((k) => (game.map ?? game.maps?.[r.map])?.tokens[k]).filter(Boolean).map((t) => game.heroes[t.heroId]?.name ?? t.name).join(', ') || 'nobody'}.`}</p>`}${r.spared && html`<p class="muted">The gentle start left ${r.spared} on 1 HP.</p>`}${children}</li>`;

/** A player asks to open a shut door. The Game Master answers. */
export const knockOn = async (h, cell) => { if (await act('knock', { hero: h.id, cell })) toast(`${h.name} asks to open the door.`); };

/** Death saves so far, as dots to fill. */
export const DeathSaves = ({ h }) => html`<dl class="saves">${[['good', 'Good'], ['bad', 'Bad']].map(([k, name]) => html`<div key=${k}><dt>${name}</dt><dd role="img" aria-label=${`${h.death?.[k] ?? 0} of 3`}>${[1, 2, 3].map((n) => html`<i class=${n <= (h.death?.[k] ?? 0) ? `is-${k}` : ''}></i>`)}</dd></div>`)}</dl>`;

// The same party every time, so nothing jumps about when the screen draws again.
const PAPER = Array.from({ length: 60 }, (_, i) => { const a = (i * 137.5 * Math.PI) / 180; return { x: Math.cos(a) * (12 + (i * 7) % 34), y: Math.sin(a) * (10 + (i * 11) % 26) - 14, turn: (i * 97) % 720, wait: (i % 5) * 40, colour: R.COLOURS[i % R.COLOURS.length], side: i % 2 }; });
// Each balloon has its own size, speed and swing, so they drift like a bunch that was let go. The first eight are spread across the screen, and the rest fill the gaps.
const BALLOONS = Array.from({ length: 14 }, (_, i) => ({ '--at': `${i < 8 ? 3 + i * 12.5 : 9 + (i - 8) * 15}%`, '--wait': `${(i * 670) % 2600}ms`, '--rise': `${5200 + ((i * 1370) % 3400)}ms`, '--size': 0.75 + ((i * 7) % 6) / 10, '--sway': `${(i % 2 ? -1 : 1) * (10 + ((i * 5) % 9))}deg`, '--swing': `${1500 + ((i * 430) % 1100)}ms`, '--balloon': `var(--hero-${R.COLOURS[i % R.COLOURS.length]})` }));
/** Paper and balloons, for the best moments. */
export const Party = () => html`<div class="party-air" aria-hidden="true">${[0, 1].map((side) => html`<div class=${`popper popper--${side}`} key=${side}>${PAPER.filter((p) => p.side === side).map((p, i) => html`<i key=${i} style=${{ '--x': `${p.x}vmin`, '--y': `${p.y}vmin`, '--turn': `${p.turn}deg`, '--wait': `${p.wait}ms`, background: `var(--hero-${p.colour})` }}></i>`)}</div>`)}
    ${BALLOONS.map((b, i) => html`<span class=${`balloon ${i > 7 ? 'balloon--more' : ''}`} key=${i} style=${b}><i class="keep-motion"></i></span>`)}</div>`;
/** Party poppers and balloons when a hero goes up a level. mine: only celebrate this hero. No mine means everyone, for the table. */
export function LevelUp({ game, mine }) {
  const before = useRef(null), [who, setWho] = useState([]), heroes = Object.values(game.heroes).filter((h) => !mine || h.id === mine), now = heroes.map((h) => `${h.id}:${h.level}`).join();
  useEffect(() => {
    const up = before.current ? heroes.filter((h) => before.current[h.id] && h.level > before.current[h.id]).map((h) => h.id) : [];
    before.current = Object.fromEntries(heroes.map((h) => [h.id, h.level]));
    if (up.length) setWho((was) => [...new Set([...was, ...up])]);
  }, [now]);
  const shown = who.map((id) => game.heroes[id]).filter(Boolean);
  if (!shown.length) return null;
  return html`<div class="party-time"><${Party} />
    <div class="party-card" role="status"><h2>${shown.length === 1 ? `${shown[0].name} is level ${shown[0].level}!` : 'Level up!'}</h2>${shown.length > 1 && html`<ul>${shown.map((h) => html`<li key=${h.id}>${h.name} is level ${h.level}</li>`)}</ul>`}<p>${mine ? 'You are stronger now. Look at your Hero page to see what is new.' : 'Well played, everyone.'}</p><button type="button" class="btn btn--primary" onClick=${() => setWho([])}>Hooray!</button></div></div>`;
}

let book;
export const loadSrd = async () => (book ??= await api('/srd.json'));
/** The rules, fetched again when the Game Master adds or takes off a book of spells. */
export function useSrd(first, now) {
  const [srd, setSrd] = useState(first);
  useEffect(() => { if (now && (srd.books ?? '') !== (now.books ?? '')) api('/srd.json').then((s) => { book = s; setSrd(s); }, () => {}); }, [now?.books]);
  return srd;
}
