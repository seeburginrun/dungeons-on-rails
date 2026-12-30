import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { newState } from '../game.js';
import { CLASS_BLURB, PROPS, SPECIES_BLURB } from '../public/rules.js';
import { itemPicture } from '../public/rules.js';
import { WORLDS } from '../public/worlds.js';
import { BOOKS } from '../open5e.js';
import { createApp } from '../server.js';

test('server: PIN, roles, uploads, live updates, saving', { timeout: 20000 }, async (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'dor-'));
  let app = createApp(dir), base;
  const start = () => new Promise((ok) => app.listen(0, '127.0.0.1', () => { base = `http://127.0.0.1:${app.address().port}`; ok(); }));
  const stop = () => new Promise((ok) => { app.close(ok); app.closeAllConnections(); });
  t.after(async () => { await stop(); rmSync(dir, { recursive: true, force: true }); });
  await start();
  const post = (path, data, cookie = '') => fetch(base + path, { method: 'POST', headers: { 'content-type': 'application/json', cookie }, body: JSON.stringify(data) });

  assert.equal((await post('/api/action', { type: 'addMap', name: 'x', cols: 5, rows: 5 })).status, 400);
  assert.equal((await fetch(`${base}/api/monsters`)).status, 403);
  assert.equal((await fetch(`${base}/api/adventures`)).status, 403);
  assert.equal((await fetch(`${base}/api/action`, { method: 'POST', body: '{}' })).status, 415);
  const cookie = (await post('/api/login', { pin: '2468' })).headers.get('set-cookie').split(';')[0];
  assert.equal((await post('/api/action', { type: 'addMap', name: 'Cave', cols: 5, rows: 5 }, cookie)).status, 200);
  assert.equal((await fetch(`${base}/api/monsters`, { headers: { cookie } })).status, 200);

  for (const path of ['/..%2fserver.js', '/..%5cserver.js', '/uploads/..%2fstate.json', '/%2e%2e/monsters.json']) assert.equal((await fetch(base + path)).status, 404, path);
  assert.match(await (await fetch(`${base}/table`)).text(), /table\.js/);
  const put = (body) => fetch(`${base}/api/upload`, { method: 'PUT', headers: { 'content-type': 'image/png' }, body });
  assert.equal((await put('<script>')).status, 415);
  const { file } = await (await put(Buffer.from('89504e470d0a1a0a', 'hex'))).json();
  assert.equal((await fetch(`${base}/uploads/${file}`)).headers.get('content-type'), 'image/png');

  const events = await fetch(`${base}/api/events?dm`), reader = events.body.getReader();
  const first = new TextDecoder().decode((await reader.read()).value);
  assert.ok(first.includes('"dm":false'));
  await post('/api/action', { type: 'showMap', map: 'nope' }, cookie);
  await post('/api/action', { type: 'settings', name: 'Dragon night' }, cookie);
  // An update from an earlier action may arrive first.
  let live = '';
  while (!live.includes('Dragon night')) {
    const { value, done } = await reader.read();
    assert.ok(!done, 'the live updates stopped');
    live += new TextDecoder().decode(value);
  }
  await reader.cancel();

  const { map } = await (await post('/api/action', { type: 'addMap', name: 'Den', cols: 9, rows: 9 }, cookie)).json();
  await post('/api/action', { type: 'addMonster', map, monster: 'owlbear' }, cookie);
  writeFileSync(join(dir, 'uploads', 'monsters', 'owlbear.png'), Buffer.from('89504e470d0a1a0a', 'hex'));
  await stop();
  app = createApp(dir);
  await start();
  assert.equal((await (await fetch(`${base}/api/me`, { headers: { cookie } })).json()).dm, true);
  // A picture dropped in the folder is used after a restart, on maps that already have that monster too.
  const { portrait } = (await (await fetch(`${base}/api/monsters`, { headers: { cookie } })).json()).owlbear;
  assert.equal((await fetch(`${base}/uploads/${portrait}`)).headers.get('content-type'), 'image/png');
  assert.equal(Object.values(JSON.parse(readFileSync(join(dir, 'state.json'), 'utf8')).maps[map].tokens)[0].monster, 'owlbear');
  const after = await fetch(`${base}/api/events?dm`, { headers: { cookie } }), r2 = after.body.getReader();
  assert.ok(new TextDecoder().decode((await r2.read()).value).includes(portrait));
  await r2.cancel();
  for (let i = 0; i < 5; i++) assert.equal((await post('/api/login', { pin: '0000' })).status, 403);
  assert.equal((await post('/api/login', { pin: '2468' })).status, 429);
});

