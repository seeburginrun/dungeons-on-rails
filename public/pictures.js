// The family's own pictures: swap any picture that comes with DoR, or put the first one back.
import { html, useEffect, useState } from './vendor/preact-htm.js';
import { api, Dialog, Pills, toast, uploadPicture } from './ui.js';
import { dressMonsters, WORLDS } from './worlds.js';

const KINDS = [['monsters', 'Monsters'], ['heroes', 'Heroes'], ['items', 'Items'], ['spells', 'Spells'], ['ground', 'Ground'], ['props', 'Things on the map'], ['decor', 'Decorations'], ['pieces', 'Pixel art for the map']], MOST = 60;
const words = (key) => { const t = key.replaceAll('-', ' '); return t[0].toUpperCase() + t.slice(1); };

export function Pictures({ world, book, onChange, onClose }) {
  const [all, setAll] = useState(null), [kind, setKind] = useState('monsters'), [find, setFind] = useState(''), [mine, setMine] = useState(false), [busy, setBusy] = useState(null);
  useEffect(() => { api('/api/pictures').then(setAll, (e) => toast(e.message)); }, []);
  const names = dressMonsters(book, world), nameOf = (p) => (['monsters', 'pieces'].includes(kind) && names?.[p.name]?.name) || words(p.name);
  // This world's pictures, and the fantasy ones it borrows.
  const here = (all?.[kind] ?? []).filter((p, _, list) => p.world === world || kind === 'spells' || (kind !== 'ground' && p.world === 'fantasy' && !WORLDS[world].plain && !list.some((x) => x.world === world && x.name === p.name)));
  const fit = here.filter((p) => (!mine || p.own) && nameOf(p).toLowerCase().includes(find.trim().toLowerCase())).sort((a, b) => nameOf(a).localeCompare(nameOf(b)));
  const change = async (p, file) => {
    setBusy(p.key);
    const to = `/api/pictures/${kind}/${p.key}`;
    // Things on the map keep their see-through background.
    const said = file ? (await uploadPicture(file, 512, true, to, ['props', 'decor', 'pieces'].includes(kind) ? 'image/png' : 'image/jpeg'))?.said : await api(to, { method: 'DELETE' }).catch((e) => { toast(e.message); });
    setBusy(null);
    if (!said) return;
    setAll(said);
    onChange();
  };
  return html`<${Dialog} title="Pictures" wide onClose=${onClose}><div class="stack">
    <p>Swap any picture for one of your own: a drawing, a photo or something you made. Everyone at the table sees it. Your pictures stay on this computer.</p>
    <${Pills} label="Which pictures?" options=${KINDS} value=${kind} onPick=${setKind} />
    <div class="row"><label class="field"><span>Find one</span><input type="search" name="find-picture" autocomplete="off" value=${find} onInput=${(e) => setFind(e.target.value)} /></label>
      <label class="check"><input type="checkbox" name="only-mine" checked=${mine} onChange=${(e) => setMine(e.target.checked)} /> Only my own</label></div>
    <p class="muted" role="status">${!all ? 'Loading' : !fit.length ? (mine && !find ? 'You have not changed any of these yet.' : 'Nothing has that name.') : fit.length > MOST ? `Showing ${MOST} of ${fit.length}. Type a name to find the others.` : `${fit.length} ${fit.length === 1 ? 'picture' : 'pictures'}`}</p>
    <ul class="pictures">${fit.slice(0, MOST).map((p) => html`<li key=${p.key}><img src=${`/uploads/${p.url}`} alt="" width="96" height="96" loading="lazy" /><strong>${nameOf(p)}</strong>
      <label class=${`btn file ${busy === p.key ? 'is-busy' : ''}`}>${busy === p.key ? 'Sending' : 'Change'}<input type="file" name="picture" accept="image/*" aria-label=${`Change ${nameOf(p)}`} disabled=${!!busy} onChange=${(e) => { const f = e.target.files[0]; e.target.value = ''; if (f) change(p, f); }} /></label>
      ${p.own && p.shipped && html`<button type="button" class="btn btn--quiet" aria-label=${`Put the first picture of ${nameOf(p)} back`} data-tip="Your picture is deleted, and the one that came with DoR returns." disabled=${!!busy} onClick=${() => change(p)}>Put back</button>`}</li>`)}</ul></div></${Dialog}>`;
}
