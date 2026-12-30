// Making your own: the story of a map, adventure files, and separate campaigns.
import { html, useEffect, useState } from './vendor/preact-htm.js';
import { saveFile } from './keep.js';
import { act, api, Confirm, Dialog, NumberField, Pills, post, toast } from './ui.js';
import * as R from './rules.js';
import { toAdventure, WORLDS } from './worlds.js';

export const worldPills = () => Object.entries(WORLDS).map(([k, w]) => [k, w.name, w.about]);

/** Who does the talking: the built-in players, or a model on this network through Ollama. */
export function Brain({ game, title = 'AI players', off = 'Off uses the built-in players.', none = 'Built-in players' }) {
  const [found, setFound] = useState(null), [url, setUrl] = useState(''), look = () => api('/api/ai').then((f) => { setFound(f); setUrl(f.url); }, (e) => toast(e.message));
  const model = game.ai?.model ?? '', names = found?.models ?? [];
  // There is a form in here, so it must not sit inside another form.
  return html`<details onToggle=${(e) => e.target.open && look()}><summary>${title}: ${model || 'off'}</summary><div class="stack"><p class="muted">${off} With Ollama, a free AI on your own computer does it. Nothing leaves your home network.</p>
    ${found && html`<label class="field"><span>Which AI?</span><select name="ai-model" value=${model} onChange=${(e) => act('ai', { url: found.url, model: e.target.value || null })}><option value="">${none}</option>${[...new Set([...names, ...(model ? [model] : [])])].map((n) => html`<option key=${n} value=${n}>${n}</option>`)}</select></label>
      ${(found.error || !names.length) && html`<p role="status">${found.error ?? 'Ollama is running, but it has no models yet.'}</p>`}
      <form class="row" onSubmit=${async (e) => { e.preventDefault(); if (await act('ai', { url, model: null })) look(); }}><label class="field"><span>Ollama address</span><input name="ai-url" autocomplete="off" autocapitalize="off" maxlength="200" value=${url} onInput=${(e) => setUrl(e.target.value)} /></label><button type="submit" class="btn">Look again</button></form>`}</div></details>`;
}

