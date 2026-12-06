// 2026-12-03-1089: the fretted neck takes a tuning: guitar (standard E2 A2 D3 G3 B3 E4), mandolin (G3 D4 A4 E5, four courses) and lute (G2 C3 F3 A3 D4 G4, six courses, the vault widgets' tunings), in every forge-scale mode;
// `mode: triad` stops refusing `guitar` and takes `mandolin` and `lute` too. The guitar views from before the change are pinned byte for byte (test/fixtures/neck-1089/, written at f76546a by src/test-support/neck-views.ts).
// The layout at 328..800 px in real Chrome: scripts/dev/measure-necks-1089.ts.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { Window } from 'happy-dom';

import { INSTRUMENT_TUNINGS, positionsOf, positionsOfMidi } from './guitar-core.ts';
import { mountGuitar, neckHeight } from './guitar-dom.ts';
import { parseScaleExplorerSource } from './scale-explorer-core.ts';
import { mountScaleBlock } from './scale-explorer-dom.ts';
import { GUITAR_SOURCES, renderBlock } from './test-support/neck-views.ts';

const FIX = path.resolve(import.meta.dirname, '../test/fixtures/neck-1089');

// 2026-12-03-1097: the caption moved to the bottom of the widget, in the circle gadgets' style (scale-figcap-dom.ts). The pin stays byte for byte on everything else: the old caption is taken out of the fixture, the new one out of
// today's HTML, and the two captions must say the same words.
const CAPTION_BEFORE = /<div class="forge-scale-caption" aria-live="polite">([^<]*)<\/div>/;
const CAPTION_NOW = /<div class="forge-scale-figcap"><div class="forge-scale-caption forge-scale-figcap-title" aria-live="polite">([^<]*)<\/div><\/div>/;
// 2026-12-06-1117 (a pin updated ON PURPOSE, the decision named: the necks draw their instrument's own position dots, r 5, behind the strings, with data-fret/data-gap): the inlay circles are taken out of both sides and pinned in
// necks-dots-numerals-1117.test.ts instead (their count, frets, gaps, size, order and look, for every mode and instrument); everything else stays byte for byte.
const INLAYS_OUT = /<circle[^>]*class="forge-guitar-inlay"[^>]*><\/circle>|<circle[^>]*class="forge-guitar-inlay"[^>]*\/>/g;
test('the guitar views are byte-identical to before the change (scale, scale with names and tab, chord, free), the caption apart (1097: it moved to the bottom, same words) and the position dots apart (1117)', () => {
  for (const [name, src] of Object.entries(GUITAR_SOURCES)) {
    const now = renderBlock(src), before = fs.readFileSync(path.join(FIX, `${name}.html`), 'utf8');
    const a = CAPTION_NOW.exec(now), b = CAPTION_BEFORE.exec(before);
    assert.ok(a && b, `${name}: one caption each`);
    assert.equal(a![1], b![1], `${name}: the same words`);
    assert.ok((before.match(INLAYS_OUT) ?? []).length === 7 && (now.match(INLAYS_OUT) ?? []).length === 7, `${name}: seven position dots on both sides`);
    assert.equal(now.replace(CAPTION_NOW, '').replace(INLAYS_OUT, ''), before.replace(CAPTION_BEFORE, '').replace(INLAYS_OUT, ''), name);
  }
});

test('the tunings: guitar six strings E2..E4, mandolin four courses G3 D4 A4 E5, lute six courses G2 C3 F3 A3 D4 G4 (low to high)', () => {
  assert.deepEqual(INSTRUMENT_TUNINGS.guitar, [40, 45, 50, 55, 59, 64]);
  assert.deepEqual(INSTRUMENT_TUNINGS.mandolin, [55, 62, 69, 76]);
  assert.deepEqual(INSTRUMENT_TUNINGS.lute, [43, 48, 53, 57, 62, 67]);
});

