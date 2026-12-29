// 2026-12-28-1303 - one instrument from the embed line: `instruments.html#locked&instrument=piano&hold=C4,E4,G4` stands for the three older pages (piano_keyboard, piano_keyboard_c_major_triad, guitar_fretboard).
//   * the settings (inAsk): what is read, what is refused and with which sentence;
//   * the locked page against the OLD page, both run in a DOM: the same buttons and tuning menu, the same notes held at the start, and the same frequencies at the same times for Play together, ascending and descending in every tuning;
//   * a page with settings neither asks the host for a remembered state nor tells it one; a page without them is the page of before (src/instruments-widget-1157.test.ts).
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

const ROOT = path.resolve(import.meta.dirname, '..');
const text = (page: string): string => { const r = resolveVaultFile('music-theory', `music_instruments/resources/html/${page}.html`, { cwd: ROOT, allowDisagreement: true }) ?? retiredFile(`music_instruments/resources/html/${page}.html`); assert.ok(r, `${page} is not in the sibling vault or the bundle`); return fs.readFileSync(r.path, 'utf8'); };
const scriptOf = (h: string): string => /<script>([\s\S]*?)<\/script>/.exec(h)![1]!;
function pure(): any { const mod: { exports: any } = { exports: {} }; vm.runInNewContext(scriptOf(text('instruments')), { module: mod, Math, Array, Set, Object, Float32Array, isFinite, decodeURIComponent }); return mod.exports; }
const plain = (x: unknown): unknown => JSON.parse(JSON.stringify(x));

function open(page: string, hash = ''): any {
  const errors: string[] = [], posts: unknown[] = [], html = text(page), win: any = new Window({ url: `http://localhost/${hash}` });
  win.console.error = (...a: unknown[]) => { errors.push(a.map(String).join(' ')); }; win.addEventListener('error', (e: any) => errors.push(String(e.message ?? e)));
  const stub = audioStub(); win.AudioContext = stub.Ctx; win.Float32Array = Float32Array;
  Object.defineProperty(win, 'parent', { value: { postMessage: (m: unknown) => posts.push(m) }, configurable: true });
  win.document.write(html.replace(/<script>[\s\S]*?<\/script>/, '')); win.eval(scriptOf(html));
  const $ = (s: string): any => win.document.querySelector(s), $$ = (s: string): any[] => [...win.document.querySelectorAll(s)];
  const held = (): string[] => $$('#svg [aria-pressed="true"]').map((e) => e.querySelector('text').textContent).sort();
  const sounds = (id: string): string[] => { const n = stub.osc.length; $(`#${id}`).click(); return stub.osc.slice(n).map((hz, i) => `${hz.toFixed(6)} at ${stub.times[n + i]}`); };
  return { win, $, $$, errors, posts, held, sounds, osc: stub.osc };
}

test('inAsk reads the instrument, the held notes and locked, and says in a sentence what it cannot read', () => {
  const g = pure(), ask = (h: string): any => plain(g.inAsk(g.seSplit(h)));
  assert.equal(g.inAsk(g.seSplit('')), null);
  assert.deepEqual(ask('#locked&instrument=piano&hold=G4,C4,E4,C4'), { ok: true, locked: true, instrument: 'piano', held: [60, 64, 67] });
  assert.deepEqual(ask('#instrument=guitar'), { ok: true, locked: false, instrument: 'guitar', held: [] });
  assert.deepEqual(ask('#locked&instrument=lute&hold=C%234,Bb3').held, [58, 61]);
  for (const [h, re] of [['#locked', /needs an instrument/], ['#locked&instrument=harp', /guitar, lute, mandolin, piano/], ['#locked&instrument=toString', /needs an instrument/], ['#locked&instrument=piano&hold=H4', /"H4" is no note/], ['#locked&instrument=piano&hold=C6', /The piano here has no C6/], ['#locked&instrument=guitar&hold=C2', /The guitar here has no C2/], ['#locked&instrument=piano&tab=2', /no setting "tab"/]] as const) { const a = ask(h); assert.equal(a.ok, false, h); assert.match(a.message, re); }
});