const BLANK = { label: '', key: 'skill:perception', dc: 13, success: '', fail: '' };
/** The story of one map. Nothing is saved until Save is pressed. */
export function SceneEditor({ game, map, srd, centre, teach, onSaved, onClose }) {
  const old = map.scene ?? {}, [s, setS] = useState({ mood: old.mood ?? null, goal: old.goal ?? '', read: old.read ?? '', out: old.out ?? '', teaser: old.teaser ?? '', notes: old.notes ?? '', ideas: (old.ideas ?? []).join('\n'), rolls: old.rolls ?? [], letters: old.letters ?? [], ...(old.paper && { paper: old.paper }) });
  const [next, setNext] = useState(map.next && game.maps[map.next] ? map.next : ''), [start, setStart] = useState(map.start ?? null), [exit, setExit] = useState(map.exit ?? null), [idea, setIdea] = useState(''), [busy, setBusy] = useState(false);
  const set = (patch) => setS((now) => ({ ...now, ...patch })), roll = (i, patch) => set({ rolls: s.rolls.map((q, n) => (n === i ? { ...q, ...patch } : q)) });
  const letter = (i, patch) => set({ letters: s.letters.map((l, n) => (n === i ? { ...l, ...patch } : l)) });
  const [first] = useState(s), others = Object.values(game.maps).filter((m) => m.id !== map.id), tip = (words) => teach && html`<p class="lesson">${words}</p>`;
  const middle = () => { const c = centre.current(); return { x: Math.min(map.cols - 1, Math.max(0, c.x)), y: Math.min(map.rows - 1, Math.max(0, c.y)) }; };
  const save = async (e) => {
    e.preventDefault();
    const d = e.target.closest('dialog'), ok = await act('updateScene', { map: map.id, next: next || null, ...(start && { start }), ...(exit && { exit }), scene: { ...s, ideas: s.ideas.split('\n').map((x) => x.trim()).filter(Boolean) } });
    if (ok) { onSaved(old.read ? JSON.stringify(s) !== JSON.stringify(first) && 'change' : s.read.trim() ? 'write' : null); d.close(); }
  };
  const write = async () => {
    setBusy(true);
    try {
      const a = await post('/api/ai/draft', { map: map.id, idea });
      // Words already there are kept: the draft goes underneath.
      const add = (was, now) => [was, now].filter(Boolean).join('\n');
      setS((now) => ({ ...now, read: add(now.read, a.read), notes: add(now.notes, a.notes), ideas: add(now.ideas, a.ideas.join('\n')), rolls: [...now.rolls, ...a.rolls].slice(0, 20) }));
      toast('Here is a draft. Change anything you like.');
    } catch (e) { toast(e.message); }
    setBusy(false);
  };
  return html`<${Dialog} title=${`Story: ${map.name}`} wide onClose=${onClose}><div class="stack">
    <${Brain} game=${game} title="Help from an AI" off="Off means you write it all." none="No AI" />
    ${game.ai?.model && html`<div class="row"><label class="field"><span>What is this scene about?</span><input name="idea" autocomplete="off" maxlength="500" placeholder="A troll who only wants to bake" value=${idea} onInput=${(e) => setIdea(e.target.value)} /></label><button type="button" class="btn" disabled=${busy} onClick=${write}>${busy ? 'Writing' : 'Write a draft'}</button></div>`}
    <form class="stack" onSubmit=${save}>
      <label class="field"><span>What do they have to do here?</span><input name="goal" autocomplete="off" maxlength="160" placeholder="Get the pie back from the troll." value=${s.goal} onInput=${(e) => set({ goal: e.target.value })} /></label>
      ${tip('The players see this all the time, so keep secrets out of it. One clear thing to do is enough. It tells everybody when this map is finished.')}
      <label class="field"><span>Read this out when they arrive</span><textarea name="read" rows="4" maxlength="2000" value=${s.read} onInput=${(e) => set({ read: e.target.value })}></textarea></label>
      ${tip('Three or four short sentences. Give them something to see, hear and smell. Stop just before they would act.')}
      <label class="field"><span>Read this out when they have done it</span><textarea name="out" rows="3" maxlength="1000" value=${s.out} onInput=${(e) => set({ out: e.target.value })}></textarea></label>
      ${tip(next ? 'Say what changes because of the heroes. Then show them one thing that leads to the next place: a track, a sound or an open door.' : 'Say what changes because of the heroes. Somebody can thank them.')}
      ${!next && html`<label class="field"><span>A hint of the next story, shown at the end</span><textarea name="teaser" rows="2" maxlength="300" value=${s.teaser} onInput=${(e) => set({ teaser: e.target.value })}></textarea></label>`}
      <label class="field"><span>Notes only you can see</span><textarea name="scene-notes" rows="4" maxlength="5000" value=${s.notes} onInput=${(e) => set({ notes: e.target.value })}></textarea></label>
      ${tip('Write down what the monsters want, one way to win without a fight, and the reward. That is enough to handle almost any plan the players think of.')}
      <fieldset class="stack plain"><legend>Rolls you might ask for</legend>${tip('Two or three is plenty. Let a fail change the story instead of stopping it: they get in, but someone heard.')}
        ${s.rolls.map((q, i) => html`<div class="roll-edit" key=${i}><div class="row"><label class="field"><span>What they try</span><input name=${`label-${i}`} autocomplete="off" required maxlength="80" value=${q.label} onInput=${(e) => roll(i, { label: e.target.value })} /></label>
            <label class="field"><span>Roll</span><select name=${`key-${i}`} value=${q.key} onChange=${(e) => roll(i, { key: e.target.value })}><optgroup label="Skills">${Object.entries(srd.skills).map(([k, x]) => html`<option value=${`skill:${k}`}>${x.name}</option>`)}</optgroup><optgroup label="Saves">${Object.entries(R.ABILITIES).map(([k, n]) => html`<option value=${`save:${k}`}>${n} save</option>`)}</optgroup><optgroup label="Abilities">${Object.entries(R.ABILITIES).map(([k, n]) => html`<option value=${`ability:${k}`}>${n}</option>`)}</optgroup></select></label>
            <${NumberField} label="Target number" min=${1} max=${40} value=${q.dc ?? 13} onSave=${(dc) => roll(i, { dc })} />
            <label class="field"><span>When it fits</span><select name=${`when-${i}`} value=${q.when ?? ''} onChange=${(e) => roll(i, { when: e.target.value || null })}><option value="">Any time</option>${Object.entries(R.WHEN).map(([k, n]) => html`<option value=${k}>${n}</option>`)}</select></label></div>
          <div class="two"><label class="field"><span>If it works, they read</span><textarea name=${`success-${i}`} rows="2" maxlength="500" value=${q.success} onInput=${(e) => roll(i, { success: e.target.value })}></textarea></label><label class="field"><span>If it fails, they read</span><textarea name=${`fail-${i}`} rows="2" maxlength="500" value=${q.fail} onInput=${(e) => roll(i, { fail: e.target.value })}></textarea></label></div>
          <button type="button" class="btn btn--quiet" aria-label=${`Remove the roll ${q.label}`} onClick=${() => set({ rolls: s.rolls.filter((_, n) => n !== i) })}>Remove this roll</button></div>`)}
        ${s.rolls.length < 20 && html`<div class="row"><button type="button" class="btn" onClick=${() => set({ rolls: [...s.rolls, { ...BLANK }] })}>Add a roll</button></div>`}</fieldset>
      <fieldset class="stack plain"><legend>Letters to hand out</legend>${tip('A note, a map in words or half a clue. It opens on the players’ screens when you press Send.')}
        ${s.letters.map((l, i) => html`<div class="roll-edit" key=${i}><label class="field"><span>What is it?</span><input name=${`letter-${i}`} autocomplete="off" required maxlength="80" value=${l.title} onInput=${(e) => letter(i, { title: e.target.value })} /></label><label class="field"><span>What does it say?</span><textarea name=${`letter-text-${i}`} rows="4" required maxlength="2000" value=${l.text} onInput=${(e) => letter(i, { text: e.target.value })}></textarea></label>
          <button type="button" class="btn btn--quiet" aria-label=${`Remove the letter ${l.title}`} onClick=${() => set({ letters: s.letters.filter((_, n) => n !== i) })}>Remove this letter</button></div>`)}
        ${s.letters.length < 10 && html`<div class="row"><button type="button" class="btn" onClick=${() => set({ letters: [...s.letters, { title: '', text: '' }] })}>Add a letter</button></div>`}</fieldset>
      <label class="field"><span>Small surprises, one on each line</span><textarea name="ideas" rows="3" maxlength="4000" value=${s.ideas} onInput=${(e) => set({ ideas: e.target.value })}></textarea></label>
      <div class="row"><label class="field"><span>Music</span><select name="mood" value=${s.mood ?? ''} onChange=${(e) => set({ mood: e.target.value || null })}><option value="">None</option>${Object.entries(R.MOODS).map(([k, [n]]) => html`<option key=${k} value=${k}>${n}</option>`)}</select></label>
        <label class="field"><span>Where they go next</span><select name="next" value=${next} onChange=${(e) => setNext(e.target.value)}><option value="">Nowhere. This is the end.</option>${others.map((m) => html`<option key=${m.id} value=${m.id}>${m.name}</option>`)}</select></label></div>
      <div class="row"><button type="button" class="btn" data-tip="Heroes arrive in the middle of the part of the map you can see now." onClick=${() => setStart(middle())}>Heroes arrive in the middle of my view</button><span role="status" class="muted">${start ? `They arrive at square ${start.x + 1} across, ${start.y + 1} down.` : 'No arrival square yet.'}</span></div>
      <div class="row"><button type="button" class="btn" data-tip="It shows the players where to go. When this map is finished, it is the way to the next one." onClick=${() => setExit(middle())}>Put the gold flag in the middle of my view</button><span role="status" class="muted">${exit ? `The gold flag is at square ${exit.x + 1} across, ${exit.y + 1} down.` : 'No gold flag yet.'}</span></div>
      <div class="row row--end"><button type="submit" class="btn btn--primary">Save the story</button></div></form></div></${Dialog}>`;
}

