// 2026-12-29-1320 - the 30 pages the merges of 1303 to 1318 replaced are gone from the vault: no file, no note that shows one, no entry in captions.json; the texts are kept as the standard of the merged pages, and no generator brings one back.
// 1337: four more, the exercises that became settings of the circle of fifths page (1333, 1336).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';

import { playerBlocks } from '../scripts/dev/gadget-template-core.mjs';
import { REMOVED_DIR, RETIRED, outPath, pagePath } from '../scripts/dev/retired-pages.mjs';

const ROOT = path.resolve(import.meta.dirname, '..'), VAULT = path.join(ROOT, 'assets/vaults/music-theory'), read = (f: string): string => fs.readFileSync(path.join(VAULT, f), 'utf8');
const walk = (dir = ''): string[] => fs.readdirSync(path.join(VAULT, dir), { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.posix.join(dir, e.name)) : [path.posix.join(dir, e.name)]));
const FILES = walk(), NAMES = RETIRED.map((p) => path.basename(p));

test('1320: the vault has none of the 34 pages (30 of 1320, 4 of 1337), no note names one, and no key of captions.json does', () => {
  assert.equal(RETIRED.length, 34); assert.equal(new Set(NAMES).size, 34); assert.deepEqual(FILES.filter((f) => NAMES.includes(path.basename(f))), []);
  const notes = FILES.filter((f) => f.endsWith('.md')); assert.ok(notes.length > 100, `${notes.length} notes`);
  assert.deepEqual(notes.flatMap((n) => [...read(n).matchAll(/([A-Za-z0-9_]+\.html)/g)].filter((m) => NAMES.includes(m[1]!)).map((m) => `${n}: ${m[1]}`)), []);
  const keys = Object.keys(JSON.parse(read('captions.json'))).map((k) => k.split('#')[0]!); assert.ok(keys.length > 60); assert.deepEqual(keys.filter((k) => !FILES.includes(k)), [], 'every key names a file that is there');
});

test('1320: every page of the vault stands in a note', () => {
  const shown = new Set(FILES.filter((f) => f.endsWith('.md')).flatMap((n) => [...read(n).matchAll(/^(?:> ?)?([^\s#`]+\.html)(?:#\S*)?$/gm)].map((m) => m[1]!)));
  const pages = FILES.filter((f) => f.endsWith('.html')); assert.equal(pages.length, 33); assert.deepEqual(pages.filter((p) => !shown.has(p)), []);
});

test('1320: each has its kept copy, which a test reads in its place; any other page is read where it is', () => {
  for (const p of RETIRED) { const kept = pagePath(path.join(VAULT, p)); assert.equal(kept, path.join(REMOVED_DIR, path.basename(p))); assert.match(fs.readFileSync(kept, 'utf8'), /<script>/, p); }
  const live = path.join(VAULT, 'scales/resources/html/scale_player.html'), gone = path.join(VAULT, 'scales/resources/html/no_such.html'); assert.equal(pagePath(live), live); assert.equal(pagePath(gone), gone, 'a missing page that was never retired stays missing');
});

test('1320: a generator never writes one into a vault (a folder with a forge.toml), and still writes it into a test\'s own folder', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'retired-')), old = 'triads/resources/html/triad_kinds.html', live = 'triads/resources/html/triad_page.html';
  try {
    assert.equal(outPath(dir, old), path.join(dir, old)); fs.writeFileSync(path.join(dir, 'forge.toml'), ''); assert.equal(outPath(dir, old), path.join(REMOVED_DIR, 'triad_kinds.html')); assert.equal(outPath(dir, live), path.join(dir, live));
  } finally { fs.rmSync(dir, { recursive: true }); }
  for (const g of ['make-circle-gadgets', 'make-scale-exercises', 'make-triad-gadgets', 'make-triad-player']) assert.match(fs.readFileSync(path.join(ROOT, `scripts/dev/${g}.mjs`), 'utf8'), /writePage\(root, /, g);
});

test('1320: the plucked sound of the triad pages comes from the Instruments widget: the block the guitar page had, byte for byte', () => {
  const of = (file: string): string => playerBlocks(fs.readFileSync(pagePath(path.join(VAULT, 'music_instruments/resources/html', file)), 'utf8')).block('plucked voice');
  const block = of('instruments.html'); assert.ok(block.length > 2000, `${block.length}`); assert.equal(block, of('guitar_fretboard.html')); assert.ok(read('triads/resources/html/triad_page.html').includes(block));
  assert.doesNotMatch(fs.readFileSync(path.join(ROOT, 'scripts/dev/make-triad-player.mjs'), 'utf8'), /guitar_fretboard\.html/);
});
