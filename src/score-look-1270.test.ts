// 2026-12-24-1270 (goal d, step 2): the score block has a second look, "playground" (Verovio's outlines, line weights, sign steps). A page draws today's look unless its address says #look=playground. How close it is to Verovio: scripts/dev/measure-playground-look-1270.mjs (staff spaces, real Chrome).
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { undoThrough, undoTo } from './test-support/page-undo-registry.ts';
import { nameOf, openPage } from './test-support/staff-names-1251.ts';
import { svgWalk } from './test-support/svg-walk-1269.ts';
import { pagePath, retiredIn } from '../scripts/dev/retired-pages.mjs';
const BUNDLE = path.resolve(import.meta.dirname, '../assets/vaults/music-theory');
const walk = (d: string): string[] => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]);
const PAGES = [...walk(BUNDLE), ...retiredIn(BUNDLE)].filter((f) => f.endsWith('.html') && undoTo(fs.readFileSync(pagePath(f), 'utf8'), '1270').includes('// ==== scale view BEGIN')).map((f) => path.relative(BUNDLE, f)).filter((f) => f !== 'chord/resources/html/chord_explorer.html' && !/\/(score_edit|scale_build|scale_build_one|scale_build_chosen|triad_page)\.html$/.test(f)).sort();   // 2026-12-25-1300 (deliberate): and the score editor, a page born after this step (score-edit-1300.test.ts); 2026-12-28-1311 (deliberate): and the merged triad page (triad-page-1311.test.ts); 2026-12-28-1310 (deliberate): and the two merged scale-building pages (scale-build-merged-1310.test.ts).   // 2026-12-24-1278 (deliberate): and the chord explorer, built with the block after this step.   // 2026-12-24-1276 (deliberate): asked of the page as this step left it; the Tune Shifter got the block later
const raw = (f: string): string => fs.readFileSync(pagePath(path.join(BUNDLE, f)), 'utf8'), now = (f: string): string => undoTo(raw(f), '1270'), was = (f: string): string => undoThrough(raw(f), '1270');
const SHOW = 'scales/resources/html/score_show.html', PLAYER = 'scales/resources/html/scale_player.html', BOARD = 'circle_of_fifths/resources/html/circle_to_score.html', KEYS = 'circle_of_fifths/resources/html/circle_exercise_key_to_signature.html';
const LOOK = '#look=playground';

test('1270.1 no word in the address, or an unknown one: the 20 pages draw today\'s look, letter for letter as with 1270 taken back (40 presses)', () => {
  assert.equal(PAGES.length, 20);
  for (const f of PAGES) { const b = svgWalk(was(f), 40).steps; for (const hash of f === PLAYER ? ['', '#look=today', '#look=other', '#look='] : ['']) { const a = svgWalk(now(f), 40, hash); assert.deepEqual(a.errors, [], f); a.steps.forEach((s, i) => assert.ok(s === b[i], `${f} ${hash}: the drawing after press ${i} moved`)); assert.equal(a.steps.length, b.length); } }
});

test('1270.2 #look=playground: the same walk on the 20 pages throws nothing that today\'s look does not, draws no ellipse head and no letter for a sign, and every head and sign has the same classes and the same data as in today\'s look, in the same order', () => {
  const facts = (html: string, hash: string): { list: string[][]; ell: number; txt: number; err: unknown[] } => {
    const win = openPage(html, hash), doc = win.document, list: string[][] = []; let ell = 0, txt = 0, seed = 5; const next = (n: number): number => { seed = (seed * 48271) % 2147483647; return seed % n; };
    for (let i = 0; i <= 25; i++) {
      const heads = [...doc.querySelectorAll('.head')].filter((e: any) => !e.closest('.drumline')); ell += heads.filter((e: any) => e.tagName === 'ellipse').length; txt += doc.querySelectorAll('text.acc').length;
      list.push([...heads, ...doc.querySelectorAll('.acc')].map((e: any) => [e.getAttribute('class'), e.getAttribute('data-index'), e.getAttribute('data-slot'), e.classList.contains('acc') ? e.getAttribute('data-sign') ?? e.textContent : `${e.getAttribute('cx')} ${e.getAttribute('cy')}`].join('|')));
      const can = [...doc.querySelectorAll('button, #staff [role="button"], #wheel [role="button"], #cs-wheel [role="button"], select')].filter((e: any) => !e.disabled && !/play|stop|hear/i.test(`${e.id} ${e.textContent.slice(0, 12)}`)); if (!can.length) break;
      const e: any = can[next(can.length)]; if (e.tagName === 'SELECT') { e.selectedIndex = next(e.options.length); e.dispatchEvent(new win.Event('change', { bubbles: true })); } else e.dispatchEvent(new win.MouseEvent('click', { bubbles: true, cancelable: true }));
    }
    const err = [...win.__errors]; win.happyDOM?.abort?.(); return { list, ell, txt, err };
  };
  let heads = 0;
  for (const f of PAGES) { const show = f === SHOW ? '#locked&chord=F%23dim&' : '#', p = facts(now(f), `${show}look=playground`), t = facts(now(f), `${show}look=today`); assert.deepEqual(p.err, t.err, f); assert.equal(p.ell, 0, f); assert.equal(p.txt, 0, f); assert.deepEqual(p.list, t.list, f); heads += p.list.flat().length; }
  assert.ok(heads > 1500, `${heads} heads and signs compared`);
});

