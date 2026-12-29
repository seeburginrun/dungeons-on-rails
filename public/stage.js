// Pieces that act out what happens, on the table map.
import { html, useLayoutEffect, useRef } from './vendor/preact-htm.js';
import { CELL } from './map.js';
import { playsFor } from './sfx.js';

/** Seconds for one square, to match the sound of footsteps. */
const STEP = 0.17;
/** Acts it out on the map next to it. game: what the players may see. */
export function Stage({ game, on }) {
  const last = useRef(null), here = useRef();
  useLayoutEffect(() => {
    const was = last.current, port = here.current?.parentElement.querySelector('.map'), world = port?.querySelector('.world'), fx = port?.querySelector('.fx');
    last.current = game;
    const dropped = port?.dataset.dropped;
    if (port) delete port.dataset.dropped;
    if (!on || !fx || !was || was === game || document.hidden) return;
    const tokens = game.map.tokens, piece = (id) => world.querySelector(`[data-token="${id}"]`), face = (id) => piece(id)?.querySelector('.face');
    const mid = (t) => [(t.x + t.size / 2) * CELL, (t.y + t.size / 2) * CELL], px = ([x, y]) => `${x}px ${y}px`;
    // Something that shows for a moment, and then takes itself away.
    const flash = (cls, text, frames, duration, delay) => {
      const el = Object.assign(document.createElement('span'), { className: cls, textContent: text });
      fx.append(el);
      el.animate(frames, { duration, delay, fill: 'both', easing: 'ease-out' }).finished.then(() => el.remove(), () => el.remove());
    };
    const say = (id, cls, text, delay) => { const [x, y] = mid(tokens[id]); flash(`fx-word ${cls}`, text, [{ translate: px([x, y]), scale: 0.4, opacity: 0 }, { translate: px([x, y - 20]), scale: 1.25, opacity: 1, offset: 0.18 }, { translate: px([x, y - 30]), scale: 1, opacity: 1, offset: 0.75 }, { translate: px([x, y - 44]), scale: 1, opacity: 0 }], 1700, delay); };
    const ring = (id, type, delay) => { const at = px(mid(tokens[id])); flash(`fx-ring fx--${type}`, '', [{ translate: at, scale: 0.3, opacity: 0.9 }, { translate: at, scale: 1.5, opacity: 0 }], 600, delay); };
    const move = (id, frames, duration, delay, easing = 'ease-in-out') => face(id)?.animate(frames, { duration, delay, easing, fill: 'backwards' });
    for (const p of playsFor(was, game)) {
      const delay = p.at * 1000;
      // They look the way they go, and hop with every step.
      if (p.kind === 'walk') {
        const to = p.path.findLast((c, i) => i && c.x !== p.path[i - 1].x), from = to && p.path[p.path.lastIndexOf(to) - 1];
        if (to) piece(p.on)?.toggleAttribute('data-left', to.x < from.x);
        if (p.on !== dropped) face(p.on)?.matches('.piece') && move(p.on, Array.from({ length: Math.min(p.path.length - 1, 12) * 2 + 1 }, (_, i) => ({ translate: `0px ${i % 2 ? -5 : 0}px` })), Math.min(p.path.length - 1, 12) * STEP * 1000, 0, 'linear');
      }
      if (p.kind === 'walk' && p.on !== dropped) piece(p.on)?.animate(p.path.map(({ x, y }) => ({ transform: `translate(${x * CELL}px, ${y * CELL}px)` })), { duration: Math.min(p.path.length - 1, 12) * STEP * 1000, easing: 'linear' });
      if (p.kind === 'strike') {
        const a = mid(tokens[p.from]), b = mid(tokens[p.to]), dx = b[0] - a[0], dy = b[1] - a[1], long = Math.hypot(dx, dy) || 1, lean = (n) => px([(dx / long) * n, (dy / long) * n]);
        // Pull back, then go. Far away, something flies across instead.
        move(p.from, [{ translate: '0px 0px' }, { translate: lean(-7), offset: 0.3 }, { translate: lean(p.how === 'lunge' ? Math.max(12, Math.min(long - 26, 60)) : 6), offset: 0.55 }, { translate: '0px 0px' }], 560, delay);
        if (p.how !== 'lunge') flash(`fx-${p.how} fx--${p.type}`, '', [{ translate: px(a), rotate: `${Math.atan2(dy, dx)}rad`, opacity: 1 }, { translate: px(b), rotate: `${Math.atan2(dy, dx)}rad`, opacity: 1 }], 280, delay + 60);
      }
      if (p.kind === 'miss') { move(p.on, [{ translate: '0px 0px' }, { translate: '13px -4px', offset: 0.35 }, { translate: '0px 0px' }], 480, delay - 120); say(p.on, 'is-miss', 'Miss!', delay); }
      if (p.kind === 'hurt') { move(p.on, [0, -6, 6, -4, 3, 0].map((x) => ({ translate: `${x}px 0px` })), 380, delay, 'linear'); ring(p.on, p.type ?? 'Slashing', delay); say(p.on, p.crit ? 'is-crit' : '', `−${p.n}`, delay); }
      if (p.kind === 'heal') { ring(p.on, 'heal', delay); say(p.on, 'is-heal', `+${p.n}`, delay); }
      if (p.kind === 'glow') ring(p.on, 'cast', delay);
      const lies = p.kind === 'fall' && piece(p.on)?.querySelector('.piece img');
      // A pixel character stays lying down, so only its picture tips over.
      if (lies) lies.animate([{ rotate: '0deg' }, { rotate: '90deg' }], { duration: 500, delay, easing: 'ease-in', fill: 'backwards' });
      else if (p.kind === 'fall') move(p.on, [{ rotate: '0deg', scale: 1, opacity: 1 }, { rotate: '95deg', scale: 0.85, opacity: 1, offset: 0.55 }, { rotate: '95deg', scale: 0.85, opacity: 0.45, offset: 0.8 }, { rotate: '0deg', scale: 1, opacity: 0.45 }], 1100, delay, 'ease-in');
      if (p.kind === 'arrive') move(p.on, [{ scale: 0.2, opacity: 0 }, { scale: 1.15, opacity: 1, offset: 0.7 }, { scale: 1, opacity: 1 }], 420, delay);
      if (p.kind === 'cheer') move(p.on, [0, -14, 0, -9, 0, -5, 0].map((y) => ({ translate: `0px ${y}px` })), 1300, delay);
    }
  }, [game]);
  return html`<span ref=${here} hidden></span>`;
}
