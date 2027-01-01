// 2026-12-24-1282 (goal c, stage c5): a page that draws no staff carries no rule for the lines of a staff. Read from the bundled vault, which is what ships.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';

import { STAFF_LINE_RULE, withoutDeadStaffRule } from '../scripts/dev/gadget-template-core.mjs';
import { undoThrough, undoTo } from './test-support/page-undo-registry.ts';
import { pagePath } from '../scripts/dev/retired-pages.mjs';

const VAULT = path.resolve(import.meta.dirname, '../assets/vaults/music-theory');
const PAGES = (fs.readdirSync(VAULT, { recursive: true }) as string[]).filter((f) => f.endsWith('.html')).sort(), read = (f: string): string => fs.readFileSync(pagePath(path.join(VAULT, f)), 'utf8');
const CIRCLE = 'circle_of_fifths/resources/html/circle_', WHEEL = 'chord_progressions/resources/html/progression_';
const ELEVEN = [...['cadences_on_the_wheel', 'free_on_the_wheel', 'jobs_on_the_wheel', 'on_the_wheel', 'play_and_reorder'].map((n) => `${WHEEL}${n}.html`), ...['exercise_augmented_ring', 'exercise_hear_distance', 'exercise_inner_ring', 'exercise_neighbours', 'exercise_outer_ring', 'history_timeline'].map((n) => `${CIRCLE}${n}.html`)];

test('1282.1 no page of the vault names a staff line in its styles only', () => {
  assert.ok(PAGES.length >= 20);          // 2026-12-29-1320a (deliberate): 1320 retired 30 pages, and this count was missed there
  const dead = PAGES.filter((f) => { const page = read(f), styles = (page.match(/<style[\s\S]*?<\/style>/g) ?? []).join(''); return styles.includes('staffline') && (page.match(/staffline/g) ?? []).length === (styles.match(/staffline/g) ?? []).length; });
  assert.deepEqual(dead, []);
});

test('1282.2 the step took that one line out of exactly the eleven pages, and the undo step puts it back', () => {
  const moved = [...new Set([...PAGES, ...ELEVEN])].sort().filter((f) => undoThrough(read(f), '1282') !== undoTo(read(f), '1282')); assert.deepEqual(moved.filter((f) => f !== `${WHEEL}wheel.html`), ELEVEN);          // 2026-12-31-1356: the page that took the place of the five is built without the line too
  for (const f of ELEVEN) { const now = undoTo(read(f), '1282'), was = undoThrough(read(f), '1282'); assert.equal(was.length - now.length, STAFF_LINE_RULE.length, f); assert.equal(was.replace(STAFF_LINE_RULE, ''), now, f); assert.equal(withoutDeadStaffRule(was), now, f); }
});

test('1282.3 a page that draws a staff keeps the rule, and a page without it comes back as it is', () => {
  const drawn = `<style>\n${STAFF_LINE_RULE}</style><script>line("staffline", 0)</script>`; assert.equal(withoutDeadStaffRule(drawn), drawn); const ledger = `<style>\n${STAFF_LINE_RULE}</style><script>line("ledger", 0)</script>`; assert.equal(withoutDeadStaffRule(ledger), ledger); assert.equal(withoutDeadStaffRule('<p>'), '<p>');
  assert.ok(PAGES.filter((f) => read(f).includes(STAFF_LINE_RULE)).length >= 4, 'the pages that draw one still have it');          // 2026-12-31-1357 (deliberate): 5 until the two scale-building pages became one
});
