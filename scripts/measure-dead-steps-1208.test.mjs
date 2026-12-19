// 2026-12-19-1208: the two reds of the 1208 sweep that were DEAD STEPS in the measures themselves (nothing wrong with the widgets), fixed in the measures:
//  (1) measure-widget-theme.mjs judged the page by its background colour; the four circle exercise gadgets have a TRANSPARENT page (rgba(0, 0, 0, 0)) and let the column show through, so lum() read it as black ("dark page" passed by accident, "light page" and the
//      swap failed); their text colour does follow the app theme (171 in a dark app, 85 in a light one). pageTheme() (scripts/dev/page-theme-core.mjs) judges by the background when it is opaque and by the ink when it is not, and says null when it cannot tell.
//  (3) measure-interval-shift.mjs expected ONE oscillator per note (14 for the 14-note tune); the piano voice has played 20 per note since 0.11.9x, so four sound verdicts (play, break, break again, Bach) were red for a reason in the measure. notePitches() takes the first oscillator of each note.
//  (4) measure-plucked-voice.mjs part 3 compared the gadget at git HEAD (OLD) with the working tree (NEW): true only while the voice change was uncommitted. Since 736766f (2026-11-15) HEAD IS the new voice, so OLD had 20 oscillators per note,
//      `sameNotes` was false and the worst cents off NaN for all 16 gadgets. OLD is now pinned to the commit before the voice change (--before <rev>, default 736766f^).
//  (2) measure-interval-shift.mjs read the reason a shift button is disabled from its `title`; since 0.11.100 (no hover, no tooltips) the gadget writes it to `aria-description`.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';

import { pageTheme } from './dev/page-theme-core.mjs';
import { notePitches } from './dev/voice-core.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), DEV = path.join(ROOT, 'scripts', 'dev');
const VAULT = path.join(os.homedir(), 'projects/music-theory');

test('pageTheme: an opaque background decides; a transparent one is judged by the ink; what cannot be told is null (never a guess)', () => {
  for (const [c, want] of [[{ bg: 'rgb(17, 17, 17)', fg: 'rgb(0, 0, 0)' }, 'dark'], [{ bg: 'rgb(255, 255, 255)', fg: 'rgb(255, 255, 255)' }, 'light'], [{ bg: 'rgba(17, 17, 17, 1)' }, 'dark'], [{ bg: 'rgb(34, 34, 34)', fg: 'rgb(238, 238, 238)' }, 'dark'],
    [{ bg: 'rgba(0, 0, 0, 0)', fg: 'rgb(171, 171, 171)' }, 'dark'], [{ bg: 'rgba(0, 0, 0, 0)', fg: 'rgb(85, 85, 85)' }, 'light'], [{ bg: 'transparent', fg: 'rgb(230, 230, 230)' }, 'dark'], [{ bg: 'rgba(255, 255, 255, 0.02)', fg: 'rgb(20, 20, 20)' }, 'light'],
    [{ bg: 'rgba(0, 0, 0, 0)', fg: 'rgb(128, 128, 128)' }, null], [{ bg: 'rgb(128, 128, 128)', fg: 'rgb(0, 0, 0)' }, null], [{ bg: 'rgba(0, 0, 0, 0)' }, null], [{ bg: 'rgba(0, 0, 0, 0)', fg: 'garbage' }, null], [{ bg: undefined, fg: undefined }, null], [undefined, null], [{ bg: 'rgba(0, 0, 0, 0.3)', fg: 'rgb(200, 200, 200)' }, 'dark']])
    assert.equal(pageTheme(c), want, JSON.stringify(c));
  // the edges (1208 mutants): the alpha limit is 0.5 INCLUSIVE; a faint background never outvotes the ink; the lum limits 0.2 / 0.8 (bg) and 0.35 / 0.65 (ink) are not 0.5; the weights are the eye's, not equal; a colour that is not rgb is never read as rgb
  for (const [c, want] of [[{ bg: 'rgba(0, 0, 0, 0.5)', fg: 'rgb(20, 20, 20)' }, 'dark'], [{ bg: 'rgba(0, 0, 0, 0.6)', fg: 'rgb(20, 20, 20)' }, 'dark'], [{ bg: 'rgba(0, 0, 0, 0.49)', fg: 'rgb(20, 20, 20)' }, 'light'], [{ bg: 'rgba(0, 0, 0, 0.02)', fg: 'rgb(20, 20, 20)' }, 'light'],
    [{ bg: 'rgb(77, 77, 77)', fg: 'rgb(255, 255, 255)' }, null], [{ bg: 'rgb(200, 200, 200)', fg: 'rgb(0, 0, 0)' }, null], [{ bg: 'rgba(0, 0, 0, 0)', fg: 'rgb(102, 102, 102)' }, null], [{ bg: 'rgba(0, 0, 0, 0)', fg: 'rgb(160, 160, 160)' }, null],
    [{ bg: 'rgb(0, 0, 255)' }, 'dark'], [{ bg: 'rgb(0, 255, 0)' }, null], [{ bg: 'rgba(0, 0, 0, 0)', fg: 'hsl(200, 50%, 50%)' }, null], [{ bg: 'color(srgb 1 1 1)', fg: 'rgb(255, 255, 255)' }, 'dark'], [{ bg: '#000000', fg: undefined }, null]])
    assert.equal(pageTheme(c), want, JSON.stringify(c));
});

