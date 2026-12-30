// A map on paper: squares of one inch for the table, a page with the secrets for the Game Master, and pieces to cut out.
import { html, useState } from './vendor/preact-htm.js';
import { art, Dialog, Icon, Pills, toast } from './ui.js';
import { CELL, draw, sharp } from './map.js';
import { printPage } from './paper.js';
import { inside } from './things.js';
import { SPOTS, spotWords } from './spots.js';
import { ABILITIES, PROPS, signed } from './rules.js';
import { numbered, pagesFor, shown } from './tiles.js';
import { propNames } from './worlds.js';

const DOTS = 144, LABEL = 0.3, LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', letter = (i) => LETTERS[i % 26] + (i < 26 ? '' : Math.floor(i / 26) + 1);
const picture = async (url) => { const img = new Image(); img.src = `/uploads/${url}`; try { await img.decode(); return img; } catch { return null; } };
const sheet = (w, h) => Object.assign(document.createElement('canvas'), { width: Math.ceil(w), height: Math.ceil(h) });

/** The whole map on one canvas, as the players may see it. With `secrets`, hidden things too, and a number or letter on everything. */
async function paint(map, show, secrets) {
  const { cols, rows } = map, k = sharp(map), all = sheet(cols * CELL * k, rows * CELL * k), ground = sheet(all.width, all.height), g = all.getContext('2d'), box = (i) => [(i % cols) * CELL, Math.floor(i / cols) * CELL, CELL, CELL];
  const back = map.image && await picture(map.image);
  if (map.image && !back) throw new Error('The picture for this map did not load.');
  draw(ground, map, new Map(), null);
  if (back) g.drawImage(back, 0, 0, all.width, all.height);
  g.drawImage(ground, 0, 0);
  g.scale(k, k);
  const badge = (text, x, y, round, dashed) => {
    g.beginPath();
    if (round) g.arc(x, y, 15, 0, 7); else g.rect(x - 14, y - 14, 28, 28);
    g.fillStyle = '#fff'; g.fill();
    g.setLineDash(dashed ? [5, 4] : []); g.lineWidth = 3; g.strokeStyle = '#000'; g.stroke(); g.setLineDash([]);
    g.fillStyle = '#000'; g.font = '700 18px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, x, y + 1);
  };
  const names = propNames(PROPS, document.documentElement.dataset.world);
  for (const [i, p] of Object.values(map.props ?? {}).entries()) {
    if (p.hidden && !secrets) continue;
    const url = (p.open && p.kind === 'chest' && art().props?.['chest-open']) || art().props?.[p.kind], pic = url && await picture(url);
    g.imageSmoothingEnabled = !url?.startsWith('pieces/');
    if (pic) { const s = Math.min(CELL / pic.naturalWidth, CELL / pic.naturalHeight), w = pic.naturalWidth * s, h = pic.naturalHeight * s; g.drawImage(pic, (p.x + 0.5) * CELL - w / 2, (p.y + 0.5) * CELL - h / 2, w, h); } else badge(names[p.kind][0], (p.x + 0.5) * CELL, (p.y + 0.5) * CELL);
    if (secrets) badge(letter(i), (p.x + 0.75) * CELL, (p.y + 0.7) * CELL, false, p.hidden);
  }
  if (secrets) for (const { n, token: t } of numbered(map)) badge(n, (t.x + t.size / 2) * CELL, (t.y + t.size / 2) * CELL, true, t.hidden);
  for (const [i, p] of Object.values(map.spots ?? {}).entries()) if (secrets) {
    g.strokeStyle = '#000'; g.lineWidth = 2; g.setLineDash([5, 4]); g.strokeRect(p.x * CELL, p.y * CELL, p.size * CELL, p.size * CELL); g.setLineDash([]);
    badge(`!${i + 1}`, (p.x + 0.35) * CELL, (p.y + 0.35) * CELL, true);
  } else if (p.what === 'stairs' && p.seen) { g.strokeStyle = '#000'; g.lineWidth = 4; g.beginPath(); for (let k = 0; k < 4; k++) { g.moveTo((p.x + 0.15) * CELL, (p.y + 0.2 + k * 0.2) * CELL); g.lineTo((p.x + 0.85 - k * 0.15) * CELL, (p.y + 0.2 + k * 0.2) * CELL); } g.stroke(); }
  if (map.exit) {
    const x = map.exit.x * CELL, y = map.exit.y * CELL;
    g.beginPath(); g.arc(x + 24, y + 24, 19, 0, 7); g.fillStyle = '#ffd75e'; g.fill(); g.lineWidth = 2.5; g.strokeStyle = '#000'; g.stroke();
    g.beginPath(); g.moveTo(x + 18, y + 36); g.lineTo(x + 18, y + 12); g.lineTo(x + 34, y + 18); g.lineTo(x + 18, y + 25); g.stroke();
  }
  show.forEach((on, i) => { if (!on) g.clearRect(...box(i)); });
  return all;
}
/** One page: part of the map with a line of words under it. A sideways page is turned as a whole, words too. */
function page(all, show, map, tile, sideways, label, dots) {
  const w = tile.w * dots, h = tile.h * dots, foot = LABEL * dots, out = sideways ? sheet(h + foot, w) : sheet(w, h + foot), g = out.getContext('2d'), k = all.width / map.cols;
  if (sideways) { g.translate(h + foot, 0); g.rotate(Math.PI / 2); }
  g.imageSmoothingQuality = 'high';
  g.drawImage(all, tile.x * k, tile.y * k, tile.w * k, tile.h * k, 0, 0, w, h);
  g.strokeStyle = '#000';
  g.lineWidth = dots / 90;
  g.globalAlpha = 0.55;
  for (let y = 0; y < tile.h; y++) for (let x = 0; x < tile.w; x++) if (show[(tile.y + y) * map.cols + tile.x + x]) g.strokeRect(x * dots, y * dots, dots, dots);
  g.globalAlpha = 1;
  g.fillStyle = '#000';
  g.font = `${dots * 0.15}px sans-serif`;
  g.textBaseline = 'middle';
  g.fillText(label, 0, h + foot * 0.6, w);
  return out;
}
const Drawn = ({ of: c, size, name }) => html`<div class="paper-map" role="img" aria-label=${name} style=${{ width: size[0], height: size[1] }} ref=${(el) => el && c.parentNode !== el && el.replaceChildren(c)}></div>`;
/** The map on one page, as big as fits in a height of mm. */
function whole(all, show, map, high, label) {
  const one = pagesFor(map.cols, show, 1e4, 1e4).tiles[0], turned = high > 200 && one.w > one.h, [w, h] = turned ? [one.h + LABEL, one.w] : [one.w, one.h + LABEL], mm = Math.min(186 / w, high / h);
  return html`<${Drawn} of=${page(all, show, map, one, turned, label, Math.min(DOTS, 1800 / Math.max(w, h)))} name=${label} size=${[`${w * mm}mm`, `${h * mm}mm`]} />`;
}

