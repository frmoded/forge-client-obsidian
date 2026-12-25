// 2026-11-30-1066 - four small fixes in the circle exercises (CCQA's install report on build 1ac418e, findings 3, 4, 5 and 8):
// (1) the outer ring's caption says any order, not `clockwise`; no build gadget gives `clockwise` as the way to do it;
// (2) the clipped minor button: layout, so its proof is real Chrome (scripts/dev/measure-circle-gadgets.mjs, `bankLabelsFit`);
// (3) the counts exercise: a tap on an ANSWERED key draws its major scale again and says its count, without reopening the answer; six o'clock switches spelling as it does for the asked key;
// (4) the ring exercises: the only red outline is the asked key's; the keyboard's place has its own look, and only for the keyboard (real Chrome: `oneRedOutline`, `keyboardFocusLook`).
// The files are read from what scripts/dev/make-circle-gadgets.mjs writes into a scratch vault (the Scales player copied from the bundle, captions.json from the live vault when it exists).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { test } from 'node:test';
import { Window } from 'happy-dom';

import { gadgetCaptionOf } from '../scripts/dev/caption-core.mjs';
import { pureOf, seeded } from './test-support/interval-ear-core-checks.ts';
import { staffName } from './test-support/staff-names-1251.ts';   // 2026-12-23-1251 (deliberate): the staff's name is a hidden text it points at, no longer an aria-label; the words are the same

const ROOT = path.resolve(import.meta.dirname, '..');
const VAULT = path.join(ROOT, 'assets/vaults/music-theory');
const OUTER = 'circle_exercise_outer_ring.html', INNER = 'circle_exercise_inner_ring.html', COUNTS = 'circle_exercise_signature_counts.html';
const RING_FILES = [OUTER, INNER, COUNTS];
const same = (a: unknown, b: unknown, m?: string): void => assert.equal(JSON.stringify(a), JSON.stringify(b), m);
let generated: string | null = null;
function generatedDir(): string {
  if (generated) return generated;
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'circle-1066-')); process.on('exit', () => { try { fs.rmSync(tmp, { recursive: true, force: true }); } catch { /* the system cleans the temp dir */ } });
  const live = path.join(os.homedir(), 'projects/music-theory/captions.json');
  fs.mkdirSync(path.join(tmp, 'scales/resources/html'), { recursive: true }); fs.copyFileSync(path.join(VAULT, 'scales/resources/html/scale_player.html'), path.join(tmp, 'scales/resources/html/scale_player.html')); fs.copyFileSync(fs.existsSync(live) ? live : path.join(VAULT, 'captions.json'), path.join(tmp, 'captions.json'));
  const r = spawnSync(process.execPath, [path.join(ROOT, 'scripts/dev/make-circle-gadgets.mjs'), '--vault', tmp], { encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr);
  generated = path.join(tmp, 'circle_of_fifths/resources/html'); return generated;
}
const read = (f: string): string => fs.readFileSync(path.join(generatedDir(), f), 'utf8');
const coreOf = (f: string): any => pureOf(/<script>([\s\S]*?)<\/script>/.exec(read(f))![1]);

function open(file: string, seed = 7) {
  const h = read(file); const errors: string[] = []; const win: any = new Window({ url: 'http://localhost/#look=classic' });   // 2026-12-24-1286 (deliberate): the look before 1286, where a sign is a letter and a head an ellipse; that both looks draw the same notes and signs is 1270.2
  win.console.error = (...a: unknown[]) => { errors.push(a.map(String).join(' ')); }; win.__earRandom = seeded(seed);
  const m = /<script>([\s\S]*?)<\/script>/.exec(h)!; win.document.write(h.replace(m[0], '')); win.eval(m[1]);
  const doc = win.document;
  const click = (e: any) => e.dispatchEvent(new win.MouseEvent('click', { bubbles: true }));
  return {
    doc, errors, click,
    keydown: (e: any, k: string) => e.dispatchEvent(new win.KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true })),
    seg: (ring: string, k: number): any => doc.querySelector(`.seg.${ring}[data-sector="${k}"]`),
    tile: (id: number): any => doc.getElementById(`tile-${id}`), btn: (n: number): any => doc.getElementById(n === 0 ? 'count-0' : n > 0 ? `count-s${n}` : `count-f${-n}`),
    text: (id: string): string => doc.getElementById(id).textContent.trim(), count: (sel: string): number => doc.querySelectorAll(sel).length,
    lit: (ring: string): number[] => [...doc.querySelectorAll(`.seg.${ring}.lit`)].map((e: any) => Number(e.getAttribute('data-sector'))),
    counted: (): string[] => [...doc.querySelectorAll('.seg.major .count')].map((e: any) => e.textContent),
    said: (): string => [doc.body.textContent, ...[...doc.querySelectorAll('[aria-label],[title]')].flatMap((e: any) => [e.getAttribute('aria-label'), e.getAttribute('title')])].filter(Boolean).join(' | '),
    // every note head read back as a letter from its height (the bottom line is E4), with the sharp or flat written just before it
    staffNotes: (): string[] => {
      const staff = doc.getElementById('staff'); const accs = [...staff.querySelectorAll('text.acc')] as any[];
      return ([...staff.querySelectorAll('ellipse.head')] as any[]).map((h2) => { const cx = +h2.getAttribute('cx'), cy = +h2.getAttribute('cy'); const pos = Math.round(14 + 0.5 - cy / 4.4);
        const mine = accs.find((a) => Math.abs(+a.getAttribute('y') - (cy + 4.5)) < 1e-6 && +a.getAttribute('x') < cx - +h2.getAttribute('rx') && cx - +a.getAttribute('x') < 20);
        return 'CDEFGAB'[(((pos + 2) % 7) + 7) % 7] + (mine?.textContent ?? ''); });
    },
  };
}

