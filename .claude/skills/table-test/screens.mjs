// A table of screens for a tester who may only look and touch. It starts a fresh game in a temporary folder, never the family's own.
//   node screens.mjs start [players, 1 to 5]   keeps running; leave it in the background
//   node screens.mjs look <who>                saves a picture of that screen, and prints where
//   node screens.mjs tap <who> <x> <y>         x and y are pixels in that picture
//   node screens.mjs drag <who> <x> <y> <x2> <y2>
//   node screens.mjs scroll <who> <x> <y> <down, or minus for up>
//   node screens.mjs type <who> <words>        into the field that was tapped last
//   node screens.mjs refresh <who>
//   node screens.mjs speed <who>               frame times on a slow, sharp screen
//   node screens.mjs errors                    crashes and failed requests so far
//   node screens.mjs stop
// who: dm, table, p1 to p5.
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const [op, ...args] = process.argv.slice(2), HERE = 8897, APP = 8896, CDP = 9497, wait = (ms) => new Promise((r) => setTimeout(r, ms));
if (op !== 'start') {
  const res = await fetch(`http://127.0.0.1:${HERE}`, { method: 'POST', body: JSON.stringify([op, ...args]) }).catch(() => null);
  console.log(res ? await res.text() : 'The table is not running. Start it first.');
  process.exit(res?.ok ? 0 : 1);
}

