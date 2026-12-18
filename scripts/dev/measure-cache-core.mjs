// 2026-12-18-1200 (1191 profile d5): the PURE half of the before-measure cache (scripts/dev/measure-cache.mjs runs it). No process, no disk of its own: file texts are injected.
// A cached run is only as good as its key, so the key holds EVERYTHING the result can depend on: the base commit, the measure script and every relative file it imports (transitively), the measure's own arguments, any
// uncommitted change of the working tree, the head (and uncommitted state) of every vault it reads, and the node version. Anything missing from this list would make a stale value look fresh; anything extra only costs a re-measure.
import crypto from 'node:crypto';
import path from 'node:path';

export const KEY_VERSION = 'measure-cache-v1';
export const sha256 = (text) => crypto.createHash('sha256').update(text).digest('hex');

const IMPORTS = [/\bfrom\s*['"]([^'"\n]+)['"]/g, /\bimport\s*['"]([^'"\n]+)['"]/g, /\bimport\s*\(\s*['"]([^'"\n]+)['"]\s*\)/g];
const EXTENSIONS = ['', '.mjs', '.ts', '.js', '/index.mjs', '/index.ts', '/index.js'];

/** The relative specifiers (`./x`, `../y`) a source text imports: static, side-effect, re-export and dynamic with a literal. Packages and `node:` modules are not files of ours. */
export function relativeSpecifiers(text) {
  const found = new Set();
  for (const re of IMPORTS) for (const m of text.matchAll(re)) if (m[1].startsWith('./') || m[1].startsWith('../')) found.add(m[1]);
  return [...found];
}

/** The entry file and every file it imports through relative specifiers, transitively (a cycle ends), absolute paths sorted. `read(file)` returns the text or null (a file that is not there is skipped). */
export function importClosure(entry, read) {
  const seen = new Set();
  const visit = (file) => {
    if (seen.has(file)) return;
    const text = read(file);
    if (text === null || text === undefined) return;
    seen.add(file);
    for (const spec of relativeSpecifiers(text)) {
      const base = path.resolve(path.dirname(file), spec);
      for (const ext of EXTENSIONS) { const cand = base + ext; if (read(cand) !== null && read(cand) !== undefined && cand !== file) { visit(cand); break; } }
    }
  };
  visit(entry);
  return [...seen].sort();
}

/** One hash of the closure: each file's name and content, in path order. A change to any file of it moves the hash; a file outside it does not. */
export function scriptHash(files, read) {
  return sha256(files.map((f) => `${path.basename(f)}:${sha256(read(f) ?? '')}`).join('\n'));
}

/** The key (64 hex). `args` keep their order; `vaults` are `{ dir, head, dirty }` and are sorted by dir. */
export function cacheKey({ base, script, args = [], dirty = '', vaults = [], node = '' }) {
  const v = [...vaults].sort((a, b) => (a.dir < b.dir ? -1 : a.dir > b.dir ? 1 : 0)).map((x) => [x.dir, x.head, x.dirty ?? '']);
  return sha256(JSON.stringify([KEY_VERSION, base, script, args, dirty, v, node]));
}

export const short = (hex, n = 8) => String(hex).slice(0, n);
export const seconds = (ms) => (ms / 1000).toFixed(1);

/** The sentence a hit prints (what was reused and what it saved). */
export function hitLine({ key, base, script, measuredAt, tookMs }) {
  return `measure-cache: HIT ${short(key, 12)} (base ${short(base)}, script ${short(script)}, measured ${measuredAt}; saved ${seconds(tookMs)} s): the stored output is replayed, the measure does not run`;
}
