// Tool tips and the first-time tour, for both screens.
// data-tip="..." explains a control on hover, keyboard focus and "What's this?". data-help="..." explains an area, in "What's this?" only.
// Placed with JavaScript because iPads before Safari 27 cannot anchor a popover to a button.
import { html, useEffect, useRef, useState } from './vendor/preact-htm.js';
import { Aloud } from './aloud.js';

let box, source = null, want = null, timer, pinned = false, helping = false, byKey = false;
const buttons = new Set();
const between = (n, min, max) => Math.max(min, Math.min(n, Math.max(min, max)));

function show(el, text, at = el.getBoundingClientRect(), pin = false) {
  hide();
  if (!box) {
    box = Object.assign(document.createElement('div'), { id: 'tip', popover: 'manual' });
    box.setAttribute('role', 'tooltip');
    document.body.append(box);
  }
  source = el;
  pinned = pin;
  box.textContent = text;
  box.showPopover();
  el.setAttribute('aria-describedby', 'tip');
  const { offsetWidth: w, offsetHeight: h } = box, above = at.top - h - 8;
  box.style.left = `${between((at.left + at.right - w) / 2, 8, innerWidth - w - 8)}px`;
  box.style.top = `${above >= 8 ? above : between(at.bottom + 8, 8, innerHeight - h - 8)}px`;
}
function hide() {
  clearTimeout(timer);
  want = null;
  if (!source) return;
  source.removeAttribute('aria-describedby');
  source = null;
  pinned = false;
  box.hidePopover();
}
function setHelping(on, button) {
  helping = on;
  document.documentElement.classList.toggle('is-helping', on);
  for (const fn of buttons) fn(on);
  if (on) show(button, 'Now press the thing you want to know about.', undefined, true);
}

document.addEventListener('pointerover', (e) => {
  if (e.pointerType !== 'mouse' || helping || pinned) return;
  const el = e.target.closest('#tip') ? source : e.target.closest('[data-tip]');
  if (el === want) return;
  want = el;
  clearTimeout(timer);
  if (el !== source) timer = setTimeout(() => { if (!el) hide(); else if (el.isConnected) { show(el, el.dataset.tip); want = el; } }, !el ? 150 : source ? 80 : 500);
});
document.addEventListener('focusin', (e) => { const el = e.target.closest('[data-tip]'); if (byKey && !helping && el) show(el, el.dataset.tip); });
document.addEventListener('focusout', () => { if (!pinned) hide(); });
document.addEventListener('scroll', () => { if (!helping) hide(); }, true);
document.addEventListener('keydown', (e) => {
  byKey = true;
  if (e.key !== 'Escape' || (!source && !helping)) return;
  // Escape puts the tip away first, and only then closes a dialog.
  e.preventDefault();
  if (helping) setHelping(false);
  hide();
}, true);
document.addEventListener('pointerdown', (e) => {
  byKey = false;
  hide();
  if (helping && !e.target.closest('[data-help-button]')) e.stopPropagation();
}, true);
document.addEventListener('mousedown', (e) => { if (helping && !e.target.closest('[data-help-button]')) e.preventDefault(); }, true);
document.addEventListener('click', (e) => {
  if (!helping || e.target.closest('[data-help-button]')) return;
  e.preventDefault();
  e.stopPropagation();
  setHelping(false);
  const inside = ({ left, right, top, bottom }) => e.clientX >= left && e.clientX <= right && e.clientY >= top && e.clientY <= bottom;
  // Fields and disabled buttons ignore presses in this mode (see styles.css), so look for one under the finger.
  const el = (e.detail ? [...e.target.querySelectorAll('[data-tip]')].findLast((x) => inside(x.getBoundingClientRect())) : null) ?? e.target.closest('[data-tip], [data-help]') ?? e.target;
  show(el, el.dataset.tip ?? el.dataset.help ?? 'There is no tip for that. Try a button or a number.', e.detail ? { left: e.clientX, right: e.clientX, top: e.clientY - 12, bottom: e.clientY + 12 } : undefined, true);
}, true);

export function HelpButton({ class: cls = 'btn', children }) {
  const [on, setOn] = useState(false), ref = useRef();
  useEffect(() => { buttons.add(setOn); return () => buttons.delete(setOn); }, []);
  return html`<button type="button" ref=${ref} class=${cls} data-help-button data-tour="help" aria-pressed=${on} aria-label=${children === '?' ? "What's this?" : null} onClick=${() => { if (helping) { setHelping(false); hide(); } else setHelping(true, ref.current); }}>${children}</button>`;
}