test('heroes with no picture get the one for their class and species', { timeout: 20000 }, async (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'dor-'));
  const hero = (id, portrait) => ({ id, name: id, class: 'wizard', species: 'elf', portrait });
  writeFileSync(join(dir, 'state.json'), JSON.stringify({ ...newState(), heroes: { a: hero('a', null), b: hero('b', 'mine.png') } }));
  mkdirSync(join(dir, 'uploads', 'heroes'), { recursive: true });
  writeFileSync(join(dir, 'uploads', 'heroes', 'wizard-elf.jpg'), 'x');
  const app = createApp(dir);
  t.after(async () => { await new Promise((ok) => { app.close(ok); app.closeAllConnections(); }); rmSync(dir, { recursive: true, force: true }); });
  await new Promise((ok) => app.listen(0, '127.0.0.1', ok));
  const base = `http://127.0.0.1:${app.address().port}`, reader = (await fetch(`${base}/api/events`)).body.getReader();
  const { heroes } = JSON.parse(/data: (.*)/.exec(new TextDecoder().decode((await reader.read()).value))[1]);
  await reader.cancel();
  assert.match(heroes.a.stock, /^heroes\/wizard-elf\.jpg\?v=\d+$/);
  assert.equal((await fetch(`${base}/uploads/${heroes.a.stock}`)).headers.get('content-type'), 'image/jpeg');
  assert.equal(heroes.b.portrait, 'mine.png');
});

test('the adventures and backups survive a missing folder', { timeout: 20000 }, async (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'dor-')), app = createApp(dir);
  t.after(async () => { await new Promise((ok) => { app.close(ok); app.closeAllConnections(); }); rmSync(dir, { recursive: true, force: true }); });
  await new Promise((ok) => app.listen(0, '127.0.0.1', ok));
  const base = `http://127.0.0.1:${app.address().port}`;
  const cookie = (await fetch(`${base}/api/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{"pin":"2468"}' })).headers.get('set-cookie').split(';')[0];
  for (const f of ['adventures', 'backups']) rmSync(join(dir, f), { recursive: true, force: true });
  for (const [path, least] of [['adventures', 6], ['backups', 0]]) {
    const res = await fetch(`${base}/api/${path}`, { headers: { cookie } });
    assert.equal(res.status, 200, path);
    assert.ok(Object.values(await res.json()).length >= least);
  }
});

test('the family can swap a picture, and put the first one back', { timeout: 20000 }, async (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'dor-')), app = createApp(dir);
  t.after(async () => { await new Promise((ok) => { app.close(ok); app.closeAllConnections(); }); rmSync(dir, { recursive: true, force: true }); });
  await new Promise((ok) => app.listen(0, '127.0.0.1', ok));
  const base = `http://127.0.0.1:${app.address().port}`, post = (path, data, cookie = '') => fetch(base + path, { method: 'POST', headers: { 'content-type': 'application/json', cookie }, body: JSON.stringify(data) });
  const cookie = (await post('/api/login', { pin: '2468' })).headers.get('set-cookie').split(';')[0], png = Buffer.from('89504e470d0a1a0a', 'hex');
  const swap = (path, method, body, who = cookie) => fetch(`${base}/api/pictures/${path}`, { method, headers: { 'content-type': 'image/png', cookie: who }, body });
  const owlbear = async () => (await (await fetch(`${base}/api/monsters`, { headers: { cookie } })).json()).owlbear.portrait;
  const first = await owlbear();
  assert.equal((await fetch(`${base}/uploads/${first}`)).headers.get('content-type'), 'image/jpeg', 'a new copy of DoR has pictures');
  const { map } = await (await post('/api/action', { type: 'addMap', name: 'Den', cols: 9, rows: 9 }, cookie)).json();
  await post('/api/action', { type: 'addMonster', map, monster: 'owlbear' }, cookie);
  assert.equal((await swap('monsters/owlbear', 'PUT', png, '')).status, 403);
  assert.equal((await swap('monsters/owlbear', 'PUT', '<script>')).status, 415);
  for (const bad of ['monsters/nobody', 'monsters/..%2f..%2fstate', 'nowhere/owlbear', 'monsters/constructor']) assert.equal((await swap(bad, 'PUT', png)).status, 404, bad);
  assert.ok((await (await swap('monsters/owlbear', 'PUT', png)).json()).monsters.find((p) => p.key === 'owlbear').own);
  assert.match(await owlbear(), /owlbear\.png/);
  assert.equal(Object.values(JSON.parse(readFileSync(join(dir, 'state.json'), 'utf8')).maps[map].tokens)[0].portrait, await owlbear());
  assert.equal((await fetch(`${base}/uploads/${await owlbear()}`)).headers.get('content-type'), 'image/png');
  assert.equal((await swap('monsters/owlbear', 'DELETE')).status, 200);
  assert.equal(await owlbear(), first);
});

