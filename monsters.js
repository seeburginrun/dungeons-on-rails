// Every monster: the rules data, plus DoR's own description and portrait.
import { readFileSync } from 'node:fs';

const load = (name) => JSON.parse(readFileSync(new URL(name, import.meta.url), 'utf8'));
// Kept apart from monsters.json, which scripts/build-srd.mjs rewrites.
const own = load('./monster-about.json');
export const monsters = Object.fromEntries(Object.entries(load('./monsters.json')).map(([k, m]) => [k, { ...m, ...own[k], portrait: null }]));
/** What a monster looks like on the table. */
export const look = (m) => ({ icon: m?.icon ?? null, tint: m?.tint ?? null, portrait: m?.portrait ?? null });