const lines = (text) => text.split('\n').filter((x) => x.trim()).map((x, i) => html`<p key=${i}>${x}</p>`);
/** Everything the Game Master needs to run this map with the screens off. */
function Secrets({ map, maps, srd, drawn }) {
  const spots = Object.values(map.spots ?? {});
  const { goal, read, notes, out, rolls = [] } = map.scene ?? {}, foes = numbered(map), things = Object.values(map.props ?? {}), names = propNames(PROPS, document.documentElement.dataset.world), what = (key) => { const [kind, k] = key.split(':'); return kind === 'skill' ? srd.skills[k].name : `${ABILITIES[k] ?? 'Dice'}${kind === 'save' ? ' save' : ''}`; };
  return html`<section class="paper-sheet"><header class="paper-title"><h1>${map.name}</h1><p>Only for the Game Master. A dashed edge means hidden.</p></header>${drawn}
    ${goal && html`<p><strong>Their goal:</strong> ${goal}</p>`}
    ${foes.length > 0 && html`<div><h2>Monsters and people</h2><table><thead><tr><th scope="col">No.</th><th scope="col">Who</th><th scope="col">AC</th><th scope="col">HP</th><th scope="col">Attacks</th><th scope="col">HP left</th></tr></thead><tbody>${foes.map(({ n, name, token: t }) => html`<tr key=${n}><th scope="row">${n}</th><td>${name}${t.friend ? ' (friend)' : ''}${t.hidden ? ' (hidden)' : ''}</td><td>${t.ac}</td><td>${t.maxHp}</td><td>${(t.attacks ?? []).map((a) => `${a.name} ${signed(a.bonus)}, ${a.dice} ${(a.type ?? '').toLowerCase()}`.trim()).join('. ')}</td><td class="paper-blank"></td></tr>`)}</tbody></table></div>`}
    ${things.length > 0 && html`<div><h2>Things</h2><table><tbody>${things.map((p, i) => (p.gold || p.items.length || p.hidden) && html`<tr key=${p.id}><th scope="row">${letter(i)}</th><td>${names[p.kind]}${p.hidden ? ' (hidden)' : ''}</td><td>${p.gold || p.items.length ? `Inside: ${inside(p)}` : 'Empty'}</td></tr>`)}</tbody></table>${things.some((p) => !p.gold && !p.items.length && !p.hidden) && html`<p>${things.some((p) => p.gold || p.items.length || p.hidden) ? 'The other things are empty.' : 'All of them are empty.'} You can put something in any of them.</p>`}</div>`}
    ${spots.length > 0 && html`<div><h2>Surprises and pins</h2><table><tbody>${spots.map((p, i) => html`<tr key=${p.id}><th scope="row">!${i + 1}</th><td>${SPOTS[p.what][0]}${p.title ? `: ${p.title}` : ''}</td><td>${p.what === 'pin' ? '' : `${spotWords(p, maps)}. `}${p.text}</td></tr>`)}</tbody></table></div>`}
    ${read && html`<div><h2>Read this out</h2>${lines(read)}</div>`}
    ${rolls.length > 0 && html`<div><h2>Rolls to ask for</h2>${rolls.map((q, i) => html`<p key=${i}><strong>${q.label}</strong> (${what(q.key)}${q.dc != null ? `, ${q.dc} or more` : ''}). ${q.success ? `If it works: ${q.success}` : ''} ${q.fail ? `If not: ${q.fail}` : ''}</p>`)}</div>`}
    ${notes && html`<div><h2>Your notes</h2>${lines(notes)}</div>`}
    ${out && html`<div><h2>When they leave</h2>${lines(out)}</div>`}</section>`;
}
/** Folded in the middle, each one stands up and shows its picture on both sides. */
function Pieces({ map, heroes }) {
  const all = [...Object.values(heroes).map((h) => ({ key: h.id, who: h, name: h.name, size: 1 })), ...numbered(map).map(({ n, token, name }) => ({ key: token.id, who: token, name: `${n} ${name}`, size: token.size ?? 1 }))];
  const side = (who, name) => { const url = who.piece ?? who.portrait ?? who.stock; return url ? html`<img src=${`/uploads/${url}`} alt=${name} class=${who.piece ? 'is-pixel' : ''} />` : who.icon ?? who.class ? html`<${Icon} name=${who.icon ?? who.class} />` : html`<b>${name}</b>`; };
  return html`<section class="paper-sheet"><header class="paper-title"><h1>Paper pieces</h1><p>Cut along the solid lines. Fold at the dashed lines, and glue or tape the two ends together under the piece. The numbers match the Game Master’s page.</p></header>
    <div class="paper-pieces">${all.map(({ key, who, name, size }) => html`<figure key=${key} style=${{ '--in': size }}><i></i><div class="is-over">${side(who, name)}</div><div>${side(who, name)}</div><figcaption>${name}</figcaption></figure>`)}</div></section>`;
}

