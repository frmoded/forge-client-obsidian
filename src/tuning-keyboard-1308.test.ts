// 2026-12-28-1308 - one tuning keyboard for twelve pages: `tuning_keyboard.html#tuning=meantone&example=wolf&locked` stands for piano_keyboard_{equal,pythagorean,meantone,well}{,_good,_bad}.html.
//   * the settings (tkAsk): what is read, what is refused and with which sentence;
//   * each old page against the new one, both run in a DOM: the same page but for its settings, the same keys held, the same tuning chosen, and the same frequencies at the same times for every button in every tuning.
// How it LOOKS (the same pixels, the same height) is measured in real Chrome: scripts/dev/measure-merged-pages.mjs.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import vm from 'node:vm';
import { Window } from 'happy-dom';

import { audioStub } from './test-support/web-audio-stub.ts';
import { resolveVaultFile } from './test-support/vault-source.ts';
import { retiredFile } from '../scripts/dev/retired-pages.mjs';

const ROOT = path.resolve(import.meta.dirname, '..'), DIR = 'tuning/resources/html';
const text = (page: string, dir = DIR): string => { const r = resolveVaultFile('music-theory', `${dir}/${page}.html`, { cwd: ROOT, allowDisagreement: true }) ?? retiredFile(`${dir}/${page}.html`); assert.ok(r, `${page} is not in the sibling vault or the bundle`); return fs.readFileSync(r.path, 'utf8'); };
const scriptOf = (h: string): string => /<script>([\s\S]*?)<\/script>/.exec(h)![1]!, plain = (x: unknown): any => JSON.parse(JSON.stringify(x));
function open(html: string, hash = ''): any {
  const errors: string[] = [], win: any = new Window({ url: `http://localhost/${hash}` }); win.console.error = (...a: unknown[]) => { errors.push(a.map(String).join(' ')); }; win.addEventListener('error', (e: any) => errors.push(String(e.message ?? e)));
  const stub = audioStub(); win.AudioContext = stub.Ctx; win.Float32Array = Float32Array; win.document.write(html.replace(/<script>[\s\S]*?<\/script>/, '')); win.eval(scriptOf(html)); const $ = (s: string): any => win.document.querySelector(s);
  const held = (): number[] => [...win.document.querySelectorAll('.key[aria-pressed="true"]')].map((k: any) => +k.getAttribute('data-midi')).sort((a, b) => a - b);
  const sounds = (id: string): string[] => { const n = stub.all.length; $(`#${id}`).click(); return stub.all.slice(n).map((hz, i) => `${hz.toFixed(6)} at ${stub.allTimes[n + i]}`); };
  const choose = (v: string): void => { $('#tuning').value = v; $('#tuning').dispatchEvent(new win.Event('change')); }; return { win, $, menu: /value="(\w+)" selected/.exec(html)![1], errors, held, sounds, choose };
}
const SCALE = [48, 50, 52, 53, 55, 57, 59, 60], TUNINGS = ['equal', 'pythagorean', 'meantone', 'well'];
const PAIRS: [string, string, string, number[]][] = [
  ['piano_keyboard_equal', 'equal', 'scale', SCALE], ['piano_keyboard_equal_bad', 'equal', 'fifth', [48, 55]], ['piano_keyboard_equal_good', 'equal', 'wolf', [56, 63]],
  ['piano_keyboard_meantone', 'meantone', 'scale', SCALE], ['piano_keyboard_meantone_bad', 'meantone', 'wolf', [56, 63]], ['piano_keyboard_meantone_good', 'meantone', 'triad', [60, 64, 67]],
  ['piano_keyboard_pythagorean', 'pythagorean', 'scale', SCALE], ['piano_keyboard_pythagorean_bad', 'pythagorean', 'wolf', [56, 63]], ['piano_keyboard_pythagorean_good', 'pythagorean', 'fifth', [48, 55]],
  ['piano_keyboard_well', 'well', 'scale', SCALE], ['piano_keyboard_well_bad', 'well', 'fifth_d_a', [62, 69]], ['piano_keyboard_well_good', 'well', 'fifth_e_b', [64, 71]],
];
function same(a: any, b: any, name: string): void {
  assert.deepEqual([a.errors, b.errors], [[], []], name); assert.equal(b.win.document.body.innerHTML.replace(/ selected=""/g, ''), a.win.document.body.innerHTML.replace(/ selected=""/g, ''), `${name}: the same page`); assert.equal(b.$('#tuning').value, a.menu, `${name}: the menu opens with the old page's tuning`); assert.deepEqual(b.held(), a.held());
  for (const t of ['', ...TUNINGS]) { if (t) { a.choose(t); b.choose(t); } for (const id of ['bT', 'bU', 'bD']) { const x = a.sounds(id); assert.ok(x.length > 10); assert.deepEqual(b.sounds(id), x, `${name}, ${id}, ${t || 'as it opens'}`); } }
  for (const p of [a, b]) { p.$('.key[data-midi="61"]').dispatchEvent(new p.win.MouseEvent('click')); } assert.deepEqual(b.held(), a.held()); for (const p of [a, b]) p.$('#bC').click(); assert.deepEqual(b.held(), []);
}
for (const [page, tuning, example, held] of PAIRS) test(`1308: ${page} is #tuning=${tuning}&example=${example}&locked: the same page, keys, tuning and sounds`, () => { const b = open(text('tuning_keyboard'), `#tuning=${tuning}&example=${example}&locked`); assert.deepEqual(b.held(), held); assert.equal(b.$('#tuning').value, tuning); same(open(text(page)), b, page); });

test('1308: the plain piano of the note "pitch" is the same page with an octave held', () => same(open(text('piano_keyboard', 'music_instruments/resources/html')), open(text('tuning_keyboard'), '#example=octave'), 'piano_keyboard'));

test('1308: the settings: what is read, the defaults, and one sentence for what cannot be read', () => {
  const mod: any = { exports: {} }; vm.runInNewContext(scriptOf(text('tuning_keyboard')), { module: mod, Math, Array, Set, Object, Float32Array, isFinite, decodeURIComponent }); const M = mod.exports, ask = (h: string): any => plain(M.tkAsk(M.seSplit(h)));
  assert.deepEqual(ask(''), { ok: true, tuning: 'equal', held: SCALE }); assert.deepEqual(ask('#tuning=well'), { ok: true, tuning: 'well', held: SCALE }); assert.deepEqual(ask('#example=wolf'), { ok: true, tuning: 'equal', held: [56, 63] });
  for (const [h, re] of [['#tuning=just', /^There is no tuning "just" here\. The tunings are: equal, pythagorean, meantone, well\.$/], ['#tuning', /no tuning ""/], ['#example=toString', /^There is no example "toString" here\. The examples are: scale, fifth, wolf, triad, fifth_d_a, fifth_e_b, octave\.$/], ['#lock', /^There is no setting "lock" here\. The settings are: locked, tuning, example\.$/]] as const) { const a = ask(h); assert.equal(a.ok, false); assert.match(a.message, re); }
  const p = open(text('tuning_keyboard'), '#tuning=just'); assert.match(p.$('.wrap').textContent, /^There is no tuning "just"/); assert.equal(p.$('#svg'), null); assert.deepEqual(p.errors, []);
});
