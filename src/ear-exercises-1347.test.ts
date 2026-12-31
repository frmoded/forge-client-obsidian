// 2026-12-31-1347 - the interval ear trainer is three exercises of the instruments page:
//   #exercise=ear_sequence  stands for interval_ear_one_after_the_other.html,   #exercise=ear_together  for interval_ear_both_at_once.html,   #exercise=ear_triads  for interval_ear_triads.html
//   * with a setting: the same page as the old one, element for element, the same questions for the same random numbers, the same answers accepted, the same notes at the same times;
//   * without one: the page of before 1347; a line that asks for an exercise and for something else of the page is refused in one sentence.
// How it LOOKS (the same pixels, the same height) is measured in real Chrome: scripts/dev/measure-merged-pages.mjs --only "ear".
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import vm from 'node:vm';
import { Window } from 'happy-dom';

import { coreFailures } from './test-support/interval-ear-core-checks.ts';
import { undoThrough, undoTo } from './test-support/page-undo-registry.ts';
import { audioStub } from './test-support/web-audio-stub.ts';
import { controlOf, panelSettings } from '../scripts/dev/dev-panel.mjs';
import { pagePath } from '../scripts/dev/retired-pages.mjs';

const VAULT = path.resolve(import.meta.dirname, '../assets/vaults/music-theory'), DIR = path.join(VAULT, 'music_instruments/resources/html'), read = (n: string): string => fs.readFileSync(pagePath(path.join(DIR, n)), 'utf8'), page = read('instruments.html');
const OLD: Record<string, string> = { ear_sequence: read('interval_ear_one_after_the_other.html'), ear_together: read('interval_ear_both_at_once.html'), ear_triads: read('interval_ear_triads.html') }, NAMES = Object.keys(OLD);
const scriptOf = (h: string): string => /<script>([\s\S]*?)<\/script>/.exec(h)![1]!, core = (h: string): string[] => h.match(/  \/\/ ==== interval ear core BEGIN[^\n]*\n[\s\S]*?  \/\/ ==== interval ear core END[^\n]*\n/g) ?? [];
function open(html: string, hash = '', seed = 7): any {
  const errors: string[] = [], posts: unknown[] = [], win: any = new Window({ url: `http://localhost/${hash}` }); win.console.error = (...a: unknown[]) => { errors.push(a.map(String).join(' ')); }; win.addEventListener('error', (e: any) => errors.push(String(e.message ?? e)));
  const stub = audioStub(); win.AudioContext = stub.Ctx; win.Float32Array = Float32Array; let n = seed; win.__earRandom = () => { n = (n * 48271) % 2147483647; return n / 2147483647; };
  Object.defineProperty(win, 'parent', { value: { postMessage: (m: unknown) => posts.push(m) }, configurable: true });
  win.document.write(html.replace(/<script>[\s\S]*?<\/script>/, '')); win.eval(scriptOf(html)); return { win, d: win.document, errors, posts, stub };
}
const seen = (p: any): string => p.d.body.innerHTML.replace(/<script data-settings-panel[^>]*>[\s\S]*?<\/script>\n?/, '').replace(/\n+/g, ''), heard = (p: any): string => p.stub.osc.map((hz: number, i: number) => `${hz} at ${p.stub.times[i]}`).join('\n');
const tap = (p: any, s: string): void => { const e = p.d.querySelector(s); assert.ok(e, `${s} is there`); e.dispatchEvent(new p.win.MouseEvent('click', { bubbles: true })); }, key = (p: any, s: string, k: string): void => { p.d.querySelector(s).dispatchEvent(new p.win.KeyboardEvent('keydown', { key: k, bubbles: true })); };