test('the hero prompts cover every class and species once', () => {
  const ids = [...readFileSync(join(import.meta.dirname, '..', 'hero-prompts.md'), 'utf8').matchAll(/<!-- (.*?) -->/g)].flatMap((m) => m[1].split(' '));
  assert.equal(new Set(ids.filter((k) => k.startsWith('toh-'))).size, BOOKS.toh.species);
  assert.deepEqual(ids.filter((k) => !k.startsWith('toh-')).sort(), Object.keys(CLASS_BLURB).flatMap((c) => Object.keys(SPECIES_BLURB).map((s) => `${c}-${s}`)).sort());
});

test('server: AI players talk through Ollama, only for the Game Master', { timeout: 20000 }, async (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'dor-')), asked = [];
  let broken = false;
  const fake = createServer(async (req, res) => {
    let body = '';
    for await (const part of req) body += part;
    const data = body && JSON.parse(body);
    if (data) asked.push(data);
    const say = (status, out) => { res.writeHead(status, { 'content-type': 'application/json' }); res.end(JSON.stringify(out)); };
    if (req.url === '/api/tags') return say(200, { models: [{ name: 'tiny:1b' }, { name: 'huge:cloud' }] });
    if (data.format.properties.read) return say(200, { message: { content: JSON.stringify({ read: 'It beeps.', notes: 'Dave.', ideas: ['A spoon.', 7], rolls: [{ label: 'Listen', skill: 'Perception', target: 10, success: 'Beep', fail: 'Boop' }, { label: 'Fly', skill: 'constructor', target: 10 }] }) } });
    if (broken) return say(500, { error: 'out of memory' });
    if ('think' in data) return say(400, { error: 'does not support thinking' });
    say(200, { message: { content: JSON.stringify({ hero: data.format.properties.hero.enum[0], says: 'I knock.', roll: 'none', target: 10, tip: 'Say who answers.' }) } });
  });
  const app = createApp(dir), listen = (s) => new Promise((ok) => s.listen(0, '127.0.0.1', () => ok(`http://127.0.0.1:${s.address().port}`)));
  const base = await listen(app), url = await listen(fake);
  t.after(async () => { for (const s of [app, fake]) await new Promise((ok) => { s.close(ok); s.closeAllConnections(); }); rmSync(dir, { recursive: true, force: true }); });
  const post = (path, data, cookie = '') => fetch(base + path, { method: 'POST', headers: { 'content-type': 'application/json', cookie }, body: JSON.stringify(data) });
  const cookie = (await post('/api/login', { pin: '2468' })).headers.get('set-cookie').split(';')[0], act = async (type, data) => (await post('/api/action', { type, ...data }, cookie)).json();
  assert.equal((await fetch(`${base}/api/ai`)).status, 403);
  assert.equal((await post('/api/ai/talk', {})).status, 403);
  await act('startPractice', { party: 'ready' });
  const { map } = await act('addMap', { name: 'Cave', cols: 9, rows: 9 });
  await act('addHeroes', { map });
  assert.equal((await post('/api/ai/talk', { map, said: 'Hi' }, cookie)).status, 400, 'no model picked');
  await act('ai', { url, model: 'tiny:1b' });
  assert.deepEqual(await (await fetch(`${base}/api/ai`, { headers: { cookie } })).json(), { url, models: ['tiny:1b'] });
  const said = await (await post('/api/ai/talk', { map, said: 'A door. What do you do?' }, cookie)).json();
  assert.match(said.says, /: I knock\.$/);
  assert.match(said.how, /Say who answers\.$/);
  assert.equal(asked.at(-1).messages.at(-1).content, 'A door. What do you do?');
  assert.equal((await post('/api/ai/draft', { map })).status, 403);
  const wrote = await (await post('/api/ai/draft', { map, idea: 'a robot' }, cookie)).json();
  assert.deepEqual(wrote, { read: 'It beeps.', notes: 'Dave.', ideas: ['A spoon.'], rolls: [{ label: 'Listen', key: 'skill:perception', dc: 10, success: 'Beep', fail: 'Boop' }] });
  await act('updateScene', { map, scene: wrote });
  broken = true;
  assert.equal((await post('/api/ai/talk', { map, said: 'Hi' }, cookie)).status, 502);
});

