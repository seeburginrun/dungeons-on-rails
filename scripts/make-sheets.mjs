// Asks Codex, signed in with a ChatGPT account, for every picture sheet in the prompt files that is not in data/sheets yet.
// npm run art            makes whatever is missing
// npm run art item-03    makes only that one
import { spawn } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { join } from 'node:path';

const root = join(import.meta.dirname, '..'), sheets = join(root, 'data', 'sheets'), only = process.argv.slice(2), AT_ONCE = 3;
mkdirSync(sheets, { recursive: true });
const todo = ['prop', 'decor', 'portrait', 'hero', 'map', 'item', 'world', 'spell', 'piece'].flatMap((f) => [...readFileSync(join(root, `${f}-prompts.md`), 'utf8').matchAll(/^## (\w+) (\d\d)[^]*?```text\r?\n([^]*?)```/gm)].map(([, word, n, prompt]) => ({ name: `${word.toLowerCase()}-${n}`, prompt })))
  .filter((t) => (only.length ? only.includes(t.name) : !['png', 'jpg', 'jpeg'].some((x) => existsSync(join(sheets, `${t.name}.${x}`)))));

let failed = false;
const ask = ({ name, prompt }) => new Promise((done) => {
  // Codex gets an empty folder that it can only read. It keeps its pictures in its own folder, and they are copied from there.
  const child = spawn('codex exec --skip-git-repo-check --sandbox read-only -c approval_policy=never -', { shell: true, cwd: mkdtempSync(join(tmpdir(), 'dor-art-')) });
  let said = '';
  for (const s of [child.stdout, child.stderr]) s.on('data', (d) => { said += d; });
  child.stdin.end(`Use your built-in image generation tool to make exactly ONE image. Do not write code to draw it, do not use an API key, do not run commands, and do not save or copy it anywhere. If you cannot generate images, say so and stop.\n\n${prompt}`);
  child.on('close', () => {
    const id = /session id: ([\w-]+)/.exec(said)?.[1], folder = join(process.env.CODEX_HOME ?? join(homedir(), '.codex'), 'generated_images', id ?? '-');
    const made = existsSync(folder) ? readdirSync(folder).filter((f) => f.endsWith('.png')) : [];
    if (made.length) copyFileSync(join(folder, made.at(-1)), join(sheets, `${name}.png`));
    console.log(made.length ? `${name}: done` : `${name}: no picture. ${/ERROR: (.*)/.exec(said)?.[1] ?? said.trim().split('\n').at(-1)}`);
    failed ||= !made.length;
    // One refused picture need not stop the rest, but an empty allowance does.
    if (/usage limit/i.test(said)) todo.length = 0;
    done();
  });
});

if (!todo.length) console.log('Every sheet is there already.');
await Promise.all(Array.from({ length: AT_ONCE }, async () => { while (todo.length) await ask(todo.shift()); }));
console.log('Now run: npm run portraits');
process.exitCode = failed ? 1 : 0;
