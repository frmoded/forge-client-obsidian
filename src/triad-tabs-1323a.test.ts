// 2026-12-29-1323a (goal f, stage f12) - the six tabs of the Triad widget share one skeleton (make-triad-page.mjs): what two tabs have stands in the same row, in the same order, looks the same and is drawn at the same size. The boxes on the screen are measured in real Chrome (scripts/dev/measure-triad-tabs-1323a.mjs);
// what a tab does is compared with the older pages in triad-page-1311.test.ts.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { Window } from 'happy-dom';

import { SHARED_SELECTORS, TRIAD_PAGE, TRIAD_TABS, ownStyle, piece, skeleton } from '../scripts/dev/make-triad-page.mjs';

const PAGE = fs.readFileSync(path.resolve(import.meta.dirname, '../assets/vaults/music-theory', TRIAD_PAGE), 'utf8'), IDS = Object.keys(TRIAD_TABS);
function open(hash = ''): any {
  const win: any = new Window({ url: `http://localhost/${hash}` }); win.__schedule = () => 1; win.__earRandom = () => 0.3; win.document.write(PAGE.replace(/<script>[\s\S]*?<\/script>/, '')); win.eval(/<script>([\s\S]*?)<\/script>/.exec(PAGE)![1]!); return win;
}
const go = (win: any, id: string): any => { win.document.querySelector(`[data-tab="${id}"]`).click(); return win.document.querySelector('.wrap'); };

test('1323a: every tab has the same rows in the same order, and its own things stand under them', () => {
  const win = open(), ROWS = ['top', 'text', 'inst', 'plays', 'staff'], own: Record<string, string[]> = {};
  for (const id of IDS) { const ids = [...go(win, id).children].filter((n: any) => !n.classList.contains('sr')).map((n: any) => n.id || n.firstElementChild.id), shared = id === 'ear' ? ROWS.slice(0, 4) : ROWS; assert.deepEqual(ids.slice(0, shared.length), shared, id); own[id] = ids.slice(shared.length); }
  assert.deepEqual(own, { kinds: [], scale: [], degree: [], key: ['lane', 'answers'], build: ['slots', 'letters', 'accs', 'check'], ear: ['answers'] });
});
test('1323a: the two buttons under the keyboard: the second one plays what is there', () => {
  const win = open(), row = (id: string): string[] => [...go(win, id).querySelectorAll('#plays button')].map((b: any) => b.textContent);
  assert.deepEqual(Object.fromEntries(IDS.map((id) => [id, row(id)])), { kinds: ['▶ Arpeggio', '▶ Together'], scale: ['▶ Arpeggio', '▶ Together'], degree: ['▶ Arpeggio', '▶ Together'], key: ['New key'], build: ['New triad', 'Play'], ear: ['Play', 'Replay'] });
});
test('1323a: the keyboard and the staff are drawn at one size in every tab, also after a question and after a change of the frame', () => {
  const win = open(), boxes = new Set<string>(), staffs = new Set<string>(), lines = new Set<string>();
  const look = (w: any): void => { const s = w.querySelector('#staff'), k = w.querySelector('#strip'); boxes.add(`${k.getAttribute('viewBox')} ${[...k.querySelectorAll('rect')].map((r: any) => ['x', 'y', 'width', 'height'].map((a) => r.getAttribute(a)).join(' ')).join()}`); if (s) { staffs.add(s.getAttribute('viewBox')); lines.add([...s.querySelectorAll('.staffline')].map((l: any) => l.getAttribute('y1')).join()); } };
  for (const id of IDS) { look(go(win, id)); win.document.getElementById('next')?.click(); look(go(win, id)); win.dispatchEvent(new win.Event('resize')); look(go(win, id)); }
  assert.deepEqual([boxes.size, staffs.size, lines.size], [1, 1, 1]); assert.match([...boxes][0]!, /^0 0 332 78 1 1 22 76,/); assert.equal(win.document.getElementById('neck'), null); go(win, 'scale'); assert.equal(win.document.getElementById('neck').getAttribute('viewBox'), '0 0 332 78', 'the neck has the room of the keyboard');
});
test('1323a: no tab says how a shared thing looks: only the skeleton does', () => {
  const styles = [...PAGE.matchAll(/<template id="tab-(\w+)">\n<style>([\s\S]*?)<\/style>/g)]; assert.equal(styles.length, 4);
  for (const [, id, css] of styles) for (const m of css!.replace(/@media [^{]+\{/g, '').matchAll(/([^{}]+)\{[^{}]*\}/g)) assert.ok(!SHARED_SELECTORS.includes(m[1]!.trim()), `${id}: ${m[1]!.trim()}`);
  assert.deepEqual(ownStyle(['  .row { a: b; } .chord { c: d; }', '  @media (prefers-color-scheme: dark) { button { x: y; } .chord { e: f; } }', '  .switch button[aria-pressed="true"], #slots button[aria-pressed="true"] { g: h; }']), ['  .chord { c: d; }', '  @media (prefers-color-scheme: dark) {\n  .chord { e: f; }\n  }', '  #slots button[aria-pressed="true"] { g: h; }']);
});
test('1323a: the generator lays any page out in these rows, and takes each piece whole', () => {
  const body = '<div class="wrap">\n<svg id="staff" role="img"></svg>\n<div class="row"><button id="next" type="button">Go</button><button id="play">Play</button><span id="hint"></span></div>\n<svg id="strip"></svg>\n<span class="field"><label for="tonic">Note</label><select id="tonic"></select></span>\n</div>';
  assert.equal(piece(body, 'tonic'), '<span class="field"><label for="tonic">Note</label><select id="tonic"></select></span>'); assert.equal(piece(body, 'neck'), '');
  assert.deepEqual([...skeleton(body).matchAll(/ id="(\w+)"/g)].map((m) => m[1]), ['top', 'tonic', 'text', 'inst', 'strip', 'plays', 'next', 'play', 'hint', 'staff']);
});