test('server: home-made adventures are kept as files', { timeout: 20000 }, async (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'dor-')), app = createApp(dir);
  t.after(async () => { await new Promise((ok) => { app.close(ok); app.closeAllConnections(); }); rmSync(dir, { recursive: true, force: true }); });
  const base = await new Promise((ok) => app.listen(0, '127.0.0.1', () => ok(`http://127.0.0.1:${app.address().port}`)));
  const post = (path, data, cookie = '') => fetch(base + path, { method: 'POST', headers: { 'content-type': 'application/json', cookie }, body: JSON.stringify(data) });
  const cookie = (await post('/api/login', { pin: '2468' })).headers.get('set-cookie').split(';')[0], list = async () => (await (await fetch(`${base}/api/adventures`, { headers: { cookie } })).json()).filter((a) => a.own);
  const adventure = { ...JSON.parse(readFileSync(new URL('../adventures/1-rats-of-barrel-inn.json', import.meta.url))), name: '../../Évil name' };
  assert.equal((await post('/api/adventures', { adventure })).status, 403);
  assert.equal((await post('/api/adventures', { adventure: { ...adventure, world: 'nope' } }, cookie)).status, 400);
  assert.equal((await post('/api/adventures', { adventure: { ...adventure, about: '' } }, cookie)).status, 400);
  assert.equal((await post('/api/adventures', { adventure }, cookie)).status, 200);
  writeFileSync(join(dir, 'adventures', 'broken.json'), '{');
  const [mine, ...others] = await list();
  assert.equal(others.length, 0);
  assert.equal(mine.own, 'e-vil-name.json');
  assert.equal((await post('/api/adventures', { remove: '../state.json' }, cookie)).status, 404);
  assert.equal((await post('/api/adventures', { remove: mine.own }, cookie)).status, 200);
  assert.equal((await list()).length, 0);
  // The story that is only for paper: its maps come back ready to print, and nothing lands on the table.
  const paper = (name) => fetch(`${base}/api/paper?${new URLSearchParams({ name, players: 3 })}`, { headers: { cookie } });
  assert.equal((await fetch(`${base}/api/paper?name=The+Midnight+Baker&players=3`)).status, 403);
  assert.equal((await paper('The Rats of Barrel Inn')).status, 404);
  const maps = Object.values((await (await paper('The Midnight Baker')).json()).maps);
  assert.deepEqual(maps.map((m) => m.name), ['The Old Windmill', 'The Buried Bakery']);
  assert.ok(maps.every((m) => Object.keys(m.tokens).length && m.scene.read));
});

