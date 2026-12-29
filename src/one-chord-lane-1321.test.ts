// 2026-12-29-1321 (goal b, stage b3) - ONE CHORD LANE: the names and numerals over the bars of the Time board (circle_to_score.html) are drawn by the score block's lane(), the one of `chords_of_a_key` and the Triad widget. The board looks and says what it did:
// here the page before (the undo) and the page now do the same steps, and every bar must have the same words, the same place and the same button. The pixels are measured in real Chrome (measure-one-lane-1321.mjs), beside the board's own measures of 1238 to 1258.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { Window } from 'happy-dom';

import { scoreViewTemplate } from '../scripts/dev/gadget-template-core.mjs';
import { undoThrough } from './test-support/page-undo-registry.ts';
import { audioStub } from './test-support/web-audio-stub.ts';

const VAULT = path.resolve(import.meta.dirname, '../assets/vaults/music-theory'), DIR = path.resolve(import.meta.dirname, '../scripts/dev/templates');
const HTML = fs.readFileSync(path.join(VAULT, 'circle_of_fifths/resources/html/circle_to_score.html'), 'utf8'), WAS = undoThrough(HTML, '1321');
/** The page, with the board mounted again with `opts` where some are given. */
function open(html: string, opts = ''): any {
  const win: any = new Window({ url: 'http://localhost/' }), stub = audioStub(); win.AudioContext = stub.Ctx; win.Float32Array = Float32Array;
  const m = /<script>([\s\S]*?)<\/script>/.exec(html)!; win.document.write(html.replace(m[0], ''));
  const line = '  mount($("app"), { ask: true });'; assert.equal(m[1]!.split(line).length, 2, 'the page mounts the board');
  win.eval(m[1]!.replace(line, () => `  window.__api = mount($("app"), { ask: true${opts ? `, ${opts}` : ''} });`)); return win;
}
/** What each bar's cell shows and says over its button: [name, numeral, is it hidden from a screen reader, width in beats, faded, small text, the button's words]. */
const cells = (w: any): unknown[] => [...w.document.querySelectorAll('.cell')].map((c: any) => {
  const at = (now: string, was: string): any => c.querySelector(now) ?? c.querySelector(was), s = at('.symbol', '.sym'), n = at('.numeral', '.num'), hidden = (e: any): unknown => (e ? e.closest('[aria-hidden]')?.getAttribute('aria-hidden') : null);
  const kids = [...c.children].flatMap((k: any) => (k.classList.contains('lane') ? [...k.children] : [k])), i = (e: any): number => kids.indexOf(e);
  return [s?.textContent, n?.textContent, hidden(s), hidden(n), c.style.gridColumn, c.classList.contains('ghost'), !!c.querySelector('.long'), i(s), i(n), c.querySelector('button').getAttribute('aria-label'), c.querySelector('button').textContent, kids.length];
});
const setKey = (w: any, id: string): void => { const s = w.document.getElementById('cs-key'); assert.ok(s, 'the key picker'); s.value = id; s.dispatchEvent(new w.Event('change', { bubbles: true })); assert.equal(s.value, id); };
const KEYS = ['0', '1', '2', '3', '4', '5', '6', '6g', '7', '8', '9', '10', '11'], seats = ['major', 'minor'].flatMap((ring) => Array.from({ length: 12 }, (_, sector) => ({ ring, sector })));

