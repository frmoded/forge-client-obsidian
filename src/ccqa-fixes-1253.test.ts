// 2026-12-23-1253: CCQA's findings on the Time board (circle_of_fifths/resources/html/circle_to_score.html), report 2026-12-23-1959 (build da7cd900b). Written before the fixes (red first).
// F1: a copied note played its drums on 65, 72 and 79: the engine exported no MIDI for chords beside drums (forge/core/serialization.py; its own tests are in the engine, tests/music/test_midi_of_mixed_parts_1253.py): here a sample of the board's notes on the BUNDLED engine, the keys read from the exported MIDI; all 650 in scripts/dev/prove-board-notes-1250.mjs.
// F2: the drum measure is lit with its bar. F3: the names of one-beat chords fit a narrow frame. F4: the note carries the stamps the plugin looks for, so a pasted note is not "out of date". The copy box opens at the Description. Real Chrome: scripts/dev/measure-ccqa-fixes-1253.mjs.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { Window } from 'happy-dom';

import { buildCircleToScore } from '../scripts/dev/make-circle-to-score.mjs';
import { computeFacetHash, whichLayerIsSource } from './facet-hash-core.ts';
import { changedFacets, decideSourceWriteFromChange } from './facet-edit-tracker-core.ts';
import { applyPythonWriteBack } from './python-write-back-core.ts';
import { resolveForgeGesture } from './source-aware-forge-click-core.ts';
import { sourceLayerStatusOf } from './source-layer-status-of-body-core.ts';
import { extractDescription, extractPythonSection, extractRecipeSection, getFrontmatterField } from './v2-note-core.ts';
import { boardNotes } from './test-support/board-notes-1250.ts';
import { pureOf } from './test-support/interval-ear-core-checks.ts';
import { undoThrough, undoTo } from './test-support/page-undo-registry.ts';

const REPO = path.resolve(import.meta.dirname, '..'), HTML = undoTo(buildCircleToScore(path.join(REPO, 'assets/vaults/music-theory')), '1253');
const scriptOf = (h: string): string => /<script>([\s\S]*?)<\/script>/.exec(h)![1], core: any = pureOf(scriptOf(HTML));
const bar = (ring: string, sector: number, beats = 4) => ({ seat: { ring, sector }, beats });
const CFGC = [bar('major', 0), bar('major', 11), bar('major', 1), bar('major', 0)];
const noteOf = (bars: unknown[], key = '0', drums = true, c = core): string => c.csNoteText(c.csBoardData(bars, c.csKey(key), 100, drums));
const read = (b: string, k: string): string | null => { const v = getFrontmatterField(b, k); return typeof v === 'string' ? v : null; };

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

test('1253.3 the page\'s SHA-256 is node\'s: empty, one letter, every length around the block edges, a long text, flats and sharps', () => {
  const texts = ['', 'a', 'A progression in G♭ major: B♭♭m for 1 beat.', '♯♭𝄪'.repeat(40), 'x'.repeat(5000), ...Array.from({ length: 140 }, (_, n) => 'ab♭'.repeat(50).slice(0, n))];
  for (const t of texts) assert.equal(core.csSha(t), crypto.createHash('sha256').update(t).digest('hex'), `${t.length}`);
});

test('1253.4 F4: the note says what the plugin would write: its source, the hashes of its Description and its Recipe, and that the Recipe comes from this Description; for every key, with and without the drums', async () => {
  for (const k of core.csKeys()) for (const drums of [true, false]) { const t = noteOf([bar('minor', 10, 1), ...CFGC], k.id, drums), d = await computeFacetHash(extractDescription(t)), r = await computeFacetHash(extractRecipeSection(t)!);
    assert.deepEqual([...t.slice(0, t.indexOf('\n---\n')).matchAll(/^(\w+): (.*)$/gm)].map((m) => [m[1], m[2]]), [['type', 'action'], ['source_facet', 'description'], ['description_hash', d], ['recipe_hash', r], ['recipe_derived_from_description_hash', d]], k.id); }
});