test('map and item pictures reach the players, and fantasy items stay out of a world that looks different', { timeout: 20000 }, async (t) => {
  WORLDS.moon = { ...WORLDS.epic, plain: true };
  t.after(() => { delete WORLDS.moon; });
  const seen = async (world) => {
    const dir = mkdtempSync(join(tmpdir(), 'dor-'));
    writeFileSync(join(dir, 'state.json'), JSON.stringify({ ...newState(), world }));
    for (const f of ['ground/fantasy-floor.jpg', 'ground/moon-floor.jpg', 'items/longsword.jpg', 'items/moon-longsword.jpg', 'props/fantasy-chest.png', 'props/moon-chest.png']) { mkdirSync(join(dir, 'uploads', f.split('/')[0]), { recursive: true }); writeFileSync(join(dir, 'uploads', f), 'x'); }
    const app = createApp(dir);
    t.after(async () => { await new Promise((ok) => { app.close(ok); app.closeAllConnections(); }); rmSync(dir, { recursive: true, force: true }); });
    await new Promise((ok) => app.listen(0, '127.0.0.1', ok));
    const reader = (await fetch(`http://127.0.0.1:${app.address().port}/api/events`)).body.getReader();
    const { art } = JSON.parse(/data: (.*)/.exec(new TextDecoder().decode((await reader.read()).value))[1]);
    await reader.cancel();
    return art;
  };
  const [fantasy, moon] = await Promise.all([seen('fantasy'), seen('moon')]);
  assert.match(fantasy.ground.floor, /^ground\/fantasy-floor\.jpg\?v=\d+$/);
  assert.match(fantasy.items.longsword, /^items\/longsword\.jpg/);
  assert.match(moon.ground.floor, /^ground\/moon-floor\.jpg/);
  assert.ok(Object.values(moon.items).every((url) => url.startsWith('items/moon-')));
  assert.match(moon.items.longsword, /moon-longsword/);
  assert.match(moon.props.chest, /moon-chest/);
  assert.match(fantasy.props.chest, /fantasy-prop-chest/);
});

test('monsters and heroes stand on the map as pixel characters, unless that is turned off', { timeout: 20000 }, async (t) => {
  const seen = async (more) => {
    const dir = mkdtempSync(join(tmpdir(), 'dor-')), piece = { id: 'w', name: 'Wolf', monster: 'wolf', size: 1, x: 1, y: 1, hp: 5, maxHp: 5, conditions: [], attacks: [] };
    writeFileSync(join(dir, 'state.json'), JSON.stringify({ ...newState(), ...more, activeMap: 'm', maps: { m: { id: 'm', name: 'M', cols: 4, rows: 4, terrain: '.'.repeat(16), fog: '1'.repeat(16), fogOn: false, image: null, props: {}, tokens: { w: piece } } } }));
    mkdirSync(join(dir, 'uploads', 'pieces'), { recursive: true });
    for (const f of ['wolf', 'fantasy-prop-barrel', 'epic-prop-barrel']) writeFileSync(join(dir, 'uploads', 'pieces', `${f}.png`), 'x');
    const app = createApp(dir);
    t.after(async () => { await new Promise((ok) => { app.close(ok); app.closeAllConnections(); }); rmSync(dir, { recursive: true, force: true }); });
    await new Promise((ok) => app.listen(0, '127.0.0.1', ok));
    const reader = (await fetch(`http://127.0.0.1:${app.address().port}/api/events`)).body.getReader();
    let text = '';
    while (!text.includes('\n\n')) text += new TextDecoder().decode((await reader.read()).value);
    await reader.cancel();
    const v = JSON.parse(/data: (.*)/.exec(text)[1]);
    return { ...v.map.tokens.w, barrel: v.art.props.barrel, rug: v.art.decor.rug };
  };
  const [on, off] = await Promise.all([seen({}), seen({ pixels: false })]);
  assert.match(on.piece, /^pieces\/wolf\.png\?v=/);
  assert.match(on.portrait, /^monsters\/wolf\./);
  assert.equal(off.piece, undefined);
  assert.match(on.barrel, /^pieces\/fantasy-prop-barrel\./);
  assert.match(on.rug, /^pieces\/fantasy-decor-rug\./);
  assert.match(off.barrel, /^props\/fantasy-barrel\./);
  assert.match(off.rug, /^decor\/fantasy-rug\./);
});

