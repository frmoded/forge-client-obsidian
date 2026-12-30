// 2026-12-29-1322b (goal e, the rest of stage e4): a clef that changes at a bar, the page view and the zoom: rows 12 and 45 of the checklist (forge-moda-bootstrap projects/e0-musescore-checklist-2026-12-24.md). Real Chrome: scripts/dev/measure-score-page-1322b.mjs.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import vm from 'node:vm';

import { buildScoreEdit, SCORE_EDIT_FILE } from '../scripts/dev/make-score-edit.mjs';
import { buildScoreShow, SCORE_SHOW_FILE } from '../scripts/dev/make-score-show.mjs';
import { readScore, scoreJson } from './score-clipboard-core.ts';
import { openPage } from './test-support/staff-names-1251.ts';

const BUNDLE = path.resolve(import.meta.dirname, '../assets/vaults/music-theory'), html = fs.readFileSync(path.join(BUNDLE, SCORE_EDIT_FILE), 'utf8'), show = fs.readFileSync(path.join(BUNDLE, SCORE_SHOW_FILE), 'utf8');
const M: any = (() => { const mod: any = { exports: {} }; vm.runInNewContext(/<script>([\s\S]*?)<\/script>/.exec(html)![1]!, { module: mod, Math, Array, JSON, Object, String }); return mod.exports; })(), plain = (v: unknown): any => JSON.parse(JSON.stringify(v));
const NAMES: Record<string, string> = { Up: 'ArrowUp', Down: 'ArrowDown', Left: 'ArrowLeft', Right: 'ArrowRight', Esc: 'Escape', Space: ' ' };
const event = (word: string): any => { const cmd = word.includes('cmd+'), shift = word.includes('shift+'), alt = word.includes('alt+'), k = word.replace(/^(cmd\+|shift\+|alt\+)+(?=.)/, ''); return { key: NAMES[k] ?? (/^[A-Z]$/.test(k) && !shift ? k.toLowerCase() : k), cmd, shift, alt }; };
const step = (s: any, w: string): any => { const m = /^(key|time|clef|start)=(.+)$/.exec(w); return !m ? M.edKey(s, event(w)) : m[1] === 'start' ? M.edClef(s, m[2]) : M.edSet(s, m[1], m[2]!.replace('_', ' ')); };
const steps = (s: any, keys: string): any => keys.split(' ').reduce((q, w) => step(q, w).state, s), run = (keys: string, start: any = {}): any => steps(M.edStart(start), keys);
const changes = (s: any): any => plain(M.edData(s).changes ?? []), quarters = (n: number, p = 'C5'): any[] => Array.from({ length: n }, () => ({ pitch: p, length: '1/4' }));
const score = (o: any): any => ({ kind: 'score', key: 'C major', tempo_bpm: 100, time: { n: 4, d: 4 }, notes: quarters(12), ...o });
const THREE = 'N 5 C C C C C C C C C C C C Esc cmd+Home', LOW = 'alt+Down N 7 C D E Esc cmd+Home cmd+Right';

