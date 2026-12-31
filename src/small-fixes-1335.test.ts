// 2026-12-30-1335 - four findings of CCQA's card 10: the piano of the Instruments widget and the grid of the rhythm box are as wide as their frame (nothing scrolls from 216 to 700 px), and the score editor fits a callout of 158; a refused name names the note that is not in a backup folder;
// the welcome of a first start waits until Obsidian has a side panel to write it in. What the two widgets LOOK like at each width: scripts/dev/measure-fit-1335.mjs (real Chrome).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { before, test } from 'node:test';
import { Window } from 'happy-dom';

import { buildRhythmShow, RHYTHM_SHOW_FILE } from '../scripts/dev/make-rhythm-show.mjs';
import { noteWithName, takenNoteMessage } from './note-name-rules-core.ts';
import { bundleRealPlugin, type RealPlugin } from './test-support/bundle-real-plugin.ts';
import { undoThrough, undoTo } from './test-support/page-undo-registry.ts';
import { loadRealOnload } from './test-support/real-onload.ts';
import { audioStub } from './test-support/web-audio-stub.ts';

const VAULT = path.resolve(import.meta.dirname, '../assets/vaults/music-theory'), read = (p: string): string => fs.readFileSync(path.join(VAULT, p), 'utf8');
const PIANO = 'music_instruments/resources/html/instruments.html', BOX = 'music_instruments/resources/html/rhythm_box.html', EDITOR = 'scales/resources/html/score_edit.html';
function open(html: string, hash: string, column: number): any {
  const win: any = new Window({ url: `http://localhost/${hash}` }), stub = audioStub(), script = /<script>([\s\S]*?)<\/script>/.exec(html)!; win.AudioContext = stub.Ctx; win.Float32Array = Float32Array;
  let wide = column; Object.defineProperty(win.HTMLElement.prototype, 'clientWidth', { get: () => wide, configurable: true });
  win.document.write(html.replace(script[0], '')); win.eval(script[1]);
  return { win, $: (s: string): any => win.document.querySelector(s), $$: (s: string): any[] => [...win.document.querySelectorAll(s)], resize: (w: number): void => { wide = w; win.dispatchEvent(new win.Event('resize')); } };
}
const num = (n: any, a: string): number => Number(n.getAttribute(a));
/** The drawn keyboard in px of the frame: every key's left and right edge. */
function keys(p: any, column: number): { midi: number; l: number; r: number }[] { const units = Number(p.$('#svg').getAttribute('viewBox').split(' ')[2]), s = column / units; return p.$$('.key').map((k: any) => { const r = k.querySelector('rect'); return { midi: num(k, 'data-midi'), l: num(r, 'x') * s, r: (num(r, 'x') + num(r, 'width')) * s }; }); }