test('there is a prompt for every world, weapon, armour and piece of starting gear', () => {
  const ids = (f) => [...readFileSync(join(import.meta.dirname, '..', f), 'utf8').matchAll(/<!-- (.*?) -->/g)].flatMap((m) => m[1].split(' '));
  const items = ids('item-prompts.md'), ground = ids('map-prompts.md'), srd = JSON.parse(readFileSync(join(import.meta.dirname, '..', 'public', 'srd.json'), 'utf8'));
  assert.equal(new Set(items).size, 117);
  // ChatGPT would not paint the sheet with the guns in it, so those two have no picture.
  for (const id of [...Object.keys(srd.weapons).filter((k) => !['musket', 'pistol'].includes(k)), ...Object.keys(srd.armors), 'shield']) assert.ok(items.includes(id), id);
  for (const x of [...Object.values(srd.classes), ...Object.values(srd.backgrounds)]) for (const g of x.kit.gear) assert.ok(itemPicture(g.name, items), g.name);
  for (const w of Object.keys(WORLDS)) assert.equal(ground.filter((g) => g.startsWith(`${w}-`)).length, 12);
  const props = ids('prop-prompts.md'), worlds = ids('world-prompts.md');
  assert.equal(new Set(worlds).size, worlds.length);
  for (const w of Object.keys(WORLDS)) for (const p of [...Object.keys(PROPS), 'chest-open']) assert.ok(props.includes(`${w}-${p}`), `${w}-${p}`);
  for (const w of Object.keys(WORLDS).filter((x) => WORLDS[x].plain)) {
    for (const k of Object.keys(WORLDS[w].monsters)) assert.ok(worlds.includes(`${w}-${k}`), `${w}-${k}`);
    for (const c of Object.keys(CLASS_BLURB)) for (const s of Object.keys(SPECIES_BLURB)) assert.ok(worlds.includes(`${w}-${c}-${s}`), `${w}-${c}-${s}`);
  }
  assert.equal(itemPicture('2 silver keys', items), 'key');
  assert.equal(itemPicture('Potion of Healing', items), 'healing-potion');
  assert.equal(itemPicture('Monkey', items), null);
});

