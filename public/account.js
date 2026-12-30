// A player's own account: a nickname, a secret code, the heroes they keep and what they have done.
import { html, useEffect, useState } from './vendor/preact-htm.js';
import { api, Confirm, Dialog, Face, Icon, post, toast } from './ui.js';
import { CONCEPTS } from './concepts.js';
import { HERO_BADGES, HERO_SHELVES, heroBadges } from './badges.js';
import { Cabinet } from './progress.js';

/** me: undefined while asking, or when accounts are off. null when nobody is signed in. run(job, data) returns the answer, or null. */
export function useAccount() {
  const [me, setMe] = useState(undefined);
  const load = () => api('/api/account').then((a) => setMe(a.me), () => {});
  useEffect(() => { load(); }, []);
  const run = async (job, data = {}) => { try { const a = await post(`/api/account/${job}`, data); if ('me' in a) setMe(a.me); return a; } catch (e) { toast(e.message); return null; } };
  return { me, load, run };
}

/** Signing in, or making an account. onDone runs once they are in. */
function SignIn({ account, onDone, onClose }) {
  const [fresh, setFresh] = useState(true), [show, setShow] = useState(false), [busy, setBusy] = useState(false);
  const send = async (e) => {
    e.preventDefault();
    const f = e.target, dialog = f.closest('dialog');
    setBusy(true);
    const a = await account.run(fresh ? 'new' : 'in', { name: f.elements.nickname.value, code: f.elements.code.value });
    setBusy(false);
    if (a) { dialog.close(); toast(`Hello ${a.me.name}!`); onDone?.(); }
  };
  return html`<${Dialog} title=${fresh ? 'Make an account' : 'Sign in'} onClose=${onClose}><form class="stack" onSubmit=${send}>
    <p>${fresh ? 'It keeps your favourite heroes, and everything they do. Pick a nickname, not your full name.' : 'Welcome back. Type your nickname and your code.'}</p>
    <label class="field"><span>Nickname</span><input name="nickname" autocomplete="username" autocapitalize="none" spellcheck="false" maxlength="30" required /></label>
    <label class="field"><span>Secret code</span><input name="code" type=${show ? 'text' : 'password'} autocomplete=${fresh ? 'new-password' : 'current-password'} autocapitalize="none" spellcheck="false" minlength="4" maxlength="64" required aria-describedby="code-help" /></label>
    <p class="muted" id="code-help">${fresh ? 'At least 4 letters or numbers. Do not use a password you use for anything else.' : 'Forgotten it? The Dungeon Master can give you a new one, in Settings.'}</p>
    <label class="check"><input type="checkbox" checked=${show} onChange=${(e) => setShow(e.target.checked)} /> Show the code</label>
    <div class="row"><button type="submit" class="btn btn--primary" disabled=${busy}>${fresh ? 'Make my account' : 'Sign in'}</button><button type="button" class="btn btn--quiet" onClick=${() => setFresh(!fresh)}>${fresh ? 'I have an account' : 'I am new here'}</button></div></form></${Dialog}>`;
}

