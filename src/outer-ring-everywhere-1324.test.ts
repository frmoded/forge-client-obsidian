// 2026-12-29-1324 (stage f11; the driver, 2026-12-29: "add the outer circle to all the circle widgets"): the outer ring (the augmented chords) stands on every wheel, as the pale picture it is in the explorer (standing answers 24 and 26: grey, no buttons), except where another ring or an exercise needs its place.
// New here: `circle neighbours` and `hear the distance`. WHEELS below is the whole list: a page that draws a wheel and is not in it fails. Pixels: scripts/dev/measure-outer-ring-1324.mjs.
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';

import { names, open } from './test-support/wheel-names-1179.ts';
import { undoThrough, undoTo } from './test-support/page-undo-registry.ts';
import { RETIRED, pagePath } from '../scripts/dev/retired-pages.mjs';

const VAULT = path.resolve(import.meta.dirname, '../assets/vaults/music-theory'), C = 'circle_of_fifths/resources/html/', P = 'chord_progressions/resources/html/', read = (f: string): string => fs.readFileSync(pagePath(path.join(VAULT, f)), 'utf8');
/** Every page with a wheel -> its outer ring: grey (a picture), on (the exercise that builds it), none (signature to key: named in the prompt as one to leave; the driver decides). */
const WHEELS: Record<string, 'grey' | 'on' | 'none'> = {
  [`${C}circle_of_fifths.html`]: 'grey', [`${C}circle_to_score.html`]: 'grey', [`${C}wheel_show.html`]: 'grey', [`${C}circle_exercise_outer_ring.html`]: 'grey', [`${C}circle_exercise_inner_ring.html`]: 'grey', [`${C}circle_exercise_signature_counts.html`]: 'grey', [`${C}circle_exercise_augmented_ring.html`]: 'on',
  [`${C}circle_exercise_neighbours.html`]: 'grey', [`${C}circle_exercise_hear_distance.html`]: 'grey', [`${C}circle_exercise_signature_to_key.html`]: 'none',
  [`${P}progression_wheel.html`]: 'grey',          // 2026-12-31-1356: the five below are its modes, and kept copies
  [`${P}progression_on_the_wheel.html`]: 'grey', [`${P}progression_jobs_on_the_wheel.html`]: 'grey', [`${P}progression_cadences_on_the_wheel.html`]: 'grey', [`${P}progression_play_and_reorder.html`]: 'grey', [`${P}progression_free_on_the_wheel.html`]: 'grey',
};
const NEW = [`${C}circle_exercise_neighbours.html`, `${C}circle_exercise_hear_distance.html`], tabs = (d: any): number => [...d.querySelectorAll('[tabindex]')].filter((e: any) => +e.getAttribute('tabindex') >= 0).length;

test('1324.1 every page of the vault that draws a wheel is in the list, and its outer ring is what the list says', () => {
  const found: string[] = []; const walk = (dir: string): void => { for (const e of fs.readdirSync(path.join(VAULT, dir), { withFileTypes: true })) { const rel = path.join(dir, e.name); if (e.isDirectory()) walk(rel); else if (e.name.endsWith('.html') && read(rel).includes('function buildWheel(')) found.push(rel); } }; walk('.');
  assert.deepEqual(found.sort(), Object.keys(WHEELS).filter((f) => !RETIRED.includes(f)).sort());          // 1337: four are retired; their kept copies are looked at below
  for (const [f, ring] of Object.entries(WHEELS)) {
    const { doc, errors } = open(read(f)), grey = doc.querySelectorAll('g.seg.aug.grey').length, all = doc.querySelectorAll('g.seg.aug').length; if (f.endsWith('wheel_show.html')) continue;          // it draws only what its embed line asks for (wheel-show-1277)
    assert.deepEqual([grey, all], ring === 'grey' ? [12, 12] : ring === 'on' ? [0, 12] : [0, 0], f); assert.equal(errors.length, 0, `${f}: ${errors.join()}`);
  }
});

test('1324.2 the two new ones: twelve seats that are only a picture (hidden, no role, no tab stop, no name, no text, no pointer), pale in both themes; the box grows by the ring\'s margin, the wheel keeps its size', () => {
  for (const f of NEW) {
    const h = read(f), { doc } = open(h), w = doc.getElementById('wheel'); assert.equal(w.getAttribute('viewBox'), '-24 -24 348 348', f); assert.equal(w.parentNode.style.maxWidth, '348px', f);
    for (const g of w.querySelectorAll('g.seg.aug')) { assert.equal(g.getAttribute('aria-hidden'), 'true'); for (const a of ['role', 'tabindex', 'aria-label', 'aria-labelledby', 'title']) assert.equal(g.getAttribute(a), null, `${f}: ${a}`); assert.equal(g.querySelectorAll('text').length, 0); }
    assert.match(h, /\.seg\.aug path \{ fill: #F1ECF7; stroke: #CFC5DD; \}/, f); assert.match(h, /\.seg\.aug\.grey \{ pointer-events: none; cursor: default; \}/, f); assert.match(h.slice(h.lastIndexOf('prefers-color-scheme: dark')), /\.seg\.aug path \{ fill: #2D2638; stroke: #5B5070; \}/, `${f}: dark`);
  }
});

test('1324.4 the undo is exact: the two pages with 1324 taken back are the ones 0.11.298 had (SHA-256)', () => {
  assert.deepEqual(NEW.map((f) => crypto.createHash('sha256').update(undoThrough(read(f), '1324')).digest('hex').slice(0, 16)), ['1cda88fc1937ad15', '5ded5906658dd433']); assert.equal(undoThrough(read(`${C}circle_of_fifths.html`), '1324'), undoTo(read(`${C}circle_of_fifths.html`), '1324'), 'the explorer has its ring from 1234');
});

test('1324.3 nothing else changed: the same seats, names, counts, words and tab stops as before, at the start and after presses on every seat; the ring stays pale all the while', () => {
  for (const f of NEW) {
    const now = open(read(f)), was = open(undoThrough(read(f), '1324')); assert.equal(was.doc.querySelectorAll('g.seg.aug').length, 0, `${f}: none before`);
    const seen = (pg: any): unknown => ({ tabs: tabs(pg.doc), names: names(pg.doc).filter((r: string) => !r.startsWith('aug:')), seats: [...pg.doc.querySelectorAll('#wheel g.seg:not(.aug)')].map((g: any) => `${g.getAttribute('class')} ${g.textContent}`), text: pg.doc.querySelector('.wrap').textContent });
    assert.deepEqual(seen(now), seen(was), `${f}: at the start`); let moved = 0, last = JSON.stringify(seen(now));          // the random source is the same in both
    for (const ring of ['major', 'minor']) for (let k = 0; k < 12; k++) {
      for (const pg of [now, was]) { pg.doc.querySelector(`#wheel g.seg.${ring}[data-sector="${k}"]`).dispatchEvent(new pg.win.MouseEvent('click', { bubbles: true })); assert.equal(pg.errors.length, 0, pg.errors.join('\n')); }
      assert.deepEqual(seen(now), seen(was), `${f}: after ${ring} ${k}`); if (JSON.stringify(seen(now)) !== last) { moved++; last = JSON.stringify(seen(now)); }
    }
    assert.ok(moved >= 3, `${f}: the presses do something (${moved})`);
    assert.deepEqual([...now.doc.querySelectorAll('g.seg.aug')].map((g: any) => g.getAttribute('class')), Array(12).fill('seg aug grey'), `${f}: the ring is never lit, found or wrong`);
    assert.equal(now.doc.querySelectorAll('text.count').length, 12, `${f}: the counts stay`);
  }
});