test('measure-widget-theme.mjs judges the page with pageTheme and never reads a background alone through lum()', () => {
  const s = fs.readFileSync(path.join(DEV, 'measure-widget-theme.mjs'), 'utf8');
  assert.match(s, /from '\.\/page-theme-core\.mjs'/); assert.ok(/pageTheme\(b\)/.test(s) && /pageTheme\(c\)/.test(s), 'both readings go through pageTheme');
  assert.ok(!/lum\(b\.bg\)|lum\(c\.bg\)/.test(s), 'no verdict rests on lum(bg) alone: a transparent page reads as black');
});

test('measure-interval-shift.mjs reads the disabled shift button\'s reason where the gadget writes it (aria-description), not from a title the gadget no longer sets', () => {
  const s = fs.readFileSync(path.join(DEV, 'measure-interval-shift.mjs'), 'utf8');
  assert.ok(/getElementById\('shUp'\)\.getAttribute\('aria-description'\)/.test(s), 'the measure reads aria-description'); assert.ok(!/getAttribute\('title'\)/.test(s), 'and no title');
  const g = path.join(VAULT, 'music_instruments/resources/html/interval_widget.html');
  if (!fs.existsSync(g)) { console.log('# 1208: the gadget is not here, the second half is skipped'); return; }
  const html = fs.readFileSync(g, 'utf8'); assert.match(html, /function shiftButton[\s\S]{0,300}setAttribute\("aria-description"/, 'the gadget writes the reason to aria-description'); assert.ok(!/function shiftButton[\s\S]{0,300}setAttribute\("title"/.test(html), 'and not to a title');
});

test('notePitches: the first oscillator of each note, whatever the number per note; null when the count cannot be a whole number per note (never a guess)', () => {
  assert.deepEqual(notePitches([1, 2, 3], 3), [1, 2, 3], 'one per note: every one');
  assert.deepEqual(notePitches([10, 11, 11.5, 20, 21, 21.5], 2), [10, 20], 'three per note: the first of each');
  assert.deepEqual(notePitches(Array.from({ length: 28 }, (_, i) => (i % 2 ? 0 : 100 + i)), 14).length, 14);
  assert.deepEqual(notePitches([5, 5, 6, 6], 2), [5, 6], 'a doubled note: two per note');
  for (const [hz, n] of [[[1, 2, 3, 4, 5], 2.5], [[1, 2, 3, 4, 5], 2], [[], 3], [[1, 2], 0], [[1, 2], -1], [null, 2], [undefined, 2], [[1, 2, 3], 2], [[1, 2], 3]]) assert.equal(notePitches(hz, n), null, JSON.stringify([hz, n]));
});

test('measure-interval-shift.mjs compares the first oscillator of each note, not every oscillator against a one-per-note list', () => {
  const s = fs.readFileSync(path.join(DEV, 'measure-interval-shift.mjs'), 'utf8');
  assert.match(s, /from '\.\/voice-core\.mjs'/); assert.ok(/notePitches\(/.test(s) && (s.match(/\(await sameTune\(\[/g) || []).length === 4, 'four sound verdicts go through sameTune, which uses notePitches');
  assert.ok(!/\(await page\.ev\('window\.__hz\.join\(\)'\)\) ===/.test(s), 'no verdict compares the raw oscillator list to a list of notes');
});

test('measure-plucked-voice.mjs part 3 takes OLD from a pinned commit (default 736766f^, --before to change it), never from HEAD, and every gadget it plays exists there', () => {
  const s = fs.readFileSync(path.join(DEV, 'measure-plucked-voice.mjs'), 'utf8');
  assert.ok(!/\$\{?'?`?HEAD:|`HEAD:\$\{rel\}`|'HEAD:'/.test(s) && !/HEAD:\$\{/.test(s), 'no git show HEAD:<file>');
  assert.match(s, /arg\('--before', '736766f\^'\)/); assert.match(s, /\$\{BEFORE\}:\$\{rel\}/);
  const files = [...s.matchAll(/file: '([^']+\.html)'/g)].map((m) => m[1]); assert.ok(files.length >= 4, 'the four named gadgets');
  if (!fs.existsSync(path.join(VAULT, '.git'))) { console.log('# 1208: no vault clone here, the second half is skipped'); return; }
  const have = (rev, f) => { try { execFileSync('git', ['-C', VAULT, 'cat-file', '-e', `${rev}:${f}`], { stdio: 'ignore' }); return true; } catch { return false; } };
  if (!have('736766f^', files[0])) { console.log('# 1208: the vault clone is shallow, the second half is skipped'); return; }
  const tuning = []; for (const t of ['equal', 'pythagorean', 'meantone', 'well']) for (const x of ['', '_good', '_bad']) tuning.push(`tuning/resources/html/piano_keyboard_${t}${x}.html`);
  for (const f of [...files, ...tuning]) assert.ok(have('736766f^', f), `${f} exists before the voice change`);
});