test('1321.1 one lane: the block has the only function that draws names and numerals, the board calls it, and no line of the board draws a label of its own', () => {
  const board = fs.readFileSync(path.join(DIR, 'circle-to-score/circle-to-score.template.html'), 'utf8');
  assert.equal(HTML.split('function lane(').length, 2); assert.equal(board.split(' lane([').length, 2, 'one call'); assert.doesNotMatch(board, /"sym"|"sym |"num"|\.sym\b|\.num\b/);
  const t = scoreViewTemplate(); assert.match(t, /function lane\(chords, show, words, own\)/); assert.equal(t.split('function lane(').length, 2);
});

test('1321.2 the 312 chords of the board (24 seats, 13 keys), as bars of one beat and of four: every bar has the words, the place, the text size and the button it had', () => {
  const now = open(HTML), was = open(WAS); let n = 0, long = 0;
  for (const beats of [1, 4]) for (const id of KEYS) for (const from of [0, 8, 16]) for (const w of [now, was]) { setKey(w, id); w.__api.setBars(seats.slice(from, from + 8).map((seat) => ({ seat, beats }))); if (w === was) { const a = cells(now) as any[][], b = cells(was) as any[][]; assert.deepEqual(a, b, `${id}, ${beats}, seat ${from}`); n += a.length; long += a.filter((c) => c[6]).length; } }
  assert.equal(n, 624); assert.equal(long, 6, `${long} names in small text`); assert.ok((cells(now) as any[][]).every((c) => c[0] && c[1] && c[2] === 'true' && c[3] === 'true'));
});

test('1321.3 the lanes a page switches off: names only, numerals only, neither: as before, and the word that has no lane stands in its bar', () => {
  for (const [opts, want] of [['lanes: { numerals: false }', [true, false]], ['lanes: { symbols: false }', [false, true]], ['lanes: { symbols: false, numerals: false }', [false, false]]] as [string, boolean[]][]) {
    const [now, was] = [HTML, WAS].map((h) => { const w = open(h, opts); w.__api.setBars(seats.slice(0, 5).map((seat) => ({ seat, beats: 2 }))); return w; }), a = cells(now) as any[][]; assert.deepEqual(a, cells(was), opts); assert.deepEqual([!!a[1]![0], !!a[1]![1]], want, opts);
  }
});

test('1321.4 the question and its answer: question marks while it is open, the numerals when it is right, faded bars for the answer: as before', () => {
  const steps = [HTML, WAS].map((h) => {
    const w = open(h), d = w.document, press = (id: string): void => d.getElementById(id).dispatchEvent(new w.MouseEvent('click', { bubbles: true })), out: unknown[] = [];
    setKey(w, '6g'); press('cs-ask'); w.__api.setBars(seats.slice(0, 3).map((seat) => ({ seat, beats: 4 }))); out.push(cells(w)); if (d.getElementById('cs-panel').hidden) press('cs-ask'); press('cs-show'); out.push(cells(w)); press('cs-show'); out.push(cells(w)); return out as any[][][];
  });
  assert.deepEqual(steps[0], steps[1]); assert.equal(steps[0]![1]!.length, 6); assert.ok(steps[0]![1]!.every((c) => c[5] === true), 'the answer is faded');
});

test('1321.5 the pages whose lane stands under a staff keep it: without a box lane() draws in #lane, places each label and gives it its words', () => {
  const t = scoreViewTemplate(), fn = (n: string): string => new RegExp(`  function ${n}\\([\\s\\S]*?\\n  \\}\\n`).exec(t)![0], w: any = new Window({ url: 'http://localhost/' }), d = w.document; d.write('<div id="lane"></div><div id="own"><b>old</b></div>');
  const lane = w.eval(`(function () { var ST = { width: 460, headRx: 5.6 }, $ = function (id) { return document.getElementById(id); };\n${fn('nameIt')}${fn('lane')} return lane; })()`), under = d.getElementById('lane'), own = d.getElementById('own');
  lane([{ x: 100, symbol: 'C', numeral: 'I', role: '' }], 'both', 'C major'); assert.equal(under.textContent, 'CI'); assert.ok(parseFloat(under.querySelector('span').style.left) > 20); assert.equal(under.getAttribute('role'), 'img'); assert.equal(own.textContent, 'old');
  lane([{ symbol: 'G', numeral: 'V', role: '' }], 'both', '', own); assert.equal(own.textContent, 'GV'); assert.equal(under.textContent, 'CI', 'the other lane is left alone'); assert.deepEqual([...own.children].map((r: any) => r.className), ['symbol', 'numeral']);
  assert.equal(own.querySelector('span').getAttribute('style'), null, 'no place of its own: the page\'s style says where'); assert.equal(own.getAttribute('aria-hidden'), 'true'); assert.equal(own.getAttribute('role'), null); assert.equal(d.querySelectorAll('#lane-name').length, 1);
  assert.throws(() => lane([], 'neither', '', own), /no lane neither/);
});
