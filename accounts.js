// Player accounts: a nickname, a secret code, the heroes they keep and what they have done. In SQLite, apart from the game, so either can grow without the other.
import { createHash, randomBytes, randomUUID, scrypt, timingSafeEqual } from 'node:crypto';
import { existsSync, renameSync, rmSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { promisify } from 'node:util';
import { packHero } from './public/rules.js';

const hashOf = promisify(scrypt), sha = (t) => createHash('sha256').update(t).digest('hex');
const no = (status, message) => { throw Object.assign(new Error(message), { status }); };
// Each entry moves the file on by one version. Add new ones at the end, and never change an old one.
const STEPS = [`
  CREATE TABLE accounts (id TEXT PRIMARY KEY, name TEXT NOT NULL, key TEXT NOT NULL UNIQUE, salt TEXT NOT NULL, hash TEXT NOT NULL, made INTEGER NOT NULL) STRICT;
  CREATE TABLE sessions (token TEXT PRIMARY KEY, account TEXT NOT NULL REFERENCES accounts ON DELETE CASCADE, made INTEGER NOT NULL) STRICT;
  CREATE INDEX sessions_account ON sessions (account);
  CREATE TABLE heroes (id TEXT PRIMARY KEY, account TEXT NOT NULL REFERENCES accounts ON DELETE CASCADE, live TEXT NOT NULL, hero TEXT NOT NULL, saved INTEGER NOT NULL, UNIQUE (account, live)) STRICT;
  CREATE INDEX heroes_live ON heroes (live);
  CREATE TABLE deeds (account TEXT NOT NULL REFERENCES accounts ON DELETE CASCADE, hero TEXT NOT NULL, name TEXT NOT NULL, kind TEXT NOT NULL, what TEXT NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (account, hero, kind, what)) STRICT;
`];
export const MOST_HEROES = 30;
const pack = (h) => JSON.stringify({ ...packHero(h), portrait: h.portrait ?? null });

export function openAccounts(path) {
  const db = new DatabaseSync(path);
  try { return withDb(db); } catch (e) { db.close(); throw e; }
}
function withDb(db) {
  db.exec('PRAGMA foreign_keys = ON; PRAGMA synchronous = FULL; PRAGMA busy_timeout = 2000;');
  const all = (fn) => { db.exec('BEGIN IMMEDIATE'); try { const out = fn(); db.exec('COMMIT'); return out; } catch (e) { db.exec('ROLLBACK'); throw e; } };
  const { user_version: at } = db.prepare('PRAGMA user_version').get();
  if (at > STEPS.length) throw new Error('accounts.db comes from a newer DoR');
  if (at < STEPS.length) all(() => { STEPS.slice(at).forEach((s) => db.exec(s)); db.exec(`PRAGMA user_version = ${STEPS.length}`); });
  const cache = {}, q = (sql) => (cache[sql] ??= db.prepare(sql));

  const nameOf = (v) => { const n = typeof v === 'string' ? v.normalize('NFKC').trim().replace(/\s+/g, ' ') : ''; return n && n.length <= 30 ? n : no(400, 'Pick a nickname of up to 30 letters.'); };
  const codeOf = (v) => (typeof v === 'string' && v.length >= 4 && v.length <= 64 ? v : no(400, 'Use at least 4 letters or numbers for the code.'));
  // Wrong codes for one name, and new accounts from anybody, in the last minute.
  const tries = new Map();
  const recent = (key) => { if (tries.size > 1000) for (const [k, l] of tries) if (Date.now() - l.at(-1) >= 60000) tries.delete(k); const l = (tries.get(key) ?? []).filter((t) => Date.now() - t < 60000); if (l.length) tries.set(key, l); else tries.delete(key); return l; };
  const count = (key) => tries.set(key, [...recent(key), Date.now()]);
  const make = async (code) => { const salt = randomBytes(16).toString('hex'); return { salt, hash: (await hashOf(code, salt, 32)).toString('hex') }; };
  const session = (account) => {
    const token = randomBytes(24).toString('base64url');
    all(() => { q('INSERT INTO sessions VALUES (?, ?, ?)').run(sha(token), account, Date.now()); q('DELETE FROM sessions WHERE account = ? AND token NOT IN (SELECT token FROM sessions WHERE account = ? ORDER BY made DESC, rowid DESC LIMIT 10)').run(account, account); });
    return token;
  };
  const known = (id) => q('SELECT id, name FROM accounts WHERE id = ?').get(String(id)) ?? no(404, 'That account is not here any more.');
  /** Writes down what a kept hero is like now, and anything they have done since last time. */
  function write(row, h) {
    const hero = pack(h);
    if (hero === row.hero) return;
    const now = Date.now(), deed = q('INSERT OR IGNORE INTO deeds VALUES (?, ?, ?, ?, ?, ?)');
    q('UPDATE heroes SET hero = ?, saved = ? WHERE id = ?').run(hero, now, row.id);
    for (const [kind, list] of [['idea', h.learned], ['badge', h.badges], ['level', h.level > 1 ? [String(h.level)] : []]]) for (const what of list ?? []) deed.run(row.account, row.id, h.name, kind, what, now);
  }

  return {
    async signUp(name, code) {
      const n = nameOf(name), c = codeOf(code), key = n.toLowerCase();
      if (recent('+').length >= 20) no(429, 'Too many new accounts at once. Wait a minute.');
      count('+');
      const { salt, hash } = await make(c), id = randomUUID();
      if (!q('INSERT OR IGNORE INTO accounts VALUES (?, ?, ?, ?, ?, ?)').run(id, n, key, salt, hash, Date.now()).changes) no(409, 'Somebody has that nickname already. Pick another one.');
      return session(id);
    },
    async signIn(name, code) {
      const key = nameOf(name).toLowerCase(), c = codeOf(code);
      if (recent(`=${key}`).length >= 5) no(429, 'Too many tries. Wait a minute.');
      // Counted before the slow part, so that many tries at once do not slip past.
      count(`=${key}`);
      const a = q('SELECT * FROM accounts WHERE key = ?').get(key), hash = await hashOf(c, a?.salt ?? 'nobody', 32);
      if (!a || !timingSafeEqual(hash, Buffer.from(a.hash, 'hex'))) no(403, 'That nickname and code do not go together.');
      tries.delete(`=${key}`);
      return session(a.id);
    },
    signOut: (token) => { q('DELETE FROM sessions WHERE token = ?').run(sha(token)); },
    who: (token) => (token ? q('SELECT a.id, a.name FROM sessions s JOIN accounts a ON a.id = s.account WHERE s.token = ?').get(sha(token)) ?? null : null),
    /** Their heroes and everything they have done. */
    mine: ({ id, name }) => ({
      name,
      heroes: q('SELECT * FROM heroes WHERE account = ? ORDER BY saved DESC').all(id).map((r) => ({ id: r.id, live: r.live, saved: r.saved, hero: JSON.parse(r.hero) })),
      learned: q("SELECT DISTINCT what FROM deeds WHERE account = ? AND kind = 'idea'").all(id).map((r) => r.what),
      badges: q("SELECT DISTINCT what FROM deeds WHERE account = ? AND kind = 'badge'").all(id).map((r) => r.what),
      log: q("SELECT name, kind, what, at FROM deeds WHERE account = ? AND kind <> 'idea' ORDER BY at DESC, rowid DESC LIMIT 12").all(id).map((r) => ({ ...r })),
    }),
    keep(account, h) {
      if (q('SELECT count(*) n FROM heroes WHERE account = ?').get(account).n >= MOST_HEROES) no(400, `You can keep ${MOST_HEROES} heroes. Let one go first.`);
      all(() => {
        if (!q('INSERT OR IGNORE INTO heroes VALUES (?, ?, ?, ?, ?)').run(randomUUID(), account, h.id, '{}', Date.now()).changes) return;
        write(q('SELECT * FROM heroes WHERE account = ? AND live = ?').get(account, h.id), h);
      });
    },
    hero(account, id) { const r = q('SELECT * FROM heroes WHERE id = ? AND account = ?').get(String(id), account); return r ? { ...r, hero: JSON.parse(r.hero) } : no(404, 'That hero is not in your list any more.'); },
    /** They play as a new copy of this hero from now on. */
    moved: (id, live) => { q('UPDATE heroes SET live = ? WHERE id = ?').run(live, id); },
    /** What they did stays. Only the hero goes. */
    letGo: (account, id) => { q('DELETE FROM heroes WHERE id = ? AND account = ?').run(String(id), account); },
    /** Brings every kept hero at the table up to date. */
    follow(heroes) {
      const rows = Object.values(heroes).flatMap((h) => q('SELECT * FROM heroes WHERE live = ?').all(h.id).map((r) => [r, h])).filter(([r, h]) => r.hero !== pack(h));
      if (rows.length) all(() => rows.forEach(([r, h]) => write(r, h)));
    },
    list: () => q('SELECT a.id, a.name, (SELECT count(*) FROM heroes h WHERE h.account = a.id) heroes FROM accounts a ORDER BY a.key').all().map((r) => ({ ...r })),
    /** A new code for somebody who forgot theirs. Every device has to sign in again. */
    async reset(id, code) {
      const a = known(id), { salt, hash } = await make(codeOf(code));
      all(() => { q('UPDATE accounts SET salt = ?, hash = ? WHERE id = ?').run(salt, hash, a.id); q('DELETE FROM sessions WHERE account = ?').run(a.id); });
      tries.delete(`=${a.name.toLowerCase()}`);
    },
    remove: (id) => { q('DELETE FROM accounts WHERE id = ?').run(known(id).id); },
    /** One whole copy, in place of the last one. */
    backUp(to) {
      rmSync(`${to}.tmp`, { force: true });
      q('VACUUM INTO ?').run(`${to}.tmp`);
      if (existsSync(`${to}.tmp`)) renameSync(`${to}.tmp`, to);
    },
    close: () => db.close(),
  };
}
