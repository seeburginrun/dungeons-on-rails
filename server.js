// DoR server: static files, one JSON action endpoint, live updates over server-sent events. No npm packages.
import { createServer } from 'node:http';
import { createHash, randomBytes, randomUUID, scryptSync, timingSafeEqual } from 'node:crypto';
import { copyFileSync, createReadStream, existsSync, mkdirSync, readdirSync, readFileSync, renameSync, statSync, writeFileSync, rmSync } from 'node:fs';
import { stat, writeFile } from 'node:fs/promises';
import { networkInterfaces } from 'node:os';
import { extname, join, normalize, sep } from 'node:path';
import { act, bothCoaches, faceOf, newState, putRight, Refused, viewFor } from './game.js';
import { maxHp } from './public/rules.js';
import { DEFAULT_URL, draft, models, talk } from './ai.js';
import { openAccounts } from './accounts.js';
import { writeSafe } from './safe.js';
import { BOOKS, fetchBook, heroParts } from './open5e.js';
import { dress, dressMonsters, WORLDS, worldOf } from './public/worlds.js';
import { monsters as bookMonsters } from './monsters.js';
import { finder } from './public/convert.js';
import { CLASS_BLURB, MOODS, SPECIES_BLURB } from './public/rules.js';

const HERE = import.meta.dirname, PUBLIC = join(HERE, 'public'), ART = join(HERE, 'art'), FOLDERS = ['monsters', 'heroes', 'items', 'spells', 'ground', 'props', 'decor', 'pieces'];
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.woff2': 'font/woff2', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.mp3': 'audio/mpeg', '.m4a': 'audio/mp4', '.ogg': 'audio/ogg', '.wav': 'audio/wav', '.svg': 'image/svg+xml', '.txt': 'text/plain; charset=utf-8', '.webmanifest': 'application/manifest+json' };
const CSP = "default-src 'self'; img-src 'self' blob: data:; media-src 'self' blob:; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'";
const readJson = (path) => JSON.parse(readFileSync(path, 'utf8'));
const core = readJson(join(PUBLIC, 'srd.json')), bookMagic = readJson(join(HERE, 'magic.json'));
const adventures = readdirSync(join(HERE, 'adventures')).filter((f) => f.endsWith('.json')).sort().map((f) => readJson(join(HERE, 'adventures', f)));
const sha = (t) => createHash('sha256').update(t).digest('hex');
/** Splits a picture name such as epic-wolf into its world and the rest. No world means fantasy. */
const split = (key = '') => { const world = Object.keys(WORLDS).find((w) => key.startsWith(`${w}-`)); return world ? [world, key.slice(world.length + 1)] : [null, key]; };
const VERSION = readJson(join(HERE, 'package.json')).version;
const httpError = (status, message) => Object.assign(new Error(message), { status });

