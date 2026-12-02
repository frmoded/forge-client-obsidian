// 2026-12-02-1081 - the history timeline holds the 572 px its note embeds, in EVERY open state, down to a 220 px frame. CCQA (Obsidian emulating 360 and 400 px, so the frame was about 235 and 295 px: the ribbon and the note's margins take the rest): with a line open the content was 607 and 589 px high,
// the frame scrolled and the caption's last line was cut. Measured in real Chrome before the fix (scripts/dev/measure-circle-gadgets.mjs --only circle_history_timeline): 220 to 250 px: 607 (a three-row line open) or 589; 295: 589 (the caption on two rows); 328 and wider: 572.
// The fix, in the generator's template: below 340 px each date takes 4 px less and the opened line reserves three rows, so every state is ONE height, under 572. That the file fits is the real-Chrome measure's verdict (`timeline<width>_fitsTheEmbedHeight572`, nine widths); this pins what the file says.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';

const ROOT = path.resolve(import.meta.dirname, '..');
const template = fs.readFileSync(path.join(ROOT, 'scripts/dev/templates/circle/timeline.template.html'), 'utf8');
const bundled = fs.readFileSync(path.join(ROOT, 'assets/vaults/music-theory/circle_of_fifths/resources/html/circle_history_timeline.html'), 'utf8');

test('the timeline template tightens the dates and reserves three rows for the opened line below 340 px; the wide rules are untouched', () => {
  assert.match(template, /@media \(max-width: 340px\) \{[^}]*\.node \{ padding: 1px 4px; \}/); assert.match(template, /@media \(max-width: 340px\) \{[\s\S]*?\.more \{ min-height: 60px; \}/);
  assert.match(template, /\.node \{ display: block; width: 100%; text-align: left; background: none; border: 0; padding: 3px 4px; min-height: 36px; \}/, 'wide: as 1077'); assert.match(template, /\.more \{ margin: 0; padding: 1px 4px 5px; min-height: 42px;/, 'wide: two rows, as 1077');
});

test('the bundled gadget is what the generator makes from that template (the vault carries the same file)', () => {
  assert.ok(bundled.includes('@media (max-width: 340px)') && bundled.includes('.more { min-height: 60px; }'));
  const wide = /\.node \{ display: block;[^}]*padding: 3px 4px; min-height: 36px; \}/; assert.match(bundled, wide);
});
