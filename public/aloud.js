// Reads part of a screen out loud, with the voice that is already on the device. Nothing is sent anywhere.
import { html, useEffect, useRef, useState } from './vendor/preact-htm.js';
import { spoken } from './rules.js';

const can = 'speechSynthesis' in globalThis;
// Some browsers only load their voices once somebody has asked for them.
if (can) speechSynthesis.getVoices();
/** A voice kept on this device. Others send the words to a company to be read. undefined: the list is not ready. null: there is none. */
function voice() {
  const all = speechSynthesis.getVoices(), own = all.filter((v) => v.localService && /^en/i.test(v.lang)), here = own.filter((v) => /GB/i.test(v.lang));
  return all.length ? here.find((v) => /Daniel|Kate|Serena|Hazel|Susan/.test(v.name)) ?? here[0] ?? own.find((v) => v.default) ?? own[0] ?? null : undefined;
}
let talking = null;
const hush = () => { talking?.stop(); talking = null; if (can) speechSynthesis.cancel(); };

/** Shows or hides every speaker button on this screen. */
export const showAloud = (on) => { const { dataset } = document.documentElement; if (on) dataset.aloud = 'on'; else { delete dataset.aloud; hush(); } };

/** Reads the nearest box marked data-read, without its small links. A second press stops it. */
export function Aloud() {
  const [on, setOn] = useState(false), [none, setNone] = useState(false), me = useRef({ stop: () => setOn(false) }).current;
  useEffect(() => () => { if (talking === me) hush(); }, []);
  const press = (e) => {
    // It can sit inside a heading that opens and shuts.
    e.preventDefault();
    e.stopPropagation();
    hush();
    if (on) return;
    const area = e.currentTarget.closest('[data-read]'), own = voice();
    area.classList.add('is-read');
    const words = new SpeechSynthesisUtterance(spoken(area.innerText));
    area.classList.remove('is-read');
    if (own === null) { setNone(true); return; }
    Object.assign(words, { lang: 'en-GB', rate: 0.92, ...(own && { voice: own, lang: own.lang }) });
    words.onend = words.onerror = () => { if (talking === me) { talking = null; setOn(false); } };
    // Kept here, because some browsers forget a voice halfway through a sentence.
    me.words = words;
    talking = me;
    setOn(true);
    speechSynthesis.speak(words);
  };
  if (none) return html`<span class="aloud-none">This device has no voice of its own.</span>`;
  return can && html`<button type="button" class="aloud" aria-pressed=${on} aria-label=${on ? 'Stop reading' : 'Read it to me'} data-tip="Reads this out loud. Press again to stop." onClick=${press}><svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">${on ? html`<path fill="currentColor" d="M6 6h12v12H6z" />` : html`<path fill="currentColor" d="M3 9v6h4l5 5V4L7 9z" /><path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" d="M15.5 8.5a5 5 0 0 1 0 7M18 5.5a9 9 0 0 1 0 13" />`}</svg></button>`;
}