/** From running a story to writing one. done: the steps they have finished, kept with the lessons. */
const LADDER = [
  ['run', 'Run a ready-made story', 'You learn to read aloud, ask what they do, and answer. There is nothing to prepare.', 'Pick an adventure', 'adventures'],
  ['change', 'Change one thing in it', 'Give a monster a reason to talk, or swap one roll for your own idea. Small changes show you what each part does.', 'Change this story', 'scene'],
  ['write', 'Write one scene', 'Draw a small map. Then write three sentences to read out, somebody who wants something, and two rolls. That is enough for a whole evening.', 'Make my own map', 'map'],
];
export function Ladder({ done, map, go }) {
  const now = LADDER.find(([k]) => !done.includes(k));
  return html`<section class="trail" aria-label="Your path as a Game Master"><h2>Your path as a Game Master</h2><ol>${LADDER.map(([k, name]) => html`<li key=${k} class=${done.includes(k) ? 'is-done' : ''} aria-current=${k === now?.[0] ? 'step' : null}>${name}</li>`)}</ol>
    ${now ? html`<p>${now[2]}${now[0] === 'write' && map && !map.scene?.read ? ' You have a map with no story yet. Start there.' : ''}</p><button type="button" class="btn" onClick=${() => go(now[0] === 'write' && map && !map.scene?.read ? 'scene' : now[0] === 'change' && !map ? 'adventures' : now[4])}>${now[0] === 'write' && map && !map.scene?.read ? 'Write the story' : now[3]}</button>` : html`<p>You have run one, changed one and written one. You are a Game Master.</p>`}</section>`;
}

