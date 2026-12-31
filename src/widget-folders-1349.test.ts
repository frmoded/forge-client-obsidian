// 2026-12-31-1349 (driver) - the showroom `widgets/` is in two folders: `common` (widgets that are not restricted to the theory vault) and `mt only`. `all widgets` stays on top and lists the two groups. The notes keep their names, so every link still leads there.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';

import * as gen from '../scripts/dev/make-widget-partition.mjs';
import { isCourseWidgetsNote } from './course-widgets-note-core.ts';

const VAULT = path.resolve(import.meta.dirname, '../assets/vaults/music-theory'), { COMMON, GROUPS, partition, readVault } = gen as any, INDEX = 'widgets/all widgets.md';
const FILES = (fs.readdirSync(VAULT, { recursive: true, encoding: 'utf8' }) as string[]).filter((f) => f.endsWith('.md')), read = (f: string): string => fs.readFileSync(path.join(VAULT, f), 'utf8'), names = (dir: string): string[] => FILES.filter((f) => path.dirname(f) === dir).map((f) => path.basename(f, '.md')).sort();
/** The bullets of the index under each `## ` heading, the count log left out. */
const listed = (text: string): Record<string, string[]> => Object.fromEntries(text.split(/^## /m).slice(1).filter((p) => !p.startsWith('Count log')).map((p) => [p.split('\n')[0]!, [...p.matchAll(/^- \[\[([^\]]+)\]\]$/gm)].map((m) => m[1]!).sort()]));

test('1349: two folders and the index, nothing else: each widget note is in one of them, common as the list says', () => {
  assert.deepEqual(GROUPS.map((g: string[]) => g[0]), ['common', 'mt only']); assert.deepEqual(names('widgets'), ['all widgets']); const common = names('widgets/common'), only = names('widgets/mt only');
  assert.deepEqual(common, [...COMMON].sort()); assert.ok(common.length >= 5 && only.length >= 5, `${common.length} and ${only.length}`); assert.equal(common.length + only.length, FILES.filter((f) => f.startsWith('widgets/')).length - 1); assert.deepEqual(only.filter((n) => common.includes(n)), []);
});

test('1349: the index lists the two groups under two headings, each note once, and says how many there are', () => {
  const text = read(INDEX), at = listed(text); assert.deepEqual(at, { 'Common widgets': names('widgets/common'), 'MT only widgets': names('widgets/mt only') });
  assert.equal(+/^There are (\d+) widgets\b/m.exec(text)![1]!, Object.values(at).flat().length);
});

test('1349: no name is used twice in the vault, so [[a widget]] and [[all widgets]] lead where they led; every widget note leads back to the index', () => {
  const all = FILES.map((f) => path.basename(f).toLowerCase()); for (const f of FILES.filter((x) => x.startsWith('widgets/'))) { assert.equal(all.filter((n) => n === path.basename(f).toLowerCase()).length, 1, f); if (f !== INDEX) assert.match(read(f), /^Back to \[\[all widgets\]\]\.$/m, f); }
});

test('1349: the notes of both folders are notes of the showroom for the plugin: starting one widget there stops the others', async () => {
  const course = { exists: async () => true, read: async () => 'name = "music-theory"\n' }; for (const g of ['common', 'mt only']) assert.equal(await isCourseWidgetsNote(course, `widgets/${g}/x widget.md`), true, g);
});

test('1349: the generator: a new widget goes to `mt only`; a note stays in the folder a person moved it to, with its words, and the index follows', () => {
  const v = readVault(VAULT), from = 'widgets/mt only/scale player widget.md', to = 'widgets/common/scale player widget.md'; assert.deepEqual(Object.keys(partition(v)).sort(), Object.keys(v.written).sort());
  const fresh = partition({ ...v, written: {} }); assert.deepEqual(Object.keys(fresh).sort(), Object.keys(v.written).sort(), 'the list alone gives the same folders');
  const { [from]: text, ...rest } = v.written; assert.ok(text); const moved = partition({ ...v, written: { ...rest, [to]: text } }); assert.equal(moved[to], text); assert.ok(!(from in moved)); assert.ok(listed(moved[INDEX])['Common widgets']!.includes('scale player widget'));
});
