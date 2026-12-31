// 2026-12-31-1348 (driver) - the lesson `practicing the circle` keeps one exercise, hear the distance; key to signature, signature to key and neighbours are gone from the vault: pages, widget notes, captions. (Kept copies: test/fixtures/removed-pages, which older tests read.)
// And nothing dangles in the vault: no page without a note, no widget note without a page, no caption or setting of a file that is not there, no link to a note that is not there.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';

import { RETIRED, pagePath } from '../scripts/dev/retired-pages.mjs';

const ROOT = path.resolve(import.meta.dirname, '..'), VAULT = path.join(ROOT, 'assets/vaults/music-theory'), DIR = 'circle_of_fifths/resources/html/';
const GONE = ['key_to_signature', 'signature_to_key', 'neighbours'].map((n) => `${DIR}circle_exercise_${n}.html`), GONE_NOTES = ['key to signature widget', 'signature to key widget', 'circle neighbours widget'];
const FILES = (fs.readdirSync(VAULT, { recursive: true, encoding: 'utf8' }) as string[]).filter((f) => !f.split('/').some((p) => p.startsWith('.')) && fs.statSync(path.join(VAULT, f)).isFile()), NOTES = FILES.filter((f) => f.endsWith('.md')), WIDGET_NOTES = NOTES.filter((f) => / widget\.md$/.test(f));
const read = (f: string): string => fs.readFileSync(path.join(VAULT, f), 'utf8'), embeds = (f: string): string[] => [...read(f).matchAll(/^(?:> ?)*([\w/ -]+\.html)(#\S*)?$/gm)].map((m) => m[1]!), LESSON = 'circle_of_fifths/practicing the circle.md';

test('1348: the three exercises are nowhere in the vault: no page, no widget note, no caption, no name of either in a note', () => {
  assert.deepEqual(FILES.filter((f) => GONE.includes(f) || GONE_NOTES.includes(path.basename(f, '.md'))), []);
  assert.deepEqual(GONE.filter((p) => !RETIRED.includes(p)), []); for (const p of GONE) assert.match(fs.readFileSync(pagePath(path.join(VAULT, p)), 'utf8'), /<script>/, p);
  for (const f of ['captions.json', ...NOTES]) for (const name of [...GONE.map((p) => path.basename(p)), ...GONE_NOTES]) assert.ok(!read(f).includes(name), `${f} names ${name}`);
});

test('1348: the lesson has one exercise, hear the distance, at its height, and it and the chapter say one', () => {
  const lesson = read(LESSON), hub = read('circle_of_fifths/Circle of fifths.md').split('\n').find((l) => l.includes('[[practicing the circle]]'))!;
  assert.deepEqual(embeds(LESSON), [`${DIR}circle_exercise_hear_distance.html`]); assert.match(lesson, /circle_exercise_hear_distance\.html\n702\n/);
  for (const text of [lesson, hub]) { assert.doesNotMatch(text, /\bfour\b|exercises|to signature|signature to|neighbours|next-door|sharps or flats/i); assert.match(text, /\bdistance\b|how far apart/i); }
  assert.match(read('widgets/all widgets.md'), /^There are 22 widgets \(counted 2026-12-31\)\.$/m); assert.equal(WIDGET_NOTES.length, 22);
});

test('1348: nothing dangles: every page stands in a note, every widget note shows a page that is there, every caption and every setting is of a file that is there', () => {
  const pages = FILES.filter((f) => f.endsWith('.html')), shown = new Set(NOTES.flatMap(embeds)); assert.ok(pages.length >= 20, `${pages.length} pages`);
  assert.deepEqual(pages.filter((p) => !shown.has(p)), [], 'a page no note shows'); assert.deepEqual([...shown].filter((p) => !FILES.includes(p)), [], 'a note shows a page that is not there');
  assert.deepEqual(WIDGET_NOTES.filter((f) => !embeds(f).length), [], 'a widget note without a widget');
  assert.deepEqual(Object.keys(JSON.parse(read('captions.json'))).filter((k) => !FILES.includes(k.split('#')[0]!)), [], 'a caption of a missing file');
  assert.deepEqual(Object.keys(JSON.parse(fs.readFileSync(path.join(ROOT, 'scripts/dev/widget-settings.json'), 'utf8')).pages).filter((k) => !FILES.includes(k)), [], 'settings of a missing page');
});

test('1348: every link of a widget note and of the circle chapter leads to a note that is there, and `all widgets` lists each widget note once', () => {
  const names = new Set(NOTES.map((f) => path.basename(f, '.md'))), links = (f: string): string[] => [...read(f).matchAll(/(?<!!)\[\[([^\]|#]+)/g)].map((m) => m[1]!.trim());
  const from = NOTES.filter((f) => f.startsWith('widgets/') || f.startsWith('circle_of_fifths/')); assert.ok(from.length >= 28, `${from.length}`);
  assert.deepEqual(from.flatMap((f) => links(f).filter((l) => !names.has(path.basename(l))).map((l) => `${f}: ${l}`)), []);
  assert.deepEqual(links('widgets/all widgets.md').filter((l) => / widget$/.test(l)).sort(), WIDGET_NOTES.map((f) => path.basename(f, '.md')).sort());
});
