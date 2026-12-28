// Optional: pretend players that talk through a local Ollama model. Nothing here runs until the Dungeon Master picks a model.
import * as R from './public/rules.js';
import { coach } from './public/lessons.js';
import { WORLDS } from './public/worlds.js';
import { hogging, parrots, places, rested, STYLES } from './public/practice.js';

export const DEFAULT_URL = process.env.OLLAMA_URL ?? 'http://localhost:11434';
const oops = (status, message) => Object.assign(new Error(message), { status });

async function ollama(url, path, body, ms) {
  let res;
  try {
    res = await fetch(new URL(path, url), { signal: AbortSignal.timeout(ms), redirect: 'error', ...(body && { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }) });
    const data = await res.json();
    if (res.ok) return data;
    console.error(`Ollama said ${res.status}: ${String(data.error).slice(0, 200)}`);
  } catch (e) {
    throw oops(502, e.name === 'TimeoutError' ? 'The AI took too long.' : 'Cannot reach Ollama. Check that it is running.');
  }
  throw Object.assign(oops(502, 'Ollama could not do that. Check that the model is still installed.'), { ollama: res.status });
}

// Ollama's cloud models run on its own servers, so they are left out: what is said at the table stays at home.
export const models = async (url) => ((await ollama(url, '/api/tags', null, 4000)).models ?? []).filter((m) => !m.remote_host && !/cloud$/.test(m.name)).map((m) => String(m.name)).sort();

// Models choose better from names than from keys.
const rollsFor = (srd) => new Map([...Object.entries(srd.skills).map(([k, s]) => [s.name, `skill:${k}`]), ...Object.entries(R.ABILITIES).map(([k, n]) => [n, `ability:${k}`])]);
const text = (v, max) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '');

