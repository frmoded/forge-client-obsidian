// 2026-12-24-1276 (goal c, stage c2): the Tune Shifter draws its staff with the score block (scripts/dev/templates/score-view.js), and draws in every state what it drew before. The page before: the registry (undoThrough 1276). The real pixels: scripts/dev/measure-tune-shifter-1276.mjs.
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { Window } from 'happy-dom';
import { scoreViewTemplate, withScoreView } from '../scripts/dev/gadget-template-core.mjs';
import { undoThrough, undoTo } from './test-support/page-undo-registry.ts';

const PAGE = 'music_instruments/resources/html/tune_shifter.html', BUNDLE = path.resolve(import.meta.dirname, '../assets/vaults/music-theory'), raw = fs.readFileSync(path.join(BUNDLE, PAGE), 'utf8'), now = undoTo(raw, '1276'), was = undoThrough(raw, '1276');
const round = (v: number): number => Math.round(v * 1e6) / 1e6;
function open(html: string, hash = ''): any {
  const win: any = new Window({ url: `http://localhost/${hash}` }), errors: string[] = [], m = /<script>([\s\S]*?)<\/script>/.exec(html)!; win.console.error = (...a: unknown[]) => { errors.push(a.join(' ')); };
  win.document.write(html.replace(m[0], '')); win.eval(m[1]);
  const doc = win.document, key = (k: number) => doc.querySelector(`.key[data-midi="${k}"]`);
  return { win, doc, errors, go: (tune: string, k: number): boolean => { doc.getElementById(`tune-${tune}`).click(); if (key(k).getAttribute('aria-disabled')) return false; key(k).dispatchEvent(new win.MouseEvent('click', { bubbles: true })); return true; } };
}
/** Everything the staff shows, in order, each at its place (to a millionth). */
function drawn(doc: any): string[] {
  const out: string[] = [], walk = (n: any): void => { for (const c of n.children) {
    const t = c.tagName.toLowerCase(), g = (a: string): any => c.getAttribute(a), y = (a: string): number => round(+g(a));
    if (t === 'g' && !g('class')) { assert.equal(g('transform'), null); walk(c); continue; }
    const turn = (g('transform') ?? '').replace(/rotate\(-20 ([\d.]+) ([\d.-]+)\)/, (_: string, a: string, b: string) => `rotate(-20 ${round(+a)} ${round(+b)})`).replace(/translate\(5 ([\d.]+)\)/, (_: string, b: string) => `translate(5 ${round(+b)})`), cls = (g('class') ?? '').replace('clef', '');          // the clef had a class with no rule
    out.push(JSON.stringify(t === 'line' ? [t, cls, round(+g('x1')), y('y1'), round(+g('x2')), y('y2'), g('style')] : t === 'ellipse' ? [t, cls, round(+g('cx')), y('cy'), +g('rx'), +g('ry'), turn, g('style')] : t === 'text' ? [t, cls, round(+g('x')), y('y'), c.textContent, g('text-anchor'), g('style')] : [t, cls, turn, g('d'), g('fill'), g('stroke')]));
  } }; walk(doc.getElementById('staff')); return out;
}
const words = (doc: any): string => { const s = doc.getElementById('staff'), by = s.getAttribute('aria-labelledby'); return by ? doc.getElementById(by).textContent : s.getAttribute('aria-label'); };
const around = (doc: any): string => JSON.stringify([[...doc.querySelectorAll('.key')].map((k: any) => k.outerHTML), doc.getElementById('start').textContent, ...[...doc.querySelectorAll('svg')].slice(0, 2).map((s: any) => s.getAttribute('viewBox')), [...doc.querySelectorAll('button')].map((b: any) => b.outerHTML)]);
/** Walks every tune and every key; the first difference, or null; and what was seen. */
function compare(a: string, b: string): { diff: string | null; states: number; things: number; signs: Record<string, number> } {
  const p = open(a), q = open(b), r = { diff: null as string | null, states: 0, things: 0, signs: {} as Record<string, number> };
  for (const tune of ['grace', 'bwv1007']) for (let k = 48; k <= 79; k++) {
    const x = p.go(tune, k), y = q.go(tune, k); if (x !== y) r.diff ??= `${tune} ${k}: reached in one only`; if (!x || !y) continue; r.states++;
    const f = drawn(p.doc), g = drawn(q.doc), i = f.findIndex((l, j) => l !== g[j]); r.things += f.length; for (const l of f) if (l.startsWith('["text","acc"')) { const s = JSON.parse(l)[4]; r.signs[s] = (r.signs[s] ?? 0) + 1; }
    if (i >= 0 || f.length !== g.length) r.diff ??= `${tune} ${k}: ${f[i]} / ${g[i]}`; if (words(p.doc) !== words(q.doc)) r.diff ??= `${tune} ${k}: the name`; if (around(p.doc) !== around(q.doc)) r.diff ??= `${tune} ${k}: the keyboard, the label or a button`;
  }
  if (p.errors.length + q.errors.length) r.diff ??= [...p.errors, ...q.errors].join(); return r;
}