for (const name of NAMES) for (const seed of [7, 1234]) test(`1347: #exercise=${name} is the old page: the same questions, answers and sounds in every level (seed ${seed})`, async () => {
  const a = open(OLD[name]!, '', seed), b = open(page, `#exercise=${name}`, seed), both = (what: string, f: (p: any) => void): void => { for (const p of [a, b]) f(p); assert.equal(seen(b), seen(a), `${name}: ${what}`); assert.equal(heard(b), heard(a), `${what}: the same sounds`); assert.deepEqual([a.errors, b.errors], [[], []], what); };
  both('as it opens', () => {}); both('a key before Play', (p) => tap(p, '[data-midi="60"]')); assert.equal(b.stub.osc.length, 0); const ends = new Set<string>(), text = (): string => b.d.querySelector('#sr').textContent;
  for (const level of ['easy', 'medium', 'hard']) {
    both(level, (p) => tap(p, `#level-${level}`));
    for (let q = 0; q < 6; q++) {
      both('Play', (p) => tap(p, '#next')); both('Replay', (p) => tap(p, '#replay')); assert.equal(b.d.querySelectorAll('.key.first').length, 1); both('the lit key again', (p) => tap(p, '.key.first'));
      const lit = +b.d.querySelector('.key.first').dataset.midi, sounds = b.stub.osc.length; for (let i = 0; i < 25 && /attempts? left/.test(b.d.querySelector('#hint').textContent); i++) { const m = 48 + ((lit - 48 + (q % 2 ? 4 : 1) + i * (q % 3 ? 3 : 1)) % 25); both(`key ${m}`, (p) => (i % 2 ? key(p, `[data-midi="${m}"]`, 'Enter') : tap(p, `[data-midi="${m}"]`))); }
      assert.ok(b.stub.osc.length > sounds); ends.add(/^\w+/.exec(text())![0]);
    }
  }
  assert.deepEqual([...ends].sort(), ['Correct', 'Out'], 'questions ended in both ways'); both('Reset', (p) => tap(p, '#reset')); assert.deepEqual(b.posts, [], 'the page of an exercise remembers nothing with the host'); assert.equal(b.d.querySelector('#sw'), null, 'no switch of instruments'); assert.equal(b.d.querySelector('#tuning'), null);
  await a.win.happyDOM.close(); await b.win.happyDOM.close();
});
test('1347: an exercise has the old page\'s look, and only an exercise has it', () => {
  const style = (h: string): string => /<style>\n([\s\S]*?)<\/style>/.exec(h)![1]!, look = /<style data-ear media="not all">\n([\s\S]*?)<\/style>/.exec(page)!; for (const n of NAMES) assert.equal(look[1], style(OLD[n]!), n);
  const media = (hash: string): (string | null)[] => [...open(page, hash).d.querySelectorAll('style')].map((s: any) => s.getAttribute('media')); assert.deepEqual(media(''), [null, 'not all']); assert.deepEqual(media('#instrument=piano'), [null, 'not all']); for (const n of NAMES) assert.deepEqual(media(`#exercise=${n}`), ['not all', 'all']);
});
test('1347: one question logic for the three, the one the old pages had', () => {
  assert.equal(core(page).length, 1); const rules = (h: string): string => core(h)[0]!.replace(/^ *\/\/.*\n/gm, ''); for (const n of NAMES) assert.equal(rules(page), rules(OLD[n]!)); const mod: any = { exports: {} }; vm.runInNewContext(scriptOf(page), { module: mod, Math, Array, Set, Object, Float32Array, isFinite, decodeURIComponent });
  for (const n of [1, 2, 3]) assert.deepEqual(coreFailures(mod.exports.earExercise(n)), []);
  const g = mod.exports, plain = (x: unknown): unknown => JSON.parse(JSON.stringify(x)), ask = (h: string): any => plain(g.inAsk(g.seSplit(h)));
  assert.deepEqual(plain(g.EXERCISES), { ear_sequence: 1, ear_together: 2, ear_triads: 3 }); assert.deepEqual([1, 2, 3].map((n) => g.earExercise(n).attemptsFor(n, 'hard')), [1, 1, 2]);
  assert.deepEqual(ask('#exercise=ear_triads'), { ok: true, exercise: 'ear_triads' }); for (const h of ['#exercise=ear_triads&instrument=piano', '#locked&exercise=ear_triads']) assert.deepEqual(ask(h), ask('#exercise=ear_triads'), h);
  for (const h of ['#exercise', '#exercise=', '#exercise=scales', '#exercise=toString']) assert.match(ask(h).message, /The exercises are: ear_sequence, ear_together, ear_triads\.$/, h);
  assert.match(ask('#exercise=ear_triads&instrument=lute').message, /are on the piano/); for (const x of ['hold=C4', 'tuning=equal', 'example=scale']) assert.match(ask(`#exercise=ear_sequence&${x}`).message, /leave out/, x);
  assert.match(ask('#tab=2').message, /The settings are: .*exercise/);
});
test('1347: without the setting the page is the one of before', () => {
  assert.notEqual(undoThrough(page, '1347'), undoTo(page, '1347')); assert.doesNotMatch(undoThrough(page, '1347'), /exercise|data-ear/);
  for (const hash of ['', '#instrument=lute', '#locked&instrument=piano&hold=C4,E4,G4', '#instrument=piano&tuning=meantone&example=scale&locked', '#instrument=harp']) {
    const a = open(undoThrough(page, '1347'), hash), b = open(undoTo(page, '1347'), hash), same = (what: string): void => { assert.equal(seen(b), seen(a), `${hash} ${what}`); assert.equal(heard(b), heard(a), what); assert.deepEqual([a.errors, b.errors], [[], []]); assert.equal(JSON.stringify(b.posts), JSON.stringify(a.posts)); }; same('as it opens');
    const all = '.wrap [role="button"], .wrap button', n = b.d.querySelectorAll(all).length; for (let i = 0; i < n; i += i < 30 ? 1 : 7) { for (const p of [a, b]) p.d.querySelectorAll(all)[i]?.dispatchEvent(new p.win.MouseEvent('click', { bubbles: true })); same(`tap ${i}`); }
  }
});
test('1347: the Settings panel offers the exercises; the lesson and the widget note show the three at the old heights', () => {
  assert.deepEqual(panelSettings('music_instruments/resources/html/instruments.html').find((s: unknown[]) => s[0] === 'exercise'), ['exercise', 'one', 'the instruments', ['ear_sequence', 'ear_together', 'ear_triads']]); assert.equal(typeof controlOf, 'function');
  for (const [note, up] of [['intervals/hearing intervals.md', ''], ['widgets/common/instruments widget.md', '> ']] as const) { const t = fs.readFileSync(path.join(VAULT, note), 'utf8'); for (const [n, h] of [['ear_sequence', 261], ['ear_together', 261], ['ear_triads', 248]] as const) assert.equal(t.split(`\n${up}music_instruments/resources/html/instruments.html#exercise=${n}\n${up}${h}\n`).length, 2, `${note} ${n}`); }
  assert.equal(fs.existsSync(path.join(VAULT, 'widgets/interval ear trainer widget.md')), false); assert.match(fs.readFileSync(path.join(VAULT, 'widgets/all widgets.md'), 'utf8'), /There are \d+ widgets/);
});
