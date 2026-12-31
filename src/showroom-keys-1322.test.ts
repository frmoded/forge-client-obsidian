// 2026-12-29-1322 - the showroom's Triads and Chord explorer show a way to pick a key: the line of the Triads entry opens triad_page.html on its Scale tab with the tab row; the lessons keep their lines and titles.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';

import { captionFor, parseCaptions } from './figure-caption-core.ts';
import { OWN, partition, readVault } from '../scripts/dev/make-widget-partition.mjs';

const VAULT = path.resolve(import.meta.dirname, '../assets/vaults/music-theory'), NOTE = 'widgets/mt only/triad widget.md', PAGE = 'triads/resources/html/triad_page.html';
const text = fs.readFileSync(path.join(VAULT, NOTE), 'utf8'), captions = parseCaptions(fs.readFileSync(path.join(VAULT, 'captions.json'), 'utf8')), title = (line: string) => captionFor(captions, line.split('#')[0]!, [], `#${line.split('#')[1] ?? ''}`)?.title;

// 2026-12-30-1330 (deliberate): 442 to 558, the wizard's height of task 485.
test('1322: the showroom opens the Triad widget on its Scale tab, with the tab row, as high as the tallest tab', () => {
  assert.match(text, /```html-embed\ntriads\/resources\/html\/triad_page\.html#tab=scale\n558\ncaption: Six tabs: [^\n]+\n```/); assert.doesNotMatch(text.split('## Settings')[0]!, /triad_page\.html\S*locked/);
});
test('1322: the Chord explorer keeps its line: its key list is there and it answers (measured in Chrome)', () => assert.match(fs.readFileSync(path.join(VAULT, 'widgets/common/chord explorer widget.md'), 'utf8').split('## Settings')[0]!, /chord_explorer\.html#free&key=C&scale=major&diatonic\n/));
test('1322: the showroom entry is titled for all six tabs, the lesson\'s figure keeps its own title', () => {
  assert.equal(title(`${PAGE}#tab=scale`), 'Triads'); assert.equal(title(`${PAGE}#tab=scale&locked`), 'A triad from a scale'); assert.equal(title(`${PAGE}#tab=scale&key=G&locked`), 'A triad from a scale');
});
test('1322: no lesson shows the page without `locked`, so no lesson has the showroom\'s title', () => { const v: any = readVault(VAULT); assert.equal(v.shown[PAGE].length, 6); for (const a of v.shown[PAGE] as { note: string; hash: string }[]) assert.match(a.hash, /^#tab=\w+&locked$/, a.note); });
test('1322: the generator gives the same line, with the note there or without it', () => {
  const v: any = readVault(VAULT), line = `${PAGE}#tab=scale\n558\ncaption: ${OWN.triad_page.caption}\n`; assert.equal((partition(v) as any)[NOTE], text); assert.ok((partition({ ...v, written: {} }) as any)[NOTE].includes(line));
});
