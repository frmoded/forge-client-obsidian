// 2026-12-28-1309 - one wheel for two pages: `circle_of_fifths.html#ring=diminished` stands for circle_of_fifths_with_diminished.html. Both come from one template (make-circle-gadgets.mjs).
//   * with the setting: the same page, element for element, after every kind of press on every ring, by mouse and by key, and the same sounds;
//   * without it: the wheel of before, element for element (its page as step 1309 found it: the registry's undo);
//   * another ring is refused in one sentence.
// How it LOOKS (the same pixels, the same height) is measured in real Chrome: scripts/dev/measure-merged-pages.mjs.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { Window } from 'happy-dom';

import { undoThrough } from './test-support/page-undo-registry.ts';
import { audioStub } from './test-support/web-audio-stub.ts';
import { pagePath } from '../scripts/dev/retired-pages.mjs';

const DIR = path.resolve(import.meta.dirname, '../assets/vaults/music-theory/circle_of_fifths/resources/html'), wheel = fs.readFileSync(pagePath(path.join(DIR, 'circle_of_fifths.html')), 'utf8'), old = fs.readFileSync(pagePath(path.join(DIR, 'circle_of_fifths_with_diminished.html')), 'utf8');
function open(html: string, hash = ''): any {
  const errors: string[] = [], win: any = new Window({ url: `http://localhost/${hash}` }); win.console.error = (...a: unknown[]) => { errors.push(a.map(String).join(' ')); }; win.addEventListener('error', (e: any) => errors.push(String(e.message ?? e)));
  const stub = audioStub(); (stub.Ctx.prototype as any).close = () => {}; win.AudioContext = stub.Ctx; win.Float32Array = Float32Array; win.__schedule = () => 1;
  win.document.write(html.replace(/<script>[\s\S]*?<\/script>/, '')); win.eval(/<script>([\s\S]*?)<\/script>/.exec(html)![1]!); return { win, d: win.document, errors, stub };
}
/** The page without its styles, and without the empty span list of the ring that is not there. */
const seen = (p: any): string => p.d.body.innerHTML.replace(/<script data-settings-panel[^>]*>[\s\S]*?<\/script>\n?/, '').replace(/<style>[\s\S]*?<\/style>/g, '').replace('<div id="dimwords" class="sr"></div>', '').replace(/\n+/g, '\n'), heard = (p: any): string => p.stub.all.map((hz: number, i: number) => `${hz.toFixed(4)}@${p.stub.allTimes[i]}`).join(' ');
const PRESSES: [string, (p: any, e: any) => void][] = [['click', (p, e) => e.dispatchEvent(new p.win.MouseEvent('click', { bubbles: true }))], ['Enter', (p, e) => e.dispatchEvent(new p.win.KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))], ['ArrowRight', (p, e) => e.dispatchEvent(new p.win.KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))]];
function together(a: any, b: any, seats: number): void {
  assert.deepEqual([a.errors, b.errors], [[], []]); assert.equal(seen(b), seen(a), 'as it opens'); assert.equal(b.d.querySelectorAll('.seg[role="button"]').length, seats);
  for (const [how, press] of PRESSES) for (let i = 0; i < seats; i += how === 'click' ? 1 : 5) { for (const p of [a, b]) press(p, p.d.querySelectorAll('.seg[role="button"]')[i]); assert.equal(seen(b), seen(a), `${how} on seat ${i}`); }
  for (const i of [0, 1, 2]) for (const p of [a, b]) { p.d.querySelectorAll('#inst button')[i]?.click(); p.d.getElementById('play').click(); } assert.equal(seen(b), seen(a)); assert.equal(heard(b), heard(a)); assert.deepEqual([a.errors, b.errors], [[], []]);
}
test('1309: #ring=diminished is the page with the diminished chords: the same after every press on its 36 seats, and the same sounds', () => { const a = open(old), b = open(wheel, '#ring=diminished'); together(a, b, 36); assert.ok(b.stub.all.length > 100); });
test('1309: without the setting the wheel is the one of before: 24 seats, the grey ring, no diminished chord anywhere', () => { const a = open(undoThrough(wheel, '1309')), b = open(wheel); together(a, b, 24); assert.equal(b.d.querySelectorAll('.seg.dim').length, 0); assert.equal(b.d.querySelectorAll('.seg.aug.grey').length, 12); });
test('1309: a ring it does not have is refused in one sentence', () => { for (const h of ['#ring=dim', '#ring', '#look=classic&ring=toString']) { const p = open(wheel, h); assert.equal(p.d.querySelector('.wrap').textContent, 'This wheel has one more ring to ask for: ring=diminished.', h); assert.deepEqual(p.errors, []); } });