test('1322b, the reader: a clef that changes at a bar, on one staff or on each; what cannot be read is said in one sentence', () => {
  const r = M.srRead(score({ clef: ['treble', 'bass'], notes: [...quarters(12), { pitch: 'C3', length: '3/1', staff: 2 }], changes: [{ bar: 2, clef: [null, 'treble'] }, { bar: 3, clef: 'bass', key: 'D major' }] }));
  assert.deepEqual([0, 1, 2].map((k) => [M.srClef(r, 0, k), M.srClef(r, 1, k)]), [['treble', 'bass'], ['treble', 'treble'], ['bass', 'treble']]);
  assert.match(M.srWords(r), /Bar 3, bass clef, D major: /); assert.match(M.srWords(r), /Bass staff: Bar 1: .* Bar 2, treble clef: /);
  assert.equal(M.srRead(score({ changes: [{ bar: 2, clef: 'violin' }] })).error, 'There is no clef "violin" here. There are: treble, bass, alto, tenor.'); assert.equal(M.srRead(score({ changes: [{ bar: 2 }] })).error, 'Change 1 must say a key, a time or a clef.');
  assert.equal(M.srRead(score({ changes: [{ bar: 2, clef: [null, 'bass'] }] })).error, 'Change 1 has a clef for staff 2, but the score has 1.');
});
test('1322b: the clef at the chosen bar; the same clef again is said; the one before it takes the change away; bar 1 is the staff\'s own; one step to undo', () => {
  const s = run(`${THREE} cmd+Right clef=bass`); assert.deepEqual(changes(s), [{ bar: 2, clef: 'bass' }]); assert.deepEqual(plain(M.edData(s).notes), plain(M.edData(run(THREE)).notes), 'the notes stay what they are');
  assert.equal(step(s, 'clef=bass').say, 'Bar 2 has that clef already.'); assert.equal(step(run(THREE), 'clef=bass').say, 'From bar 1 on: bass clef.'); assert.deepEqual(changes(steps(s, 'clef=treble')), []); assert.deepEqual(changes(steps(s, 'cmd+Right clef=treble')), [{ bar: 2, clef: 'bass' }, { bar: 3, clef: 'treble' }]);
  assert.deepEqual(changes(steps(s, 'cmd+Z')), []); assert.deepEqual(changes(steps(s, 'cmd+Z cmd+shift+Z')), [{ bar: 2, clef: 'bass' }]); assert.deepEqual(plain(run(`${THREE} clef=alto`).clefs), ['alto']);
  assert.deepEqual(changes(steps(s, 'start=bass')), [], 'the whole staff has that clef now: nothing changes at bar 2');
});
test('1322b: each staff of a grand staff changes its own clef; without the lower staff its changes are gone; the drums keep theirs', () => {
  const s = run(`I ${THREE} cmd+Right clef=alto ${LOW} clef=treble`); assert.deepEqual(changes(s), [{ bar: 2, clef: ['alto', 'treble'] }]); assert.deepEqual(changes(steps(s, 'cmd+Home Backspace Right Backspace Right Backspace alt+Up I')), [{ bar: 2, clef: 'alto' }]); assert.equal(step(steps(s, 'alt+Down'), 'clef=bass').say, 'The drum staff keeps its own clef.');
  assert.deepEqual(changes(steps(s, 'clef=bass')), [{ bar: 2, clef: ['alto', null] }]);
});
test('1322b: key, time and clef at one bar are one change; another time before it takes the clef along to the next bar line', () => {
  const s = run(`${THREE} cmd+Right cmd+Right clef=bass key=D_major`); assert.deepEqual(changes(s), [{ bar: 3, key: 'D major', clef: 'bass' }]); assert.deepEqual(changes(steps(s, 'cmd+Home time=2/4')), [{ bar: 5, key: 'D major', clef: 'bass' }]);
  assert.deepEqual(plain(run(`${THREE} cmd+Right clef=bass cmd+Right clef=alto cmd+Home time=12/8`).changes).map((c: any) => ({ bar: c.bar, clef: c.clef[0] })), [{ bar: 2, clef: 'bass' }, { bar: 3, clef: 'alto' }]);
});
test('1322b: a note written after the change is the one nearest to the middle of the new clef', () => {
  const first = (clef: string): string => { const s = run(`N 7 0 Esc Right clef=${clef} N 5 C`), n = plain(M.edData(s).notes); return n[n.length - 1].pitch ?? n.map((x: any) => x.pitch).find(Boolean); };
  assert.equal(first('treble'), 'C5'); assert.equal(first('bass'), 'C3'); assert.equal(first('alto'), 'C4');
});
test('1322b: what is kept comes back with its clefs; the clipboard\'s strict reader, the MusicXML and the locked line have them', () => {
  for (const keys of [`${THREE} cmd+Right clef=bass`, `I ${THREE} cmd+Right clef=alto ${LOW} clef=treble`, `${THREE} cmd+Right clef=bass I`]) {
    const s = run(keys), back = M.edBack(M.edStart({}), plain(M.edKeep(s))); assert.ok(back, keys); assert.deepEqual(plain(M.edData(back)), plain(M.edData(s)));
    const strict = readScore(M.edText(s)); assert.ok(strict.ok, JSON.stringify(strict)); assert.deepEqual(JSON.parse(scoreJson(strict.score)), plain(M.edData(s)));
  }
  const xml = M.sfXml(M.edData(run(`I ${THREE} cmd+Right clef=alto ${LOW} clef=treble alt+Down N 4 K`))) as string, bars = xml.split('<measure ').slice(1), clefs = (b: string): string[] => [...b.matchAll(/<clef( number="\d")?><sign>(\w+)<\/sign>(?:<line>(\d)<\/line>)?/g)].map((m) => `${m[1] ?? ''} ${m[2]}${m[3] ?? ''}`.trim());
  assert.deepEqual(bars.map(clefs), [['number="1" G2', 'number="2" F4'], ['number="1" C3', 'number="2" G2'], [], ['percussion'], [], []]); assert.doesNotMatch(xml, /<attributes><\/attributes>/); assert.equal(xml.match(/<staves>/g)!.length, 1);
  const bad = (c: unknown): string => { const r = readScore(JSON.stringify(score({ changes: [{ bar: 2, clef: c }] }))); return r.ok ? 'read' : r.message; }; assert.equal(bad('bass'), 'read'); for (const c of ['violin', [], [null], 3]) assert.match(bad(c), /^Change 1: the clef must be treble, bass, alto or tenor/);
});
const TUNE12 = 'C5:1/4,D5,E5,F5,G5,A5,B5,C5,C5,D5,E5,F5', clefsOf = (d: any): any[] => [...d.querySelectorAll('#staff .clef')];
const xy = (e: any): number[] => /translate\(([-\d.]+) ([-\d.]+)\)/.exec(e.getAttribute('transform'))!.slice(1).map(Number), heads = (d: any): any[] => [...d.querySelectorAll('#staff .head')];
test('1322b, the drawing: the small clef stands before the bar line, after the last note; the notes after it stand twelve places higher, the ones before it where they were', () => {
  const at = (hash: string): any => openPage(show, `#locked&notes=${TUNE12}${hash}`).document, a = at(''), b = at('&changes=2:bass'), pos = (d: any): number[] => heads(d).map((h) => +h.getAttribute('data-pos'));
  assert.deepEqual(pos(b).slice(0, 4), pos(a).slice(0, 4)); assert.deepEqual(pos(b).slice(4), pos(a).slice(4).map((p) => p + 12)); const small = clefsOf(b).filter((e) => e.getAttribute('class') === 'clef small'); assert.equal(small.length, 1); assert.equal(clefsOf(a).filter((e) => /small/.test(e.getAttribute('class'))).length, 0); assert.match(small[0].getAttribute('transform'), /scale\(0\.66\)$/);
  const lines = [...b.querySelectorAll('#staff .barline')].map((l: any) => +l.getAttribute('x1')), [x] = xy(small[0]); const next = Math.min(...lines.filter((l) => l > x!)), sys = small[0].parentNode, before = Math.max(...[...sys.querySelectorAll('.entry')].filter((e: any) => +e.getAttribute('data-index') < 4).map((e: any) => +e.querySelector('.stem').getAttribute('x1'))); assert.ok(before < x! && x! < next, `${before} < ${x} < ${next}`);
});
test('1322b, the drawing: where a line of music ends before the change, the clef stands at its end and the next line begins with it; a grand staff changes one staff alone', () => {
  const d = openPage(show, '#locked&notes=C5:1/16,D5,E5,F5,G5,A5,B5,C5,C5,D5,E5,F5,G5,A5,B5,C5,C5:1/16,D5,E5,F5,G5,A5,B5,C5,C5,D5,E5,F5,G5,A5,B5,C5&changes=2:bass').document, systems = [...d.querySelectorAll('#staff .system')] as any[], kinds = systems.map((s) => [...s.querySelectorAll('.clef')].map((c: any) => (/small/.test(c.getAttribute('class')) ? 'small' : 'whole')));
  assert.equal(systems.length, 2); assert.deepEqual(kinds, [['whole', 'small'], ['whole']]);
  const g = openPage(show, '#locked&notes=C5:1/1,D5,E5&notes2=C3:1/1,D3,E3&changes=2:/treble,3:alto/bass').document, small = (q: string): number => g.querySelectorAll(`${q} .clef.small`).length; assert.equal(small('#staff .lower'), 2); assert.equal(small('#staff'), 3);
});
/** The editor in a page of its own, or (framed) inside a host that answers what it keeps. */
const page = (framed = false): any => {
  const parent = { postMessage: (): void => {} }, hosted = html.replaceAll('window.parent', 'window.__parent').replace('window.addEventListener("message", ', 'window.__on("message", ').replace('"use strict";', '"use strict"; window.__parent = window.__host; window.__on = function (t, f) { window.__receive = f; };');
  const w = framed ? openPage(hosted, '', { __host: parent }) : openPage(html), d = w.document, sheet = d.getElementById('sheet');
  return { w, press: (keys: string): void => { for (const k of keys.split(' ')) { const e = event(k); sheet.dispatchEvent(new w.KeyboardEvent('keydown', { key: e.key, metaKey: e.cmd, shiftKey: e.shift, altKey: e.alt, bubbles: true, cancelable: true })); } assert.deepEqual(w.__errors, []); },
    pick: (what: string, v: string): void => { const c = d.querySelector(`[data-set=${what}]`); c.value = v; c.dispatchEvent(new w.Event('change', { bubbles: true })); }, data: (): any => { d.getElementById('copy').click(); return JSON.parse(d.getElementById('text').value); },
    answer: (state: any): void => { w.__receive({ data: { type: 'widget-state', key: 'score', state, files: true }, source: parent }); } };
};
test('1322b, the page: the clef menus of the palettes and the properties show the clef of the chosen bar and change it from there on', () => {
  const { w, press, pick, data } = page(); press('F9 F8'); press(THREE); press('cmd+Right'); const d = w.document, menus = (): string[] => [...d.querySelectorAll('[data-set="clef"]')].map((s: any) => s.value); assert.deepEqual(menus(), ['treble', 'treble']);
  pick('clef', 'bass'); assert.deepEqual(data().changes, [{ bar: 2, clef: 'bass' }]); assert.deepEqual(menus(), ['bass', 'bass']); press('cmd+Home'); assert.deepEqual(menus(), ['treble', 'treble']); assert.match(d.getElementById('who').textContent, /Key, time and clef: from bar 1 on\.$/); press('alt+Down'); assert.ok([...d.querySelectorAll('[data-set="clef"]')].every((s: any) => s.disabled));
});
const lines = (d: any): string => [...d.querySelectorAll('#staff .system')].map((s: any) => s.querySelectorAll('.barline').length).join(' '), viewBox = (d: any): string => d.getElementById('staff').getAttribute('viewBox');
test('1322b, the page: Cmd+Plus, Cmd+Minus and Cmd+0 change the width of the paper and nothing on it; the score, the cursor and the undo steps stay; its ends are said', () => {
  const { w, press, data } = page(); press('N 5 C D E F G A B C D E F G'); const d = w.document, before = [d.getElementById('staff').innerHTML, viewBox(d), JSON.stringify(data())], paper = d.getElementById('paper'); assert.ok(d.getElementById('cursor'));
  const same = (): void => assert.deepEqual([d.getElementById('staff').innerHTML, viewBox(d), JSON.stringify(data())], before); press('cmd+='); assert.equal(paper.style.width, '125%'); same(); press('cmd++'); assert.equal(paper.style.width, '150%'); assert.equal(d.getElementById('zoom').textContent, '150%'); same(); press('cmd+-'); assert.equal(paper.style.width, '125%'); press('cmd+0'); assert.equal(paper.style.width, ''); same();
  for (let i = 0; i < 9; i++) press('cmd+='); assert.equal(paper.style.width, '400%'); assert.equal(d.getElementById('msg').textContent, 'This is the largest zoom.'); assert.ok(d.querySelector('[data-zoom="1"]').disabled); for (let i = 0; i < 12; i++) press('cmd+-'); assert.equal(paper.style.width, '50%'); assert.equal(d.getElementById('msg').textContent, 'This is the smallest zoom.'); same();
  d.getElementById('zoom').click(); assert.equal(paper.style.width, ''); d.querySelector('[data-zoom="1"]').click(); assert.equal(paper.style.width, '125%'); press('cmd+Z'); assert.equal(paper.style.width, '125%', 'undo is for the score');
});
test('1322b, the page: the page view has the lines of a page 100 spaces wide, the same at every zoom; back again it is the drawing of before', () => {
  const { w, press } = page(); press(`N 5${' C D E F'.repeat(8)} Esc Esc`); const d = w.document, button = d.getElementById('page'), first = [lines(d), viewBox(d)]; assert.equal(button.getAttribute('aria-pressed'), 'false'); button.click(); assert.equal(button.getAttribute('aria-pressed'), 'true'); assert.match(viewBox(d), /^0 0 720 /); const paged = lines(d); assert.ok(paged.split(' ').length < first[0]!.split(' ').length, `${paged} against ${first[0]}`);
  press('cmd+= cmd+= cmd+='); assert.equal(lines(d), paged); assert.match(viewBox(d), /^0 0 720 /); button.click(); press('cmd+0'); assert.deepEqual([lines(d), viewBox(d)], first);
});
test('1322b, the page: the view is kept with the score by the plugin, and an unknown one is the usual', () => {
  const kept = plain(M.edKeep(run(THREE))), back = (view: any): any => { const p = page(true); p.answer({ ...kept, view }); return p.w.document; }; const d = back({ page: true, zoom: 150 }); assert.equal(d.getElementById('zoom').textContent, '150%'); assert.equal(d.getElementById('page').getAttribute('aria-pressed'), 'true'); assert.equal(back({ page: 1, zoom: 'x' }).getElementById('zoom').textContent, '100%'); assert.equal(back(undefined).getElementById('zoom').textContent, '100%');
});
test('1322b: 1,000 random walks with clefs at bars: always read, by the page and by the strict reader; undo to the start is empty', () => {
  let seed = 1322; const rnd = (n: number): number => { seed = (seed * 1103515245 + 12345) % 2147483648; return Math.floor((seed / 2147483648) * n); }, words = ['N', 'Esc', '5', '4', '7', 'C', 'G', 'E', '0', 'I', 'Left', 'Right', 'cmd+Left', 'cmd+Right', 'cmd+Home', 'alt+Up', 'alt+Down', 'cmd+Z', 'Backspace', 'clef=bass', 'clef=treble', 'clef=alto', 'clef=tenor', 'start=bass', 'start=treble', 'time=3/4', 'time=2/4', 'time=4/4', 'key=D_major', 'key=C_major'];
  let turned = 0; for (let k = 0; k < 1000; k++) { let s = k % 2 ? run(THREE) : M.edStart({}); for (let i = 0; i < 40; i++) s = step(s, words[rnd(words.length)]!)?.state ?? s; if (M.edEmpty(s)) continue; const data = plain(M.edData(s)), read = M.srRead(data); assert.equal(read.error, undefined, JSON.stringify(data)); assert.equal(M.edShown(s).score.error, undefined); if (data.changes?.some((c: any) => c.clef)) turned++; const r = readScore(M.edText(s)); assert.ok(r.ok, `${JSON.stringify(r)} ${JSON.stringify(data)}`); while (s.past.length) s = step(s, 'cmd+Z').state; assert.ok(M.edEmpty(s)); assert.deepEqual([plain(s.changes), plain(s.clefs)], [[], ['treble']]); }
  assert.ok(turned > 100, String(turned));
});
test('1322b: the pages are what the scripts make', () => { assert.equal(html, buildScoreEdit(BUNDLE)); assert.equal(show, buildScoreShow(BUNDLE)); });