export function createApp(dataDir, pin = '') {
  if (pin && !pinFits(pin)) throw new Error('DOR_PIN needs 4 to 64 characters. Change it, then start DoR again.');
  const uploads = join(dataDir, 'uploads'), stateFile = join(dataDir, 'state.json');
  for (const f of FOLDERS) mkdirSync(join(uploads, f), { recursive: true });
  /** Every picture in one folder, by name. One in data/uploads replaces the one in art with the same name. */
  const scan = (folder) => {
    const found = {};
    for (const root of [ART, uploads]) for (const f of readdirSync(join(root, folder))) {
      const key = /^([a-z0-9-]+)\.(?:png|jpe?g|webp)$/i.exec(f)?.[1].toLowerCase();
      if (!key) { if (root === uploads) console.log(`Not used: uploads/${folder}/${f} is not a picture DoR can use.`); continue; }
      const { size, mtimeMs } = statSync(join(root, folder, f)), shipped = root === ART;
      // shortcut: a copy the same size as the shipped picture counts as the shipped one; compare the bytes if that is ever wrong.
      found[key] = { url: `${folder}/${f}?v=${Math.floor(mtimeMs)}`, size, shipped: shipped || !!found[key]?.shipped, own: !shipped && found[key]?.size !== size };
    }
    return found;
  };
  // Books from Open5e that this family added.
  const library = join(dataDir, 'books');
  mkdirSync(library, { recursive: true });
  const ownBooks = () => Object.keys(BOOKS).flatMap((key) => { try { return existsSync(join(library, `${key}.json`)) ? [readJson(join(library, `${key}.json`))] : []; } catch { console.log(`Not used: books/${key}.json is damaged. Add the book again.`); return []; } });
  let srd = core, magic, pictures, monsters, stock, items, ground, props, decor, spells, tiny;
  function loadPictures() {
    pictures = Object.fromEntries(FOLDERS.map((f) => [f, scan(f)]));
    const byWorld = (folder) => { const out = {}; for (const [key, { url }] of Object.entries(pictures[folder])) { const [world, rest] = split(key); (out[world ?? 'fantasy'] ??= {})[rest] = url; } return out; };
    const books = ownBooks();
    monsters = structuredClone(Object.assign({}, ...books.map((b) => b.monsters), bookMonsters));
    const parts = books.map((b) => [b.key, heroParts(b)]).filter(([, p]) => Object.values(p).some((x) => Object.keys(x).length)), more = Object.assign({}, ...parts.map(([, p]) => p.spells));
    srd = parts.length ? { ...core, books: parts.map(([key]) => key).join(), ...Object.fromEntries(['spells', 'species', 'backgrounds', 'traits'].map((k) => [k, Object.assign({}, core[k], ...parts.map(([, p]) => p[k]))])) } : core;
    magic = [bookMagic, ...books.map((b) => b.magic)].flatMap(({ texts, items }) => items.map(([name, kind, rare, bond, text]) => ({ name, kind, rare, bond: !!bond, text: texts[text] })));
    for (const [key, { url }] of Object.entries(pictures.monsters)) {
      const [world, own] = split(key);
      if (world && Object.hasOwn(monsters, own)) (monsters[own].portraits ??= {})[world] = url;
      else if (Object.hasOwn(monsters, key)) monsters[key].portrait = url;
      else console.log(`Not used: uploads/monsters/${key} does not match a monster.`);
    }
    // Named class-species, such as wizard-elf, for heroes with no picture of their own.
    stock = byWorld('heroes');
    for (const [world, all] of Object.entries(stock)) for (const key of Object.keys(all)) {
      // A species from an extra book has one picture for every class.
      if (key.startsWith('toh-')) { for (const c of Object.keys(CLASS_BLURB)) all[`${c}-${key}`] = all[key]; delete all[key]; continue; }
      const [c, kind] = key.split('-');
      if (Object.hasOwn(CLASS_BLURB, c) && Object.hasOwn(SPECIES_BLURB, kind ?? '')) continue;
      delete all[key];
      console.log(`Not used: uploads/heroes has ${key} (${world}), which does not match a class and species.`);
    }
    // Pictures for each world's map, such as epic-floor, and for things heroes carry, such as longsword.
    [items, ground, props, decor] = ['items', 'ground', 'props', 'decor'].map(byWorld);
    spells = byWorld('spells').fantasy ?? {};
    // Pixel furniture and decorations are kept with the pixel characters, such as epic-prop-chest.
    tiny = { prop: {}, decor: {} };
    for (const [key, { url }] of Object.entries(pictures.pieces)) { const [, world, kind, name] = /^([a-z]+)-(prop|decor)-(.+)$/.exec(key) ?? []; if (name) (tiny[kind][world] ??= {})[name] = url; }
    for (const [k, s] of Object.entries(more)) if (spells[s.like]) spells[k] ??= spells[s.like];
  }
  loadPictures();
  // A sound file named after a mood, such as battle.mp3, replaces the music DoR makes up.
  const music = join(uploads, 'music'), tracks = {};
  mkdirSync(music, { recursive: true });
  for (const f of readdirSync(music)) {
    const [, mood] = /^([a-z]+)\.(?:mp3|m4a|ogg|wav)$/.exec(f) ?? [];
    if (mood && Object.hasOwn(MOODS, mood)) tracks[mood] = `music/${f}?v=${Math.floor(statSync(join(music, f)).mtimeMs)}`;
    else console.log(`Not used: uploads/music/${f} does not match a mood.`);
  }
  // Magic looks the same everywhere, unless a world turned that spell into something else.
  const spellsFor = (world) => Object.fromEntries(Object.entries(spells).filter(([k]) => !WORLDS[world].plain || !WORLDS[world].spells?.[k]));
  // A world that looks different never borrows fantasy pictures. Without its own, it uses the drawn ones.
  const inWorld = (all, world) => ({ ...(WORLDS[world].plain ? {} : all.fantasy), ...all[world] });
  const view = (dm) => {
    const v = viewFor(state, dm), mine = (all) => inWorld(all, v.world), faces = mine(stock), small = v.pixels === false ? {} : pictures.pieces, things = (all, kind) => ({ ...mine(all), ...(v.pixels !== false && mine(tiny[kind])) });
    // A monster's pixel character has the same name as its portrait. A species from an extra book has one for every class.
    const stand = (t) => { const url = t.heroId ? null : small[/^monsters\/([\w-]+)\./.exec(t.portrait ?? '')?.[1]]?.url; return url ? { ...t, piece: url } : t; };
    const dressed = (m) => m && { ...m, tokens: Object.fromEntries(Object.entries(m.tokens).map(([k, t]) => [k, stand(t)])) };
    return { ...v, ...(v.maps && { maps: Object.fromEntries(Object.entries(v.maps).map(([k, m]) => [k, dressed(m)])) }), ...(v.map && { map: dressed(v.map) }), tracks, books: srd.books ?? '', art: { ground: ground[v.world] ?? {}, items: mine(items), props: things(props, 'prop'), decor: things(decor, 'decor'), pixels: v.pixels !== false, spells: spellsFor(v.world) }, heroes: Object.fromEntries(Object.entries(v.heroes).map(([k, h]) => [k, { ...h, stock: faces[`${h.class}-${h.species}`], piece: (small[`${h.class}-${h.species}`] ?? small[h.species])?.url }])) };
  };
  // Without its accounts the table can still play. The file is left alone, so that it can be mended.
  let accounts = null;
  try { accounts = openAccounts(join(dataDir, 'accounts.db')); } catch (e) { console.error(`Accounts are off: ${e.message}. Copy backups/accounts.db over accounts.db in the data folder, then start DoR again.`); }
  // A damaged save file stops the server here, on purpose: starting empty would overwrite everyone's heroes.
  let state;
  try { state = existsSync(stateFile) ? readJson(stateFile) : newState(); } catch { throw new Error(`${stateFile} is damaged. Copy the newest file in ${join(dataDir, 'backups')} over it, then start DoR again. You will choose a new PIN.`); }
  if (existsSync(stateFile)) copyFileSync(stateFile, `${stateFile}.bak`);
  // Monsters already on a map get today's portraits.
  const dressTokens = (s) => { for (const map of Object.values(s.maps)) for (const t of Object.values(map.tokens)) if (Object.hasOwn(monsters, t.monster ?? '')) Object.assign(t, faceOf(t, dressMonsters(monsters, s.world)[t.monster])); };
  // Ready-made maps added before stories had goals get theirs. The words to read out show which one it is.
  const catchUp = (s) => {
    const find = finder(monsters);
    for (const c of [s, s.practice?.saved, ...Object.values(s.shelf ?? {})]) for (const map of Object.values(c?.maps ?? {})) putRight(map, monsters, find);
    for (const c of [s, s.practice?.saved, ...Object.values(s.shelf ?? {})]) if (c) c.world = worldOf(c.world); dressTokens(s); for (const map of [s, ...Object.values(s.shelf ?? {})].flatMap((c) => Object.values(c.maps))) {
    const same = map.scene?.read && (map.scene.goal === undefined || !map.exit) && adventures.flatMap((a) => a.scenes).find((x) => x.read === map.scene.read);
    if (same) { map.scene = { goal: same.goal, out: same.out, teaser: same.teaser ?? '', ...map.scene }; map.exit ??= same.exit; }
  } };
  catchUp(state);
  // A PIN from the container's settings wins over the saved one. A new one signs every Game Master screen out.
  if (pin && !(state.auth && pinMatches(pin, state.auth))) {
    state = { ...state, auth: lockWith(pin), sessions: [] };
    writeSafe(stateFile, JSON.stringify(state));
  }

  // Adventures made here are plain files, so they can be copied, shared and backed up.
  const shelf = join(dataDir, 'adventures');
  // Copying or cleaning tools can drop an empty folder. That must not hide the ready-made adventures or stop the backups.
  const folder = (dir) => { mkdirSync(dir, { recursive: true }); return dir; };
  const ownAdventures = () => readdirSync(folder(shelf)).filter((f) => f.endsWith('.json')).sort().flatMap((f) => { try { const a = readJson(join(shelf, f)); if (a.format === 'dor-adventure' && Array.isArray(a.scenes)) return [{ ...a, world: worldOf(a.world), own: f }]; } catch { /* Said below. */ } { console.log(`Not used: adventures/${f} is damaged.`); return []; } });
  function saveAdventure({ adventure, remove }) {
    if (remove) {
      if (!ownAdventures().some((a) => a.own === remove)) throw httpError(404, 'That adventure is not here any more.');
      return rmSync(join(shelf, remove));
    }
    // Adding it to an empty game checks every part of it.
    act(newState(), { type: 'importAdventure', adventure }, { dm: true, srd, monsters });
    const { name, about, levels } = adventure, short = (v, max, what) => { if (typeof v !== 'string' || !v.trim() || v.length > max) throw httpError(400, `Write ${what} for the adventure.`); };
    short(name, 60, 'a name'); short(about, 200, 'a short description'); short(levels, 20, 'a level');
    const file = `${name.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'adventure'}.json`;
    writeSafe(join(folder(shelf), file), JSON.stringify({ ...adventure, own: undefined }, null, 2));
  }

  // Backups are plain files too. They never hold the PIN, who is signed in, or the address of the AI.
  const backups = join(dataDir, 'backups'), BACKUP = /^dor-(\d{4}-\d\d-\d\dT\d\d-\d\d-\d\d-\d{3})-(auto|mine|before)\.json$/, HOUR = 3600e3, KEPT = 20;
  const allBackups = () => readdirSync(folder(backups)).filter((f) => BACKUP.test(f)).sort().reverse();
  let lastAuto = Math.max(0, ...allBackups().filter((f) => f.endsWith('-auto.json')).map((f) => statSync(join(backups, f)).mtimeMs));
  function backUp(kind) {
    const { auth, sessions, ai, ...saved } = state, path = join(folder(backups), `dor-${new Date().toISOString().slice(0, -1).replace(/[:.]/g, '-')}-${kind}.json`);
    writeSafe(path, JSON.stringify(saved));
    // Accounts are not part of one game, so they get a copy of their own. Going back to a backup leaves them alone.
    try { accounts?.backUp(join(backups, 'accounts.db')); } catch (e) { console.error(`The accounts were not backed up: ${e.message}`); }
    // The ones somebody asked for stay. The others make room for newer ones.
    for (const f of allBackups().filter((x) => !x.endsWith('-mine.json')).slice(KEPT)) rmSync(join(backups, f));
  }
  const readBackup = (f) => { if (!BACKUP.test(f) || !existsSync(join(backups, f))) throw httpError(404, 'That backup is not here any more.'); return readJson(join(backups, f)); };
  const listBackups = () => allBackups().flatMap((file) => {
    try {
      const s = readJson(join(backups, file)), [, at, kind] = BACKUP.exec(file);
      return [{ file, kind, at: at.replace(/T(\d\d)-(\d\d)-(\d\d)-(\d+)/, 'T$1:$2:$3.$4Z'), name: s.name, heroes: Object.values(s.heroes).map((h) => h.name), maps: Object.keys(s.maps).length }];
    } catch { console.log(`Not used: backups/${file} is damaged.`); return []; }
  });
  /** A backup to take away, with the family's own pictures inside it. */
  function packBackup(f) {
    const saved = readBackup(f), names = new Set(JSON.stringify(saved).match(/[0-9a-f-]{36}\.(?:png|jpg|webp)/g));
    return { format: 'dor-backup', ...saved, pictures: Object.fromEntries([...names].filter((n) => existsSync(join(uploads, n))).map((n) => [n, readFileSync(join(uploads, n)).toString('base64')])) };
  }
  /** Every hero in a game: at the table, in the campaigns on the shelf, and waiting while the Game Master practises. */
  const everyHero = (s) => [s, s.practice?.saved, ...Object.values(s.shelf ?? {}), ...Object.values(s.practice?.saved?.shelf ?? {})].flatMap((c) => Object.values(c?.heroes ?? {}));
  /** Goes back to a saved game. The game being played is backed up first, so this can be undone. */
  function goBack({ format, pictures = {}, ...saved }) {
    const { auth, sessions, ai } = state, next = { ...newState(), ...saved, auth, sessions, ai, coach: bothCoaches(state.coach, saved.coach), limits: [...(saved.limits ?? []), ...(state.limits ?? []).filter((l) => !saved.limits?.some((x) => x.id === l.id))] }, files = [];
    try {
      if (saved.v !== 1) throw new Error();
      catchUp(next);
      for (const dm of [true, false]) JSON.stringify(viewFor(next, dm));
      const heroes = everyHero(next), book = Object.keys(BOOKS).find((k) => BOOKS[k].species && heroes.some((h) => [h.species, h.background].some((x, n) => String(x).startsWith(`${k}-`) && !Object.hasOwn(n ? srd.backgrounds : srd.species, x))));
      if (book) throw httpError(409, `A hero in this backup comes from ${BOOKS[book].name}. Add that book under More from Open5e, on the Monsters tab, then try again.`);
      for (const h of heroes) if (!Object.hasOwn(srd.backgrounds, h.background) || !Number.isFinite(maxHp(h, srd))) throw new Error();
      for (const [n, data] of Object.entries(pictures)) {
        if (!/^[0-9a-f-]{36}\.(png|jpg|webp)$/.test(n)) throw new Error();
        files.push([n, Buffer.from(data, 'base64')]);
        if (!pictureKind(files.at(-1)[1])) throw new Error();
      }
    } catch (e) { throw e.status ? e : httpError(400, 'That is not a DoR backup, or it is damaged. Nothing has changed.'); }
    backUp('before');
    for (const [n, data] of files) if (!existsSync(join(uploads, n))) writeFileSync(join(uploads, n), data);
    save(next);
    broadcast();
  }

  const save = (next) => {
    // One backup an hour while the game is changing. A full disk must not stop the game.
    if (Date.now() - lastAuto > HOUR && (Object.keys(state.heroes).length || Object.keys(state.maps).length)) {
      lastAuto = Date.now();
      try { backUp('auto'); } catch (e) { console.error(`No backup was made: ${e.message}`); }
    }
    writeSafe(stateFile, JSON.stringify(next));
    state = next;
    // A practice is not kept, so kept heroes wait until it is over.
    if (!state.practice) try { accounts?.follow(state.heroes); } catch (e) { console.error(`Kept heroes were not updated: ${e.message}`); }
  };

  const clients = new Set();
  let queued = false;
  const broadcast = () => {
    if (queued) return;
    queued = true;
    setTimeout(() => {
      queued = false;
      const text = { true: null, false: null };
      for (const c of clients) c.res.write((text[c.dm] ??= `data: ${JSON.stringify(view(c.dm))}\n\n`));
    }, 30).unref();
  };
  const beat = setInterval(() => { for (const c of clients) c.res.write(': still here\n\n'); }, 20000);
  beat.unref();

  const session = (req) => /(?:^|;\s*)qb=([\w-]+)/.exec(req.headers.cookie ?? '')?.[1], playerToken = (req) => /(?:^|;\s*)dor_me=([\w-]+)/.exec(req.headers.cookie ?? '')?.[1];
  const isDm = (req) => { const t = session(req); return !!t && state.sessions.includes(sha(t)); };

  async function body(req, limit) {
    const parts = [];
    let size = 0;
    for await (const part of req) {
      size += part.length;
      if (size > limit) throw httpError(413, 'That file is too big.');
      parts.push(part);
    }
    return Buffer.concat(parts);
  }
  async function json(req, limit = 1e6) {
    // Requiring JSON makes browsers block other websites from posting here.
    if (!req.headers['content-type']?.startsWith('application/json')) throw httpError(415, 'Send JSON.');
    try { return JSON.parse(await body(req, limit)); } catch (e) { throw e.status ? e : httpError(400, 'That did not arrive in one piece.'); }
  }
  const pictureKind = (data) => (data.subarray(0, 4).toString('hex') === '89504e47' ? 'png' : data.subarray(0, 3).toString('hex') === 'ffd8ff' ? 'jpg' : data.toString('latin1', 0, 4) === 'RIFF' && data.toString('latin1', 8, 12) === 'WEBP' ? 'webp' : null);
  async function picture(req, limit) {
    if (!/^image\//.test(req.headers['content-type'] ?? '')) throw httpError(415, 'Send a picture.');
    const data = await body(req, limit);
    const kind = pictureKind(data);
    if (!kind) throw httpError(415, 'Use a PNG, JPEG or WebP picture.');
    return { data, kind };
  }
  /** Puts the family's own picture in place of a shipped one, or takes it away again. */
  async function swapPicture(req, path) {
    const [folder, key] = path.split('/');
    if (!FOLDERS.includes(folder) || !Object.hasOwn(pictures[folder], key ?? '')) throw httpError(404, 'There is no picture with that name.');
    const next = req.method === 'PUT' ? await picture(req, 5e6) : null, at = join(uploads, folder);
    if (!next && !pictures[folder][key].shipped) throw httpError(400, 'DoR has no picture of its own for that one.');
    if (next) await writeFile(join(at, `${key}.new`), next.data);
    for (const f of readdirSync(at)) if (/\.(png|jpe?g|webp)$/i.test(f) && f.slice(0, f.lastIndexOf('.')).toLowerCase() === key) rmSync(join(at, f));
    if (next) renameSync(join(at, `${key}.new`), join(at, `${key}.${next.kind}`));
    loadPictures();
    const fresh = structuredClone(state);
    dressTokens(fresh);
    save(fresh);
    broadcast();
  }
  const send = (res, status, data, headers = {}) => res.writeHead(status, { 'content-type': 'application/json', 'cache-control': 'no-store', ...headers }).end(JSON.stringify(data));

  let wrong = [];
  function login(pin) {
    if (!pinFits(pin)) throw httpError(400, 'Use at least 4 characters.');
    wrong = wrong.filter((t) => Date.now() - t < 60000);
    if (wrong.length >= 5) throw httpError(429, 'Too many tries. Wait a minute.');
    let auth = state.auth;
    if (!auth) auth = lockWith(pin);
    else if (!pinMatches(pin, auth)) {
      wrong.push(Date.now());
      throw httpError(403, 'That is not the PIN.');
    }
    const token = randomBytes(24).toString('base64url');
    save({ ...state, auth, sessions: [...state.sessions, sha(token)].slice(-20) });
    return token;
  }

  /** A player's own account, and the Game Master's list of them. */
  async function accountRoute(req, res, path, dm) {
    if (!accounts) throw httpError(503, 'Accounts are not working. The game still is. Ask whoever runs DoR to look at its log.');
    if (path.startsWith('/api/accounts')) {
      if (!dm) throw httpError(403, 'Only the Game Master can see the accounts.');
      if (req.method === 'POST') {
        const { id, code } = await json(req);
        if (path === '/api/accounts/reset') await accounts.reset(id, code);
        else if (path === '/api/accounts/remove') accounts.remove(id);
        else throw httpError(404, 'Not found.');
      }
      return send(res, 200, accounts.list());
    }
    const job = path.slice(13), faces = inWorld(stock, state.world ?? 'fantasy');
    const show = (me, headers) => { const m = me && accounts.mine(me); return send(res, 200, { me: m && { ...m, heroes: m.heroes.map((h) => ({ ...h, here: Object.hasOwn(state.heroes, h.live), hero: { ...h.hero, stock: faces[`${h.hero.class}-${h.hero.species}`] } })) } }, headers); };
    const cookie = (token, age) => ({ 'set-cookie': `dor_me=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${age}` });
    let me = accounts.who(playerToken(req));
    if (req.method === 'GET' && !job) return show(me);
    if (req.method !== 'POST') throw httpError(405, 'Not allowed.');
    const a = await json(req);
    if (job === 'new' || job === 'in') { const token = await (job === 'new' ? accounts.signUp(a.name, a.code) : accounts.signIn(a.name, a.code)); return show(accounts.who(token), cookie(token, 31536000)); }
    if (job === 'out') { if (playerToken(req)) accounts.signOut(playerToken(req)); return show(null, cookie('', 0)); }
    if (!me) throw httpError(401, 'Sign in first.');
    if (job === 'drop') { accounts.letGo(me.id, a.id); return show(me); }
    if (state.practice) throw httpError(409, 'The Game Master is practising. Try again when the real game is back.');
    if (job === 'keep') { accounts.keep(me.id, Object.hasOwn(state.heroes, a.hero ?? '') ? state.heroes[a.hero] : (() => { throw httpError(404, 'That hero is not at the table.'); })()); return show(me); }
    if (job === 'bring') {
      const kept = accounts.hero(me.id, a.id);
      if (Object.hasOwn(state.heroes, kept.live)) return send(res, 200, { hero: kept.live });
      const { portrait, ...hero } = kept.hero, done = act(state, { type: 'bringHero', file: { format: 'dor-hero', hero }, portrait }, { dm, srd, monsters });
      // The link moves first. If the game then fails to save, bringing them again still works.
      accounts.moved(kept.id, done.result.hero);
      save(done.state);
      broadcast();
      return send(res, 200, { hero: done.result.hero });
    }
    throw httpError(404, 'Not found.');
  }

  async function file(req, res, root, name, cache) {
    const path = normalize(join(root, name));
    if (!path.startsWith(root + sep)) throw httpError(404, 'Not found.');
    const info = await stat(path).catch(() => null);
    if (!info?.isFile()) throw httpError(404, 'Not found.');
    const etag = `"${info.size}-${Math.floor(info.mtimeMs)}"`, headers = { 'cache-control': cache, etag };
    if (req.headers['if-none-match'] === etag) return res.writeHead(304, headers).end();
    res.writeHead(200, { ...headers, 'content-type': MIME[extname(path)] ?? 'application/octet-stream', 'content-length': info.size });
    if (req.method === 'HEAD') return res.end();
    createReadStream(path).on('error', () => res.destroy()).pipe(res);
  }

  async function route(req, res) {
    const path = decodeURIComponent(new URL(req.url, 'http://x').pathname), dm = isDm(req);
    if (req.method === 'POST' && path === '/api/action') {
      const done = act(state, await json(req), { dm, srd, monsters });
      save(done.state);
      broadcast();
      const roll = done.result.roll && viewFor(state, dm).rolls.find((r) => r.id === done.result.roll);
      return send(res, 200, { ...done.result, roll });
    }
    if (req.method === 'POST' && path === '/api/login') {
      const token = login((await json(req)).pin);
      return send(res, 200, { ok: true }, { 'set-cookie': `qb=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=31536000` });
    }
    if (req.method === 'POST' && path === '/api/logout') {
      const t = session(req);
      await json(req);
      if (dm) save({ ...state, sessions: state.sessions.filter((x) => x !== sha(t)) });
      return send(res, 200, { ok: true }, { 'set-cookie': 'qb=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0' });
    }
    if (/^\/api\/accounts?(\/|$)/.test(path)) return accountRoute(req, res, path, dm);
    if (path.startsWith('/api/ai') && !dm) throw httpError(403, 'Only the Game Master can use the AI.');
    if (req.method === 'POST' && path === '/api/ai/talk') return send(res, 200, await talk(state, dress(srd, state.world), await json(req)));
    if (req.method === 'POST' && path === '/api/ai/draft') return send(res, 200, await draft(state, dress(srd, state.world), await json(req)));
    if (req.method === 'POST' && path === '/api/adventures') {
      if (!dm) throw httpError(403, 'Only the Game Master can save adventures.');
      saveAdventure(await json(req));
      return send(res, 200, { ok: true });
    }
    if (req.method === 'PUT' && path === '/api/upload') {
      // shortcut: replaced and deleted pictures stay on disk; add a clean-up if the folder ever grows large.
      const { data, kind } = await picture(req, dm ? 25e6 : 2e6);
      const name = `${randomUUID()}.${kind}`;
      await writeFile(join(uploads, name), data);
      return send(res, 200, { file: name });
    }
    if (path.startsWith('/api/backups')) {
      if (!dm) throw httpError(403, 'Only the Game Master can see the backups.');
      const name = path.slice(13);
      if (req.method === 'GET' && name) return send(res, 200, packBackup(name), { 'content-disposition': `attachment; filename="${name}"` });
      if (req.method === 'POST' && name === 'restore') goBack(readBackup((await json(req)).file));
      else if (req.method === 'PUT') goBack(await json(req, 200e6));
      else if (req.method === 'POST') { await json(req); backUp('mine'); }
      return send(res, 200, listBackups());
    }
    // With extra spells on the shelf, the rules are more than the file.
    if (req.method === 'GET' && path === '/srd.json' && srd !== core) return send(res, 200, srd);
    // Everyone can read what a magic item does, because the players carry them.
    if (req.method === 'GET' && path === '/api/magic') return send(res, 200, magic);
    if (req.method === 'GET' && /^\/licences\/(OGL-1\.0a|CC-BY-4\.0)\.txt$/.test(path)) return await file(req, res, join(HERE, 'licences'), path.slice(10), 'no-cache');
    if (path.startsWith('/api/books')) {
      if (!dm) throw httpError(403, 'Only the Game Master can change the books.');
      const key = path.slice(11), at = join(library, `${key}.json`);
      if (req.method !== 'GET') {
        if (!Object.hasOwn(BOOKS, key)) throw httpError(404, 'There is no book with that name.');
        if (req.method === 'DELETE') {
          // A hero can lose a spell, but not who they are.
          const using = [...new Set(everyHero(state).filter((h) => BOOKS[key].species && [h.species, h.background].some((x) => x.startsWith(`${key}-`))).map((h) => h.name))];
          if (using.length) throw httpError(409, `${BOOKS[key].name} has to stay for now. ${new Intl.ListFormat('en-GB').format(using)} ${using.length > 1 ? 'come' : 'comes'} from it.`);
          rmSync(at, { force: true });
        }
        else if (req.method === 'POST') {
          await json(req);
          const book = await fetchBook(key).catch((e) => { console.error(e.message); throw httpError(502, 'Open5e did not answer. Check the internet and try again.'); });
          writeSafe(at, JSON.stringify(book));
          // These licences have to travel with every copy of the words.
          for (const f of ['OGL-1.0a.txt', 'CC-BY-4.0.txt']) copyFileSync(join(HERE, 'licences', f), join(library, f));
          writeSafe(join(library, 'NOTICES.txt'), `Books from https://open5e.com. OGL books are Open Game Content under OGL-1.0a.txt, whose section 15 also includes these notices.\n\n${Object.values(BOOKS).map((b) => `${b.notice}\n${b.licence}`).join('\n\n')}\n`);
        } else throw httpError(405, 'Not allowed.');
        loadPictures();
        broadcast();
      }
      return send(res, 200, Object.entries(BOOKS).map(([k, b]) => ({ key: k, ...b, have: existsSync(join(library, `${k}.json`)) })));
    }
    if (path.startsWith('/api/pictures')) {
      if (!dm) throw httpError(403, 'Only the Game Master can change the pictures.');
      if (req.method === 'PUT' || req.method === 'DELETE') await swapPicture(req, path.slice(14));
      return send(res, 200, Object.fromEntries(FOLDERS.map((f) => [f, Object.entries(pictures[f]).map(([key, { url, own, shipped }]) => { const [world, name] = split(key); return { key, name, world: world ?? 'fantasy', url, own, shipped }; })])));
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') throw httpError(405, 'Not allowed.');
    if (path === '/api/events') {
      res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store', 'x-accel-buffering': 'no' });
      const client = { res, dm: dm && new URL(req.url, 'http://x').searchParams.has('dm') };
      clients.add(client);
      req.on('close', () => clients.delete(client));
      return res.write(`retry: 1500\ndata: ${JSON.stringify(view(client.dm))}\n\n`);
    }
    if (path === '/api/me') return send(res, 200, { dm, version: VERSION, pinSet: !!state.auth, addresses: dm ? lanAddresses() : [] });
    // Every painted hero for this world, by class and species, to pick from.
    if (path === '/api/faces') return send(res, 200, inWorld(stock, state.world ?? 'fantasy'));
    if (path === '/api/monsters') return dm ? send(res, 200, monsters) : send(res, 403, { error: 'Only the Game Master can see monsters.' });
    if (path === '/api/adventures') return dm ? send(res, 200, [...ownAdventures(), ...adventures]) : send(res, 403, { error: 'Only the Game Master can see adventures.' });
    // A story that is only for paper: its maps and monsters, made to fit this party, without putting anything on the table.
    if (path === '/api/paper') {
      if (!dm) throw httpError(403, 'Only the Game Master can see adventures.');
      const wanted = new URL(req.url, 'http://x').searchParams, adventure = adventures.find((a) => a.paper && a.name === wanted.get('name'));
      if (!adventure) throw httpError(404, 'That adventure is not here.');
      const own = { ...newState(), heroes: structuredClone(state.heroes) };
      return send(res, 200, { name: adventure.name, maps: act(own, { type: 'importAdventure', adventure, players: Number(wanted.get('players')) }, { dm: true, srd, monsters }).state.maps });
    }
    if (path === '/api/ai') { const url = state.ai?.url ?? DEFAULT_URL; return send(res, 200, { url, ...(await models(url).then((m) => ({ models: m }), (e) => ({ models: [], error: e.message }))) }); }
    if (path === '/healthz') return send(res, 200, { ok: true });
    if (path.startsWith('/uploads/')) return file(req, res, existsSync(join(uploads, path.slice(9))) ? uploads : ART, path.slice(9), 'private, max-age=31536000, immutable');
    // The old address, on home screens and in bookmarks.
    if (path === '/dm') return res.writeHead(302, { location: '/gm' }).end();
    return file(req, res, PUBLIC, path === '/' ? 'index.html' : path === '/gm' ? 'dm.html' : path === '/table' ? 'table.html' : path.slice(1), 'no-cache');
  }

  const server = createServer(async (req, res) => {
    res.setHeader('x-content-type-options', 'nosniff');
    res.setHeader('content-security-policy', CSP);
    res.setHeader('referrer-policy', 'no-referrer');
    try {
      await route(req, res);
    } catch (e) {
      if (res.headersSent) return res.destroy();
      const status = e instanceof Refused ? 400 : e instanceof URIError ? 400 : e.status ?? 500;
      if (status === 500) console.error(e);
      send(res, status, { error: status === 500 ? 'Something broke on the server. Check its log.' : e.message }, status === 413 ? { connection: 'close' } : {});
    }
  });
  server.on('close', () => { clearInterval(beat); accounts?.close(); accounts = null; });
  return server;
}

const pinFits = (pin) => typeof pin === 'string' && pin.length >= 4 && pin.length <= 64;
const lockWith = (pin, salt = randomBytes(16).toString('hex')) => ({ salt, hash: scryptSync(pin, salt, 32).toString('hex') });
const pinMatches = (pin, auth) => timingSafeEqual(scryptSync(pin, auth.salt, 32), Buffer.from(auth.hash, 'hex'));

/** This computer's addresses, the likeliest home network first. Virtual networks and failed ones go last. */
const lanAddresses = () => Object.entries(networkInterfaces()).flatMap(([name, list]) => list.filter((n) => n.family === 'IPv4' && !n.internal).map(({ address: a }) => ({ a, rank: /^169\.254\./.test(a) ? 9 : /vethernet|wsl|virtual|vmware|docker|tailscale|zerotier|vpn|tun/i.test(name) ? 5 : a.startsWith('192.168.') ? 0 : 1 }))).sort((x, y) => x.rank - y.rank).map((x) => x.a);

if (import.meta.main) {
  const dataDir = process.env.DOR_DATA ?? join(HERE, 'data'), port = Number(process.env.PORT ?? 8770);
  if (process.argv.includes('--reset-pin')) {
    const path = join(dataDir, 'state.json');
    writeSafe(path, JSON.stringify({ ...readJson(path), auth: null, sessions: [] }));
    console.log(process.env.DOR_PIN ? 'PIN cleared. Restart DoR, and it takes the PIN in DOR_PIN again.' : 'PIN cleared. Restart DoR, then open /gm to choose a new one.');
  } else {
    createApp(dataDir, process.env.DOR_PIN).listen(port, () => {
      console.log(`Game Master: http://localhost:${port}/gm`);
      // In Docker these are the container's own addresses, and no tablet or phone can reach them.
      if (existsSync('/.dockerenv')) console.log('Players:        use the address of the computer that runs Docker');
      else for (const a of lanAddresses()) console.log(`Players:        http://${a}:${port}/`);
    });
    for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => process.exit(0));
  }
}
