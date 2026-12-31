// 2026-12-28-1310 - two pages for the five scale-building exercises: `scale_build_one.html#scale=natural_minor` (one scale, no menu) stands for scale_build_{major,natural_minor}.html, `scale_build_chosen.html#scales=other` (a menu of scales) for scale_build_{modes_and_minor,other_scales}.html and
// scale_ear_build_the_scale.html. Both come from the older pages' own templates (make-scale-exercises.mjs).
//   * each old page against the new one, both run in a DOM with the same random numbers: the same page, element for element, after every press of a whole build in every scale of the set, and the same sounds;
//   * without settings the first set; a set that is not there is refused in one sentence.
// How it LOOKS (the same pixels, the same height) is measured in real Chrome: scripts/dev/measure-merged-pages.mjs.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { Window } from 'happy-dom';

import { rng } from './test-support/staff-names-1251.ts';
import { audioStub } from './test-support/web-audio-stub.ts';
import { pagePath } from '../scripts/dev/retired-pages.mjs';

const DIR = path.resolve(import.meta.dirname, '../assets/vaults/music-theory/scales/resources/html'), read = (f: string): string => fs.readFileSync(pagePath(path.join(DIR, `${f}.html`)), 'utf8');
function open(html: string, hash = ''): any {
  const errors: string[] = [], win: any = new Window({ url: `http://localhost/${hash}` }); win.console.error = (...a: unknown[]) => { errors.push(a.map(String).join(' ')); }; win.addEventListener('error', (e: any) => errors.push(String(e.message ?? e)));
  const stub = audioStub(); (stub.Ctx.prototype as any).close = () => {}; win.AudioContext = stub.Ctx; win.Float32Array = Float32Array; win.__schedule = () => 1; win.setTimeout = () => 1; win.__earRandom = rng(1310);
  win.document.write(html.replace(/<script>[\s\S]*?<\/script>/, '')); win.eval(/<script>([\s\S]*?)<\/script>/.exec(html)![1]!); return { win, d: win.document, errors, stub, html };
}
const seen = (p: any): string => p.d.body.innerHTML.replace(/<script data-settings-panel[^>]*>[\s\S]*?<\/script>\n?/, ''), heard = (p: any): string => p.stub.all.map((hz: number, i: number) => `${hz.toFixed(4)}@${p.stub.allTimes[i]}`).join(' ');
const PAIRS: [string, string, string, number][] = [['scale_build_major', 'scale_build_one', '#scale=major', 1], ['scale_build_natural_minor', 'scale_build_one', '#scale=natural_minor', 1], ['scale_build_modes_and_minor', 'scale_build_chosen', '#scales=modes_and_minor', 10], ['scale_build_other_scales', 'scale_build_chosen', '#scales=other', 6], ['scale_ear_build_the_scale', 'scale_build_chosen', '#scales=common', 7]];
for (const [old, page, hash, count] of PAIRS) test(`1310: ${old} is ${page}.html${hash}: the same page after every press, the same sounds`, () => {
  const a = open(read(old)), b = open(read(page), hash), both = (f: (p: any) => void, what: string): void => { f(a); f(b); assert.equal(seen(b), seen(a), what); }; assert.deepEqual([a.errors, b.errors], [[], []]); assert.equal(seen(b), seen(a), 'as it opens');
  const scales = [...a.d.querySelectorAll('#scale option')].map((o: any) => o.value), ids = scales.length ? scales : [null]; assert.equal(ids.length, count); let presses = 0;
  for (const id of ids) {
    if (id) both((p) => { const s = p.d.getElementById('scale'); s.value = id; s.dispatchEvent(new p.win.Event('change', { bubbles: true })); }, `choose ${id}`);
    const buttons = a.d.querySelectorAll('button').length; for (let i = 0; i < buttons; i++) if (a.d.querySelectorAll('button')[i] && !a.d.querySelectorAll('button')[i].disabled) { both((p) => p.d.querySelectorAll('button')[i].click(), `${id}: button ${i}`); presses++; }
    const keys = a.d.querySelectorAll('.key').length; for (let i = 0; i < keys; i++) { both((p) => p.d.querySelectorAll('.key')[i].dispatchEvent(new p.win.MouseEvent('click', { bubbles: true })), `${id}: key ${i}`); presses++; }
  }
  assert.ok(presses > 15 * count, `${presses} presses`); assert.equal(heard(b), heard(a)); assert.ok(b.stub.all.length > 50); assert.deepEqual([a.errors, b.errors], [[], []]);
});
test('1310: without settings the first set; a set that is not there is refused in one sentence', () => {
  assert.equal(seen(open(read('scale_build_one'))), seen(open(read('scale_build_major')))); assert.equal(seen(open(read('scale_build_chosen'))), seen(open(read('scale_build_modes_and_minor'))));
  for (const [page, hash, want] of [['scale_build_one', '#scale=toString', 'There is no scale "toString" here. Write scale=major or scale=natural_minor.'], ['scale_build_chosen', '#scales', 'There is no set "" here. Write scales=modes_and_minor, scales=other, scales=common or scales=all.']] as const) { const p = open(read(page), hash); assert.equal(p.d.querySelector('.wrap').textContent, want); assert.deepEqual(p.errors, []); }
});
test('1313: `#scales=all` offers every scale of the Scales player, so every scale the note `building scales` promises: each opens, is built to its end and is drawn', () => {
  const player = [...read('scale_player').matchAll(/^    \{ id: "(\w+)", +name: /gm)].map((m) => m[1]!); assert.equal(player.length, 17);
  const p = open(read('scale_build_chosen'), '#scales=all'), ids = [...p.d.querySelectorAll('#scale option')].map((o: any) => o.value); assert.deepEqual([...ids].sort(), [...player].sort());
  for (const [set, count] of [['modes_and_minor', 10], ['other', 6], ['common', 7]] as const) { const o = [...open(read('scale_build_chosen'), `#scales=${set}`).d.querySelectorAll('#scale option')].map((x: any) => x.value); assert.equal(o.length, count); for (const id of o) assert.ok(ids.includes(id), `${set}: ${id}`); }
  for (const id of ids) {
    const s = p.d.getElementById('scale'); s.value = id; s.dispatchEvent(new p.win.Event('change', { bubbles: true })); p.d.getElementById('random') ?? assert.fail('no Random'); const before = p.d.getElementById('staff').innerHTML;
    for (const k of p.d.querySelectorAll('.key')) k.dispatchEvent(new p.win.MouseEvent('click', { bubbles: true })); assert.notEqual(p.d.getElementById('staff').innerHTML, before, id); assert.deepEqual(p.errors, [], id);
  }
});