// ---- the facts, written from music theory ---------------------------------------------------------------------------------------------------------------------------------------------------
const SIGNED = [0, 1, 2, 3, 4, 5, 6, -5, -4, -3, -2, -1];                                             // sharps positive, clockwise from C
const SCALES = ['C D E F G A B', 'G A B C D E F♯', 'D E F♯ G A B C♯', 'A B C♯ D E F♯ G♯', 'E F♯ G♯ A B C♯ D♯', 'B C♯ D♯ E F♯ G♯ A♯', 'F♯ G♯ A♯ B C♯ D♯ E♯', 'D♭ E♭ F G♭ A♭ B♭ C', 'A♭ B♭ C D♭ E♭ F G', 'E♭ F G A♭ B♭ C D', 'B♭ C D E♭ F G A', 'F G A B♭ C D E'];
const G_FLAT = 'G♭ A♭ B♭ C♭ D♭ E♭ F';
const SAID = [
  'The C major scale has no sharps or flats.', 'The G major scale has 1 sharp: F♯.', 'The D major scale has 2 sharps: F♯, C♯.', 'The A major scale has 3 sharps: C♯, F♯, G♯.', 'The E major scale has 4 sharps: F♯, G♯, C♯, D♯.',
  'The B major scale has 5 sharps: C♯, D♯, F♯, G♯, A♯.', 'The F♯ major scale has 6 sharps: F♯, G♯, A♯, C♯, D♯, E♯. G♭ major, the same key, has 6 flats.', 'The D♭ major scale has 5 flats: D♭, E♭, G♭, A♭, B♭.',
  'The A♭ major scale has 4 flats: A♭, B♭, D♭, E♭.', 'The E♭ major scale has 3 flats: E♭, A♭, B♭.', 'The B♭ major scale has 2 flats: B♭, E♭.', 'The F major scale has 1 flat: B♭.',
];
const SAID_G_FLAT = 'The G♭ major scale has 6 flats: G♭, A♭, B♭, C♭, D♭, E♭. F♯ major, the same key, has 6 sharps.';
const AGAIN = (k: number, flat = false): string => (k === 6 ? ` Tap that sector again for ${flat ? 'F♯' : 'G♭'} major.` : '');
const NAME = ['C', 'G', 'D', 'A', 'E', 'B', 'F♯', 'D♭', 'A♭', 'E♭', 'B♭', 'F'];
const shuffled = (seed: number, list: number[]): number[] => { const rng = seeded(seed), a = list.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

// ---- (1) the words ------------------------------------------------------------------------------------------------------------------------------------------------------------------------
test('1066 (1) the outer ring\'s caption (in captions.json, not in the file) says any order', () => {
  assert.equal(gadgetCaptionOf(read(OUTER)), null, '2026-12-09-1132 (deliberate, reversing 2026-11-19 and 1129/1131): the file carries no caption; the entry says "Tap any empty slot, then the key" (src/ring-exercises-polish-1129.test.ts)');
});

test('1066 (1) while a build gadget is being played, nothing it shows or says gives `clockwise` as the way to do it; only the finished outer ring lists its keys clockwise', () => {
  for (const f of RING_FILES) {
    const p = open(f); const clean = (what: string): void => assert.doesNotMatch(p.said(), /clockwise/i, `${f}: ${what}`);
    clean('fresh'); p.click(p.seg(f === INNER ? 'minor' : 'major', 6)); clean('six o\'clock asked'); p.click(f === COUNTS ? p.btn(1) : p.tile(1)); clean('a wrong answer'); p.click(f === COUNTS ? p.btn(6) : p.tile(6)); clean('a right answer');
  }
  const p = open(OUTER); for (let k = 1; k < 12; k++) p.click(p.tile(k)); assert.equal((p.said().match(/clockwise/gi) ?? []).length, 2, '2026-12-09-1131 (deliberate; was 3 in 1129): the whole finished sentence is in the hidden standing line (#prompt, read by a screen reader) and announced (#sr); what is SEEN in #feedback is now one short line'); assert.match(p.text('prompt'), /^Exercise done\. The middle ring, clockwise from C: /); assert.doesNotMatch(p.text('feedback'), /clockwise/i);
});

// ---- (3) the counts: an answered key shows its scale again --------------------------------------------------------------------------------------------------------------------------------
test('1066 (3) pure: a tap on an answered key looks at it and changes nothing else; the question, its wrong marks and the counts stay; any count, or the asked key, goes back', () => {
  const x = coreOf(COUNTS); let s = x.c3Tap(x.c3Start(), 0).state; s = x.c3Tap(s, 1).state; s = x.c3Tap(s, 5).state; assert.equal(x.c3Next(s), 2, 'D is asked, one wrong mark');
  const r = x.c3Pick(s, 1); assert.equal(r.event, 'taken'); assert.equal(r.state.look, 1); assert.equal(x.c3Next(r.state), 2); same(r.state.counts, s.counts); same(r.state.wrong, [5]); assert.equal(r.state.pick, s.pick); assert.equal(r.state.note, s.note);
  assert.equal(s.look, null, 'the input is untouched');
  assert.equal(x.c3Prompt(r.state), `Exercise: add the number of sharps or flats. ${SAID[1]} D major is still lit.`);
  assert.equal(x.c3Announce(r.state, 'taken', 1), `G major already has its count. ${SAID[1]}`);
  assert.equal(x.c3Pick(r.state, 0).state.look, 0, 'another answered key');
  const back = x.c3Pick(r.state, 2); assert.equal(back.event, 'picked'); assert.equal(back.state.look, null); same(back.state.wrong, [5], 'the marks of the asked key are still there'); assert.equal(back.state.note, s.note);
  const moved = x.c3Pick(r.state, 4); assert.equal(moved.event, 'picked'); assert.equal(moved.state.look, null); same(moved.state.wrong, []);
  const right = x.c3Tap(r.state, 2); assert.equal(right.event, 'right', 'the count goes to the LIT key, not the one looked at'); assert.equal(right.state.look, null); assert.equal(right.state.counts[2], 2); assert.equal(right.state.counts[1], 1);
  const wrong = x.c3Tap(r.state, 1); assert.equal(wrong.event, 'wrong'); assert.equal(wrong.state.look, null); assert.equal(wrong.state.counts[2], null);
  for (const k of [-1, 12]) assert.equal(x.c3Pick(s, k).event, 'ignored', String(k));
});

test('1066 (3) page: all twelve answered keys draw their major scale and say their count; the answer stays; six o\'clock switches', () => {
  const p = open(COUNTS); const order = shuffled(3, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
  // answer eleven keys, keep one open so the exercise is still playing
  for (const k of order.slice(0, 11)) { p.click(p.seg('major', k)); p.click(p.btn(SIGNED[k])); }
  const open1 = order[11]; const before = p.counted(); same(p.lit('major'), [open1]); same(p.staffNotes(), SCALES[open1].split(' '));
  for (const k of order.slice(0, 11)) {
    for (const ring of ['major', 'minor']) {
      if (k === 6 && ring === 'minor') p.click(p.seg('major', open1));
      p.click(p.seg(ring, k)); same(p.staffNotes(), SCALES[k].split(' '), `${NAME[k]} from the ${ring} ring`);
      assert.ok(p.text('prompt').startsWith(`Exercise: add the number of sharps or flats. ${SAID[k]}${AGAIN(k)} `), p.text('prompt')); assert.ok(p.text('prompt').endsWith(' is still lit.'), p.text('prompt'));
      assert.equal(p.text('sr'), `${NAME[k] === 'F♯' ? 'F♯/G♭' : NAME[k]} major already has its count. ${SAID[k]}${AGAIN(k)}`);
      assert.match(staffName(p.doc), new RegExp(`the ${NAME[k].replace('♯', ' sharp').replace('♭', ' flat')} major scale`));
      same(p.counted(), before, 'no answer is reopened'); same(p.lit('major'), [open1], 'the question stays');
    }
    if (k === 6) {
      p.click(p.seg('major', 6)); same(p.staffNotes(), G_FLAT.split(' '), 'a second tap: G flat'); assert.equal(p.text('sr'), 'The staff shows G♭ major.'); assert.ok(p.text('prompt').includes(`${SAID_G_FLAT}${AGAIN(6, true)}`), p.text('prompt'));
      p.click(p.seg('minor', 6)); same(p.staffNotes(), SCALES[6].split(' '), 'and back'); same(p.counted(), before);
    }
  }
  p.click(p.seg('major', open1)); same(p.staffNotes(), SCALES[open1].split(' ')); assert.match(p.text('prompt'), / is lit\. Count the sharps or flats/);
  same(p.errors, []);
});

test('1066 (3) page: the keyboard does it too; after the exercise is done every key still shows its scale; opened again the look is gone', () => {
  let p = open(COUNTS); p.click(p.btn(0)); p.keydown(p.seg('major', 0), 'Enter'); same(p.staffNotes(), SCALES[0].split(' '), 'Enter on the answered C'); same(p.lit('major'), [1]);
  for (let k = 1; k < 12; k++) p.click(p.btn(SIGNED[k]));
  assert.match(p.text('prompt'), /^Exercise done\. Sharps and flats come from the scale: /); assert.equal(p.count('#staff .head'), 0);
  const before = p.counted();
  for (let k = 0; k < 12; k++) { p.click(p.seg('major', k)); same(p.staffNotes(), SCALES[k].split(' '), `done: ${NAME[k]}`); assert.equal(p.text('prompt'), `Exercise done. ${SAID[k]}${AGAIN(k)}`); same(p.counted(), before); assert.equal(p.count('.seg.lit'), 0); }
  p.click(p.seg('major', 6)); p.click(p.seg('major', 6)); same(p.staffNotes(), G_FLAT.split(' '));
  p = open(COUNTS); same(p.staffNotes(), SCALES[0].split(' ')); same(p.lit('major'), [0]); assert.match(p.text('prompt'), /C major is lit\./); same(p.errors, []);
});

// ---- (4) one red outline -------------------------------------------------------------------------------------------------------------------------------------------------------------------
const rules = (f: string): Array<[string, string]> => { const css = /<style>([\s\S]*?)<\/style>/.exec(read(f))![1].replace(/\/\*[\s\S]*?\*\//g, ''); return [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => [m[1].trim(), m[2].trim()] as [string, string]); };

test('1066 (4) ring exercises: no focus style paints a sector red; the keyboard\'s own look applies only to :focus-visible', () => {
  for (const f of RING_FILES) {
    const focus = rules(f).filter(([sel]) => /\.seg[^,]*:focus/.test(sel));
    assert.ok(focus.length >= 2, `${f}: the outline reset and the keyboard look`);
    for (const [sel, body] of focus) {
      assert.doesNotMatch(body, /var\(--accent\)|var\(--wrong\)|#D72027/i, `${f}: ${sel}`);
      if (/stroke/.test(body)) for (const one of sel.split(',').map((s) => s.trim()).filter((s) => /:focus/.test(s))) assert.match(one, /:focus-visible/, `${f}: ${one}`);
    }
    assert.ok(focus.some(([sel, body]) => /:focus-visible/.test(sel) && /stroke:/.test(body) && /stroke-dasharray:/.test(body)), `${f}: a look of its own`);
  }
});

test('1066 (4) inner ring: after any tap or key press exactly one sector carries the asked (red) mark: the major key of the question', () => {
  const p = open(INNER); const one = (what: string): void => { assert.equal(p.count('.seg.tonic'), 1, what); const k = p.lit('minor')[0]; assert.equal(Number(p.doc.querySelector('.seg.tonic').getAttribute('data-sector')), k, what); assert.match(p.doc.querySelector('.seg.tonic').getAttribute('class'), /\bmajor\b/, what); };
  one('fresh'); p.click(p.seg('minor', 4)); one('picked'); p.click(p.tile(4)); one('answered'); p.click(p.seg('minor', 4)); one('a filled slot tapped again'); p.keydown(p.seg('minor', 4), 'ArrowRight'); one('an arrow'); p.keydown(p.seg('minor', 5), 'Enter'); one('Enter'); p.click(p.seg('major', 2)); one('the outer ring tapped');
  same(p.errors, []);
});
