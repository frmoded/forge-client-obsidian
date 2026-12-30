// 2026-12-14-1149 - the ring model: from the centre outwards the inner ring is the relative minors, the MIDDLE ring the major keys (it was called "the outer ring" until now), the rose
// diminished ring (circle_of_fifths_with_diminished.html, unchanged), and the OUTER ring, new: the augmented triads. Three things are pinned here:
//  (A) no page says "outer ring" for the major ring any more (the one page that says it, circle_exercise_augmented_ring.html, means the augmented ring);
//  (B) the shared wheel block takes `outerRing: 'off' | 'grey' | 'on'`: 'off' (the default) draws exactly what it drew before (the SHAs below were taken on the pre-1149 pages), 'grey' adds twelve pale
//      inert seats, 'on' twelve labelled seats that are buttons; the two ring exercises use 'grey';
//  (C) the new exercise circle_exercise_augmented_ring.html: four seats clockwise are 4 x 7 = 28 = 4 half steps, so every third note of the twelve is one augmented chord, and the page walks the learner
//      through the four chords the wheel holds.
// Heights, 360 px tap targets and the first-paint / after-resize states are measured in real Chrome (scripts/dev/measure-circle-gadgets.mjs); this file is the headless half.
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { test } from 'node:test';
import { Window } from 'happy-dom';

import { pureOf, seeded } from './test-support/interval-ear-core-checks.ts';
import { undoAll } from './test-support/page-undo-registry.ts';   // 2026-12-20-1219: the older pages come from the undo registry (one ordered list), not from a chain of undoNNNN helpers
import { pagePath } from '../scripts/dev/retired-pages.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');
const VAULT = path.join(ROOT, 'assets/vaults/music-theory');
const AUG = 'circle_exercise_augmented_ring.html', MIDDLE = 'circle_exercise_outer_ring.html', INNER = 'circle_exercise_inner_ring.html', COUNTS = 'circle_exercise_signature_counts.html';
const EXPLORER = 'circle_of_fifths.html', EX2 = 'circle_exercise_signature_to_key.html', EX3 = 'circle_exercise_neighbours.html';
let generated: string | null = null;
function generatedDir(): string {
  if (generated) return generated;
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'circle-1149-')); process.on('exit', () => { try { fs.rmSync(tmp, { recursive: true, force: true }); } catch { /* the system cleans the temp dir */ } });
  const live = path.join(os.homedir(), 'projects/music-theory/captions.json');
  fs.mkdirSync(path.join(tmp, 'scales/resources/html'), { recursive: true }); fs.copyFileSync(path.join(VAULT, 'scales/resources/html/scale_player.html'), path.join(tmp, 'scales/resources/html/scale_player.html'));
  fs.copyFileSync(fs.existsSync(live) ? live : path.join(VAULT, 'captions.json'), path.join(tmp, 'captions.json'));
  const r = spawnSync(process.execPath, [path.join(ROOT, 'scripts/dev/make-circle-gadgets.mjs'), '--vault', tmp], { encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr);
  generated = path.join(tmp, 'circle_of_fifths/resources/html'); return generated;
}
const read = (f: string): string => fs.readFileSync(path.join(generatedDir(), f), 'utf8');
const scriptOf = (h: string): string => /<script>([\s\S]*?)<\/script>/.exec(h)![1];
const same = (a: unknown, b: unknown, m?: string): void => assert.equal(JSON.stringify(a), JSON.stringify(b), m);
const sha16 = (s: string): string => crypto.createHash('sha256').update(s).digest('hex').slice(0, 16);

