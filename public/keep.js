// Keeping things safe: heroes in a file of their own, and backups of the whole game.
import { html, useEffect, useState } from './vendor/preact-htm.js';
import { act, api, Confirm, Dialog, post, toast, uploadPicture } from './ui.js';

const slug = (name) => name.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'dor';
/** Hands a file to the browser to keep. */
export function saveFile(name, data) {
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })), download: `${slug(name)}.json` });
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}
/** Saves one hero, with their own picture inside the file. What happened in the last fight stays behind. */
export async function saveHero(h) {
  const { id, stock, portrait, hp, tempHp, slotsUsed, conditions, used, death, raging, mark, rise, best, ...hero } = h, file = { format: 'dor-hero', hero };
  try {
    if (portrait) {
      const res = await fetch(`/uploads/${portrait}`);
      if (!res.ok) throw new Error();
      const blob = await res.blob();
      file.picture = await new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = no; r.readAsDataURL(blob); });
    }
  } catch { toast('The picture could not be saved. The rest of the hero is in the file.'); }
  saveFile(`${h.name} level ${h.level}`, file);
}
const readFile = async (e) => { const f = e.target.files[0]; e.target.value = ''; return f ? JSON.parse(await f.text()) : null; };

/** Adds a hero from a file. onDone gets their id. */
export function BringHero({ onDone }) {
  const [busy, setBusy] = useState(false);
  const bring = async (e) => {
    let f;
    try { f = await readFile(e); } catch { return toast('That is not a DoR hero file.'); }
    if (!f) return;
    setBusy(true);
    let portrait = null;
    const [, type, data] = /^data:(image\/(?:png|jpeg|webp));base64,(.+)$/.exec(f.picture ?? '') ?? [];
    if (data) try { portrait = (await uploadPicture(new Blob([Uint8Array.from(atob(data), (c) => c.charCodeAt(0))], { type }), 512, true))?.name ?? null; } catch { toast('The picture in that file is damaged. The hero can still play.'); }
    const out = await act('bringHero', { file: { format: f.format, hero: f.hero }, portrait });
    setBusy(false);
    if (out) { toast(`${f.hero.name} is here, rested and ready.`); onDone?.(out.hero); }
  };
  return html`<label class=${`btn file ${busy ? 'is-busy' : ''}`} data-tip="A hero somebody saved as a file, from this game or another one.">${busy ? 'Opening' : 'Bring a saved hero'}<input type="file" name="hero-file" accept=".json,application/json" disabled=${busy} onChange=${bring} /></label>`;
}

const WHY = { auto: 'Saved by itself', mine: 'Saved by you', before: 'Saved before you went back' };
const when = (at) => new Date(at).toLocaleString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

/** Saved copies of the whole game, and the way back to one. */
export function Backups({ onClose, onBack }) {
  const [list, setList] = useState(null), [busy, setBusy] = useState(false), [to, setTo] = useState(null);
  const run = async (job, said) => {
    setBusy(true);
    try { setList(await job()); if (said) toast(said); return true; } catch (e) { toast(e.message); return false; } finally { setBusy(false); }
  };
  useEffect(() => { run(() => api('/api/backups')); }, []);
  const back = async () => { if (await run(() => (to.data ? api('/api/backups', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify(to.data) }) : post('/api/backups/restore', { file: to.file })), 'You are back. The game you left is at the top of the list.')) onBack(); };
  const open = async (e) => {
    try { const data = await readFile(e); if (data) setTo({ data, title: data.name ?? 'this file' }); } catch { toast('That is not a DoR backup.'); }
  };
  return html`<${Dialog} title="Backups" wide onClose=${onClose}><div class="stack">
    <p>DoR saves a copy of the whole game every hour while you play: heroes, maps, notes and every campaign. It keeps the newest 20, and all the ones you make yourself.</p>
    <div class="row"><button type="button" class="btn btn--primary" disabled=${busy} onClick=${() => run(() => post('/api/backups', {}), 'Backed up.')}>Back up now</button>
      <label class="btn file" data-tip="A backup you downloaded, from this computer or another one.">Open a backup file<input type="file" name="backup" accept=".json,application/json" disabled=${busy} onChange=${open} /></label></div>
    ${!list ? html`<p role="status">${busy ? 'Looking for backups' : 'The backups could not be read.'}</p>` : !list.length ? html`<p class="muted">No backups yet. The first one is made when you change something.</p>` : html`<ul class="party backups">${list.map((b) => html`<li key=${b.file}><div><strong>${when(b.at)}</strong><p>${b.name}, ${b.maps === 1 ? '1 map' : `${b.maps} maps`}, ${b.heroes.length ? `with ${b.heroes.join(', ')}` : 'no heroes yet'}</p><p class="muted">${WHY[b.kind]}</p></div>
      <div class="row"><a class="btn btn--quiet" href=${`/api/backups/${b.file}`} download=${b.file} aria-label=${`Download the backup from ${when(b.at)}`} data-tip="Keep it somewhere else, such as a USB stick. Your heroes’ pictures are inside.">Download</a><button type="button" class="btn" disabled=${busy} aria-label=${`Go back to ${when(b.at)}`} onClick=${() => setTo({ file: b.file, title: when(b.at) })}>Go back to this</button></div></li>`)}</ul>`}
    <p class="muted">Your PIN is never in a backup. Adventures you made and pictures you swapped are in the data folder, so copy that folder to keep everything.</p>
    ${to && html`<${Confirm} title=${`Go back to ${to.title}?`} text="Every screen changes to that game. The game you are playing now is backed up first, so you can come back to it." action="Go back" onClose=${() => setTo(null)} onYes=${back} />`}</div></${Dialog}>`;
}
