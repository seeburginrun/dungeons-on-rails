// Travelling: the Dungeon Master's side, the players' side, and a line for the table.
import { html, useState } from './vendor/preact-htm.js';
import { act, Dialog, Pills } from './ui.js';
import { JOBS, NOTICE, PACES, skyOf } from './road.js';

export function StartRoad({ teach, to, onClose }) {
  const [days, setDays] = useState(2), go = async (e) => { const d = e.target.closest('dialog'); if (await act('road', { start: days })) d.close(); };
  return html`<${Dialog} title="On the road" onClose=${onClose}><div class="stack">
    ${teach && html`<p class="lesson"><strong>Make the journey a scene</strong> You can always say “three days later, you arrive”. Do that when everyone wants to get there. Play the road when you want the world to feel big, or the heroes to talk. One small thing for each day is plenty.</p>`}
    <p>Each day has some weather, a job for each hero, and one thing that each of them notices. It takes about 5 minutes a day.</p>
    <${Pills} label=${to ? `How many days to ${to}?` : 'How many days?'} options=${[1, 2, 3, 4, 5].map((n) => [n, String(n)])} value=${days} onPick=${setDays} />
    <div class="row row--end"><button type="button" class="btn btn--primary" onClick=${go}>Set off</button></div></div></${Dialog}>`;
}

/** Today on the road, for the Dungeon Master. next: the place they are walking to. */
export function RoadBlock({ game, next, teach, stuck }) {
  const r = game.road, heroes = Object.values(game.heroes).filter((h) => h.hp > 0);
  if (!r) return null;
  const last = r.day === r.days, [sky, words] = skyOf(r, game.world);
  const ask = (h, k) => { const [label, key, paced, success, fail] = JOBS[k]; act('askRoll', { heroIds: [h.id], key, dc: 10, label, success, fail, adv: paced ? PACES[r.pace][2] : 'normal' }); };
  const over = async () => { if (await act('road', { next: true }) && last && next) act('travel', { map: next.id }); };
  return html`<section class="block"><h2>Day ${r.day} of ${r.days} on the road</h2>
    <p class="say">${words}</p><div class="row"><span class="muted">${sky}</span><button type="button" class="btn btn--quiet" disabled=${!!game.encounter} onClick=${() => act('road', { sky: true })}>Other weather</button></div>
    ${teach && html`<p class="lesson"><strong>Ask, then listen</strong> Ask the players how fast they go, and who does what. Pick one or two jobs to roll for, not all of them. Then ask each player what they notice. You did not plan it, and now it is part of your world.</p>`}
    <${Pills} label="How fast do they go?" options=${Object.entries(PACES).map(([k, [n, about]]) => [k, n, about])} value=${r.pace} onPick=${(pace) => act('road', { pace })} /><p class="muted">${PACES[r.pace][1]}</p>
    <ul class="waiting">${heroes.map((h) => { const k = r.jobs[h.id], busy = k && game.requests.some((q) => q.label === JOBS[k][0] && q.heroIds.includes(h.id) && !q.results[h.id]); return html`<li key=${h.id}><span><strong>${h.name}</strong>${k ? `: ${JOBS[k][0].toLowerCase()}` : ' has no job yet'}${r.saw[h.id] && html`<span class="skill-help">Notices: ${r.saw[h.id]}</span>`}</span>
      ${k && html`<button type="button" class="btn" disabled=${busy} onClick=${() => ask(h, k)}>${busy ? 'Waiting' : 'Ask for the roll'}</button>`}</li>`; })}</ul>
    <div class="row"><button type="button" class="btn btn--primary" disabled=${!!game.encounter} data-tip=${last ? 'The journey goes in the journal.' : 'A long rest: everyone gets their HP and magic back. The day goes in the journal.'} onClick=${over}>${!last ? 'Sleep until morning' : next ? `They arrive at ${next.name}` : 'They arrive'}</button><button type="button" class="btn" onClick=${stuck}>Something happens</button><button type="button" class="btn btn--quiet" onClick=${() => act('road', { stop: true })}>Stop the journey</button></div></section>`;
}

/** A player's day: one job, and one thing they notice. */
export function Trek({ game, hero }) {
  const r = game.road, mine = r?.saw[hero.id] ?? '', [text, setText] = useState(''), [ask] = useState(() => NOTICE[Math.floor(Math.random() * NOTICE.length)]);
  if (!r) return null;
  const send = async (e) => { e.preventDefault(); if (text.trim() && await act('trek', { hero: hero.id, saw: text })) setText(''); };
  return html`<section class="now"><h2>Day ${r.day} of ${r.days} on the road</h2><p>${skyOf(r, game.world)[1]}</p>
    <${Pills} label="What is your job today?" options=${Object.entries(JOBS).map(([k, [n]]) => [k, n])} value=${r.jobs[hero.id]} onPick=${(job) => act('trek', { hero: hero.id, job })} />
    ${mine ? html`<p><strong>You notice:</strong> ${mine}</p>` : html`<form class="stack" onSubmit=${send}><label class="field"><span>What do you notice on the way? ${ask}, perhaps.</span><input name="saw" autocomplete="off" maxlength="140" value=${text} onInput=${(e) => setText(e.target.value)} /></label><div class="row"><button type="submit" class="btn btn--primary" disabled=${!text.trim()}>Tell everyone</button></div></form>`}</section>`;
}

/** For the map in the middle: where they are on the way, and what everybody saw. */
export const RoadLine = ({ game }) => game.road && html`<div class="story-line"><strong>Day ${game.road.day} of ${game.road.days} on the road</strong><span>${skyOf(game.road, game.world)[1]}</span>${Object.entries(game.road.saw).filter(([h]) => game.heroes[h]).map(([h, t]) => html`<span key=${h}>${game.heroes[h].name} notices: ${t}</span>`)}</div>`;