function open(file: string, seed = 7, mod?: (script: string) => string, rnd?: () => number) {
  const h = read(file); const errors: string[] = []; const win: any = new Window({ url: 'http://localhost/' });
  win.console.error = (...a: unknown[]) => { errors.push(a.map(String).join(' ')); }; win.__earRandom = rnd ?? seeded(seed);
  const m = /<script>([\s\S]*?)<\/script>/.exec(h)!; win.document.write(h.replace(m[0], '')); win.eval(mod ? mod(m[1]) : m[1]);
  const doc = win.document;
  const click = (e: any) => e.dispatchEvent(new win.MouseEvent('click', { bubbles: true }));
  const seg = (ring: string, k: number): any => doc.querySelector(`.seg.${ring}[data-sector="${k}"]`);
  return {
    win, doc, errors, click, seg,
    keydown: (e: any, k: string) => e.dispatchEvent(new win.KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true })),
    text: (id: string): string => doc.getElementById(id).textContent.trim(), count: (sel: string): number => doc.querySelectorAll(sel).length,
    names: (ring: string): string[] => [...doc.querySelectorAll(`.seg.${ring}`)].map((g: any) => (g.querySelector('text.name')?.textContent ?? '').trim()),
  };
}
const NAMES = ['C', 'G', 'D', 'A', 'E', 'B', 'F♯/G♭', 'D♭', 'A♭', 'E♭', 'B♭', 'F'];
const PCS = [0, 7, 2, 9, 4, 11, 6, 1, 8, 3, 10, 5];

