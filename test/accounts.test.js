import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { writeSafe } from '../safe.js';
import { createApp } from '../server.js';

const KIT = { name: 'Bo', class: 'fighter', species: 'human', background: 'soldier', abilities: { str: 15, dex: 14, con: 13, int: 8, wis: 12, cha: 10 }, skills: ['perception', 'survival'], colour: 'red' };
async function table(t, dir = mkdtempSync(join(tmpdir(), 'dor-'))) {
  const app = createApp(dir);
  let open = true;
  const stop = async () => { if (open) { open = false; await new Promise((ok) => { app.close(ok); app.closeAllConnections(); }); } };
  t.after(async () => { await stop(); try { rmSync(dir, { recursive: true, force: true }); } catch { /* Another table still has it open, and clears it. */ } });
  await new Promise((ok) => app.listen(0, '127.0.0.1', ok));
  const base = `http://127.0.0.1:${app.address().port}`;
  const get = async (path, cookie = '') => { const r = await fetch(base + path, { headers: { cookie } }); return { status: r.status, ...(await r.json()) }; };
  const post = async (path, data, cookie = '') => { const r = await fetch(base + path, { method: 'POST', headers: { 'content-type': 'application/json', cookie }, body: JSON.stringify(data) }), out = await r.json(); return { status: r.status, set: r.headers.get('set-cookie')?.split(';')[0], out, ...(Array.isArray(out) ? {} : out) }; };
  return { dir, get, post, stop, dm: async () => (await post('/api/login', { pin: '2468' })).set };
}

test('accounts: a kept hero follows the game, comes back, and what they did stays', { timeout: 20000 }, async (t) => {
  const { dir, get, post, stop, dm } = await table(t), boss = await dm(), { hero } = await post('/api/action', { type: 'createHero', ...KIT });
  assert.ok(hero);
  assert.equal((await get('/api/account')).me, null);
  assert.equal((await post('/api/account/keep', { hero })).status, 401);
  const mo = await post('/api/account/new', { name: ' Mo ', code: 'frog1' }), me = mo.set;
  assert.equal(mo.me.name, 'Mo');
  assert.equal((await post('/api/account/new', { name: 'MO', code: 'other' })).status, 409);
  assert.equal((await post('/api/account/new', { name: 'x', code: '123' })).status, 400);
  assert.equal((await post('/api/account/keep', { hero: 'nope' }, me)).status, 404);
  assert.equal((await post('/api/account/keep', { hero }, me)).me.heroes.length, 1);
  assert.equal((await post('/api/account/keep', { hero }, me)).me.heroes.length, 1, 'keeping twice keeps one');

  await post('/api/action', { type: 'learn', hero, keys: ['check'] });
  await post('/api/action', { type: 'updateHero', hero, patch: { level: 3 } }, boss);
  let mine = (await get('/api/account', me)).me;
  assert.equal(mine.heroes[0].hero.level, 3);
  assert.equal(mine.heroes[0].here, true);
  assert.equal(mine.heroes[0].hero.hp, undefined);
  assert.deepEqual(mine.learned, ['check']);
  assert.ok(mine.log.some((d) => d.kind === 'level' && d.what === '3'));

  // Practice is not kept.
  assert.equal((await post('/api/action', { type: 'startPractice', party: 'mine' }, boss)).status, 200);
  await post('/api/action', { type: 'updateHero', hero, patch: { level: 9 } }, boss);
  assert.equal((await get('/api/account', me)).me.heroes[0].hero.level, 3);
  assert.equal((await post('/api/account/bring', { id: mine.heroes[0].id }, me)).status, 409);
  await post('/api/action', { type: 'endPractice' }, boss);
  // Already at the table: the same hero, not a second one.
  assert.equal((await post('/api/account/bring', { id: mine.heroes[0].id }, me)).hero, hero);
  assert.equal((await post('/api/action', { type: 'deleteHero', hero }, boss)).status, 200);
  assert.equal((await get('/api/account', me)).me.heroes[0].here, false);
  const again = await post('/api/account/bring', { id: mine.heroes[0].id }, me);
  assert.ok(again.hero && again.hero !== hero);
  await post('/api/action', { type: 'updateHero', hero: again.hero, patch: { level: 4 } }, boss);
  mine = (await get('/api/account', me)).me;
  assert.equal(mine.heroes.length, 1);
  assert.equal(mine.heroes[0].hero.level, 4);

  // Nobody else can see, bring or drop them.
  const pip = (await post('/api/account/new', { name: 'Pip', code: 'toad22' })).set;
  assert.equal((await post('/api/account/bring', { id: mine.heroes[0].id }, pip)).status, 404);
  await post('/api/account/drop', { id: mine.heroes[0].id }, pip);
  assert.equal((await get('/api/account', me)).me.heroes.length, 1);

  // A backup has a copy of the accounts beside it, and none inside it.
  await post('/api/backups', {}, boss);
  assert.ok(existsSync(join(dir, 'backups', 'accounts.db')));
  assert.ok(!readdirSync(join(dir, 'backups')).filter((f) => f.endsWith('.json')).some((f) => readFileSync(join(dir, 'backups', f), 'utf8').includes('frog1')));
  assert.equal((await fetchStatus(get, '/api/backups/accounts.db', boss)), 404);

  await stop();
  const next = await table(t, dir);
  assert.equal((await next.get('/api/account', me)).me.heroes[0].hero.level, 4, 'still there after a restart');
  const after = (await next.post('/api/account/drop', { id: mine.heroes[0].id }, me)).me;
  assert.equal(after.heroes.length, 0);
  assert.deepEqual(after.learned, ['check']);
  assert.equal((await next.post('/api/account/out', {}, me)).me, null);
  assert.equal((await next.get('/api/account', me)).me, null);
});
const fetchStatus = async (get, path, cookie) => (await get(path, cookie)).status;