/** What the model is told. It knows only what the players know: never the notes, hidden pieces or anything under fog. */
export function question(state, srd, { map: mapId, said, chat }) {
  const map = state.maps[mapId], everyone = Object.values(map?.tokens ?? {}).filter((t) => t.heroId && (state.practice.styles[t.heroId] ?? 'helpful') !== 'me').map((t) => state.heroes[t.heroId]).filter((h) => h?.hp > 0);
  // Two goes in a row is enough: then only the others are on offer.
  const others = everyone.filter((h) => h.name !== hogging(chat)), players = others.length ? others : everyone;
  if (!players.length) throw oops(400, 'Put the heroes on this map first.');
  const seen = Object.values(map.tokens).filter((t) => !t.heroId && !t.hidden && t.hp > 0 && (!map.fogOn || map.fog[t.y * map.cols + t.x] === '1')).map((t) => t.name);
  const piece = Object.values(map.tokens).find((t) => t.heroId === players[0].id), spots = new Map(places(state, map, piece, chat).reverse().map((p) => [p.name, p.went]));
  const calm = rested(chat), rolls = calm ? [] : [...rollsFor(srd).keys()], names = players.map((h) => h.name);
  const system = `You play the players in a family tabletop game, so that a beginner Dungeon Master can rehearse. The person writing to you is the Dungeon Master.
The world: ${WORLDS[state.world]?.story ?? WORLDS.fantasy.story}.
The heroes you play:
${players.map((h) => { const [n, about] = STYLES[state.practice.styles[h.id] ?? 'helpful']; return `- ${h.name}: ${srd.species[h.species].name} ${srd.classes[h.class].name}. ${n}: ${about}`; }).join('\n')}
Place: ${map.name}. ${map.told ? text(map.scene?.read, 1500) : ''}
Creatures they can see: ${seen.join(', ') || 'none'}.
${map.scene?.goal ? `What they came to do: ${text(map.scene.goal, 300)}\n` : ''}Rules for you:
- Pick the one hero who would react first. Do not always pick the same one.
- "says" is what that player says, in one or two short sentences. React to what the Dungeon Master just said. Say what the hero tries, or ask a question.
- Always do something new. Never repeat or reword a line from earlier, and never say the Dungeon Master's words back. If something has been tried or answered, move on: get closer to what they came to do.
- Never decide what happens, never add things to the place, never describe results, and never speak as the Dungeon Master or a monster.
- Keep it friendly and funny, fit for an 8-year-old. Use plain British English.
- "tries" is what the hero does, in a few words, such as "listens at the door", or "only talks".
- "goes" is where the hero walks, from the places on offer. Pick one whenever they go, run, follow, cross, climb or have a closer look, and make "says" fit it. Use "stays" for talk.
- "roll" is the check for what the hero tries. Looking, listening, sneaking, climbing, forcing, picking a lock, calming, persuading and working something out all need one: for example, listening is Perception, looking for traps is Investigation, sneaking is Stealth, a lock is Sleight of Hand and calming an animal is Animal Handling. Use "none" only for plain talk, a question or something that cannot fail. "target" is 10 for easy, 15 for tricky or 20 for hard.
${calm ? '- This time nobody rolls. The hero talks, plans or asks something, and "roll" is "none".\n' : ''}- "tip" is one short, kind sentence that teaches the Dungeon Master: how to answer this player.
- "answer" is what the Dungeon Master says back, in two short sentences. When there is a roll, "answer" is for a good roll, and "fail" is for a bad roll: the story still moves on, but with a new problem. With no roll, leave "fail" empty. Both must be about the thing the player tried. Call the players "you". Say what the place, a creature or a person does, with one thing to see, hear or smell. Never say what a hero does or feels. Finish with "What do you do?" For example: "The rat drops the cheese and squeaks. You hear more squeaks behind the wall. What do you do?"`;
  const past = (Array.isArray(chat) ? chat : []).slice(-10).map((c) => ({ role: c?.who === 'dm' ? 'user' : 'assistant', content: text(c?.text, 400) })).filter((c) => c.content);
  return {
    players, spots, messages: [{ role: 'system', content: system }, ...past, { role: 'user', content: text(said, 1500) || 'What do you do?' }],
    format: { type: 'object', properties: { hero: { type: 'string', enum: names }, says: { type: 'string' }, tries: { type: 'string' }, goes: { type: 'string', enum: [...spots.keys(), 'stays'] }, roll: { type: 'string', enum: [...rolls, 'none'] }, target: { type: 'integer', enum: [10, 15, 20] }, tip: { type: 'string' }, answer: { type: 'string' }, fail: { type: 'string' } }, required: ['hero', 'says', 'tries', 'goes', 'roll', 'target', 'tip', 'answer', 'fail'] },
  };
}

/** Checks the answer before anyone sees it: models make things up. */
export function answer(content, players, srd, spots = new Map()) {
  let a;
  try { a = JSON.parse(content); } catch { a = null; }
  const h = players.find((x) => x.name === a?.hero) ?? players[0], says = text(a?.says, 300), key = rollsFor(srd).get(a?.roll);
  if (!says) throw oops(502, 'The AI gave an answer that made no sense.');
  return { says: `${h.name}: ${says}`, how: text(a.tip, 240), answer: text(a.answer, 400), hero: h.id, ...(spots.has(a.goes) && { goes: spots.get(a.goes) }), ...(key && { ask: { heroIds: [h.id], who: h.name, key, label: a.roll, success: text(a.answer, 400), fail: text(a.fail, 400), dc: [10, 15, 20].includes(a.target) ? a.target : 15 } }) };
}

