// 2026-12-13-1147 B: the ONE table of the generated gadgets' SHA-256 (src/test-support/gadget-shas.json). Four tests used to carry the same constants (1140, 1141, circle-of-fifths-gadget, 1146); each step edited all of them by hand.
// Now a step that moves a gadget on purpose runs ONE command and commits the one JSON file; every test reads it (src/test-support/gadget-shas.ts).
//   node scripts/dev/update-gadget-shas.mjs [--vault <dir>]      rewrite the table from the generated files (default: the bundle assets/vaults/music-theory); says which entries moved
//   node scripts/dev/update-gadget-shas.mjs --check [--vault <dir>]   change nothing; exit 1 and name every entry that differs (what src/gadget-sha-table-1147.test.ts does for the bundle)
// Per file: `whole` = SHA-256 of the file as committed (header line included); `minusHeader` = SHA-256 of the file with the generator core's header line taken off (the pin that survives a change of the header text).
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { isMain } from './is-main.mjs';
import { withoutGeneratedHeader } from './gadget-template-core.mjs';
import { CIRCLE_FILES } from './make-circle-gadgets.mjs';
import { PROGRESSION_FILES } from './make-progression-gadget.mjs';
import { TRIAD_FILES } from './make-triad-gadgets.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
export const TABLE_FILE = path.join(ROOT, 'src/test-support/gadget-shas.json');
export const CIRCLE_DIR = 'circle_of_fifths/resources/html/';
/** Every generated gadget of the circle family, by its path inside a vault. */
export const GENERATED_GADGETS = [...CIRCLE_FILES.map((f) => CIRCLE_DIR + f.file), ...TRIAD_FILES.map((f) => f.file), ...PROGRESSION_FILES];
const sha = (s) => crypto.createHash('sha256').update(s).digest('hex');

/** The table as the files in `root` say it (sorted by path). */
export function tableFrom(root) {
  const files = {};
  for (const f of [...GENERATED_GADGETS].sort()) {
    const html = fs.readFileSync(path.join(root, f), 'utf8');
    files[f] = { whole: sha(html), minusHeader: sha(withoutGeneratedHeader(html)) };
  }
  return files;
}
/** Which entries of `have` differ from `want` (a path, and what moved). */
export function differences(have, want) {
  const out = [];
  for (const f of new Set([...Object.keys(have), ...Object.keys(want)])) {
    if (!have[f]) out.push(`${f}: not in the table`);
    else if (!want[f]) out.push(`${f}: in the table, not a generated gadget`);
    else for (const k of ['whole', 'minusHeader']) if (have[f][k] !== want[f][k]) out.push(`${f}: ${k} ${have[f][k].slice(0, 12)} -> ${want[f][k].slice(0, 12)}`);
  }
  return out;
}
export const readTable = () => JSON.parse(fs.readFileSync(TABLE_FILE, 'utf8')).files;
const DOC = 'SHA-256 of every generated gadget of the circle family. whole = the file as committed; minusHeader = the file without the generator header line. Move it with: node scripts/dev/update-gadget-shas.mjs (one command per step; commit this file). Read it with src/test-support/gadget-shas.ts.';

if (isMain(import.meta.url)) {
  const i = process.argv.indexOf('--vault');
  const root = i > 0 ? process.argv[i + 1].replace(/^~/, process.env.HOME) : path.join(ROOT, 'assets/vaults/music-theory');
  const want = tableFrom(root);
  const have = fs.existsSync(TABLE_FILE) ? readTable() : {};
  const diff = differences(have, want);
  if (process.argv.includes('--check')) {
    if (diff.length) { console.error(`gadget-shas: ${diff.length} entries differ from ${root}:\n  ${diff.join('\n  ')}`); process.exit(1); }
    console.log(`gadget-shas: the table matches ${root} (${Object.keys(want).length} files)`);
  } else {
    fs.writeFileSync(TABLE_FILE, JSON.stringify({ doc: DOC, files: want }, null, 2) + '\n');
    console.log(diff.length ? `gadget-shas: ${diff.length} entries moved:\n  ${diff.join('\n  ')}` : 'gadget-shas: nothing moved');
  }
}