test('positions on a four-course and a six-course neck: every position is its open course + its fret, numbered 1 = the highest course; the root is marked', () => {
  const m = positionsOf(['C', 'E', 'G'], 15, { tuning: INSTRUMENT_TUNINGS.mandolin });
  assert.deepEqual([...new Set(m.map((p) => p.string))].sort(), [1, 2, 3, 4]);
  for (const p of m) assert.equal(p.midi, INSTRUMENT_TUNINGS.mandolin[4 - p.string] + p.fret);
  assert.ok(m.some((p) => p.string === 4 && p.fret === 5 && p.isRoot), 'C4 is the G course, fret 5');
  assert.ok(m.some((p) => p.string === 1 && p.fret === 0 && p.pc === 4), 'the open E course is E5');
  const lute = positionsOf(['A', 'C', 'E'], 15, { tuning: INSTRUMENT_TUNINGS.lute });
  assert.ok(lute.some((p) => p.string === 3 && p.fret === 0 && p.isRoot), 'the open A3 course (third from the top) is the root');
  assert.ok(lute.every((p) => p.midi === INSTRUMENT_TUNINGS.lute[6 - p.string] + p.fret));
  assert.deepEqual(positionsOfMidi(62, 15, INSTRUMENT_TUNINGS.mandolin), [{ string: 4, fret: 7 }, { string: 3, fret: 0 }]);
  assert.deepEqual(positionsOf(['C'], 15), positionsOf(['C'], 15, { tuning: INSTRUMENT_TUNINGS.guitar }), 'the default is the guitar');
});

function neck(tuning: readonly number[]) {
  const win: any = new Window({ url: 'http://localhost/' });
  const host = win.document.createElement('div');
  const view = mountGuitar(host, { tuning, onClick() {} });
  return { host, view, q: (s: string) => [...host.querySelectorAll(s)] as any[] };
}

test('the neck draws the courses of its tuning: four for the mandolin (G D A E, top line the highest), six for the lute (G C F A D G); the height follows the count', () => {
  const m = neck(INSTRUMENT_TUNINGS.mandolin);
  assert.equal(m.q('line.forge-guitar-string').length, 4);
  assert.deepEqual(m.q('text.forge-guitar-open-label').map((t) => t.textContent), ['G', 'D', 'A', 'E']);
  assert.equal(m.q('svg')[0].getAttribute('height'), String(neckHeight(4)));
  assert.equal(neckHeight(4), 116); assert.equal(neckHeight(6), 164);
  const l = neck(INSTRUMENT_TUNINGS.lute);
  assert.equal(l.q('line.forge-guitar-string').length, 6);
  assert.deepEqual(l.q('text.forge-guitar-open-label').map((t) => t.textContent), ['G', 'C', 'F', 'A', 'D', 'G']);
  m.view.setDots(positionsOf(['D'], 15, { tuning: INSTRUMENT_TUNINGS.mandolin }).map((p) => ({ ...p, label: 'D' })));
  assert.ok(m.q('g.forge-gdot').every((g) => Number(g.getAttribute('data-midi')) % 12 === 2));
  assert.ok(m.q('g.forge-gdot[data-string="3"][data-fret="0"]').length === 1, 'the open D course');
});

test('the parser: show takes mandolin and lute in every mode; mode: triad takes guitar, mandolin and lute (no error box); labels need a neck; the tab stays a guitar line', () => {
  const good = (src: string) => { const r = parseScaleExplorerSource(src); assert.ok(r.ok, `${src}: ${r.ok ? '' : r.message}`); return r.ok ? r.options : null!; };
  assert.equal(good('show: piano, mandolin, lute').show.mandolin, true);
  assert.equal(good('mode: chord\nshow: lute').show.lute, true);
  assert.equal(good('mode: free\nshow: piano, mandolin').show.mandolin, true);
  const t = good('mode: triad\nshow: piano, staff, guitar');
  assert.deepEqual([t.show.piano, t.show.staff, t.show.guitar], [true, true, true]);
  assert.equal(good('mode: triad\nshow: staff, mandolin, lute').show.lute, true);
  assert.equal(good('show: mandolin\nlabels: names').labels, 'names');
  for (const [src, re] of [['show: mandolin\ntab: yes', /tab.*guitar/], ['show: piano\nlabels: names', /labels.*(guitar|neck)/], ['show: piano, banjo', /mandolin.*lute/]] as const) {
    const r = parseScaleExplorerSource(src); assert.equal(r.ok, false, src); if (!r.ok) assert.match(r.message, re, src);
  }
});