test('backups: made by hand and by themselves, taken away with pictures, and gone back to', { timeout: 20000 }, async (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'dor-')), app = createApp(dir);
  t.after(async () => { await new Promise((ok) => { app.close(ok); app.closeAllConnections(); }); rmSync(dir, { recursive: true, force: true }); });
  await new Promise((ok) => app.listen(0, '127.0.0.1', ok));
  const base = `http://127.0.0.1:${app.address().port}`, saved = () => JSON.parse(readFileSync(join(dir, 'state.json'), 'utf8'));
  const send = (path, data, cookie = '', method = 'POST') => fetch(base + path, { method, headers: { 'content-type': 'application/json', cookie }, body: JSON.stringify(data) });
  const cookie = (await send('/api/login', { pin: '2468' })).headers.get('set-cookie').split(';')[0];
  assert.equal((await fetch(`${base}/api/backups`)).status, 403);
  assert.equal((await send('/api/backups', {})).status, 403);

  const png = Buffer.from('89504e470d0a1a0a', 'hex'), { file: portrait } = await (await fetch(`${base}/api/upload`, { method: 'PUT', headers: { 'content-type': 'image/png' }, body: png })).json();
  const { hero } = await (await send('/api/action', { type: 'createHero', name: 'Mia', class: 'fighter', species: 'human', background: 'soldier', colour: 'red', skills: ['athletics', 'history'], spells: [], abilities: { str: 15, dex: 14, con: 13, int: 8, wis: 10, cha: 12 }, portrait })).json();
  await send('/api/action', { type: 'settings', name: 'Before' }, cookie);
  const [mine, auto] = await (await send('/api/backups', {}, cookie)).json();
  assert.deepEqual([mine.kind, mine.name, mine.heroes, auto.kind], ['mine', 'Before', ['Mia'], 'auto']);
  assert.ok(!Number.isNaN(Date.parse(mine.at)));

  const pack = await (await fetch(`${base}/api/backups/${mine.file}`, { headers: { cookie } })).json();
  assert.equal(pack.pictures[portrait], png.toString('base64'));
  for (const k of ['auth', 'sessions', 'ai']) assert.ok(!(k in pack), k);

  await send('/api/action', { type: 'deleteHero', hero }, cookie);
  await send('/api/action', { type: 'settings', name: 'After' }, cookie);
  const after = await (await send('/api/backups/restore', { file: mine.file }, cookie)).json();
  assert.equal(saved().heroes[hero].name, 'Mia');
  assert.deepEqual([after[0].kind, after[0].name], ['before', 'After']);
  assert.equal((await (await fetch(`${base}/api/me`, { headers: { cookie } })).json()).dm, true);

  // On another computer the picture comes from the file. A file cannot bring its own PIN.
  rmSync(join(dir, 'uploads', portrait));
  assert.equal((await send('/api/backups', { ...pack, name: 'Carried', auth: null, sessions: [] }, cookie, 'PUT')).status, 200);
  assert.deepEqual(readFileSync(join(dir, 'uploads', portrait)), png);
  assert.equal(saved().name, 'Carried');
  assert.ok(saved().auth.hash && saved().sessions.length);

  for (const bad of [{}, { v: 1, heroes: { a: { class: 'nope' } } }, { v: 1, maps: 'x' }, { ...pack, pictures: { '../../evil.png': 'aa' } }, { ...pack, pictures: { [portrait]: 'aGk=' } }]) assert.equal((await send('/api/backups', bad, cookie, 'PUT')).status, 400);
  assert.equal(saved().name, 'Carried');
  assert.equal((await send('/api/backups/restore', { file: '../state.json' }, cookie)).status, 404);
  assert.equal((await fetch(`${base}/api/backups/..%2f..%2fstate.json`, { headers: { cookie } })).status, 404);
});