test('a line that cannot be read shows its sentence and nothing else', () => {
  const p = open('instruments', '#locked&instrument=harp'); assert.match(p.$('.wrap').textContent, /^This page needs an instrument/); assert.equal(p.$('#svg'), null); assert.deepEqual(p.errors, []);
});

const PAIRS: [string, string, string[]][] = [
  ['piano_keyboard', '#locked&instrument=piano&hold=C3,C4', ['C3', 'C4']],
  ['piano_keyboard_c_major_triad', '#locked&instrument=piano&hold=C4,E4,G4', ['C4', 'E4', 'G4']],
  ['guitar_fretboard', '#locked&instrument=guitar', []],
];
for (const [page, hash, start] of PAIRS) test(`${page}: the locked page has its buttons, its tuning menu and its held notes, and sounds the same frequencies at the same times`, () => {
  const a = open(page), b = open('instruments', hash);
  assert.deepEqual([a.errors, b.errors], [[], []]);
  assert.ok(b.win.document.body.classList.contains('locked'));
  const words = (p: any): string[] => ['#bT', '#bU', '#bD', '#bC'].map((s) => p.$(s).textContent); assert.deepEqual(words(b), words(a));
  const menu = (p: any): string[] => p.$('#tuning') && !p.$('#tuning').hidden ? p.$$('#tuning option').map((o: any) => `${o.value} ${o.textContent}`) : []; assert.deepEqual(menu(b), menu(a)); assert.equal(menu(a).length, page === 'guitar_fretboard' ? 0 : 4);
  assert.deepEqual(b.held(), start); assert.deepEqual(a.held(), start);
  assert.deepEqual(b.$$('#svg [role="button"]').map((e: any) => e.querySelector('text').textContent).sort(), a.$$('#svg [role="button"]').map((e: any) => e.querySelector('text').textContent).sort());
  if (page === 'guitar_fretboard') { assert.equal(b.sounds('bT').length, 0, 'nothing held, nothing plays'); for (const [s, f] of [[0, 0], [2, 2], [5, 12]]) { const n = s! * 13 + f!; a.$$('#svg .pt')[n].dispatchEvent(new a.win.MouseEvent('click')); b.$$('#svg .pt')[n].dispatchEvent(new b.win.MouseEvent('click')); } }
  for (const system of menu(a).length ? ['equal', 'pythagorean', 'meantone', 'well'] : [null]) {
    if (system) for (const p of [a, b]) { p.$('#tuning').value = system; p.$('#tuning').dispatchEvent(new p.win.Event('change')); }
    for (const id of ['bT', 'bU', 'bD']) { const x = a.sounds(id), y = b.sounds(id); assert.equal(x.length, Math.max(3, start.length) - (page === 'piano_keyboard' ? 1 : 0)); assert.match(x.at(-1)!, id === 'bT' ? /^\d+\.?\d* at 0$/ : /^\d+\.?\d* at 0\.[24]/); assert.deepEqual(y, x, `${id} ${system}`); }
  }
  b.$('#bC').click(); assert.deepEqual(b.held(), []);
  assert.deepEqual(b.posts, [], 'nothing asked of the host, nothing told');
});

test('settings without locked: the whole widget, opened at that instrument', () => {
  const p = open('instruments', '#instrument=piano&hold=C4'); assert.deepEqual(p.errors, []); assert.equal(p.win.document.body.classList.contains('locked'), false);
  assert.equal(p.$('#sw button[aria-pressed="true"]').textContent, 'Piano'); assert.equal(p.$('#tuning').hidden, false, 'the tunings, since 2026-12-28-1317'); assert.equal(p.$('#bT').textContent, 'Together'); assert.deepEqual(p.held(), ['C4']); assert.deepEqual(p.posts, []);
});
