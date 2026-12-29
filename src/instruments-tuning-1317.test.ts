// 2026-12-28-1317 (stage f8): the Instruments widget stands for the tuning keyboard and the twelve tuning pages: `instruments.html#instrument=piano&tuning=meantone&example=wolf&locked`. Asked here: the settings and their refusals; each old page against the new line,
// both run in a DOM: the same keys held, the same menu and tuning, the same buttons, the same frequencies at the same times for every button in every tuning; and the examples in the menu of the widget with its switch. How it LOOKS: scripts/dev/measure-merged-pages.mjs.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import vm from 'node:vm';
import { Window } from 'happy-dom';

import { audioStub } from './test-support/web-audio-stub.ts';
import { pagePath } from '../scripts/dev/retired-pages.mjs';

const VAULT = path.resolve(import.meta.dirname, '../assets/vaults/music-theory'), text = (p: string): string => fs.readFileSync(pagePath(path.join(VAULT, p)), 'utf8'), NEW = 'music_instruments/resources/html/instruments.html', KEYS = 'tuning/resources/html/tuning_keyboard.html';
const scriptOf = (h: string): string => /<script>([\s\S]*?)<\/script>/.exec(h)![1]!, plain = (x: unknown): any => JSON.parse(JSON.stringify(x)), TUNINGS = ['equal', 'pythagorean', 'meantone', 'well'];
const pure = (): any => { const mod: any = { exports: {} }; vm.runInNewContext(scriptOf(text(NEW)), { module: mod, Math, Array, Set, Object, Float32Array, isFinite, decodeURIComponent }); return mod.exports; };
function open(page: string, hash = ''): any {
  const errors: string[] = [], posts: any[] = [], html = text(page), win: any = new Window({ url: `http://localhost/${hash}` }); win.console.error = (...a: unknown[]) => { errors.push(a.map(String).join(' ')); }; win.addEventListener('error', (e: any) => errors.push(String(e.message ?? e)));
  const stub = audioStub(); win.AudioContext = stub.Ctx; win.Float32Array = Float32Array; Object.defineProperty(win, 'parent', { value: { postMessage: (m: unknown) => posts.push(m) }, configurable: true }); win.document.write(html.replace(/<script>[\s\S]*?<\/script>/, '')); win.eval(scriptOf(html));
  const $ = (s: string): any => win.document.querySelector(s), $$ = (s: string): any[] => [...win.document.querySelectorAll(s)], held = (): number[] => $$('.key[aria-pressed="true"]').map((k) => +k.getAttribute('data-midi')).sort((a, b) => a - b);
  const sounds = (id: string): string[] => { const n = stub.all.length; $(`#${id}`).click(); return stub.all.slice(n).map((hz, i) => `${hz.toFixed(6)} at ${stub.allTimes[n + i]}`); }, choose = (v: string): void => { $('#tuning').value = v; $('#tuning').dispatchEvent(new win.Event('change')); };
  return { win, $, $$, errors, posts, held, sounds, choose };
}
const SCALE = [48, 50, 52, 53, 55, 57, 59, 60];
/** The twelve old pages, the line that stands for each, and the keys held. */
const PAIRS: [string, string, string, number[]][] = [
  ['piano_keyboard_equal', 'equal', 'scale', SCALE], ['piano_keyboard_equal_bad', 'equal', 'fifth', [48, 55]], ['piano_keyboard_equal_good', 'equal', 'wolf', [56, 63]],
  ['piano_keyboard_meantone', 'meantone', 'scale', SCALE], ['piano_keyboard_meantone_bad', 'meantone', 'wolf', [56, 63]], ['piano_keyboard_meantone_good', 'meantone', 'triad', [60, 64, 67]],
  ['piano_keyboard_pythagorean', 'pythagorean', 'scale', SCALE], ['piano_keyboard_pythagorean_bad', 'pythagorean', 'wolf', [56, 63]], ['piano_keyboard_pythagorean_good', 'pythagorean', 'fifth', [48, 55]],
  ['piano_keyboard_well', 'well', 'scale', SCALE], ['piano_keyboard_well_bad', 'well', 'fifth_d_a', [62, 69]], ['piano_keyboard_well_good', 'well', 'fifth_e_b', [64, 71]],
];
for (const [page, tuning, example, keys] of PAIRS) test(`1317: ${page} and the tuning keyboard's line are #instrument=piano&tuning=${tuning}&example=${example}&locked`, () => {
  const now = open(NEW, `#instrument=piano&tuning=${tuning}&example=${example}&locked`), seen = (p: any): unknown => ({ held: p.held(), tuning: p.$('#tuning').value, menu: p.$$('#tuning option').map((o: any) => `${o.value} ${o.textContent}`), buttons: ['bT', 'bU', 'bD', 'bC'].map((b) => p.$(`#${b}`).textContent), keys: p.$$('.key text').map((t: any) => t.textContent), errors: p.errors });
  assert.deepEqual(now.held(), keys);
  for (const was of [open(`tuning/resources/html/${page}.html`), open(KEYS, `#tuning=${tuning}&example=${example}&locked`)]) {
    const b = open(NEW, `#instrument=piano&tuning=${tuning}&example=${example}&locked`); if (was.$('#tuning').value !== tuning) was.choose(tuning); assert.deepEqual(seen(b), seen(was));
    for (const t of ['', ...TUNINGS]) { if (t) { was.choose(t); b.choose(t); } for (const id of ['bT', 'bU', 'bD']) { const x = was.sounds(id); assert.ok(x.length > 10); assert.deepEqual(b.sounds(id), x, `${id}, ${t || 'as it opens'}`); } }
    for (const p of [was, b]) p.$('.key[data-midi="61"]').dispatchEvent(new p.win.MouseEvent('click')); assert.deepEqual(b.held(), was.held()); b.$('#bC').click(); assert.deepEqual(b.held(), []); assert.deepEqual(b.posts, [], 'a line in a lesson remembers nothing');
  }
});

