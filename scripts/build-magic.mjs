// Fetches the magic items of the free 2024 rules (SRD 5.2) from Open5e into the file the app ships.
// Usage: node scripts/build-magic.mjs
import { writeFile } from 'node:fs/promises';
import { all, itemsFrom } from '../open5e.js';

const magic = itemsFrom(await all('magicitems', 'srd-2024', 500));
await writeFile(new URL('../magic.json', import.meta.url), JSON.stringify(magic));
console.log(`${magic.items.length} magic items, ${magic.texts.length} texts`);
