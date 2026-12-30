// Bringing in adventures and maps other people made: look at what is inside first, then add it.
import { html, useState } from './vendor/preact-htm.js';
import { act, Dialog, toast, uploadPicture } from './ui.js';
import { CannotRead, convert, finder } from './convert.js';

const FROM = [
  ['https://watabou.github.io/dungeon.html', 'One Page Dungeon', 'A new small dungeon each time, with a story. Right-click it, then Export as, then JSON.'],
  ['https://donjon.bin.sh/5e/dungeon/', 'donjon', 'Bigger dungeons with monsters, traps and treasure in every room. Pick a small or medium one, then download the JSON.'],
];
const count = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const about = (s) => [`${s.map[0].length} by ${s.map.length} squares`, s.monsters?.length && count(s.monsters.length, 'monster'), s.props?.length && count(s.props.length, 'thing'), s.spots?.some((p) => p.what === 'trap') && count(s.spots.filter((p) => p.what === 'trap').length, 'trap'), s.rolls?.length && count(s.rolls.length, 'roll')].filter(Boolean).join(', ');
const blob = ({ data, type }) => new Blob([Uint8Array.from(atob(data), (c) => c.charCodeAt(0))], { type });

export function Bring({ game, book, onClose, onMade }) {
  const [found, setFound] = useState(null), [words, setWords] = useState(''), [busy, setBusy] = useState(false), [skip, setSkip] = useState([]);
  const look = (list) => {
    const find = finder(book), out = [];
    for (const [name, text] of list) try { out.push(convert(text, name, find)); } catch (e) { if (!(e instanceof CannotRead)) console.error(e); toast(e instanceof CannotRead ? e.message : `DoR could not read ${name}.`); }
    if (out.length) { setSkip([]); setFound(out); }
  };
  const fromFiles = async (e) => {
    const files = [...e.target.files];
    e.target.value = '';
    if (files.length) look(await Promise.all(files.sort((a, b) => a.name.localeCompare(b.name, 'en', { numeric: true })).map(async (f) => [f.name, await f.text()])));
  };
  const all = (found ?? []).flatMap((f) => f.scenes.map((s) => ({ s, picture: f.picture }))), chosen = all.filter((_, i) => !skip.includes(i)), left = (found ?? []).flatMap((f) => f.left);
  const add = async (e) => {
    const d = e.target.closest('dialog');
    if (chosen.length > 20) return toast('Bring in 20 maps or fewer at a time.');
    setBusy(true);
    const scenes = [];
    for (const { s, picture } of chosen) {
      const pic = picture && await uploadPicture(blob(picture), 4096);
      if (picture && !pic) { setBusy(false); return; }
      scenes.push(pic ? { ...s, image: pic.name } : s);
    }
    const out = await act('importAdventure', { adventure: { format: 'dor-adventure', v: 1, world: found.find((f) => f.world)?.world ?? game.world, name: found[0].name, scenes } });
    setBusy(false);
    if (out) { toast(`${count(scenes.length, 'map')} added. Only you can see ${scenes.length === 1 ? 'it' : 'them'} so far.`); onMade(out.map); d.close(); }
  };
  if (found) return html`<${Dialog} key="found" title="Here is what is inside" wide onClose=${onClose}><div class="stack">
    <p>Untick anything you do not want. The maps are played in this order.</p>
    <ul class="party">${all.map(({ s, picture }, i) => html`<li key=${i}><label class="check"><input type="checkbox" name=${`scene-${i}`} checked=${!skip.includes(i)} onChange=${(e) => setSkip(e.target.checked ? skip.filter((x) => x !== i) : [...skip, i])} /> <span><strong>${s.name}</strong><br /><span class="muted">${about(s)}${picture ? `, with its picture${s.walls ? ' and walls' : ''}` : ''}</span></span></label></li>`)}</ul>
    ${left.length > 0 && html`<p class="note">Not brought in: ${left.join(', ')}.</p>`}
    <p class="lesson"><strong>Before you play it</strong> Read the notes for the first map, and nothing else. Then give it a goal with Change the story. Other people’s adventures are often written for grown-ups, so check the monsters and the words suit your table.</p>
    <div class="row row--end"><button type="button" class="btn" onClick=${() => setFound(null)}>Pick something else</button><button type="button" class="btn btn--primary" disabled=${busy || !chosen.length} onClick=${add}>${busy ? 'Adding' : `Add ${count(chosen.length, 'map')}`}</button></div></div></${Dialog}>`;
  return html`<${Dialog} key="pick" title="Bring one in" wide onClose=${onClose}><div class="stack">
    <h2>A map from a free map maker</h2><p>Make a dungeon on one of these websites, save it as JSON, then choose the file here.</p>
    <ul class="more">${FROM.map(([to, name, how]) => html`<li key=${name}><p><a href=${to} target="_blank" rel="noreferrer"><strong>${name}</strong></a>. ${how}</p></li>`)}</ul>
    <p>Maps from Dungeondraft and other map makers work too, saved as Universal VTT. So do adventures that somebody made in DoR.</p>
    <label class=${`btn btn--primary file ${busy ? 'is-busy' : ''}`}>Choose files<input type="file" name="bring" multiple accept=".json,.dd2vtt,.uvtt,.df2vtt,.md,.txt,application/json,text/plain" onChange=${fromFiles} /></label><p class="muted">Choose several at once to make a campaign. They are linked in the order of their names.</p>
    <h2>A story in words</h2><p>Paste an adventure from a web page or a document. Each chapter gets a plain room, with its words in your notes. DoR looks for monsters, rolls and gold, and hides them on the map for you to bring out.</p>
    <label class="field"><span>The words</span><textarea name="words" rows="8" value=${words} placeholder="# Chapter 1: The Kitchen" onInput=${(e) => setWords(e.target.value)}></textarea></label>
    <div class="row row--end"><button type="button" class="btn" disabled=${words.trim().length < 20} onClick=${() => look([['Our story', words]])}>See what is inside</button></div>
    <p class="muted">Use things you made, or that you are allowed to use. Everything stays on this computer.</p></div></${Dialog}>`;
}