test('1270.3 the head\'s own colours: the hole takes the head\'s fill, the ring its stroke (cut to the ring), a filled head its fill; the names a screen reader gets do not change', () => {
  const a = openPage(now(SHOW), '#locked&chord=C&look=playground').document, h = a.querySelectorAll('g.head'); assert.equal(h.length, 3); assert.ok(h[0].classList.contains('root'));
  for (const g of h) { const [hole, ring] = g.children; assert.equal(hole.getAttribute('style'), 'fill:inherit;stroke:none'); assert.match(ring.getAttribute('style'), /^fill:none;stroke-width:[\d.]+$/); assert.equal(ring.getAttribute('clip-path'), 'url(#ring-whole)'); assert.equal(a.querySelector('#rings #ring-whole path').getAttribute('d'), ring.getAttribute('d')); }
  assert.equal(a.querySelectorAll('clipPath').length, 1); assert.equal(nameOf(a.getElementById('staff')), nameOf(openPage(now(SHOW), '#locked&chord=C').document.getElementById('staff')));
  const board = (hash: string): any => { const w = openPage(now(BOARD).replace('  mount($("app"), { ask: true });', '  window.__b = mount($("app"), { ask: true });'), hash); w.__b.setBars([4, 2, 1, 1].map((beats, i) => ({ seat: { ring: 'major', sector: i }, beats }))); return w.document; };
  const b = board(LOOK), chords = [...b.querySelectorAll('.meas .chord')], ring = (c: any): string => c.querySelector('.head').lastElementChild.getAttribute('clip-path') ?? 'filled'; assert.deepEqual(chords.map(ring), ['url(#ring-whole)', 'url(#ring-half)', 'filled', 'filled']); assert.equal(chords[2].querySelector('.head.full').children.length, 1); assert.equal(chords[2].querySelector('.head.full path').getAttribute('style'), 'fill:inherit;stroke:none');
  assert.equal(board('').querySelectorAll('.meas .chord ellipse').length, 12); assert.equal(board('').querySelectorAll('[clip-path]').length, 0);
});

test('1270.4 outline(): font units, y up, become the drawing\'s units, y down, for every command the shapes use', () => {
  const src = /function outline\(d, u\) \{.*\}\n/.exec(now(PLAYER))![0], outline = new Function(`${src} return outline;`)() as (d: string, u: number) => string, bare = (s: string): string => s.replace(/([a-zA-Z,])/g, ' $1 ').replace(/\s+/g, ' ').trim();
  assert.equal(bare(outline('M10 20c1 2 3 4 5 6l-2 3h4v-6s1 2 3 4z', 0.5)), 'M 5 -10 c 0.5 -1 1.5 -2 2.5 -3 l -1 -1.5 h 2 v 3 s 0.5 -1 1.5 -2 z');
  const used = new Set([...now(PLAYER).matchAll(/"(M-?\d[^"]*)"/g)].flatMap((m) => [...m[1]!].filter((c) => /[a-zA-Z]/.test(c)))); assert.deepEqual([...used].sort(), ['M', 'c', 'h', 'l', 's', 'v', 'z']);
});

test('1270.5 the pages: with 1270 taken back each is the page of 1269; the page says where the outlines come from', () => {
  for (const f of PAGES) { assert.equal(crypto.createHash('sha256').update(was(f)).digest('hex'), crypto.createHash('sha256').update(undoTo(raw(f), '1269')).digest('hex'), f); assert.match(now(f), /font Leipzig \(SIL Open Font License 1\.1\)/, f); }
  assert.ok(now(KEYS).includes('if (STYLE.shapes) head('));
});