test('1276.1 the page carries the score block, letter for letter, once, and no drawer of its own; the generator keeps it so', () => {
  assert.equal(raw.split(scoreViewTemplate()).length, 2); assert.equal(withScoreView(raw), raw);   // 2026-12-24-1286 (deliberate): asked of the page as it is; the block moves with a later step
  const own = raw.replace(scoreViewTemplate(), ''); assert.doesNotMatch(own, /M376 415|function (drawStaff|el|head|sign|line|base)\(|"staffline"|"ellipse"/); assert.doesNotMatch(raw.split('<script>')[0], /id="strip"/);
});

test('1276.2 in all 35 states (two tunes, every start that fits) the same drawing: 4,637 things at the same places, sharps, flats and the natural; the same name, keyboard, label and buttons', () => {
  assert.deepEqual(compare(was, now), { diff: null, states: 35, things: 4637, signs: { '♯': 120, '♭': 86, '♮': 1 } });
});

test('1276.3 CONTROL: a head 0.1 wider, a second system one unit lower, a missing natural and a keyboard key 1 wider are each seen', () => {
  for (const [from, to] of [['ST.headRx = SC.headRx;', 'ST.headRx = SC.headRx + 0.1;'], ['(SC.sysH + SC.systemGap) / SC.half', '(SC.sysH + SC.systemGap + 1) / SC.half'], ['.textContent = "♮"', '.textContent = "♯"'], ['var KEY = { w: 29,', 'var KEY = { w: 30,']]) { assert.equal(now.split(from).length, 2, from); assert.notEqual(compare(was, now.replace(from, to)).diff, null, from); }
});

test('1276.4 the staff\'s name is a hidden text, as on the other staff pages: no aria-label on the staff or anything on it, one name element however often it is drawn', () => {
  const p = open(now); p.go('bwv1007', 56); p.go('grace', 61); const s = p.doc.getElementById('staff');
  assert.equal(s.getAttribute('aria-label'), null); assert.equal(s.querySelectorAll('[aria-label], title').length, 0); assert.equal(p.doc.querySelectorAll('#staff-name').length, 1); assert.equal(p.doc.getElementById('staff-name').className, 'sr'); assert.match(now, /^ {2}\.sr \{ position: absolute; width: 1px;/m);
  assert.match(words(p.doc), /^Treble staff in 3\/4 with bar lines, C sharp 4, F sharp 4, A sharp 4, /);
});

test('1276.5 #look=playground: outlines for every head and every sign, the natural too, as many and at the same height as in today\'s look; no page error', () => {
  const p = open(now, '#look=playground'), t = open(now); let naturals = 0, n = 0;
  for (const tune of ['grace', 'bwv1007']) for (let k = 48; k <= 79; k++) { if (!p.go(tune, k)) continue; t.go(tune, k);
    assert.equal(p.doc.querySelectorAll('#staff ellipse, #staff text.acc').length, 0); const at = (d: any): string => JSON.stringify([...d.querySelectorAll('#staff .head')].map((e: any) => [e.getAttribute('class'), +e.getAttribute('cx'), +e.getAttribute('cy')])); assert.equal(at(p.doc), at(t.doc)); n += p.doc.querySelectorAll('#staff .head').length;
    const signs = [...p.doc.querySelectorAll('#staff .acc')].map((e: any) => e.getAttribute('data-sign')); assert.deepEqual(signs, [...t.doc.querySelectorAll('#staff .acc')].map((e: any) => e.textContent)); naturals += signs.filter((x) => x === '♮').length; assert.doesNotMatch(p.doc.getElementById('staff').outerHTML, /NaN|undefined/); }
  assert.equal(naturals, 1); assert.equal(n, 1280); assert.deepEqual(p.errors, []);
});

test('1276.6 with 1276 taken back the page is the one 0.11.251 shipped, byte for byte; another page comes back as it is', () => {
  assert.equal(crypto.createHash('sha256').update(was).digest('hex').slice(0, 12), '0e943b1a45ed'); const other = fs.readFileSync(path.join(BUNDLE, 'scales/resources/html/scale_player.html'), 'utf8'); assert.equal(undoThrough(other, '1276'), undoTo(other, '1276'));
});
