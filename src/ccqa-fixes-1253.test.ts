// 2026-12-23-1253: CCQA's findings on the Time board (circle_of_fifths/resources/html/circle_to_score.html), report 2026-12-23-1959 (build da7cd900b). Written before the fixes (red first).
// F1: a copied note played its drums on 65, 72 and 79: the engine exported no MIDI for chords beside drums (forge/core/serialization.py; its own tests are in the engine, tests/music/test_midi_of_mixed_parts_1253.py): here a sample of the board's notes on the BUNDLED engine, the keys read from the exported MIDI; all 650 in scripts/dev/prove-board-notes-1250.mjs.
// F2: the drum measure is lit with its bar. F3: the names of one-beat chords fit a narrow frame. F4: the note carries the stamps the plugin looks for, so a pasted note is not "out of date". The copy box opens at the Description. Real Chrome: scripts/dev/measure-ccqa-fixes-1253.mjs.
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { Window } from 'happy-dom';

import { buildCircleToScore } from '../scripts/dev/make-circle-to-score.mjs';
import { undoThrough, undoTo } from './test-support/page-undo-registry.ts';

const REPO = path.resolve(import.meta.dirname, '..'), HTML = undoTo(buildCircleToScore(path.join(REPO, 'assets/vaults/music-theory')), '1253');
const bar = (ring: string, sector: number, beats = 4) => ({ seat: { ring, sector }, beats });

type Page = { win: any; doc: any; timers: { fn: () => void; ms: number }[] };
function open(bars: unknown[], key = '0'): Page {
  const win: any = new Window({ url: 'http://localhost/' }), timers: Page['timers'] = [], m = /<script>([\s\S]*?)<\/script>/.exec(HTML)!, MOUNT = '  mount($("app"), { ask: true });';
  const node = (): any => new Proxy({}, { get: (t: any, k) => (k in t ? t[k] : (t[k] = k === 'gain' || k === 'frequency' || k === 'detune' || k === 'Q' || k === 'playbackRate' ? node() : () => node())), set: (t: any, k, v) => { t[k] = v; return true; } });
  win.__clock = 0; win.AudioContext = function () { return { get currentTime() { return win.__clock; }, state: 'running', sampleRate: 8000, destination: {}, resume: () => Promise.resolve(), close: () => Promise.resolve(), createBuffer: (_c: number, n: number) => ({ getChannelData: () => new Float32Array(n) }), createGain: node, createOscillator: node, createBiquadFilter: node, createBufferSource: node, createDynamicsCompressor: node, createPeriodicWave: node }; };
  win.__schedule = (fn: () => void, ms: number) => timers.push({ fn, ms }); win.__unschedule = () => {};
  assert.equal(m[1].split(MOUNT).length, 2); win.__cfg = { bars, key, ask: true }; win.document.write(HTML.replace(m[0], '')); win.eval(m[1].replace(MOUNT, '  window.__b = mount($("app"), window.__cfg);')); return { win, doc: win.document, timers };
}
const $$ = (p: Page, s: string): any[] => [...p.doc.querySelectorAll(s)], lit = (p: Page, s: string): number[] => $$(p, s).flatMap((e, i) => (e.classList.contains('now') ? [i] : []));

test('1253.1 F2: during Play the drum measure is lit with its bar and its chord measure, on every row, and dark after Stop; without the drums nothing is missing', () => {
  const p = open([bar('major', 3, 1), bar('major', 4, 1)]), seen = new Set<number>(), click = (s: string): void => { p.doc.querySelector(s).dispatchEvent(new p.win.MouseEvent('click', { bubbles: true })); };
  p.win.__b.setBars([bar('major', 0, 4), bar('major', 11, 2), bar('major', 1, 1), bar('minor', 0, 4)]);                // another board than the first one drawn: no measure of the old one may be counted
  assert.equal($$(p, '.drow').length, 2, 'two rows'); click('#cs-play');
  for (let i = 0; i < 400 && p.timers.length; i++) { const t = p.timers.shift()!; p.win.__clock += 0.03; t.fn(); const at = lit(p, '.bar'); assert.deepEqual(lit(p, '.sco'), at); assert.deepEqual(lit(p, '.dsc'), at); at.forEach((x) => seen.add(x)); if (seen.size === 4) break; }
  assert.deepEqual([...seen], [0, 1, 2, 3]); click('#cs-stop'); assert.deepEqual([lit(p, '.bar'), lit(p, '.sco'), lit(p, '.dsc')], [[], [], []]);
  for (const part of ['.head', '.stem', '.xh', '.beam']) assert.match(HTML, new RegExp(`\\.dsc\\.now [^{}]*\\${part}`), part);
});

test('1253.2 F3: a one-beat name of four signs or more is marked for the narrow rule, a shorter name or a longer bar is not; the rule holds below 350 px only', () => {
  const p = open([bar('minor', 10, 1), bar('minor', 4, 1), bar('minor', 10, 2), bar('major', 6, 1)], '6g'); assert.deepEqual($$(p, '.sym').map((e) => [e.textContent, e.className]), [['A♭♭m', 'sym long'], ['D♭m', 'sym'], ['A♭♭m', 'sym'], ['G♭', 'sym']]);
  assert.match(HTML, /@media \(max-width: 350px\) \{ \.sym \{ margin: 0 -2px; \} \.sym\.long \{ font-size: 12px; \} \}/);
});

// 2026-12-25-1301: retired with "Copy as note" (the driver, 2026-12-24): 1253.3 (the page's SHA-256), 1253.4 (the stamps in the note), 1253.5 (the note pasted, then Forge), 1253.6 (the box opens at the Description), 1253.7 (26 notes on the engine; the engine's own test of its MIDI stays: tests/music/test_midi_of_mixed_parts_1253.py).
test('1253.8 with 1253 taken back the page is the one music-theory 0.11.242 shipped', () => {
  const back = undoThrough(HTML, '1253'); assert.notEqual(back, HTML); assert.equal(crypto.createHash('sha256').update(back).digest('hex'), 'e40535868e4aabbbbb8ba87bb2af2fb55b6d95c4f1aaabe8a8d85657830c7863');
});