for (const hash of ['#locked&instrument=piano&hold=C3,C4', '#instrument=piano&tuning=equal&example=scale&locked', '#instrument=piano&tuning=meantone&example=scale&locked', '#instrument=piano&tuning=pythagorean&example=scale&locked', '#instrument=piano&tuning=well&example=scale&locked']) test(`1335.1 the piano is as wide as its column at every width, all 25 keys in it, the names whole and as big as before: ${hash}`, () => {
  for (const column of [200, 236, 264, 344, 468, 546, 558]) {
    const p = open(read(PIANO), hash, column), svg = p.$('#svg'), [, , w, h] = svg.getAttribute('viewBox').split(' ').map(Number), all = keys(p, column);
    assert.ok(!(parseFloat(svg.style.minWidth) > 0), `${column}: no least width`); assert.equal(all.length, 25); assert.ok(all.every((k) => k.l >= 0 && k.r <= column + 1e-9), `${column}: a key outside`);
    assert.ok(Math.abs((column / w) * h - (560 / 604) * 154) < 1e-6, `${column}: as tall as at 560 px, so no note changes its height`); assert.ok(Math.abs(column / w - 560 / 604) < 1e-9, `${column}: the letters keep their size`);
    const whites = all.filter((k) => ![1, 3, 6, 8, 10].includes(k.midi % 12)); whites.slice(1).forEach((k, i) => assert.ok(Math.abs(k.l - whites[i]!.r) < 1e-6, 'the white keys touch'));
    assert.deepEqual(p.$$('.key text').map((t: any) => t.textContent).slice(0, 3), ['C3', 'D3', 'E3']);
    const stacked = p.$$('.key text tspan').length > 0; assert.equal(stacked, num(p.$('.key.black rect'), 'width') < 20, `${column}: letter and number stand one over the other only where a black key is too narrow for them side by side (the longest name needs about 17 of its units)`); assert.equal(stacked, column <= 344, `${column}: one line from a 484 px frame on`);
  }
});
test('1335.1 from 560 px on the keyboard is drawn as before; a frame that changes its width draws it again and keeps what is held and what has the focus', () => {
  const was = open(undoThrough(read(PIANO), '1335'), '#locked&instrument=piano&hold=C4,E4,G4', 700), now = open(read(PIANO), '#locked&instrument=piano&hold=C4,E4,G4', 700); assert.equal(now.$('#svg').innerHTML, was.$('#svg').innerHTML); assert.equal(now.$('#svg').getAttribute('viewBox'), was.$('#svg').getAttribute('viewBox'));
  const wide = now.$('#svg').innerHTML, held = (): string[] => now.$$('.key[aria-pressed="true"]').map((k: any) => k.getAttribute('data-midi')); now.$('.key[data-midi="62"]').focus(); const focus = now.win.document.activeElement;
  now.resize(200); assert.deepEqual(held(), ['60', '64', '67']); assert.equal(now.win.document.activeElement, focus); assert.ok(keys(now, 200).every((k) => k.r <= 200 + 1e-9)); now.resize(700); assert.equal(now.$('#svg').innerHTML.replace(/tabindex="-?\d"/g, ''), wide.replace(/tabindex="-?\d"/g, '')); now.resize(0); assert.equal(now.$('#svg').getAttribute('viewBox'), '0 0 604 154', 'a closed callout has no width: nothing is drawn for it');
});
test('1335.1 the fretted boards are untouched: they keep their least width and scroll below it', () => {
  for (const [inst, least] of [['guitar', 600], ['lute', 600], ['mandolin', 660]] as const) for (const column of [200, 700]) { const now = open(read(PIANO), `#locked&instrument=${inst}`, column), was = open(undoThrough(read(PIANO), '1335'), `#locked&instrument=${inst}`, column); assert.equal(now.$('#svg').outerHTML, was.$('#svg').outerHTML); assert.equal(now.$('#svg').style.minWidth, `${least}px`); }
});