/** Bundles maps into an adventure: into this game's list, or as a file to share. */
export function SaveAdventure({ game, map, onClose }) {
  const [list, setList] = useState(null);
  useEffect(() => { api('/api/adventures').then(setList, (e) => toast(e.message)); }, []);
  const can = Object.values(game.maps).filter((m) => !m.image), pictures = Object.values(game.maps).length - can.length;
  // Follow "where they go next" from the first map that nothing leads to.
  const chain = [], leads = new Set(can.map((m) => m.next));
  for (const m of [...can.filter((x) => x.next && !leads.has(x.id)), ...can]) for (let at = m; at && !chain.includes(at) && !at.image; at = game.maps[at.next]) chain.push(at);
  const [picked, setPicked] = useState(() => { const from = chain.indexOf(map); return from < 0 ? [] : [map.id]; }), [info, setInfo] = useState({ name: '', about: '', level: 1 });
  const chosen = chain.filter((m) => picked.includes(m.id)), again = list?.find((a) => a.own && a.name.toLowerCase() === info.name.trim().toLowerCase());
  const make = () => {
    if (!info.name.trim() || !info.about.trim()) return toast('Give it a name and say what it is about.');
    if (!chosen.length) return toast('Pick at least one map.');
    return toAdventure(chosen, { name: info.name.trim(), about: info.about.trim(), levels: `Level ${info.level}`, world: game.world });
  };
  const keep = async (e) => {
    e.preventDefault();
    const d = e.target.closest('dialog'), adventure = make();
    if (!adventure) return;
    try { await post('/api/adventures', { adventure }); toast(`${adventure.name} is in your list.`); d.close(); } catch (err) { toast(err.message); }
  };
  const download = () => {
    const adventure = make();
    if (!adventure) return;
    saveFile(adventure.name, adventure);
  };
  return html`<${Dialog} title="Save as an adventure" wide onClose=${onClose}><form class="stack" onSubmit=${keep}>
    <label class="field"><span>Name</span><input name="adventure-name" autocomplete="off" maxlength="60" value=${info.name} onInput=${(e) => setInfo({ ...info, name: e.target.value })} /></label>${again && html`<p role="status" class="muted">You already have one with this name. Saving replaces it.</p>`}
    <label class="field"><span>What is it about?</span><input name="about" autocomplete="off" maxlength="200" value=${info.about} onInput=${(e) => setInfo({ ...info, about: e.target.value })} /></label>
    <${NumberField} label="Made for heroes of level" min=${1} max=${20} value=${info.level} onSave=${(level) => setInfo({ ...info, level })} />
    <fieldset class="stack plain"><legend>Maps, in the order they are played</legend>${chain.map((m) => html`<label class="check" key=${m.id}><input type="checkbox" name=${`map-${m.id}`} checked=${picked.includes(m.id)} onChange=${(e) => setPicked(e.target.checked ? [...picked, m.id] : picked.filter((x) => x !== m.id))} /> ${m.name}${m.scene?.read ? '' : ' (no story yet)'}</label>`)}</fieldset>
    ${pictures > 0 && html`<p class="muted">${pictures === 1 ? 'One map uses' : `${pictures} maps use`} a picture. Those cannot go in an adventure file yet.</p>`}
    <p class="muted">It keeps the maps, the monsters at full health, the treasure, the story, the rolls and the letters. Your heroes and notes stay out of it.</p>
    <div class="row row--end"><button type="button" class="btn" onClick=${download}>Download a file</button><button type="submit" class="btn btn--primary">Save to my adventures</button></div></form></${Dialog}>`;
}