export async function talk(state, srd, body) {
  if (!state.practice || !state.ai?.model) throw oops(400, 'Pick an AI model first.');
  const { players, spots, messages, format } = question(state, srd, body), ask = { model: state.ai.model, messages, format, stream: false, keep_alive: '30m', options: { temperature: 0.9, num_predict: 500 } };
  // The first answer is slow, because the model has to load. Some models refuse the think setting.
  const go = async () => answer((await ollama(state.ai.url, '/api/chat', { ...ask, think: false }, 180000).catch((e) => { if (e.ollama === 400) return ollama(state.ai.url, '/api/chat', ask, 180000); throw e; })).message?.content, players, srd, spots);
  const said = text(body.said, 1500), heard = [...(Array.isArray(body.chat) ? body.chat : []).slice(-10), { who: 'dm', text: said }], again = (a) => parrots(a.says.replace(/^[^:]*: /, ''), heard);
  let out = await go();
  // Small models get stuck on a line. They get one more try, and then the built-in players take over.
  if (again(out)) { messages.push({ role: 'assistant', content: out.says }, { role: 'user', content: 'Somebody has said that already. Say something new: another hero tries a different thing.' }); out = await go(); }
  if (again(out)) throw oops(502, 'The AI kept saying the same thing.');
  // Judging what the Dungeon Master said is left to fixed rules: small models miss plain mistakes.
  return { ...out, how: `${said && !body.ready ? `${coach(said)} ` : ''}${out.how}`.trim() };
}

/** A first draft of a scene, for the Dungeon Master to change. */
export async function draft(state, srd, body) {
  if (!state.ai?.model) throw oops(400, 'Pick an AI model first.');
  const map = state.maps[body.map], rolls = rollsFor(srd);
  if (!map) throw oops(400, 'That map is not here any more.');
  const foes = [...new Set(Object.values(map.tokens).filter((t) => !t.heroId).map((t) => t.base ?? t.name))].join(', ') || 'none yet';
  const lines = { type: 'array', items: { type: 'string' }, minItems: 3, maxItems: 3 };
  const format = { type: 'object', properties: { read: { type: 'string' }, notes: { type: 'string' }, ideas: lines, rolls: { type: 'array', minItems: 3, maxItems: 3, items: { type: 'object', properties: { label: { type: 'string' }, skill: { type: 'string', enum: [...rolls.keys()] }, target: { type: 'integer', enum: [10, 13, 15] }, success: { type: 'string' }, fail: { type: 'string' } }, required: ['label', 'skill', 'target', 'success', 'fail'] } } }, required: ['read', 'notes', 'ideas', 'rolls'] };
  const system = `You write one scene of a family tabletop adventure for a beginner Dungeon Master. The players are aged 8 and up. Use plain, friendly British English with some humour. No gore.
The world: ${WORLDS[state.world]?.story ?? WORLDS.fantasy.story}.
Place: ${map.name}. Creatures on the map: ${foes}.
- "read" is read aloud to the players: three or four short sentences with something to see, hear and smell. Never say what the heroes do or feel. End on something that makes them want to act.
- "notes" is for the Dungeon Master only: what is really going on, what the creatures want, a way to win without fighting, and a reward. Three or four short sentences.
- "ideas" are three small surprises, one sentence each.
- "rolls" are three things the heroes might try. "label" is a few words, such as "Listen at the door". "success" and "fail" are one sentence each, read to the player. A fail still moves the story on.`;
  const ask = { model: state.ai.model, messages: [{ role: 'system', content: system }, { role: 'user', content: text(body.idea, 500) || 'Surprise me.' }], format, stream: false, keep_alive: '30m', options: { temperature: 0.9, num_predict: 1500 } };
  const data = await ollama(state.ai.url, '/api/chat', { ...ask, think: false }, 180000).catch((e) => { if (e.ollama === 400) return ollama(state.ai.url, '/api/chat', ask, 180000); throw e; });
  let a;
  try { a = JSON.parse(data.message?.content); } catch { a = null; }
  const list = (v) => (Array.isArray(v) ? v : []);
  if (!text(a?.read, 1500)) throw oops(502, 'The AI gave an answer that made no sense.');
  return { read: text(a.read, 1500), notes: text(a.notes, 2000), ideas: list(a.ideas).slice(0, 5).map((x) => text(x, 300)).filter(Boolean),
    rolls: list(a.rolls).slice(0, 5).filter((q) => rolls.has(q?.skill) && text(q.label, 80)).map((q) => ({ label: text(q.label, 80), key: rolls.get(q.skill), dc: [10, 13, 15].includes(q.target) ? q.target : 13, success: text(q.success, 500), fail: text(q.fail, 500) })) };
}