function block(source: string) {
  const win: any = new Window({ url: 'http://localhost/' });
  const el = win.document.createElement('div'); win.document.body.appendChild(el);
  const plays: number[][] = [];
  const h = mountScaleBlock(el, source, { sound: { play: (ev: any[]) => { plays.push(ev.map((e) => e.midi)); }, stop() {} }, renderStaff: async () => {} });
  const qa = (s: string) => [...el.querySelectorAll(s)] as any[];
  return { win, el, h, plays, qa, click: (n: any) => n.dispatchEvent(new win.MouseEvent('click', { bubbles: true })) };
}

test('scale mode: three necks in the order guitar, mandolin, lute, each its own tuning and the scale\'s notes everywhere on it', () => {
  const b = block('show: guitar, mandolin, lute');
  const necks = b.qa('.forge-scale-guitar');
  assert.equal(necks.length, 3);
  assert.deepEqual(necks.map((n) => n.getAttribute('data-instrument') ?? 'guitar'), ['guitar', 'mandolin', 'lute'], 'the guitar host carries no attribute: its views stay byte-identical');
  assert.deepEqual(necks.map((n) => n.querySelectorAll('line.forge-guitar-string').length), [6, 4, 6]);
  const pcs = (n: any) => new Set([...n.querySelectorAll('g.forge-gdot')].map((g: any) => Number(g.getAttribute('data-midi')) % 12));
  for (const n of necks) assert.deepEqual([...pcs(n)].sort((a, c) => a - c), [0, 2, 4, 5, 7, 9, 11]);
  assert.deepEqual(necks.map((n) => n.querySelector('.forge-scale-neck-name')?.textContent), ['Guitar', 'Mandolin', 'Lute'], 'each neck is named when a mandolin or a lute is shown');
  assert.equal(block('show: piano, guitar').el.querySelectorAll('.forge-scale-neck-name').length, 0, 'a guitar alone carries no name (as before)');
  assert.equal(b.qa('.forge-scale-mandolin g.forge-gdot').length, positionsOf(['C', 'D', 'E', 'F', 'G', 'A', 'B'], 15, { tuning: INSTRUMENT_TUNINGS.mandolin }).length);
});

test('triad mode: the neck shows the picked triad\'s three notes, the root marked, and follows a new pick (chip vi: A C E)', () => {
  const b = block('mode: triad\nshow: piano, staff, guitar, mandolin');
  assert.equal(b.el.querySelector('.forge-scale-error'), null, 'no error box');
  const g = b.el.querySelector('.forge-scale-guitar:not([data-instrument])');
  const pcs = () => [...new Set([...g.querySelectorAll('g.forge-gdot')].map((d: any) => Number(d.getAttribute('data-midi')) % 12))].sort((a, c) => a - c);
  assert.deepEqual(pcs(), [0, 4, 7]);
  assert.ok([...g.querySelectorAll('g.forge-gdot.is-root')].every((d: any) => Number(d.getAttribute('data-midi')) % 12 === 0));
  b.click(b.el.querySelector('.forge-triad-chip[data-degree="6"]'));
  assert.deepEqual(pcs(), [0, 4, 9]);
  assert.ok([...g.querySelectorAll('g.forge-gdot.is-root')].every((d: any) => Number(d.getAttribute('data-midi')) % 12 === 9));
  assert.equal(b.el.querySelectorAll('.forge-scale-guitar[data-instrument="mandolin"] line.forge-guitar-string').length, 4);
  assert.equal(b.plays.length, 0, 'nothing sounds on a pick');
});