const line = (h, srd) => `Level ${h.level} ${srd.classes[h.class]?.name ?? ''}`;
/** Every hero they keep, with a way to play each one. */
function Kept({ account, srd, onPick }) {
  const { me, run } = account, [busy, setBusy] = useState(false), [go, setGo] = useState(null);
  const play = async (e, k) => { const dialog = e.target.closest('dialog'); setBusy(true); const a = await run('bring', { id: k.id }); setBusy(false); if (a) { dialog?.close(); onPick(a.hero); if (!k.here) toast(`${k.hero.name} is here, rested and ready.`); } };
  if (!me.heroes.length) return html`<p class="muted">No heroes kept yet. Pick or make one, then press Keep this hero at the bottom of their page.</p>`;
  return html`<ul class="party">${me.heroes.map((k) => html`<li key=${k.id}><${Face} who=${k.hero} /><div><strong>${k.hero.name}</strong><p class="muted">${line(k.hero, srd)}. ${k.here ? 'At the table now.' : 'Not at this table.'}</p></div><div class="row"><button type="button" class="btn" disabled=${busy} onClick=${(e) => play(e, k)}>${k.here ? 'Play' : 'Bring to the table'}</button><button type="button" class="btn btn--quiet" aria-label=${`Stop keeping ${k.hero.name}`} onClick=${() => setGo(k)}>Let go</button></div></li>`)}</ul>
    ${go && html`<${Confirm} title=${`Stop keeping ${go.hero.name}?`} text=${`${go.here ? 'They stay at the table, but your account stops saving them.' : 'They are not at this table, so this copy goes for good.'} Your badges stay.`} action="Let go" onClose=${() => setGo(null)} onYes=${() => run('drop', { id: go.id })} />`}`;
}

/** Everything they have done, with every hero they have kept. */
function Mine({ account, srd, onPick, onClose }) {
  const { me } = account, [cabinet, setCabinet] = useState(false), got = heroBadges(me ?? {}), have = HERO_BADGES.filter(([k]) => got.includes(k)).length;
  useEffect(() => { account.load(); }, []);
  if (!me) return null;
  return html`<${Dialog} title=${me.name} wide onClose=${onClose}><div class="stack">
    <section class="block"><h2>My heroes</h2><${Kept} account=${account} srd=${srd} onPick=${onPick} /></section>
    <section class="block"><h2>What I have done</h2>
      <p class="learner"><span id="my-badges">Badges: ${have} of ${HERO_BADGES.length}</span><progress max=${HERO_BADGES.length} value=${have} aria-labelledby="my-badges"></progress></p>
      <p class="learner"><span id="my-ideas">Big ideas of D&D: ${me.learned.length} of ${CONCEPTS.length}</span><progress max=${CONCEPTS.length} value=${me.learned.length} aria-labelledby="my-ideas"></progress></p>
      <button type="button" class="btn" onClick=${() => setCabinet(true)}><${Icon} name="del-trophy-cup" /> Open my trophy cabinet</button></section>
    ${me.log.length > 0 && html`<section class="block"><h2>Lately</h2><ul>${me.log.map((d) => html`<li key=${`${d.name}${d.kind}${d.what}${d.at}`}>${d.name} ${d.kind === 'level' ? `reached level ${d.what}` : `won the badge ${HERO_BADGES.find(([k]) => k === d.what)?.[1] ?? d.what}`} <span class="muted">${new Date(d.at).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' })}</span></li>`)}</ul></section>`}
    <div class="row"><button type="button" class="btn" onClick=${async (e) => { const d = e.target.closest('dialog'); if (await account.run('out')) d.close(); }}>Sign out</button></div>
    ${cabinet && html`<${Cabinet} cases=${[{ id: 'me', name: me.name, shelves: HERO_SHELVES, list: HERO_BADGES, got, known: me.learned.length }]} onClose=${() => setCabinet(false)} />`}</div></${Dialog}>`;
}