/** Ready-made, imported and home-made adventures. */
export function Adventures({ game, map, path, onClose, onMade, onPaper, go }) {
  const [list, setList] = useState(null), [busy, setBusy] = useState(false), [world, setWorld] = useState(game.world), [gone, setGone] = useState(null);
  const [broken, setBroken] = useState(''), load = () => { setBroken(''); api('/api/adventures').then(setList, (e) => setBroken(e.message)); };
  useEffect(() => { load(); }, []);
  const [players, setPlayers] = useState(Math.min(6, Object.keys(game.heroes).length) || 4);
  const add = async (adventure, dialog) => { setBusy(true); const out = await act('importAdventure', { adventure, players }); setBusy(false); if (out) { onMade(out.map); dialog.close(); } };
  const print = async (a, dialog) => { setBusy(true); try { const story = await api(`/api/paper?${new URLSearchParams({ name: a.name, players })}`); dialog.close(); setTimeout(() => onPaper(story)); } catch (e) { toast(e.message); } setBusy(false); };
  const to = (kind) => (e) => { e.target.closest('dialog').close(); setTimeout(() => go(kind)); }, all = (list ?? []).filter((a) => a.world === world), shown = all.filter((a) => !a.paper), onPaperOnly = all.filter((a) => a.paper);
  // An adventure is on the table when one of its maps is. The one after it is a good one to play next.
  const have = (a) => a.scenes.some((x) => x.read && Object.values(game.maps).some((m) => m.scene?.read === x.read)), after = shown[shown.findLastIndex(have) + 1], upNext = shown.some(have) && after && !after.own ? after : null;
  return html`<${Dialog} title="Adventures" onClose=${onClose}><div class="stack"><p>The maps are added to yours, with monsters, story and rolls ready.</p><${Pills} label="How many players? The fights are made to fit." options=${[1, 2, 3, 4, 5, 6].map((n) => [n, n === 6 ? '6 or more' : String(n)])} value=${players} onPick=${setPlayers} />${path && html`<${Ladder} done=${path} map=${map} go=${(kind) => { if (kind === 'adventures') return document.querySelector('dialog[open] .party')?.scrollIntoView({ block: 'center' }); document.querySelector('dialog[open]').close(); setTimeout(() => go(kind)); }} />`}
    <${Pills} label="World" options=${worldPills()} value=${world} onPick=${setWorld} />
    ${world !== game.world && html`<p role="status" class="muted">Adding one of these changes your world to ${WORLDS[world].name}. Heroes stay the same, with new names for what they are and carry.</p>`}
    ${broken ? html`<div role="alert"><p><strong>The list of adventures did not load.</strong> ${broken}</p><button type="button" class="btn btn--primary" onClick=${load}>Try again</button></div>` : !list && html`<p role="status" class="muted">Getting the adventures...</p>`}
    <ul class="party">${shown.map((a) => html`<li key=${a.own ?? a.name}><div><strong>${a.name}</strong>${a === upNext ? html`<p><strong>A good one to play next</strong></p>` : have(a) && html`<p>On your table</p>`}<p class="muted">${a.own ? 'Yours. ' : ''}${a.levels}, ${a.scenes.length === 1 ? '1 map' : `${a.scenes.length} maps`}. ${a.about}</p></div><div class="row">${a.own && html`<button type="button" class="btn btn--quiet" aria-label=${`Delete ${a.name}`} onClick=${() => setGone(a)}>Delete</button>`}<button type="button" class="btn" aria-label=${`Add ${a.name}`} disabled=${busy} onClick=${(e) => add(a, e.target.closest('dialog'))}>Add</button></div></li>`)}</ul>
    ${onPaperOnly.length > 0 && html`<h2>Only on paper</h2><p>For when everybody knows the game. Print it, and leave every screen in another room.</p><ul class="party">${onPaperOnly.map((a) => html`<li key=${a.name}><div><strong>${a.name}</strong><p class="muted">${a.levels}, ${a.scenes.length} maps. ${a.about}</p></div><div class="row"><button type="button" class="btn" aria-label=${`Print ${a.name}`} disabled=${busy} onClick=${(e) => print(a, e.target.closest('dialog'))}>Print</button></div></li>`)}</ul>`}
    <h2>Make your own</h2><ol class="how"><li>Press New map and draw it with Paint.</li><li>Add monsters from the Monsters tab, and drag them into place.</li><li>Add chests and furniture from the Things tab.</li><li>Press Write the story on the Table tab.</li><li>Come back here and press Save as an adventure.</li></ol><p class="muted">You can also add a ready-made one, change it, and save it under a new name.</p>
    <div class="row"><button type="button" class="btn" onClick=${to('map')}>New map</button>${Object.keys(game.maps).length > 0 && html`<button type="button" class="btn" onClick=${to('save')}>Save as an adventure</button>`}
      <button type="button" class="btn" data-tip="A file somebody shared, a map from a free map maker, or a story you paste in." onClick=${to('bring')}>Bring one in</button></div>
    ${gone && html`<${Confirm} title=${`Delete ${gone.name}?`} text="It leaves your list for good. Maps already on your table stay." action="Delete adventure" onClose=${() => setGone(null)} onYes=${async () => { try { await post('/api/adventures', { remove: gone.own }); load(); } catch (e) { toast(e.message); } }} />`}</div></${Dialog}>`;
}