test('a book that heroes come from stays on the shelf, and a backup asks for it', { timeout: 20000 }, async (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'dor-')), file = join(dir, 'books', 'toh.json'), none = { texts: [], items: [] };
  const cat = { name: 'Catfolk', speed: 30, traits: ['toh-claws'], kinds: {}, blurb: 'A cat.', from: 'Tome of Heroes' };
  mkdirSync(join(dir, 'books'));
  writeFileSync(file, JSON.stringify({ key: 'toh', monsters: {}, magic: none, spells: {}, species: { 'toh-catfolk': cat }, backgrounds: {}, traits: { 'toh-claws': { name: 'Claws', text: 'Sharp.' } } }));
  const app = createApp(dir);
  await new Promise((ok) => app.listen(0, '127.0.0.1', ok));
  t.after(async () => { await new Promise((ok) => { app.close(ok); app.closeAllConnections(); }); rmSync(dir, { recursive: true, force: true }); });
  const base = `http://127.0.0.1:${app.address().port}`, send = (path, data, cookie = '', method = 'POST') => fetch(base + path, { method, headers: { 'content-type': 'application/json', cookie }, body: data && JSON.stringify(data) });
  const cookie = (await send('/api/login', { pin: '2468' })).headers.get('set-cookie').split(';')[0], rules = await (await fetch(`${base}/srd.json`)).json();
  assert.deepEqual([rules.books, rules.species['toh-catfolk'].name, rules.species.elf.name, rules.traits['toh-claws'].name], ['toh', 'Catfolk', 'Elf', 'Claws']);
  const made = await send('/api/action', { type: 'createHero', name: 'Pip', player: '', species: 'toh-catfolk', kind: null, class: 'fighter', background: 'soldier', colour: 'red', abilities: { str: 15, dex: 14, con: 13, int: 8, wis: 10, cha: 12 }, skills: ['perception', 'survival'] });
  const { hero } = await made.json();
  assert.equal(made.status, 200);
  const [mine] = await (await send('/api/backups', {}, cookie)).json();
  // One picture does for every class.
  const faces = await (await fetch(`${base}/api/faces`)).json();
  assert.match(faces['fighter-toh-catfolk'], /^heroes\/toh-catfolk\.jpg/);
  assert.equal(faces['wizard-toh-catfolk'], faces['fighter-toh-catfolk']);
  // Practice puts the real heroes out of sight, but they still count.
  assert.equal((await send('/api/action', { type: 'startPractice', party: 'ready' }, cookie)).status, 200);
  const kept = await send('/api/books/toh', null, cookie, 'DELETE');
  assert.equal(kept.status, 409);
  assert.match((await kept.json()).error, /Pip comes from it/);
  assert.equal((await send('/api/action', { type: 'endPractice' }, cookie)).status, 200);
  assert.equal((await send('/api/action', { type: 'deleteHero', hero }, cookie)).status, 200);
  assert.equal((await send('/api/books/toh', null, cookie, 'DELETE')).status, 200);
  assert.equal((await (await fetch(`${base}/srd.json`)).json()).books, undefined);
  const back = await send('/api/backups/restore', { file: mine.file }, cookie);
  assert.equal(back.status, 409);
  assert.match((await back.json()).error, /Tome of Heroes/);
});

test('server: a PIN from the container settings', { timeout: 20000 }, async (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'dor-'));
  let app;
  const stop = () => new Promise((ok) => { app.close(ok); app.closeAllConnections(); });
  t.after(async () => { await stop(); rmSync(dir, { recursive: true, force: true }); });
  const start = async (pin) => { if (app) await stop(); app = createApp(dir, pin); await new Promise((ok) => app.listen(0, '127.0.0.1', ok)); };
  const url = (path) => `http://127.0.0.1:${app.address().port}${path}`;
  const login = (pin) => fetch(url('/api/login'), { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ pin }) });
  const isDm = async (cookie) => (await (await fetch(url('/api/me'), { headers: { cookie } })).json()).dm;

  await start('1357');
  assert.equal((await (await fetch(url('/api/me'))).json()).pinSet, true);
  assert.equal((await login('2468')).status, 403);
  const cookie = (await login('1357')).headers.get('set-cookie').split(';')[0];
  await start('1357');
  assert.equal(await isDm(cookie), true, 'the same PIN keeps the screen signed in');
  await start('');
  assert.equal((await login('1357')).status, 200, 'an empty setting keeps the saved PIN');
  await start('8642');
  assert.equal(await isDm(cookie), false, 'a new PIN signs the old screen out');
  assert.equal((await login('1357')).status, 403);
  assert.equal((await login('8642')).status, 200);
  assert.ok(!readFileSync(join(dir, 'state.json'), 'utf8').includes('8642'));
  assert.throws(() => createApp(mkdtempSync(join(dir, 'x-')), '12'), /DOR_PIN/);
});
