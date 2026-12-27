import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { newState } from '../game.js';
import { CLASS_BLURB, SPECIES_BLURB } from '../public/rules.js';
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

test('the hero prompts cover every class and species once', () => {
  const ids = [...readFileSync(join(import.meta.dirname, '..', 'hero-prompts.md'), 'utf8').matchAll(/<!-- (.*?) -->/g)].flatMap((m) => m[1].split(' '));
  assert.deepEqual(ids.sort(), Object.keys(CLASS_BLURB).flatMap((c) => Object.keys(SPECIES_BLURB).map((s) => `${c}-${s}`)).sort());
});