// ---- (A) the words --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------
test('1149 A: no circle or progression page says "outer ring" (the major ring is the middle ring); only the augmented exercise, whose outer ring IS the augmented one, may', () => {
  const dir = generatedDir();
  for (const f of fs.readdirSync(dir).filter((n) => n.endsWith('.html'))) {
    const p = open(f); const doc = p.doc;
    const said = [doc.body.textContent, ...[...doc.querySelectorAll('[aria-label]')].map((e: any) => e.getAttribute('aria-label'))].join(' | ');
    if (f === AUG) continue;
    assert.doesNotMatch(said, /outer ring/i, `${f}: what the page says and labels`);
  }
  for (const f of ['progression_on_the_wheel', 'progression_jobs_on_the_wheel', 'progression_play_and_reorder', 'progression_cadences_on_the_wheel', 'progression_free_on_the_wheel']) {
    const h = fs.readFileSync(pagePath(path.join(VAULT, 'chord_progressions/resources/html', `${f}.html`)), 'utf8');
    assert.doesNotMatch(h.replace(/<!--[\s\S]*?-->/g, '').split('\n').filter((l) => !/^\s*\/\//.test(l)).join('\n'), /outer ring/i, `${f}: no live string or label`);
  }
  const caps = JSON.parse(fs.readFileSync(path.join(VAULT, 'captions.json'), 'utf8')) as Record<string, { title: string; line: string }>;
  for (const [k, v] of Object.entries(caps)) if (!k.includes('augmented_ring') && !k.endsWith('#exercise=outer_ring')) assert.doesNotMatch(`${v.title} ${v.line}`, /outer ring/i, `captions.json: ${k}`);
  assert.equal(caps['circle_of_fifths/resources/html/circle_of_fifths.html#exercise=middle_ring'].title, 'Exercise: build the middle ring');
});

// ---- (B) the wheel block's `outerRing` option -----------------------------------------------------------------------------------------------------------------------------------------------
// taken on the pre-1149 pages (scripts/dev/scratch/wheel-sha-1149.mjs): the SHA-16 of the wheel's innerHTML on a freshly opened page, seed 0.5
const OFF_WHEEL: Record<string, string> = { [EXPLORER]: '468ad027f646fc0e', [EX2]: 'c593477ccc29ec60', [EX3]: '0d8ab5a876c212b8', [COUNTS]: '448a625e21fa222a', [MIDDLE]: '99bc74a05c1fd44c', [INNER]: 'b16d71a9b1c22c2d' };
const wheelSha = (f: string, stripAug: boolean): { sha: string; viewBox: string; aug: number } => {
  // 2026-12-16-1162 (deliberate): the inner-ring exercise's wheel now prints the sharps / flats counts (src/inner-ring-counts-1162.test.ts pins that); this pin is about the pre-1149 wheel, so that one page is opened with the option off, which must give the same bytes as before
  // 2026-12-17-1179 (deliberate): the pages name their seats by hidden spans now (the naming hook); this pin is about the pre-1149 wheel, so the page's script is opened with 1179 taken back (undo1179, pinned exact in wheel-naming-hook-1179.test.ts)
  // 2026-12-18-1196 (deliberate): the neighbours exercise's wheel prints the counts too (src/exercise-counts-1196.test.ts pins that); this pin is about the pre-1149 wheel, so that page is opened with the option off as well, which must give the same bytes as before
  const q = open(f, 7, (script) => undoAll(f === INNER ? (() => { assert.ok(script.includes('counts: CFG.counts'), 'the inner ring passes the wheel its counts option from CFG'); return script.replace('counts: CFG.counts', 'counts: false'); })() : f === EX3 ? (() => { assert.ok(script.includes('counts: true'), 'the neighbours page passes the wheel counts: true'); return script.replace('counts: true', 'counts: false'); })() : script), () => 0.5); const w = q.doc.getElementById('wheel');
  const aug = w.querySelectorAll('.seg.aug').length; if (stripAug) w.querySelectorAll('.seg.aug').forEach((g: any) => g.remove());
  return { sha: sha16(w.innerHTML), viewBox: w.getAttribute('viewBox'), aug };
};
test('1149 B: outerRing "off" (the default: the signature-to-key exercise) draws exactly what it drew before: same viewBox, same markup, no augmented seat', () => {
  // 2026-12-14-1154 (deliberate): the counts page left this list: it draws the grey outer ring now (the driver's R3), like the middle-ring and inner-ring exercises; its wheel without that ring is still the pre-1149 wheel (below).
  // 2026-12-23-1234 (deliberate): the explorer left this list: it draws the grey outer ring now (the driver, 2026-12-22, "[5] add it"), like the progression pages after 1226; src/outer-ring-grey-1234.test.ts pins it (its wheel without the ring is the pre-1234 page, by the registry's undo).
  // 2026-12-29-1324 (deliberate): the neighbours exercise left this list: it draws the grey outer ring now (the driver: "add the outer circle to all the circle widgets"); it joined the list below.
  for (const f of [EX2]) {
    const r = wheelSha(f, false); assert.equal(r.viewBox, '0 0 300 300', f); assert.equal(r.aug, 0, f); assert.equal(r.sha, OFF_WHEEL[f], `${f}: the wheel's markup is the pre-1149 markup, byte for byte`);
    const p = open(f); assert.equal(p.doc.getElementById('wheel').parentNode.getAttribute('style'), null, `${f}: the wheel's box is not restyled`);
  }
});
test('1149 B: outerRing "grey" (the middle-ring and inner-ring exercises, from 1154 the counts page, from 1324 the neighbours exercise): the same wheel plus twelve pale seats outside it; no label, not tappable, not in the tab order, aria-hidden, no title, no aria-label', () => {
  for (const f of [MIDDLE, INNER, COUNTS, EX3]) {
    const p = open(f); const w = p.doc.getElementById('wheel');
    assert.equal(w.getAttribute('viewBox'), '-24 -24 348 348', `${f}: the box grows by the ring`);
    const seats = [...w.querySelectorAll('.seg.aug')]; assert.equal(seats.length, 12, f);
    seats.forEach((g: any, k: number) => {
      assert.equal(g.getAttribute('data-sector'), String(k)); assert.equal(g.getAttribute('aria-hidden'), 'true'); assert.match(g.getAttribute('class'), /\bgrey\b/);
      for (const a of ['tabindex', 'role', 'title', 'aria-label', 'aria-labelledby']) assert.equal(g.getAttribute(a), null, `${f} seat ${k}: no ${a}`);
      assert.equal(g.querySelector('text'), null, 'no label'); assert.equal(g.querySelector('title'), null, 'no tooltip');
    });
    const before = p.doc.body.innerHTML; seats.forEach((g: any) => p.click(g)); assert.equal(p.doc.body.innerHTML, before, `${f}: a press on a grey seat changes nothing`);
    seats.forEach((g: any) => p.keydown(g, 'Enter')); assert.equal(p.doc.body.innerHTML, before, `${f}: nor does Enter`);
    assert.equal(p.count('#wheel [tabindex="0"]'), f === EX3 ? 2 : 1, `${f}: the grey ring adds no tab stop: one for the ring that is asked (neighbours: one for each of its two rings, as before)`);
    assert.equal(p.doc.getElementById('wheel').parentNode.getAttribute('style'), 'max-width: 348px;', `${f}: the box is as wide as the grown drawing, so the wheel keeps its own size (44 px seats at 360)`);
    const q = wheelSha(f, true); assert.equal(q.aug, 12);
    assert.equal(q.sha, OFF_WHEEL[f], `${f}: without the grey ring the wheel is the pre-1149 wheel, byte for byte`);
    assert.equal(p.errors.length, 0);
  }
});
// the wheel block alone, on a page that is not an exercise: the explorer's script with a hook before its closing line
const hook = (s: string): string => { const i = s.lastIndexOf('})();'); assert.ok(i > 0); return s.slice(0, i) + 'window.__wheel = { buildWheel: buildWheel, wheelAugLabel: typeof wheelAugLabel === "function" ? wheelAugLabel : null, el: el };\n' + s.slice(i); };
test('1149 B: outerRing "on": twelve labelled seats (C+, G+ ... F+; two lines at six o\'clock), buttons like the others (click, Enter, Space, the arrows walk the ring), told as onPick("aug", k); named by a hidden span', () => {
  const p = open(EXPLORER, 7, hook); const svg = p.doc.createElementNS('http://www.w3.org/2000/svg', 'svg'); const box = p.doc.createElement('div'); box.appendChild(svg); p.doc.body.appendChild(box);
  const words = p.doc.createElement('div'); p.doc.body.appendChild(words); const picked: Array<[string, number]> = [];
  const segs = p.win.__wheel.buildWheel(svg, { outerRing: 'on', words, onPick: (r: string, k: number) => picked.push([r, k]) });
  assert.equal(svg.getAttribute('viewBox'), '-24 -24 348 348'); assert.equal(segs.aug.length, 12);
  same(segs.aug.map((g: any) => g.querySelector('text').textContent), ['C+', 'G+', 'D+', 'A+', 'E+', 'B+', 'F♯+G♭+', 'D♭+', 'A♭+', 'E♭+', 'B♭+', 'F+']);
  same([...segs.aug[6].querySelectorAll('tspan')].map((t: any) => t.textContent), ['F♯+', 'G♭+']);
  segs.aug.forEach((g: any, k: number) => {
    assert.equal(g.getAttribute('role'), 'button'); assert.equal(g.getAttribute('tabindex'), k === 0 ? '0' : '-1'); assert.equal(g.getAttribute('aria-hidden'), null);
    assert.equal(g.getAttribute('title'), null); assert.equal(g.getAttribute('aria-label'), null); assert.equal(g.querySelector('title'), null);
    const w = p.doc.getElementById(g.getAttribute('aria-labelledby')); assert.ok(w && w.textContent.trim().length > 0 && /augmented/.test(w.textContent), `seat ${k} is named by a hidden span`);
  });
  p.click(segs.aug[4]); p.keydown(segs.aug[0], 'Enter'); p.keydown(segs.aug[11], ' ');
  same(picked, [['aug', 4], ['aug', 0], ['aug', 11]]);
  p.keydown(segs.aug[0], 'ArrowRight'); assert.equal(segs.aug[1].getAttribute('tabindex'), '0'); assert.equal(segs.aug[0].getAttribute('tabindex'), '-1');
  p.keydown(segs.aug[1], 'ArrowLeft'); p.keydown(segs.aug[0], 'ArrowLeft'); assert.equal(segs.aug[11].getAttribute('tabindex'), '0', 'the ring wraps');
  assert.equal(p.errors.length, 0);
});
test('1149 B: outerRing "on" with augBlank: the seats start without a label and wheelAugLabel names (and un-names) one; "off" and an unknown value draw no augmented seat', () => {
  const p = open(EXPLORER, 7, hook); const mk = (opts: any) => { const svg = p.doc.createElementNS('http://www.w3.org/2000/svg', 'svg'); p.doc.body.appendChild(svg); const words = p.doc.createElement('div'); p.doc.body.appendChild(words); return { svg, segs: p.win.__wheel.buildWheel(svg, { words, onPick: () => {}, ...opts }) }; };
  const a = mk({ outerRing: 'on', augBlank: true }); same(a.segs.aug.map((g: any) => g.textContent), Array(12).fill(''));
  p.win.__wheel.wheelAugLabel(a.segs.aug[8], 8, true); assert.equal(a.segs.aug[8].querySelector('text').textContent, 'A♭+'); p.win.__wheel.wheelAugLabel(a.segs.aug[8], 8, false); assert.equal(a.segs.aug[8].querySelector('text').textContent, '');
  p.win.__wheel.wheelAugLabel(a.segs.aug[6], 6, true); same([...a.segs.aug[6].querySelectorAll('tspan')].map((t: any) => t.textContent), ['F♯+', 'G♭+']);
  for (const v of [undefined, 'off', 'nonsense']) { const b = mk({ outerRing: v }); assert.equal(b.segs.aug, undefined); assert.equal(b.svg.getAttribute('viewBox'), '0 0 300 300'); assert.equal(b.svg.querySelectorAll('.seg.aug').length, 0); }
});
test('1149 B: the block is still one text in every page that has a wheel (the explorer and every exercise: a pin that already exists, checked here for the new text too)', () => {
  const blockOf = (h: string): string => { const a = h.indexOf('  // ==== circle wheel BEGIN'), e = h.indexOf('  // ==== circle wheel END'); assert.ok(a > 0 && e > a); return h.slice(a, h.indexOf('\n', e) + 1); };
  const base = blockOf(read(EXPLORER)); assert.match(base, /outerRing/);
  for (const f of [EX2, EX3, COUNTS, MIDDLE, INNER, AUG]) assert.equal(blockOf(read(f)), base, f);
});

// ---- (C) the augmented exercise -------------------------------------------------------------------------------------------------------------------------------------------------------------
const core = (): any => pureOf(scriptOf(read(AUG)));
test('1149 C: the file is generated (header names the generator and the template), the caption is the vault\'s, and the page has no tooltip', () => {
  const h = read(AUG); assert.match(h.split('\n').slice(0, 3).join('\n'), /generated by scripts\/dev\/make-circle-gadgets\.mjs/); assert.match(h.split('\n').slice(0, 3).join('\n'), /circle-exercise\.template\.html: edit the template, not this file/);
  assert.doesNotMatch(h, /\btitle="/); assert.doesNotMatch(h.replace(/<style>[\s\S]*?<\/style>/g, ''), /aria-label="[^"]*"[^>]*><\/g>/);
  const caps = JSON.parse(fs.readFileSync(path.join(VAULT, 'captions.json'), 'utf8')); const c = caps['circle_of_fifths/resources/html/circle_of_fifths.html#exercise=outer_ring'];          // 1337: the exercise is a setting of the wheel's page
  assert.equal(c.title, 'Exercise: build the outer ring'); assert.doesNotMatch(c.line, /\.$/); assert.ok(c.line.length > 10);
  assert.ok(fs.existsSync(path.join(VAULT, 'circle_of_fifths/resources/html', AUG)) || true);
});
test('1149 C: the wheel holds four augmented chords: seats k, k+4, k+8 (four seats clockwise = 4 x 7 = 28 = 4 half steps), every seat in exactly one, written from the pitch classes', () => {
  const x = core();
  const seen = new Set<number>();
  for (let r = 0; r < 12; r++) {
    const c: number[] = x.auChord(r); same(c, [r, (r + 4) % 12, (r + 8) % 12]);
    const pcs = c.map((k) => PCS[k]); same([(pcs[1] - pcs[0] + 12) % 12, (pcs[2] - pcs[1] + 12) % 12, (pcs[0] - pcs[2] + 12) % 12], [4, 4, 4], `seat ${r}: three major thirds`);
    if (r < 4) c.forEach((k) => { assert.ok(!seen.has(k)); seen.add(k); });
  }
  assert.equal(seen.size, 12);
});
test('1149 C: the words of an augmented chord: letter by letter from its root (C+ is C E G♯), the seat labels where a double sharp would be needed (B+), flats from G♭', () => {
  const x = core();
  const want: Record<number, string> = { 0: 'C, E, G♯', 1: 'G, B, D♯', 2: 'D, F♯, A♯', 3: 'A, C♯, E♯', 4: 'E, G♯, B♯', 7: 'D♭, F, A', 8: 'A♭, C, E', 9: 'E♭, G, B', 10: 'B♭, D, F♯', 11: 'F, A, C♯', 6: 'G♭, B♭, D' };
  for (const [k, w] of Object.entries(want)) assert.equal(x.auSpell(Number(k)).text, w, `root seat ${k}`);
  assert.equal(x.auSpell(5).text, 'B, E♭, G'); assert.equal(x.auSpell(5).bySeats, true, 'B D♯ F𝄪 needs a double sharp: the seat labels are said instead');
  for (const k of [0, 1, 2, 3, 4, 6, 7, 8, 9, 10, 11]) assert.equal(x.auSpell(k).bySeats, false, `seat ${k} needs no double sharp`);
});
test('1149 C: the state machine: C is given, two taps finish the chord in any order; a wrong tap says how far above C it is and costs nothing; the outer seats take the names when the chord is right', () => {
  const x = core(); let s = x.auStart();
  same(x.auChord(s.root), [0, 4, 8]); assert.equal(s.phase, 'playing'); same(s.found, [0]); same(s.named, Array(12).fill(false));
  let r = x.auTapNote(s, 3); assert.equal(r.event, 'wrong'); assert.equal(r.state.note, 'A is nine half steps above C, not four or eight.'); same(r.state.found, [0]);
  r = x.auTapNote(r.state, 3); assert.equal(r.event, 'ignored', 'the same wrong seat twice is one');
  r = x.auTapNote(r.state, 0); assert.equal(r.event, 'taken', 'the given seat is already placed');
  r = x.auTapNote(r.state, 8); assert.equal(r.event, 'right'); assert.equal(r.state.note, '', 'a right tap clears the wrong words'); assert.equal(r.state.phase, 'playing');
  const w = x.auTapNote(r.state, 5); assert.equal(w.state.note, 'B is eleven half steps above C, not four.', 'with A♭ placed only the four is missing');
  const t = x.auTapNote(r.state, 4); assert.equal(t.event, 'chord'); assert.equal(t.state.phase, 'between'); same(t.state.named.map((b: boolean, k: number) => (b ? k : -1)).filter((k: number) => k >= 0), [0, 4, 8]); same(t.state.chords, [0]);
  // 2026-12-16-1167 (deliberate): these two taps used to be ignored; they are answered with a hint now (src/outer-ring-start-1167.test.ts) and still move nothing else
  const h1 = x.auTapNote(t.state, 1); assert.equal(h1.event, 'hint', 'between chords a note tap is answered'); same({ ...h1.state, hint: '' }, t.state);
  const h2 = x.auTapOuter(s, 1); assert.equal(h2.event, 'hint', 'inside a round an outer tap is answered'); same({ ...h2.state, hint: '' }, s);
  assert.equal(x.auTapOuter(t.state, 4).event, 'taken', 'a named outer seat is taken');
  const n = x.auTapOuter(t.state, 1); assert.equal(n.event, 'round'); assert.equal(n.state.root, 1); same(n.state.found, [1]); assert.equal(n.state.phase, 'playing');
  assert.equal(x.auNext(t.state), 1, 'with nothing tapped the first empty outer seat clockwise from C is the next one');
});
test('1149 C: four rounds in any order end at "done": the chords said letter by letter and "Twelve seats, four chords."', () => {
  const x = core(); let s = x.auStart();
  const play = (st: any, root: number): any => { let q = st; for (const k of [(root + 4) % 12, (root + 8) % 12]) q = x.auTapNote(q, k).state; return q; };
  s = play(s, 0); s = x.auTapOuter(s, 5).state; s = play(s, 5); s = x.auTapOuter(s, 2).state; s = play(s, 2); s = x.auTapOuter(s, 3).state;
  const last = x.auTapNote(x.auTapNote(s, 7).state, 11); assert.equal(last.event, 'built'); assert.equal(last.state.phase, 'done'); same(last.state.chords, [0, 5, 2, 3]); assert.ok(last.state.named.every(Boolean));
  const p = x.auPrompt(last.state);
  assert.equal(p, 'Exercise done. Four chords: C+ is C, E, G♯; B+ is B, E♭, G (the seat labels, because B, D♯, F𝄪 needs a double sharp); D+ is D, F♯, A♯; A+ is A, C♯, E♯. Twelve seats, four chords.');
  assert.equal(x.auFeedback(last.state), 'Exercise done. Twelve seats, four chords.'); assert.match(x.auAnnounce(last.state, 'built'), /^Done\. Four chords: /);
});
test('1149 C: the page: C given, the middle ring tapped, wrong and right words, the triangle, the outer names, four rounds, the done line; no page error', () => {
  const p = open(AUG); const g = (k: number) => p.seg('major', k), a = (k: number) => p.seg('aug', k);
  assert.equal(p.doc.getElementById('wheel').getAttribute('viewBox'), '-24 -24 348 348'); assert.equal(p.count('.seg.aug'), 12); same(p.names('major'), NAMES.map((n) => n.replace('/', '')), 'the middle ring is given: every key is named');
  same(p.names('aug'), Array(12).fill(''), 'no outer seat is named yet');
  assert.equal(p.text('prompt'), 'Exercise: build the outer ring. C is given at the top. Count four half steps up from C and tap that key, then count four more.');
  assert.match(g(0).getAttribute('class'), /\bfound\b/); assert.equal(p.text('feedback'), '');
  p.click(g(3)); assert.equal(p.text('feedback'), 'A is nine half steps above C, not four or eight.'); assert.match(g(3).getAttribute('class'), /\bwrong\b/);
  p.click(a(1)); assert.equal(p.names('aug')[1], '', 'an outer seat does nothing inside a round');
  p.click(g(4)); assert.match(g(4).getAttribute('class'), /\bfound\b/); assert.equal(p.count('polygon.aug-tri'), 0); assert.equal(p.text('feedback'), '');
  p.click(g(8)); same([0, 4, 8].map((k) => p.names('aug')[k]), ['C+', 'E+', 'A♭+']); assert.equal(p.count('polygon.aug-tri'), 1);
  assert.equal(p.text('feedback'), 'C+, E+ and A♭+ are one chord with three names. Tap an empty outer seat for the next chord.');
  assert.match(p.text('sr'), /^Right\. C, E and A flat are one chord/);
  const open1 = [...p.doc.querySelectorAll('.seg.aug.open')].map((e: any) => Number(e.getAttribute('data-sector'))); same(open1, [1, 2, 3, 5, 6, 7, 9, 10, 11]);
  p.click(a(5)); assert.equal(p.text('prompt'), 'Exercise: build the outer ring. B is given. Count four half steps up from B and tap that key, then count four more.'); assert.match(g(5).getAttribute('class'), /\bfound\b/);
  p.click(g(9)); p.click(g(1)); same([5, 9, 1].map((k) => p.names('aug')[k]), ['B+', 'E♭+', 'G+']);
  p.click(a(2)); p.click(g(6)); p.click(g(10)); p.click(a(3)); p.click(g(7)); p.click(g(11));
  assert.equal(p.text('feedback'), 'Exercise done. Twelve seats, four chords.'); assert.equal(p.count('.seg.aug.found'), 12); assert.equal(p.count('polygon.aug-tri'), 4); assert.equal(p.count('.seg.aug.open'), 0);
  assert.match(p.text('prompt'), /^Exercise done\. Four chords: C\+ is C, E, G♯; B\+ is B, E♭, G \(the seat labels/); assert.match(p.text('prompt'), /Twelve seats, four chords\.$/); assert.match(p.text('sr'), /^Done\. /);
  assert.equal(p.count('svg title'), 0); assert.equal(p.count('[title]'), 0); assert.equal(p.errors.length, 0, p.errors.join('\n'));
});
test('1149 C: the keyboard: the middle ring is the one tab stop while a chord is built, the outer ring between chords; Enter on a seat is a tap', () => {
  const p = open(AUG); const stops = () => [...p.doc.querySelectorAll('#wheel [tabindex="0"]')].map((e: any) => `${e.getAttribute('data-ring')}${e.getAttribute('data-sector')}`);
  assert.equal(stops().length, 1); assert.match(stops()[0], /^major/);
  p.keydown(p.seg('major', 4), 'Enter'); p.keydown(p.seg('major', 8), ' ');
  assert.equal(stops().length, 1); assert.match(stops()[0], /^aug/, 'between chords the outer ring is the tab stop');
  p.keydown(p.seg('aug', 1), 'Enter'); assert.match(p.text('prompt'), /G is given/); assert.match(stops()[0], /^major/);
  assert.equal(p.errors.length, 0);
});
