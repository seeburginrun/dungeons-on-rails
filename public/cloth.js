// The old cloth a map is painted on: torn, scorched and stained. Every map tears in its own way, and always the same way.
import { html, useMemo } from './vendor/preact-htm.js';

/** How far the cloth reaches past the map, in map pixels. */
export const HEM = 24;
/** A row of random numbers from 0 to 1 that is the same every time for the same words. */
function dice(words) {
  let n = 2166136261;
  for (const c of words) n = Math.imul(n ^ c.charCodeAt(0), 16777619);
  return () => { n = (n + 0x6d2b79f5) | 0; let t = Math.imul(n ^ (n >>> 15), 1 | n); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
/** The outline of the cloth, the rips that reach into the map, loose threads, and stains. w and h: the size of the map. */
export function tatter(w, h, words) {
  const roll = dice(words), n = (x) => Math.round(x * 10) / 10, edge = [], rips = [], threads = [];
  // Each side is a line from corner to corner, with "out" pointing away from the map.
  for (const [x, y, dx, dy, long, ox, oy] of [[0, 0, 1, 0, w, 0, -1], [w, 0, 0, 1, h, 1, 0], [w, h, -1, 0, w, 0, 1], [0, h, 0, -1, h, -1, 0]]) {
    const at = (along, out) => `${n(x + dx * along + ox * out)} ${n(y + dy * along + oy * out)}`, wave = roll() * 6, corner = roll() < 0.35 ? 1 : 9 + roll() * 9;
    edge.push(at(-corner * 0.8, corner * 0.8));
    for (let a = 4 + roll() * 6; a < long - 4; a += 4 + roll() * 11) edge.push(at(a, Math.max(2, Math.min(HEM - 2, 13 + Math.sin(a / 47 + wave) * 5 + (roll() - 0.5) * 9 - (roll() < 0.07 ? 9 : 0)))));
    for (let a = 60 + roll() * 200; a < long - 50; a += 170 + roll() * 330) {
      const wide = 5 + roll() * 9, deep = 12 + roll() * 20, lean = (roll() - 0.5) * 18;
      rips.push(`M${at(a - wide, HEM)}L${at(a - wide * 0.7, 6)}L${at(a - wide * 0.8 + lean * 0.3, -deep * 0.35)}L${at(a - wide * 0.2 + lean * 0.6, -deep * 0.7)}L${at(a + lean, -deep)}L${at(a + wide * 0.35 + lean * 0.6, -deep * 0.55)}L${at(a + wide * 0.6 + lean * 0.2, -deep * 0.2)}L${at(a + wide * 0.8, 7)}L${at(a + wide, HEM)}z`);
      threads.push(`M${at(a - wide * 0.6, 3)}Q${at(a, -2 + roll() * 6)} ${at(a + wide * 0.5, 4)}`);
    }
    for (let a = roll() * 40; a < long; a += 45 + roll() * 130) threads.push(`M${at(a, 9)}Q${at(a + (roll() - 0.5) * 12, 18)} ${at(a + (roll() - 0.5) * 16, HEM - 3 + roll() * 7)}`);
  }
  const stains = Array.from({ length: 3 + Math.round((w * h) / 260000) }, () => ({ x: n(roll() * w), y: n(roll() * h), r: n(28 + roll() * 70), ring: roll() < 0.4 }));
  return { edge: `M${edge.join('L')}z`, rips: rips.join(''), threads: threads.join(''), stains };
}

const Sheet = ({ w, h, name, children }) => html`<svg class=${name} viewBox=${`${-HEM} ${-HEM} ${w + 2 * HEM} ${h + 2 * HEM}`} style=${{ left: `${-HEM}px`, top: `${-HEM}px`, width: `${w + 2 * HEM}px`, height: `${h + 2 * HEM}px` }} aria-hidden="true">${children}</svg>`;
/** The cloth under the map. */
export const Cloth = ({ w, h, id }) => useMemo(() => { const t = tatter(w, h, id); return html`<${Sheet} w=${w} h=${h} name="cloth"><path class="cloth-threads" d=${t.threads} /><path class="cloth-edge" d=${t.edge} /></${Sheet}>`; }, [w, h, id]);
/** What age did to it, over the painted ground and under the pieces. */
export const Wear = ({ w, h, id }) => useMemo(() => {
  const t = tatter(w, h, id);
  return html`<${Sheet} w=${w} h=${h} name="wear"><defs><clipPath id="cloth-cut"><path d=${t.edge} /></clipPath><radialGradient id="cloth-blot"><stop offset="0" stop-opacity=".2" /><stop offset=".7" stop-opacity=".12" /><stop offset="1" stop-opacity="0" /></radialGradient><radialGradient id="cloth-ring"><stop offset=".74" stop-opacity="0" /><stop offset=".86" stop-opacity=".3" /><stop offset=".95" stop-opacity="0" /></radialGradient></defs>
    <g clip-path="url(#cloth-cut)">${t.stains.map((s) => html`<circle key=${`${s.x} ${s.y}`} cx=${s.x} cy=${s.y} r=${s.r} fill=${`url(#${s.ring ? 'cloth-ring' : 'cloth-blot'})`} />`)}${[60, 38, 20, 8].map((wide) => html`<path key=${wide} class="wear-burn" d=${t.edge} stroke-width=${wide} />`)}</g>
    <path class="wear-rip" d=${t.rips} /></${Sheet}>`;
}, [w, h, id]);