const { createServer } = await import('node:http'), { createApp } = await import(process.env.DOR_SERVER ?? new URL('../../../server.js', import.meta.url).href);
const DIR = mkdtempSync(join(tmpdir(), 'dor-table-')), players = Math.min(5, Math.max(1, Number(args[0] ?? 5)));
await new Promise((r) => createApp(join(DIR, 'data')).listen(APP, '127.0.0.1', r));
const browser = process.env.BROWSER ?? ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium'].find(existsSync);
if (!browser) throw new Error('No browser found. Set BROWSER to the path of Edge or Chrome.');
const child = spawn(browser, ['--headless=new', `--remote-debugging-port=${CDP}`, `--user-data-dir=${join(DIR, 'browser')}`, '--no-first-run', '--mute-audio', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', 'about:blank']);
let info;
for (let i = 0; i < 80 && !info; i++) try { info = await (await fetch(`http://127.0.0.1:${CDP}/json/version`)).json(); } catch { await wait(250); }
const ws = new WebSocket(info.webSocketDebuggerUrl), waiting = new Map(), errors = [], names = {};
await new Promise((r) => { ws.onopen = r; });
let n = 0, shots = 0;
ws.onmessage = ({ data }) => {
  const m = JSON.parse(data), who = names[m.sessionId];
  if (m.id) { waiting.get(m.id)?.(m.result ?? { error: m.error }); waiting.delete(m.id); }
  else if (m.method === 'Runtime.exceptionThrown') errors.push(`${who}: ${m.params.exceptionDetails.exception?.description?.slice(0, 300)}`);
  else if (m.method === 'Network.responseReceived' && m.params.response.status >= 400) errors.push(`${who}: ${m.params.response.status} ${new URL(m.params.response.url).pathname}`);
};
const send = (sessionId, method, params = {}) => new Promise((r) => { waiting.set(++n, r); ws.send(JSON.stringify({ id: n, method, params, ...(sessionId && { sessionId }) })); });

// A laptop, two ways to hold an iPad, two phones and another iPad. Everybody has their own browser storage.
const SCREENS = { dm: ['/gm', 1280, 800], table: ['/table', 1180, 820, true], p1: ['/', 1024, 768, true], p2: ['/', 390, 844, true], p3: ['/', 768, 1024, true], p4: ['/', 375, 667, true], p5: ['/', 1180, 820, true] }, open = {};
const size = ([, width, height, touch], deviceScaleFactor = 1) => ({ width, height, deviceScaleFactor, mobile: !!touch });
for (const who of ['dm', 'table', ...Array.from({ length: players }, (_, i) => `p${i + 1}`)]) {
  const { browserContextId } = await send(null, 'Target.createBrowserContext'), { targetId } = await send(null, 'Target.createTarget', { url: 'about:blank', browserContextId }), { sessionId } = await send(null, 'Target.attachToTarget', { targetId, flatten: true });
  names[sessionId] = who;
  open[who] = sessionId;
  for (const x of ['Runtime', 'Page', 'Network']) await send(sessionId, `${x}.enable`);
  await send(sessionId, 'Emulation.setDeviceMetricsOverride', size(SCREENS[who]));
  if (SCREENS[who][3]) await send(sessionId, 'Emulation.setTouchEmulationEnabled', { enabled: true });
  await send(sessionId, 'Page.navigate', { url: `http://127.0.0.1:${APP}${SCREENS[who][0]}` });
}

const mouse = (s, type, x, y) => send(s, 'Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons: type === 'mouseReleased' ? 0 : 1, clickCount: 1 });
const touch = (s, type, points) => send(s, 'Input.dispatchTouchEvent', { type, touchPoints: points });
const ops = {
  look: async (s, who) => { const { data } = await send(s, 'Page.captureScreenshot', { format: 'png' }), file = join(DIR, `${String(++shots).padStart(3, '0')}-${who}.png`).replaceAll('\\', '/'); writeFileSync(file, Buffer.from(data, 'base64')); return file; },
  tap: async (s, who, x, y) => { if (SCREENS[who][3]) { await touch(s, 'touchStart', [{ x, y }]); await touch(s, 'touchEnd', []); } else { await mouse(s, 'mousePressed', x, y); await mouse(s, 'mouseReleased', x, y); } await wait(400); return 'ok'; },
  drag: async (s, who, x, y, x2, y2) => {
    const steps = Array.from({ length: 12 }, (_, i) => ({ x: x + ((x2 - x) * (i + 1)) / 12, y: y + ((y2 - y) * (i + 1)) / 12 })), finger = SCREENS[who][3];
    await (finger ? touch(s, 'touchStart', [{ x, y }]) : mouse(s, 'mousePressed', x, y));
    for (const p of steps) { await (finger ? touch(s, 'touchMove', [p]) : mouse(s, 'mouseMoved', p.x, p.y)); await wait(20); }
    await (finger ? touch(s, 'touchEnd', []) : mouse(s, 'mouseReleased', x2, y2));
    await wait(400);
    return 'ok';
  },
  scroll: async (s, who, x, y, deltaY) => { await send(s, 'Input.dispatchMouseEvent', { type: 'mouseWheel', x, y, deltaX: 0, deltaY }); await wait(400); return 'ok'; },
  type: async (s, who, ...words) => { await send(s, 'Input.insertText', { text: words.join(' ') }); return 'ok'; },
  refresh: async (s) => { await send(s, 'Page.reload'); await wait(1500); return 'ok'; },
  // shortcut: a headless browser draws without a graphics card, so this is slower than a real tablet. Use it to compare, and check a real iPad.
  speed: async (s, who) => {
    await send(s, 'Emulation.setDeviceMetricsOverride', size(SCREENS[who], 2));
    await send(s, 'Emulation.setCPUThrottlingRate', { rate: 4 });
    await wait(1000);
    const { result } = await send(s, 'Runtime.evaluate', { awaitPromise: true, returnByValue: true, expression: 'new Promise((done) => { const t = []; let last = performance.now(); requestAnimationFrame(function f(now) { t.push(now - last); last = now; if (t.length < 121) requestAnimationFrame(f); else { const s = t.slice(1).sort((a, b) => a - b); done(`middle ${s[60].toFixed(1)} ms, slow ${s[114].toFixed(1)} ms, worst ${s[119].toFixed(1)} ms, over 50 ms: ${s.filter((x) => x > 50).length} of 120`); } }); })' });
    await send(s, 'Emulation.setCPUThrottlingRate', { rate: 1 });
    await send(s, 'Emulation.setDeviceMetricsOverride', size(SCREENS[who]));
    return result?.value ?? 'Could not measure that screen.';
  },
};
const stop = () => { child.kill(); process.exit(); };
createServer(async (q, r) => {
  let body = '';
  for await (const x of q) body += x;
  try {
    const [what, who, ...rest] = JSON.parse(body);
    if (what === 'stop') { r.end('Stopped.'); setTimeout(stop, 100); return; }
    if (what === 'errors') { r.end(errors.join('\n') || 'None.'); return; }
    if (!Object.hasOwn(ops, what) || !open[who]) { r.writeHead(400).end(`Use look, tap, drag, scroll, type, refresh or speed, with one of: ${Object.keys(open).join(', ')}.`); return; }
    const need = { tap: 2, drag: 4, scroll: 3 }[what] ?? 0;
    if (need && (rest.length < need || rest.some((x) => !Number.isFinite(Number(x))))) { r.writeHead(400).end(`${what} needs ${need} numbers.`); return; }
    r.end(await ops[what](open[who], who, ...(what === 'type' ? rest : rest.map(Number))));
  } catch (e) { r.writeHead(400).end(`That did not work: ${e.message}`); }
}).listen(HERE, '127.0.0.1', () => console.log(`Ready: ${Object.keys(open).join(', ')}. Pictures go to ${DIR}`));
// Nobody should leave a browser running all night.
setTimeout(stop, 3 * 60 * 60 * 1000);