/** A tip shown where something first comes up, until Got it is pressed. Once on each device. */
export function Once({ id, on = true, children }) {
  const key = `dor.once.${id}`, [seen, setSeen] = useState(() => !!localStorage.getItem(key));
  return on && !seen && html`<div class="lesson once" data-read><${Aloud} /><p>${children}</p><button type="button" class="btn btn--quiet" onClick=${() => { localStorage.setItem(key, 'seen'); setSeen(true); }}>Got it</button></div>`;
}

/** Opens by itself once on each device. Returns [open, start, finish]. */
export function useTour(key) {
  const [open, setOpen] = useState(() => !localStorage.getItem(key));
  return [open, () => setOpen(true), () => { localStorage.setItem(key, 'seen'); setOpen(false); }];
}

/** Steps are { title, text, at?, tab? }. `at` names a data-tour element to light up; onStep switches to the step's tab. */
export function Tour({ steps, onStep, onClose }) {
  const ref = useRef(), card = useRef(), [i, setI] = useState(0), [spot, setSpot] = useState({}), step = steps[i], last = i === steps.length - 1;
  useEffect(() => { ref.current.showModal(); }, []);
  useEffect(() => {
    const find = () => step.at && [...document.querySelectorAll(`[data-tour="${step.at}"]`)].find((el) => el.getClientRects().length);
    const measure = () => {
      const r = find()?.getBoundingClientRect(), { offsetWidth: w, offsetHeight: h } = card.current, W = innerWidth, H = innerHeight;
      let next = { x: (W - w) / 2, y: (H - h) / 2 };
      if (r) {
        const left = Math.max(4, r.left - 6), top = Math.max(4, r.top - 6), right = Math.min(W - 4, r.right + 6), bottom = Math.min(H - 4, r.bottom + 6);
        const x = between((left + right - w) / 2, 12, W - w - 12), y = between((top + bottom - h) / 2, 12, H - h - 12);
        next = { hole: { left, top, width: Math.max(0, right - left), height: Math.max(0, bottom - top) },
          ...(bottom + h + 24 <= H ? { x, y: bottom + 12 } : top - h - 24 >= 0 ? { x, y: top - h - 12 } : left - w - 24 >= 0 ? { x: left - w - 12, y } : right + w + 24 <= W ? { x: right + 12, y } : { x, y: H - h - 12 }) };
      }
      setSpot((old) => (JSON.stringify(old) === JSON.stringify(next) ? old : next));
    };
    onStep?.(step);
    // The page needs a moment to change tab. After that, keep up with live updates and a turned iPad.
    const start = setTimeout(() => { const el = find(); el?.scrollIntoView({ block: el.offsetHeight > innerHeight * 0.6 ? 'start' : 'center' }); measure(); card.current.querySelector('h2').focus(); }, 60), keep = setInterval(measure, 250);
    return () => { clearTimeout(start); clearInterval(keep); };
  }, [i]);
  const { hole, x = 12, y = 12 } = spot;
  return html`<dialog ref=${ref} class=${`tour ${hole ? '' : 'is-plain'}`} aria-labelledby="tour-title" aria-describedby="tour-text" onClose=${onClose}>
    ${hole && html`<div class="tour-hole" style=${Object.fromEntries(Object.entries(hole).map(([k, n]) => [k, `${n}px`]))}></div>`}
    <div class="tour-card" data-read ref=${card} style=${{ left: `${x}px`, top: `${y}px` }}><p class="muted">${i + 1} of ${steps.length}</p><${Aloud} key=${i} /><h2 id="tour-title" tabindex="-1">${step.title}</h2><p id="tour-text">${step.text}</p>
      <div class="row row--between">${last ? html`<span></span>` : html`<button type="button" class="btn btn--quiet" onClick=${() => ref.current.close()}>Skip</button>`}<div class="row">${i > 0 && html`<button type="button" class="btn" onClick=${() => setI(i - 1)}>Back</button>`}<button type="button" class="btn btn--primary" onClick=${() => (last ? ref.current.close() : setI(i + 1))}>${last ? 'Start playing' : i ? 'Next' : 'Show me'}</button></div></div></div></dialog>`;
}
