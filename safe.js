// Writing files so that a power cut leaves either the old one or the new one, whole.
import { closeSync, fsyncSync, openSync, renameSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';

export function writeSafe(path, data) {
  const f = openSync(`${path}.tmp`, 'w');
  try { writeFileSync(f, data); fsyncSync(f); } finally { closeSync(f); }
  renameSync(`${path}.tmp`, path);
  // The new name has to reach the disk too. Windows cannot do this for a folder, and does not need it.
  if (process.platform === 'win32') return;
  const dir = openSync(dirname(path), 'r');
  try { fsyncSync(dir); } finally { closeSync(dir); }
}