/** Several campaigns side by side, each with its own heroes, maps and notes. */
export function Campaigns({ game, onClose, onSwap }) {
  const [name, setName] = useState(''), [world, setWorld] = useState(game.world), [heroes, setHeroes] = useState(false), [gone, setGone] = useState(null);
  const swap = async (e, type, data) => { const d = e.target.closest('dialog'); if (await act(type, data)) { onSwap(); d.close(); } };
  return html`<${Dialog} title="Campaigns" onClose=${onClose}><div class="stack"><p>You are playing <strong>${game.name}</strong>. Swapping puts it on the shelf just as it is. Every screen changes at once.</p>
    ${game.shelf.length > 0 && html`<ul class="party">${game.shelf.map((c) => html`<li key=${c.id}><div><strong>${c.name}</strong><p class="muted">${WORLDS[c.world].name}, ${c.maps === 1 ? '1 map' : `${c.maps} maps`}, ${c.heroes.length ? `with ${c.heroes.join(', ')}` : 'no heroes yet'}</p></div><div class="row"><button type="button" class="btn btn--quiet" aria-label=${`Delete ${c.name}`} onClick=${() => setGone(c)}>Delete</button><button type="button" class="btn" aria-label=${`Play ${c.name}`} onClick=${(e) => swap(e, 'openCampaign', { campaign: c.id })}>Play</button></div></li>`)}</ul>`}
    <h2>Start a new one</h2><form class="stack" onSubmit=${(e) => { e.preventDefault(); swap(e, 'newCampaign', { name, world, heroes }); }}>
      <label class="field"><span>Name</span><input name="campaign-name" autocomplete="off" required maxlength="40" value=${name} onInput=${(e) => setName(e.target.value)} /></label>
      <${Pills} label="World" options=${worldPills()} value=${world} onPick=${setWorld} />
      ${Object.keys(game.heroes).length > 0 && html`<label class="check"><input type="checkbox" name="heroes" checked=${heroes} onChange=${(e) => setHeroes(e.target.checked)} /> Bring a copy of our heroes</label>`}
      <div class="row row--end"><button type="submit" class="btn btn--primary">Start it</button></div></form>
    ${gone && html`<${Confirm} title=${`Delete ${gone.name}?`} text="Its heroes, maps and notes go for good. This cannot be undone." action="Delete campaign" onClose=${() => setGone(null)} onYes=${() => act('deleteCampaign', { campaign: gone.id })} />`}</div></${Dialog}>`;
}
