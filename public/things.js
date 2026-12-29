// Things on a map with treasure inside, and letters to hand to the players.
import { html, useState } from './vendor/preact-htm.js';
import { act, Dialog, NumberField, PropFace, Thing, toast, uploadPicture } from './ui.js';
import { Aloud } from './aloud.js';
import { Magic, MagicPicker, useMagic } from './library.js';
import * as R from './rules.js';
import { propNames, WORLDS } from './worlds.js';

export const nameOfProp = (p, world) => propNames(R.PROPS, world)[p.kind];
const list = (names) => (names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`);
/** What is inside, in words: "20 gold, a key and 2 torches". */
export const inside = ({ gold, items }) => list([...(gold ? [`${gold} gold`] : []), ...items.map((g) => (g.qty > 1 ? `${g.name} (${g.qty})` : g.name))]);

/** The Things tab: press one to put it in the middle of the view. */
export function Things({ game, map, centre, teach, onPick }) {
  const [hidden, setHidden] = useState(false), names = propNames(R.PROPS, game.world);
  if (!map) return html`<p class="muted">Make a map first, then put things on it.</p>`;
  const here = Object.values(map.props ?? {}), add = async (kind) => { const out = await act('addProp', { map: map.id, kind, hidden, ...centre.current() }); if (out) onPick(out.prop); };
  return html`<div class="stack" data-tour="things"><h2>Things for the map</h2><p>Press one to put it on the map. Then drag it into place, and fill it with treasure.</p>
    ${teach && html`<p class="lesson"><strong>Why bother?</strong> A room with things in it gives the players ideas. They hide behind the barrel, push the shelf over or look under the bed. Say yes when you can.</p>`}
    <label class="check" data-tip="Only you see it until you press Show to kids. Good for a secret stash."><input type="checkbox" name="prop-hidden" checked=${hidden} onChange=${(e) => setHidden(e.target.checked)} /> Hidden from the kids</label>
    <div class="props">${Object.entries(names).map(([k, n]) => html`<button type="button" class="btn prop-pick" key=${k} onClick=${() => add(k)}><${PropFace} kind=${k} name=${n} />${n}</button>`)}</div>
    ${here.length > 0 && html`<h2>On this map</h2><ul class="waiting">${here.map((p) => html`<li key=${p.id}><button type="button" class="linky" onClick=${() => onPick(p.id)}>${names[p.kind]}</button><span class="muted">${p.hidden ? 'Hidden. ' : ''}${inside(p) || (p.open ? 'Empty now' : 'Nothing inside')}</span></li>`)}</ul>`}</div>`;
}

/** The box about one thing, for the Dungeon Master. */
export function PickedThing({ prop: p, map, game, teach, onClose }) {
  const magic = useMagic(), [item, setItem] = useState(''), name = nameOfProp(p, game.world), set = (patch) => act('updateProp', { prop: p.id, ...patch });
  const party = Object.values(map.tokens).filter((t) => t.heroId).map((t) => game.heroes[t.heroId]), heroes = party.length ? party : Object.values(game.heroes);
  const level = Math.max(1, ...heroes.map((h) => h.level));
  // Now and then a chest holds real magic. Worlds without swords and spells keep their own odd things.
  const fill = () => { const t = R.treasure({ level, heroes: heroes.length || 4, ...WORLDS[game.world] }), i = !WORLDS[game.world].plain && Math.random() < 0.35 && R.magicFor(level, magic); set(i ? { ...t, items: [...t.items, { name: i.name, qty: 1 }] } : t); };
  const add = async (e) => { e.preventDefault(); if (!item.trim()) return toast('Type what is inside.'); if (await set({ items: [...p.items, { name: item, qty: 1 }] })) setItem(''); };
  return html`<section class="picked" aria-label=${`Selected: ${name}`}><div class="row row--between"><h2>${name}</h2><button type="button" class="btn btn--quiet" onClick=${onClose}>Close</button></div>
    <p>${p.open ? `Open. ${inside(p) ? 'Everyone can see what is inside.' : 'It is empty.'}` : 'Shut. Only you can see what is inside.'}</p>
    ${teach && html`<p class="lesson"><strong>How much treasure?</strong> A handful of gold for each hero, and one odd thing nobody can explain. The odd thing is the part they remember. Give a healing potion when a hard fight is coming.</p>`}
    <div class="row"><${NumberField} label="Gold inside" max=${99999} value=${p.gold} onSave=${(gold) => set({ gold })} /><button type="button" class="btn" data-tip="Gold for each hero, something to wonder about, and now and then a magic item. It replaces what is inside." onClick=${fill}>Fill it for me</button></div>
    ${p.items.length > 0 && html`<ul class="gear">${p.items.map((g) => html`<li key=${g.name}><${Thing} name=${g.name} /><div><span>${g.name}${g.qty > 1 ? ` (${g.qty})` : ''}</span><${Magic} name=${g.name} /></div><button type="button" class="btn btn--quiet" aria-label=${`Take ${g.name} out`} onClick=${() => set({ items: p.items.filter((x) => x !== g) })}>Take out</button></li>`)}</ul>`}
    <form class="row" onSubmit=${add}><label class="field"><span>Put something in</span><input name="loot" autocomplete="off" maxlength="60" value=${item} onInput=${(e) => setItem(e.target.value)} /></label><button type="submit" class="btn">Add it</button></form>
    <${MagicPicker} onPick=${async (i) => { if (await set({ items: [...p.items, { name: i.name, qty: 1 }] })) toast(`${i.name} is inside.`); }} />
    <div class="row">${p.open ? html`${p.gold > 0 && html`<button type="button" class="btn" data-tip="Splits it between the heroes on this map." onClick=${() => act('shareGold', { prop: p.id })}>Share the gold</button>`}<button type="button" class="btn" onClick=${() => set({ open: false })}>Shut it</button>` : html`<button type="button" class="btn" data-tip="Players can also open it themselves, by pressing it when they stand next to it." onClick=${() => act('openProp', { prop: p.id })}>Open it</button>`}
      <button type="button" class="btn" data-tip=${p.hidden ? 'The players see it from now on.' : 'Takes it off the players’ screens. You still see it.'} onClick=${() => set({ hidden: !p.hidden })}>${p.hidden ? 'Show to kids' : 'Hide from kids'}</button><button type="button" class="btn" onClick=${() => { act('removeProp', { prop: p.id }); onClose(); }}>Take off map</button></div></section>`;
}

/** The box a player gets when they press a thing. hero is who is looking. */
export function OpenThing({ prop: p, game, hero, me, onClose }) {
  const name = nameOfProp(p, game.world), near = me && R.inReach(game.map, me, p), gone = !p.gold && !p.items?.length;
  return html`<${Dialog} title=${name} onClose=${onClose}><div class="stack"><div class="row row--center"><${PropFace} kind=${p.kind} open=${p.open} name=${name} big /></div>
    ${!p.open ? html`<p class="ask">${near ? 'What could be inside?' : `Walk ${hero.name} next to it to look inside.`}</p>${near && html`<div class="row row--center"><button type="button" class="btn btn--primary" onClick=${() => act('openProp', { hero: hero.id, prop: p.id })}>Look inside</button></div>`}`
      : gone ? html`<p class="ask" role="status">There is nothing left inside.</p>`
      : html`<p class="ask" role="status">You found treasure! Talk about who gets what.</p><ul class="gear">${p.gold > 0 && html`<li><${Thing} id="gold-coins" /><span>${p.gold} gold</span><button type="button" class="btn" onClick=${() => act('shareGold', { hero: hero.id, prop: p.id })}>Share it out</button></li>`}
        ${p.items.map((g) => html`<li key=${g.name}><${Thing} name=${g.name} /><div><span>${g.name}${g.qty > 1 ? ` (${g.qty})` : ''}</span><${Magic} name=${g.name} brief /></div><button type="button" class="btn" aria-label=${`${hero.name} takes ${g.name}`} onClick=${async () => { if (await act('takeLoot', { hero: hero.id, prop: p.id, item: g.name })) toast(`${g.name} is in ${hero.name}'s bag.`); }}>${hero.name} takes it</button></li>`)}</ul>`}</div></${Dialog}>`;
}

const Page = ({ letter: l }) => html`<div class="letter">${l.image && html`<img src=${`/uploads/${l.image}`} alt=${l.text ? '' : l.title} />`}${l.text && html`<p>${l.text}</p>`}</div>`;
export const forHero = (letters, id) => (letters ?? []).filter((l) => !l.heroIds || l.heroIds.includes(id));

/** Opens the newest letter a player has not read yet. What has been read is remembered on this tablet. */
export function NewLetter({ letters, busy }) {
  const [read, setRead] = useState(() => JSON.parse(localStorage.getItem('dor.letters') ?? '[]')), l = letters.find((x) => !read.includes(x.id));
  if (!l || busy) return null;
  const done = () => { const next = [...read, l.id].slice(-200); localStorage.setItem('dor.letters', JSON.stringify(next)); setRead(next); };
  return html`<${Dialog} key=${l.id} title=${l.title} onClose=${done}><${Page} letter=${l} />${l.heroIds && html`<p class="muted">Only you got this. Tell the others, or keep it secret.</p>`}<div class="row row--end"><button type="button" class="btn btn--primary" onClick=${(e) => e.target.closest('dialog').close()}>I have read it</button></div></${Dialog}>`;
}
export const Letters = ({ letters }) => letters.length > 0 && html`<section class="block"><h2>Letters and pictures</h2><div class="more">${letters.slice().reverse().map((l) => html`<details key=${l.id} data-read><summary>${l.title}</summary><${Aloud} /><${Page} letter=${l} /></details>`)}</div></section>`;

/** Writing one, for the Dungeon Master. */
export function LetterMaker({ game, teach, onClose }) {
  const heroes = Object.values(game.heroes), [who, setWho] = useState(null), [title, setTitle] = useState(''), [text, setText] = useState(''), [photo, setPhoto] = useState(null), [busy, setBusy] = useState(false);
  const send = async (e) => {
    e.preventDefault();
    const d = e.target.closest('dialog');
    setBusy(true);
    const pic = photo && await uploadPicture(photo, 1600), ok = (!photo || pic) && await act('sendLetter', { title, text, image: pic?.name ?? null, heroIds: who });
    setBusy(false);
    if (ok) { toast('It is on their screens.'); d.close(); }
  };
  return html`<${Dialog} title="Send a letter or picture" wide onClose=${onClose}><form class="stack" onSubmit=${send}>
    ${teach && html`<p class="lesson"><strong>Why send one?</strong> Something to hold makes the story feel real. Send it to one player only, and they have to choose what to tell the others. You can also write it on real paper, and scrunch it up.</p>`}
    <fieldset class="pills"><legend>Who gets it?</legend><button type="button" class="pill" aria-pressed=${!who} onClick=${() => setWho(null)}>Everyone</button>${heroes.map((h) => html`<button type="button" class="pill" key=${h.id} aria-pressed=${!!who?.includes(h.id)} onClick=${() => { const next = who?.includes(h.id) ? who.filter((x) => x !== h.id) : [...(who ?? []), h.id]; setWho(next.length ? next : null); }}>${h.name}</button>`)}</fieldset>
    <label class="field"><span>What is it?</span><input name="letter-title" autocomplete="off" maxlength="80" placeholder="A note under the door" value=${title} onInput=${(e) => setTitle(e.target.value)} /></label>
    <label class="field"><span>What does it say?</span><textarea name="letter-text" rows="6" maxlength="2000" value=${text} onInput=${(e) => setText(e.target.value)}></textarea></label>
    <label class="field"><span>Picture, if you like</span><input type="file" name="letter-picture" accept="image/png,image/jpeg,image/webp" onChange=${(e) => setPhoto(e.target.files[0] ?? null)} /></label>
    <div class="row row--end"><button type="submit" class="btn btn--primary" disabled=${busy}>${busy ? 'Sending' : 'Send to their screens'}</button></div></form></${Dialog}>`;
}
export const SentLetters = ({ game, write }) => html`<section class="block"><h2>Letters and pictures</h2><button type="button" class="btn" data-tip="A clue, a note or a picture that opens on the players’ screens." onClick=${write}>Send a letter or picture</button>
  ${(game.letters ?? []).length > 0 && html`<ul class="waiting">${game.letters.slice().reverse().map((l) => html`<li key=${l.id}><span>${l.title}<span class="skill-help">${l.heroIds ? list(l.heroIds.map((h) => game.heroes[h]?.name).filter(Boolean)) : 'Everyone'}</span></span><button type="button" class="btn btn--quiet" aria-label=${`Take back ${l.title}`} onClick=${() => act('deleteLetter', { letter: l.id })}>Take back</button></li>`)}</ul>`}</section>`;
