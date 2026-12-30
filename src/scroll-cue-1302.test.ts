// 2026-12-25-1302, CCQA's F2 on 1287 (report 2026-12-25-1001): at the normal note width a keyboard was cut through a key and nothing said that it scrolls (macOS hides a scrollbar until something moves). Every page that lets a drawing scroll sideways in `.scroller` now shows its scrollbar where there is something to scroll, in the page's own axis colour (these pages have one look, a light one).
// Real Chrome (it is painted, 8 px, and not there when all fits): scripts/dev/measure-staff-refit-1302.mjs.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';

import { RETIRED, pagePath } from '../scripts/dev/retired-pages.mjs';
import { undoThrough } from './test-support/page-undo-registry.ts';

const BUNDLE = path.resolve(import.meta.dirname, '../assets/vaults/music-theory'), raw = (f: string): string => fs.readFileSync(pagePath(path.join(BUNDLE, f)), 'utf8');
/** The pages of the vault, and the kept copies of the ones 1320 retired (the rule holds for both). */
const SCROLLS = [...fs.readdirSync(BUNDLE, { recursive: true }).map(String), ...RETIRED].filter((f) => f.endsWith('.html') && /\.scroller \{ overflow-x: auto;/.test(raw(f))).sort();
/** Their drawing is a grid that fits by itself, not a keyboard. */
const GRIDS = ['music_instruments/resources/html/rhythm_box.html', 'music_instruments/resources/html/rhythm_show.html'];

test('1302.5 every page with a keyboard or a fretboard that scrolls says so with a scrollbar that is always in sight, in a colour of the page', () => {
  assert.equal(SCROLLS.length, 21); const boards = SCROLLS.filter((f) => !GRIDS.includes(f)); assert.equal(boards.length, 19);          // 20 and 18 until 1308 (deliberate): the tuning keyboard
  for (const f of boards) {
    const h = raw(f), rule = /\.scroller::-webkit-scrollbar \{ height: 8px; \} \.scroller::-webkit-scrollbar-thumb \{ background: (var\(--axis\)); border-radius: 4px; \}/.exec(h); assert.ok(rule, f); assert.equal(h.split('::-webkit-scrollbar').length, 3, f);
    const light = undoThrough(h, '1331');          // 2026-12-30-1331 (deliberate): these pages have a dark look too; without it the page still has the one light look of 1302 (the dark bar is held by measure-dark-1331.mjs)
    assert.deepEqual([light.match(/--axis: #\w{6}/g), light.match(/--paper: #\w{6}/g), light.includes('prefers-color-scheme: dark')], [['--axis: #666666'], ['--paper: #FDFCFA'], false], `${f}: one look, light, so the bar is the same grey on the same paper in both modes`); assert.doesNotMatch(h, /scrollbar-(width|color)/, `${f}: either of these would switch the rule off in Chrome`); assert.ok(h.includes('class="scroller"'), f);
  }
});

test('1302.6 the interval widget, Shift tab: the list of tunes is never wider than its row (it was 288 px, so a frame of 280 px scrolled sideways); no other tab is touched', () => {
  const h = raw('music_instruments/resources/html/interval_widget.html'), list = /<select id="shTune"[^>]*style="([^"]*)"/.exec(h); assert.ok(list); assert.match(list[1]!, /max-width:min\(290px,100%\)/); assert.equal(h.split('min(290px,100%)').length, 2, 'only there');
  assert.ok(h.indexOf('id="pShift"') < list.index && list.index < h.indexOf('</section>', h.indexOf('id="pShift"')), 'inside the Shift tab');
});