test('1335.2 the rhythm box: its grid has no least width, every step has an equal share of the row, and below 560 px a row\'s name stands over its steps', () => {
  const css = /<style>([\s\S]*?)<\/style>/.exec(read(BOX))![1]!.replace(/\/\*[\s\S]*?\*\//g, ''); assert.doesNotMatch(css, /min-width: 620px/);
  assert.match(css, /\.channel-row \{ display: grid; grid-template-columns: 150px repeat\(var\(--steps\), minmax\(0, 1fr\)\);/); assert.match(css, /@media \(max-width: 560px\) \{ \.channel-row \{ grid-template-columns: repeat\(var\(--steps\), minmax\(0, 1fr\)\); gap: 2px; \} \.channel-label \{ grid-column: 1 \/ -1; \}/);
  assert.ok(css.indexOf('@media (max-width: 560px)') > css.indexOf('.channel-label .row-pick {'), 'after the rules it changes');
  const p = open(read(BOX), '', 200); for (const [meter, steps] of [['4/4', 16], ['5/4', 20], ['6/8', 6]] as const) { p.$('#timeSig').value = meter; p.$('#timeSig').dispatchEvent(new p.win.Event('change')); const rows = p.$$('.channel-row'); assert.equal(rows.length, 3); for (const r of rows) { assert.equal(r.style.getPropertyValue('--steps'), String(steps)); assert.equal(r.style.gridTemplateColumns, ''); assert.equal(r.querySelectorAll('.step').length, steps); } }
  assert.equal(p.$$('.step').length > 0, true);
});
test('1335.2 the rhythm page, cut from the box, is the page of before: the same rules, now the box\'s', () => {
  const show = read(RHYTHM_SHOW_FILE); assert.equal(show, buildRhythmShow(VAULT)); assert.equal(show.split('repeat(var(--steps), minmax(0, 1fr))').length, 3, 'each rule once'); assert.doesNotMatch(show, /620px/);
});
test('1335.2 the score editor: one rule for a frame under 216 px, where a row of joined buttons may break; from 216 px on the page is the one of before', () => {
  const now = undoTo(read(EDITOR), '1335'), was = undoThrough(now, '1335'), rules = now.split('\n').filter((l) => !was.split('\n').includes(l)); assert.equal(rules.length, 1); assert.match(rules[0]!, /^  @media \(max-width: 215px\) \{ \.group \{ flex-wrap: wrap; /); assert.equal(now.replace(`${rules[0]}\n`, ''), was);
});
test('1335 the registry takes the four pages back to the ones of 1334', () => {
  for (const f of [PIANO, BOX, RHYTHM_SHOW_FILE, EDITOR]) { const was = undoThrough(read(f), '1335'); assert.notEqual(was, read(f), f); assert.doesNotMatch(was, /1335/, f); }
});

test('1335.3 the refusal names the note a person knows, not its copy in a backup folder; a name that only a backup has is still taken', () => {
  const vault = (paths: string[]): any => ({ vault: { getFiles: () => paths.map((p) => ({ path: p })), getAbstractFileByPath: () => null } }), both = ['forge-moda.bak.previous/go.md', 'forge-moda/go.md', 'z/other.md'];
  for (const l of [both, [...both].reverse()]) { assert.equal(noteWithName('go', l), 'forge-moda/go.md'); assert.equal(takenNoteMessage(vault(l), 'go'), 'A note called go already exists (forge-moda/go)'); }
  assert.equal(noteWithName('go', ['b/go.md', 'a.bak.1.0/go.md', 'c/go.md']), 'b/go.md', 'the first by path of those that are no copy'); assert.equal(noteWithName('go', ['go.md', 'a.bak.1.0/go.md']), 'go.md');
  assert.equal(takenNoteMessage(vault(['b.bak.2/go.md', 'forge-moda.bak.previous/go.md']), 'go'), 'A note called go already exists (b.bak.2/go)'); assert.equal(noteWithName('go', ['a.bak.1/no.md']), null);
});

let real: RealPlugin; before(async () => { const win: any = new Window({ url: 'http://localhost/' }); Object.assign(globalThis, { document: win.document, window: win, HTMLElement: win.HTMLElement }); real = await bundleRealPlugin(); });
/** Obsidian at a start: until the workspace is laid out there is no right side, and asking for it is the TypeError of CCQA's report. */
async function start(seenWelcome: boolean): Promise<any> {
  const queue: (() => unknown)[] = [], errors: string[] = [], said: [string, boolean][] = [], saves: boolean[] = []; let ready = false;
  const app = { vault: { adapter: { exists: async () => false, read: async () => '', getBasePath: () => '/vault' }, on: () => ({}), getMarkdownFiles: () => [], getFiles: () => [], getAbstractFileByPath: () => null, configDir: '.obsidian' }, metadataCache: { on: () => ({}) }, plugins: {},
    workspace: { onLayoutReady: (f: () => unknown) => { if (ready) f(); else queue.push(f); }, on: () => ({}), getLeavesOfType: () => [], getActiveViewOfType: () => null, getActiveFile: () => null, getRightLeaf: () => { if (!ready) throw new TypeError("Cannot read properties of null (reading 'children')"); return null; } } };
  const P = real.ForgePlugin.prototype as any, own = { notice: P.notice, loadSettings: P.loadSettings, saveSettings: P.saveSettings };
  P.notice = function (t: string) { if (/^Welcome|^Setup is complete/.test(t)) said.push([t, ready]); }; P.loadSettings = async function (this: any) { await own.loadSettings.call(this); this.settings.seenWelcome = seenWelcome; }; P.saveSettings = async function (this: any) { saves.push(this.settings.seenWelcome); };
  try { const { target } = await loadRealOnload(real, app); const atLoad = { said: said.length, seen: target.settings.seenWelcome }; ready = true; for (const f of queue) { try { await f(); } catch { /* another feature's work on a stand-in */ } } await new Promise((r) => setTimeout(r, 30)); return { atLoad, said, seen: target.settings.seenWelcome, saves, errors }; } finally { Object.assign(P, own); }
}
test('1335.4 a true first start: the welcome is written when the workspace is there, once, and only then counts as seen; a later start says nothing', async () => {
  const first = await start(false); assert.deepEqual(first.atLoad, { said: 0, seen: false }, 'nothing before the side panel exists, and nothing marked as seen'); assert.equal(first.said.length, 1); assert.match(first.said[0][0], /^Welcome\. To enable/); assert.equal(first.said[0][1], true); assert.equal(first.seen, true); assert.equal(first.saves.at(-1), true);
  const later = await start(true); assert.deepEqual([later.said, later.seen], [[], true]);
});