test('accounts: wrong codes run out, and only the Dungeon Master can reset or remove', { timeout: 20000 }, async (t) => {
  const { get, post, dm } = await table(t), boss = await dm(), me = (await post('/api/account/new', { name: 'Mo', code: 'frog1' })).set;
  assert.equal((await get('/api/accounts', me)).status, 403);
  const { out: [mo] } = await post('/api/accounts/reset', { id: 'x', code: 'y' }, boss).then(() => fetchList(post, get, boss));
  assert.equal(mo.name, 'Mo');
  assert.equal(JSON.stringify(mo).includes('hash'), false);
  assert.equal((await post('/api/accounts/reset', { id: mo.id, code: 'newt9' }, me)).status, 403);
  assert.equal((await post('/api/accounts/reset', { id: mo.id, code: 'newt9' }, boss)).status, 200);
  assert.equal((await get('/api/account', me)).me, null, 'a new code signs every device out');
  assert.equal((await post('/api/account/in', { name: 'mo', code: 'newt9' })).me.name, 'Mo');
  const many = await Promise.all(Array.from({ length: 8 }, () => post('/api/account/in', { name: 'Mo', code: 'wrong' })));
  assert.equal(many.filter((r) => r.status === 403).length, 5);
  assert.equal(many.filter((r) => r.status === 429).length, 3);
  assert.equal((await post('/api/account/in', { name: 'nobody', code: 'wrong' })).status, 403);
  assert.equal((await post('/api/accounts/remove', { id: mo.id }, boss)).out.length, 0);
});
const fetchList = async (post, get, boss) => ({ out: Object.values(await get('/api/accounts', boss)).filter((x) => x?.id) });

test('a damaged accounts file leaves the game running, and is not touched', { timeout: 20000 }, async (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'dor-')), bad = 'not a database'.repeat(200);
  writeFileSync(join(dir, 'accounts.db'), bad);
  const { get, post } = await table(t, dir);
  assert.ok((await post('/api/action', { type: 'createHero', ...KIT })).hero);
  assert.equal((await get('/api/account')).status, 503);
  assert.equal(readFileSync(join(dir, 'accounts.db'), 'utf8'), bad);
});

test('a safe write replaces the file whole, and leaves nothing behind', () => {
  const dir = mkdtempSync(join(tmpdir(), 'dor-')), path = join(dir, 'a.json');
  try { writeSafe(path, 'one'); writeSafe(path, 'two'); assert.equal(readFileSync(path, 'utf8'), 'two'); assert.deepEqual(readdirSync(dir), ['a.json']); } finally { rmSync(dir, { recursive: true, force: true }); }
});
