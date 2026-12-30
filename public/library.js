// Magic items, and more books of monsters and treasure from Open5e.
import { html, useEffect, useState } from './vendor/preact-htm.js';
import { api, Dialog, post, Rules, Thing, toast } from './ui.js';
import { RARITY } from './rules.js';

let items = null, coming = null;
const waiting = new Set();
/** Every magic item, fetched once. Empty until it arrives. */
export function useMagic() {
  const [, look] = useState(0);
  useEffect(() => { const fn = () => look((n) => n + 1); waiting.add(fn); if (!items) loadMagic(); return () => waiting.delete(fn); }, []);
  return items ?? [];
}
export const loadMagic = () => (coming ??= api('/api/magic').then((list) => { items = list; for (const fn of waiting) fn(); }, () => {}).finally(() => { coming = null; }));

const kind = (i) => `${RARITY[i.rare]} ${i.kind.toLowerCase()}${i.bond ? '. You have to bond with it in a short rest first, and nobody can bond with more than three' : ''}.`;
/** What a magic item does, folded away under its name. Nothing for ordinary things. */
export function Magic({ name, brief }) {
  const i = useMagic().find((x) => x.name.toLowerCase() === name.toLowerCase());
  return i ? html`<details class="magic"><summary>Magic! What does it do?</summary><p class="muted">${kind(i)}</p><${Rules} text=${i.text} brief=${brief} /></details>` : null;
}

/** Finds a magic item to hide in a chest. */
export function MagicPicker({ onPick, verb = 'Put it in' }) {
  const all = useMagic(), [find, setFind] = useState(''), [rare, setRare] = useState('');
  const words = find.toLowerCase().trim(), fit = all.filter((i) => (rare === '' || i.rare === Number(rare)) && (i.name.toLowerCase().includes(words) || i.kind.toLowerCase() === words));
  return html`<details class="own"><summary>Magic items</summary><div class="stack">
    <div class="row"><label class="field"><span>Find one</span><input type="search" name="find-magic" autocomplete="off" value=${find} onInput=${(e) => setFind(e.target.value)} /></label>
      <label class="field"><span>How rare</span><select name="rarity" value=${rare} onChange=${(e) => setRare(e.target.value)}><option value="">Any</option>${RARITY.map((r, n) => html`<option key=${r} value=${n}>${r}</option>`)}</select></label></div>
    <p class="muted" role="status">${!all.length ? 'Loading' : fit.length ? `${fit.length} to choose from${fit.length > 20 ? '. Type a name to narrow it down' : ''}.` : 'Nothing has that name.'}</p>
    <ul class="gear">${fit.slice(0, 20).map((i) => html`<li key=${i.name + i.kind}><${Thing} name=${i.name} /><div><span>${i.name}</span><details class="magic"><summary>${kind(i).split('.')[0]}</summary><${Rules} text=${i.text} brief /></details></div><button type="button" class="btn" aria-label=${`${verb}: ${i.name}`} onClick=${() => onPick(i)}>${verb}</button></li>`)}</ul></div></details>`;
}

/** Whole books of monsters and items that anyone may use. They are fetched to this computer only when asked for. */
export function Books({ onClose, onChange }) {
  const [list, setList] = useState(null), [busy, setBusy] = useState(null);
  useEffect(() => { api('/api/books').then(setList, (e) => toast(e.message)); }, []);
  const change = async (b) => {
    setBusy(b.key);
    try { setList(b.have ? await api(`/api/books/${b.key}`, { method: 'DELETE' }) : await post(`/api/books/${b.key}`, {})); toast(b.have ? `${b.name} is off the shelf.` : `${b.name} is ready to use.`); onChange(); loadMagic(); } catch (e) { toast(e.message); }
    setBusy(null);
  };
  return html`<${Dialog} title="More from Open5e" onClose=${onClose}><div class="stack">
    <p>DoR comes with every monster and magic item in the free 2024 rules. <a href="https://open5e.com" target="_blank" rel="noreferrer">Open5e</a> is a free library with more books. Add one, and its monsters join the Monsters tab. Its magic items join the list for chests, and players can choose its spells, or make a hero from it.</p>
    ${!list ? html`<p role="status">Looking at the shelf</p>` : html`<ul class="party">${list.map((b) => html`<li key=${b.key}><div><strong>${b.name}</strong><p>${b.species ? `${b.species} species and ${b.backgrounds} backgrounds` : b.spells ? `${b.spells} spells` : b.monsters ? `${b.monsters} monsters` : `${b.items.toLocaleString('en-GB')} magic items`}, by ${b.by}</p><p class="muted">${b.notice} <a href=${b.link ?? '/licences/OGL-1.0a.txt'} target="_blank" rel="noreferrer">${b.link ? 'See the book' : b.licence}</a>${b.link ? `. ${b.licence}` : ''}</p></div><button type="button" class="btn" disabled=${!!busy} aria-label=${`${b.have ? 'Take off' : 'Add'} ${b.name}`} onClick=${() => change(b)}>${busy === b.key ? (b.have ? 'Removing' : 'Fetching') : b.have ? 'Take off' : 'Add'}</button></li>`)}</ul>`}
    <p class="muted">Adding a book needs the internet and takes up to a minute. After that it works without. These monsters have drawn faces, and they were written for the 2014 rules, so they can hit a little harder or softer than you expect. The new spells borrow their pictures from others that look alike. Taking a book off leaves the pieces already on your maps. It hides that book’s spells, and they come back if you add it again. A book has to stay while one of your heroes comes from it.</p><p class="muted">In the 2024 rules, a background raises your ability scores and gives you a feat. Tome of Heroes is older, so DoR picked those for its backgrounds. Its other powers are words on the hero sheet: you and the player remember them, as you would at a table without screens.</p><p class="muted">DoR is not affiliated with these publishers, and they have not approved it. The words and numbers of the Open Game License books are Open Game Content.</p></div></${Dialog}>`;
}
