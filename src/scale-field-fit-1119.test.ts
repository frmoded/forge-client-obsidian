// 2026-12-06-1119 item 1 (CCQA, real Obsidian, 328 px): the Scale select of a `controls:` list was clipped by the widget's frame. A select has an intrinsic width (the widest option); in a column narrower than the row's fields the field kept it and pushed past
// the frame. The fields may now shrink (min-width: 0) and never be wider than the row (max-width: 100%), and a select shows an ellipsis for a value that does not fit. The REAL check is the 1109z measure in real Chrome at the real pane padding and two narrower
// columns (scripts/dev/measure-triad-controls-1109z.ts: 1374 pass); this pins the rules.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { test } from 'node:test';

const css = fs.readFileSync('styles.css', 'utf8');
const rule = (sel: string): string => { const m = new RegExp(`(?:^|\\n)${sel.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')} \\{([^}]*)\\}`).exec(css); assert.ok(m, `${sel} has a rule`); return m![1]; };

test('1119 a field of the controls row never grows past the row and may shrink; its select too, with an ellipsis for a value that does not fit', () => {
  const field = rule('.forge-scale-field');
  assert.match(field, /min-width:\s*0/); assert.match(field, /max-width:\s*100%/);
  assert.match(field, /display:\s*inline-flex/, 'the rest of the rule is as it was');
  const select = rule('.forge-scale-field select');
  assert.match(select, /min-width:\s*0/); assert.match(select, /max-width:\s*100%/); assert.match(select, /text-overflow:\s*ellipsis/);
});