test('1317: the settings: a tuning for any instrument that has it, an example for the piano, one sentence for what cannot be read', () => {
  const g = pure(), ask = (h: string): any => plain(g.inAsk(g.seSplit(h))); assert.deepEqual(ask('#instrument=piano&tuning=well&example=triad'), { ok: true, locked: false, instrument: 'piano', tuning: 'well', example: 'triad', held: [60, 64, 67] }); assert.deepEqual(ask('#instrument=piano&hold=C3&tuning=meantone').held, [48]);
  assert.equal(ask('#instrument=lute&tuning=pythagorean').ok, true); assert.equal(open(NEW, '#instrument=lute&tuning=pythagorean&locked').$('#tuning').value, 'pythagorean');
  for (const [h, says] of [['#instrument=piano&tuning=just', 'There is no tuning "just" for the piano here. The tunings are: equal, pythagorean, meantone, well.'], ['#instrument=guitar&tuning=well', 'There is no tuning "well" for the guitar here. The tunings are: equal.'], ['#instrument=piano&tuning', 'There is no tuning "" for the piano here. The tunings are: equal, pythagorean, meantone, well.'],
    ['#instrument=lute&example=wolf', 'The examples are for the piano: write instrument=piano, or hold=C4,E4,G4.'], ['#instrument=piano&example=toString', 'There is no example "toString" here. The examples are: scale, fifth, wolf, triad, fifth_d_a, fifth_e_b.'], ['#instrument=piano&example=wolf&hold=C4', 'Write example or hold, not both: each says which keys are held.']] as const) { assert.deepEqual(ask(h), { ok: false, message: says }); assert.equal(open(NEW, h).$('.wrap').textContent, says); }
});

test('1317: the widget with its switch: the piano\'s menu has the four tunings and the twelve examples; an example holds its keys in its tuning, the menu then shows that tuning, and the host is told once', () => {
  const p = open(NEW), pick = (name: string): void => p.$$('#sw button').find((b: any) => b.textContent === name).click(); pick('Piano'); assert.equal(p.$('#tuning').hidden, false); assert.equal(p.$('#tuning').value, 'equal');
  const group = p.$$('#tuning optgroup option').map((o: any) => o.value); assert.deepEqual(group.slice().sort(), PAIRS.map(([, t, x]) => `${t}:${x}`).sort()); assert.equal(p.$('#tuning optgroup option[value="meantone:wolf"]').textContent, 'Meantone: G#3 and D#4');
  for (const [, tuning, example, keys] of PAIRS) {
    const n = p.posts.length; p.choose(`${tuning}:${example}`); assert.deepEqual(p.held(), keys); assert.equal(p.$('#tuning').value, tuning); assert.deepEqual(plain(p.posts.slice(n)), [{ type: 'widget-state', key: 'instruments', state: { instrument: 'piano', tuning, held: keys } }]);
    const b = open(NEW, `#instrument=piano&tuning=${tuning}&example=${example}&locked`); assert.deepEqual(p.sounds('bU'), b.sounds('bU'));
  }
  pick('Lute'); assert.equal(p.$$('#tuning optgroup').length, 0); assert.equal(p.$('#tuning').value, 'well', 'the tuning is one for all, as before'); pick('Guitar'); assert.equal(p.$('#tuning').hidden, true); assert.deepEqual(p.errors, []);
});
