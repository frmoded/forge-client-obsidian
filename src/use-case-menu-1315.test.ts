// 2026-12-28-1315 - the "Use case" menu of the scale builders and the wheel (scripts/dev/use-case-menu.mjs): with `menu` in the embed line a page has one more row, whose picks are the settings the lessons use it with.
//   * a pick gives exactly the page the lesson's line gives, and it then works the same: the same page after every press, the same sounds;
//   * without `menu`, or with `locked`, there is no menu: every line the lessons have opens as before; the pages grew by at most 1 %.
// How high the pages are with the menu, and that nothing is cut, is measured in real Chrome: scripts/dev/measure-use-case-menu-1315.mjs.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { Window } from 'happy-dom';

import { pagePath } from '../scripts/dev/retired-pages.mjs';          // 1357: the two scale pages are read from their kept copies; the page that stands for them: scale-build-page-1357.test.ts
import { undoThrough, undoTo } from './test-support/page-undo-registry.ts';
import { audioStub } from './test-support/web-audio-stub.ts';

const VAULT = path.resolve(import.meta.dirname, '../assets/vaults/music-theory'), read = (f: string): string => fs.readFileSync(pagePath(path.join(VAULT, f)), 'utf8'), rng = (seed: number) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const PAGES: [string, [string, string][]][] = [
  ['scales/resources/html/scale_build_one.html', [['scale=major', 'Major'], ['scale=natural_minor', 'Natural minor']]],
  ['scales/resources/html/scale_build_chosen.html', [['scales=modes_and_minor', 'Modes and minor scales'], ['scales=other', 'Pentatonic, blues, other'], ['scales=common', 'Common scales'], ['scales=all', 'All 17 scales']]],
  ['circle_of_fifths/resources/html/circle_of_fifths.html', [['', 'Major and minor keys'], ['ring=diminished', 'With the diminished chords']]],
];
function open(html: string, hash = ''): any {
  const errors: string[] = [], win: any = new Window({ url: `http://localhost/${hash}` }); win.console.error = (...a: unknown[]) => { errors.push(a.map(String).join(' ')); }; win.addEventListener('error', (e: any) => errors.push(String(e.message ?? e)));
  const stub = audioStub(); (stub.Ctx.prototype as any).close = () => {}; win.AudioContext = stub.Ctx; win.Float32Array = Float32Array; win.__schedule = () => 1; win.setTimeout = () => 1; win.__earRandom = rng(1315);
  win.document.write(html.replace(/<script>[\s\S]*?<\/script>/, '')); win.eval(/<script>([\s\S]*?)<\/script>/.exec(html)![1]!); return { win, d: win.document, errors, stub };
}
/** The page without the menu's row, and without the shapes of the note heads (#rings), which stay for the next setting: the same shapes, made in another order. */
const seen = (p: any): string => { const c = p.d.body.cloneNode(true), row = c.querySelector('#use')?.parentNode; if (row) row.remove(); c.querySelector('#rings')?.remove(); return c.innerHTML; };
const heard = (p: any): string => p.stub.all.map((hz: number, i: number) => `${hz.toFixed(4)}@${p.stub.allTimes[i]}`).join(' ');
const pick = (p: any, value: string): void => { const s = p.d.getElementById('use'); s.value = value; assert.equal(s.value, value); s.onchange(); };
const walk = (dir = '.'): string[] => fs.readdirSync(path.join(VAULT, dir), { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name)) : e.name.endsWith('.md') ? [path.join(dir, e.name)] : []));

for (const [file, uses] of PAGES) test(`1315: ${path.basename(file)}: each pick of the menu is the page of the lesson's line, before and after every press`, () => {
  const html = undoThrough(read(file), '1333'), m = open(html, '#menu');          // 1333: the wheel's third choice, the exercise, has its own test (wheel-exercise-1333.test.ts)
  assert.deepEqual([...m.d.querySelectorAll('#use option')].map((o: any) => [o.value, o.textContent]), uses); assert.equal(m.d.getElementById('use').value, uses[0]![0]); assert.equal(m.d.querySelector('.wrap').firstElementChild.contains(m.d.getElementById('use')), true);
  for (const [value] of [...uses].reverse()) {
    const a = open(html, value ? `#${value}` : ''); pick(m, value); assert.equal(m.d.getElementById('use').value, value); assert.equal(seen(m), seen(a), value); m.win.__earRandom = rng(1315); const from = m.stub.all.length;
    const press = (p: any, q: string, i: number): void => { p.d.querySelectorAll(q)[i].dispatchEvent(new p.win.MouseEvent('click', { bubbles: true })); };
    for (const q of ['.seg', 'button', '.key', 'button']) for (let i = 0; i < a.d.querySelectorAll(q).length; i++) { if (a.d.querySelectorAll(q)[i].disabled) continue; press(a, q, i); press(m, q, i); assert.equal(seen(m), seen(a), `${value}: ${q} ${i}`); }
    assert.ok(a.stub.all.length > 5); assert.equal(m.stub.all.length - from, a.stub.all.length); m.win.dispatchEvent(new m.win.Event('resize')); assert.equal(seen(m), seen(a)); assert.deepEqual([a.errors, m.errors], [[], []]);
  }
  for (const [value] of uses) { const p = open(html, `#${value}&menu`); assert.equal(p.d.getElementById('use').value, value); assert.equal(seen(p), seen(open(html, value ? `#${value}` : ''))); }
});
test('1315: no lesson note has the menu: only a line with `menu` shows it, and `locked` hides it; the pages grew by at most 1 %', () => {
  let lines = 0; for (const [file] of PAGES) {
    const html = undoThrough(read(file), '1331'), was = undoThrough(html, '1315');          // 1331: the wheel's dark rules stand in its body
    assert.notEqual(was, undoTo(html, '1315'), file);
    for (const note of walk()) for (const m of read(note).matchAll(new RegExp(`^(?:> )?${file.replace(/[/.]/g, '\\$&')}(#\\S*)?$`, 'gm'))) { if (/menu/.test(m[1] ?? '')) { assert.match(note, /^widgets\//); continue; } lines++; const p = open(html, m[1] ?? ''); assert.equal(p.d.getElementById('use'), null, note); if (!/all/.test(m[1] ?? '')) assert.equal(seen(p), seen(open(was, m[1] ?? '')), note); }
    for (const hash of ['#menu&locked', '#locked&menu']) assert.equal(open(html, hash).d.getElementById('use'), null);
    const grew = Buffer.byteLength(undoTo(html, '1315')) / Buffer.byteLength(was) - 1; assert.ok(grew > 0 && grew <= 0.01, `${file}: ${(grew * 100).toFixed(2)} %`);
  }
  assert.ok(lines >= 7, `${lines} lines`);
});