/** What the plugin does with a pasted note: the edit tracker, the Forge button's choice, the write-back of the transpiled Python; then what the headings and the status bar say. */
async function pasteAndForge(note: string) {
  const layer = await whichLayerIsSource(note, { extractDescription, extractRecipeSection, extractPythonSection, getFrontmatterField: read }), stored = read(note, 'source_facet') as any;
  const h = { desc: await computeFacetHash(extractDescription(note)), recipe: await computeFacetHash(extractRecipeSection(note)!), python: await computeFacetHash('') }, empty = await computeFacetHash('');
  const write = decideSourceWriteFromChange(changedFacets(h, { desc: empty, recipe: empty, python: empty }, { desc: read(note, 'description_hash'), recipe: read(note, 'recipe_hash'), python: null }), stored);
  const python = 'def compute(context):\n  return 1', forged = applyPythonWriteBack(note, { python, pythonHash: await computeFacetHash(python), englishHash: null, sourceLayer: layer, resolvedSlots: null });
  return { write, gesture: resolveForgeGesture(layer, stored), forged, status: await sourceLayerStatusOf(forged) };
}
test('1253.5 F4: pasted, then Forge: the plugin writes no other source, transpiles without calling the service, and no heading says "out of date"; an edit afterwards is still noticed', async () => {
  const text = noteOf(CFGC), now = await pasteAndForge(text); assert.deepEqual([now.write, now.gesture, now.status.staleFacets, now.status.canonical], [null, 'transpile', [], 'synced']); assert.deepEqual(now.status.states, { description: 'source', recipe: 'derived_from_description', python: 'derived_from_recipe' });
  const was = pureOf(scriptOf(undoThrough(HTML, '1253'))) as any, before = await pasteAndForge(noteOf(CFGC, '0', true, was).replace('type: action\n', 'type: action\nsource_facet: description\n')); assert.deepEqual(before.status.staleFacets, ['recipe', 'python'], 'control: what CCQA saw');
  const edited = await sourceLayerStatusOf(now.forged.replace('C for 4 beats, F', 'C for 4 beats, then F')); assert.equal(edited.canonical, 'description'); assert.deepEqual(edited.staleFacets, ['recipe', 'python']);
});

test('1253.6 the copy box is as high as it was, opens at the Description and holds the whole text, selected', () => {
  const p = open(CFGC), t = p.doc.querySelector('#cs-note'), asked: string[] = []; let top = -1; p.doc.execCommand = () => true;
  Object.defineProperty(t, 'scrollHeight', { get: () => { asked.push(t.value); return 8 + 16 * t.value.split('\n').length; } }); Object.defineProperty(t, 'scrollTop', { get: () => top, set: (v: number) => { top = v; } });
  p.doc.querySelector('#cs-copy').dispatchEvent(new p.win.MouseEvent('click', { bubbles: true })); assert.equal(t.value, noteOf(CFGC)); assert.equal(t.selectionEnd - t.selectionStart, t.value.length);
  assert.equal(top, 16 * t.value.slice(0, t.value.indexOf('# Description')).split('\n').length - 16, 'the line of the heading is the first one'); assert.equal(asked.length, 1); assert.match(HTML, /#cs-note \{[^}]*height: 58px/);
});

test('1253.7 F1: a sample of the notes on the bundled engine: the exported MIDI plays the kick on 35, the snare on 38, the closed hat on 42, at the board\'s beats, and the chords on a piano channel with their lengths', (t) => {
  const py = [path.resolve(REPO, '../forge/.venv/bin/python'), 'python3'].find((x) => spawnSync(x, ['-c', 'import music21, numpy, yaml']).status === 0); if (!py) { t.skip('no python with music21'); return; }
  const some = boardNotes(core).filter((_: unknown, i: number) => i % 25 === 7), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'board-midi-1253-')), file = path.join(dir, 'notes.json');
  const run = (notes: unknown[]): any => { fs.writeFileSync(file, JSON.stringify(notes)); const r = spawnSync(py, [path.join(import.meta.dirname, 'test-support/board-note-engine.py'), path.join(REPO, 'assets/engine'), file, 'midi'], { encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr); return JSON.parse(r.stdout); };
  try { const r = run(some); assert.equal(some.length, 26); assert.deepEqual([r.equal, r.midi_equal, r.drum_keys, r.different], [26, 26, [35, 38, 42], []]); const wrong = JSON.parse(JSON.stringify(some.slice(0, 1))); wrong[0].plan[0].voice = 'snare'; assert.equal(run(wrong).midi_equal, 0, 'the proof can fail'); } finally { fs.rmSync(dir, { recursive: true }); }
});

test('1253.8 with 1253 taken back the page is the one music-theory 0.11.242 shipped', () => {
  const back = undoThrough(HTML, '1253'); assert.notEqual(back, HTML); assert.equal(crypto.createHash('sha256').update(back).digest('hex'), 'e40535868e4aabbbbb8ba87bb2af2fb55b6d95c4f1aaabe8a8d85657830c7863');
});