/** The box where the Game Master picks what to print. */
export function PrintMap({ map, game, srd, teach, onClose }) {
  const [size, setSize] = useState('inch'), [found, setFound] = useState(false), [secrets, setSecrets] = useState(true), [pieces, setPieces] = useState(true), [busy, setBusy] = useState(false);
  const show = shown(map, found), { sideways, tiles } = pagesFor(map.cols, show), pages = size === 'inch' ? tiles.length : size === 'one' && tiles.length ? 1 : 0, box = (on, set, name, text, tip) => html`<label class="check" data-tip=${tip}><input type="checkbox" name=${name} checked=${on} onChange=${(e) => set(e.target.checked)} /> ${text}</label>`;
  const go = async () => {
    setBusy(true);
    try {
      const all = pages > 0 && await paint(map, show, false), every = shown(map, false), dm = secrets && every.some(Boolean) && await paint(map, every, true);
      await printPage(html`${size === 'inch' ? tiles.map((t, i) => html`<section class="paper-sheet" key=${i}><${Drawn} name=${`${map.name}, page ${i + 1}`} of=${page(all, show, map, t, sideways, `${map.name}. Page ${i + 1} of ${tiles.length}: row ${t.row}, place ${t.col} from the left. One square is one inch.`, DOTS)} size=${sideways ? [`${t.h + LABEL}in`, `${t.w}in`] : [`${t.w}in`, `${t.h + LABEL}in`]} /></section>`) : pages > 0 && html`<section class="paper-sheet">${whole(all, show, map, 268, map.name)}</section>`}
        ${secrets && html`<${Secrets} map=${map} maps=${game.maps} srd=${srd} drawn=${dm && whole(dm, every, map, 105, '')} />`}${pieces && html`<${Pieces} map=${map} heroes=${game.heroes} />`}`, 'paper--atlas');
    } catch (e) { toast(e.message); }
    setBusy(false);
  };
  return html`<${Dialog} title="Print this map" onClose=${onClose}><div class="stack"><p><strong>${map.name}</strong>, for a real table with real dice.</p>
    ${teach && html`<p class="lesson"><strong>Paper has no fog</strong> Keep the pages in your hand, and lay one down when the players get there. Cover the rest of a page with a sheet of paper. Keep your own page behind a book, so nobody sees the numbers.</p>`}
    <${Pills} label="The map for the players" options=${[['inch', 'Big squares, for pieces', 'One square is one inch, as in most 5E games.'], ['one', 'Small, on one page', 'To look at. The squares are too small for pieces.'], ['none', 'No map']]} value=${size} onPick=${setSize} />
    ${size !== 'none' && html`<p class="muted" role="status">${!tiles.length ? 'The players have not found any of this map yet.' : size === 'inch' ? `${pages} ${pages === 1 ? 'page' : 'pages'}, to lay side by side.` : 'One page.'} It never shows hidden monsters or things.</p>${map.fogOn && box(found, setFound, 'found', 'Only the part they have found', 'Leaves out every square the players have not seen yet.')}`}
    ${box(secrets, setSecrets, 'secrets', 'A page for me, with every monster, thing and roll', 'The whole map with numbers, and what each number means.')}
    ${box(pieces, setPieces, 'pieces', 'Paper heroes and monsters to cut out', 'Fold them, and they stand up.')}
    <p class="muted">Print on A4 at actual size, or 100%. “Fit to page” makes the squares too small.</p>
    <div class="row"><button type="button" class="btn btn--primary" disabled=${busy || !(pages || secrets || pieces)} onClick=${go}>${busy ? 'Drawing the pages' : 'Print'}</button></div></div></${Dialog}>`;
}