/** On the first screen: sign in, or the heroes they keep. */
export function MyHeroes({ account, srd, onPick }) {
  const { me } = account, [open, setOpen] = useState(null);
  if (me === undefined) return null;
  return html`<section class="block"><h2>${me ? `${me.name}'s heroes` : 'Your own heroes'}</h2>
    ${me ? html`<${Kept} account=${account} srd=${srd} onPick=${onPick} />` : html`<p>Keep your favourite heroes under your own name. They wait here for the next game, with everything they have won.</p>`}
    <div class="row">${me ? html`<button type="button" class="btn" onClick=${() => setOpen('mine')}>What I have done</button><button type="button" class="btn btn--quiet" onClick=${() => account.run('out')}>Sign out</button>` : html`<button type="button" class="btn" onClick=${() => setOpen('in')}>Sign in or make an account</button>`}</div>
    ${open === 'in' && html`<${SignIn} account=${account} onClose=${() => setOpen(null)} />`}${open === 'mine' && html`<${Mine} account=${account} srd=${srd} onPick=${onPick} onClose=${() => setOpen(null)} />`}</section>`;
}

/** On a hero's page: keep this one. */
export function KeepHero({ account, h, srd, onPick }) {
  const { me, run } = account, [open, setOpen] = useState(null), kept = me?.heroes.some((k) => k.live === h.id);
  if (me === undefined) return null;
  const keep = async () => { if (await run('keep', { hero: h.id })) toast(`${h.name} is yours to keep.`); };
  return html`<section class="block"><h2>${kept ? 'Kept in your account' : 'Keep this hero'}</h2>
    <p>${kept ? `${me.name} keeps ${h.name}. New levels, badges and things are saved as you play.` : `Save ${h.name} to ${me ? 'your account' : 'an account of your own'}, and play them again in another game.`}</p>
    <div class="row">${!kept && html`<button type="button" class="btn" onClick=${() => (me ? keep() : setOpen('in'))}>Keep this hero</button>`}${me && html`<button type="button" class="btn btn--quiet" onClick=${() => setOpen('mine')}>My heroes and badges</button>`}</div>
    ${open === 'in' && html`<${SignIn} account=${account} onDone=${keep} onClose=${() => setOpen(null)} />`}${open === 'mine' && html`<${Mine} account=${account} srd=${srd} onPick=${onPick} onClose=${() => setOpen(null)} />`}</section>`;
}

/** For the Dungeon Master: who has an account, and a new code for anybody who forgot theirs. */
export function Accounts({ onClose }) {
  const [list, setList] = useState(null), [who, setWho] = useState(null), [gone, setGone] = useState(null);
  const run = async (job, said) => { try { setList(await job()); if (said) toast(said); return true; } catch (e) { toast(e.message); return false; } };
  useEffect(() => { run(() => api('/api/accounts')); }, []);
  const reset = async (e) => { e.preventDefault(); if (await run(() => post('/api/accounts/reset', { id: who, code: e.target.elements.code.value }), 'The new code works now. They sign in again on each device.')) setWho(null); };
  return html`<${Dialog} title="Players' accounts" onClose=${onClose}><div class="stack"><p>Players make these on their own screens, to keep heroes for another game. You cannot see anybody's code, but you can give them a new one.</p>
    ${!list ? html`<p role="status">Looking for accounts</p>` : !list.length ? html`<p class="muted">Nobody has one yet. It is on the players' first screen, under Your own heroes.</p>` : html`<ul class="party">${list.map((a) => html`<li key=${a.id}><div><strong>${a.name}</strong><p class="muted">${a.heroes === 1 ? '1 hero' : `${a.heroes} heroes`} kept</p>
      ${who === a.id && html`<form class="row" onSubmit=${reset}><label class="field"><span>New code for ${a.name}</span><input name="code" autocomplete="off" autocapitalize="none" spellcheck="false" minlength="4" maxlength="64" required /></label><button type="submit" class="btn btn--primary">Save</button></form>`}</div>
      <div class="row"><button type="button" class="btn" aria-expanded=${who === a.id} aria-label=${`New code for ${a.name}`} onClick=${() => setWho(who === a.id ? null : a.id)}>New code</button><button type="button" class="btn btn--quiet" aria-label=${`Delete the account ${a.name}`} onClick=${() => setGone(a)}>Delete</button></div></li>`)}</ul>`}
    ${gone && html`<${Confirm} title=${`Delete the account ${gone.name}?`} text="The heroes and badges in it go for good. Heroes at the table stay there." action="Delete account" onClose=${() => setGone(null)} onYes=${() => run(() => post('/api/accounts/remove', { id: gone.id }))} />`}</div></${Dialog}>`;
}
