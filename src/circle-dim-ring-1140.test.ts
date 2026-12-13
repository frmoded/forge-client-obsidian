// 2026-12-10-1140: a third, outermost ring of twelve diminished seats on the circle explorer. Three notes embed the explorer (`triads and the circle of fifths`, `triads in a key`, `walking the circle of fifths`), so the ring
// is a VARIANT file, circle_of_fifths_with_diminished.html, built by make-circle-gadgets.mjs from the SAME template as the explorer: the template's `dim` blocks are kept for the variant and dropped whole for the explorer.
// The shared wheel block (circle-wheel-view.js) is not touched: the ring is its own block (circle-dim-view.js, circle-dim-core.js), so every gadget that carries the wheel stays byte for byte as shipped (P3, pinned below).
// The seat at sector i is the diminished triad on the leading tone of the major key of sector i (the key's 7th degree, as the scale core spells it), so it sits right above the key whose vii° it is.
// The page runs in happy-dom from what the generator writes into a scratch vault; its heights in real Chrome: scripts/dev/measure-circle-dim-1140.mjs.
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { test } from 'node:test';
import { Window } from 'happy-dom';

import { audioStub } from './test-support/web-audio-stub.ts';
import { pureOf } from './test-support/interval-ear-core-checks.ts';
import { withoutGeneratedHeader } from '../scripts/dev/gadget-template-core.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');
const VAULT = path.join(ROOT, 'assets/vaults/music-theory');
let dir: string | null = null;
function generated(): string {
  if (dir) return dir;
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'circle-1140-')); process.on('exit', () => { try { fs.rmSync(tmp, { recursive: true, force: true }); } catch { /* the system cleans its temp dir */ } });
  fs.mkdirSync(path.join(tmp, 'scales/resources/html'), { recursive: true });
  fs.copyFileSync(path.join(VAULT, 'scales/resources/html/scale_player.html'), path.join(tmp, 'scales/resources/html/scale_player.html'));
  fs.copyFileSync(path.join(VAULT, 'captions.json'), path.join(tmp, 'captions.json'));
  const r = spawnSync(process.execPath, [path.join(ROOT, 'scripts/dev/make-circle-gadgets.mjs'), '--vault', tmp], { encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr);
  dir = path.join(tmp, 'circle_of_fifths/resources/html'); return dir;
}
const read = (f: string): string => fs.readFileSync(path.join(generated(), f), 'utf8');
const DIM = 'circle_of_fifths_with_diminished.html';
const sha = (s: string): string => crypto.createHash('sha256').update(s).digest('hex');
const scriptOf = (h: string): string => /<script>([\s\S]*?)<\/script>/.exec(h)![1];
const plain = (x: unknown): unknown => JSON.parse(JSON.stringify(x));

// The nine circle gadgets as shipped (music-theory 44c07cc), SHA-256 of the whole file.
// 2026-12-10-1141 (deliberate): every circle file now has the generator core's header line after the doctype, so the pins are taken of the file MINUS that line (the numbers stay); ex7 (`hear the distance`) moved:
// its `hear the distance core` block opener gained the BEGIN it lacked (one line; src/gadget-template-core-1141.test.ts proves that line is the only other change).
const SHIPPED: Record<string, string> = {
  'circle_exercise_hear_distance.html': 'b14eebc926d92842425f6bea891d8654344222dfd4e48586ec42a8e396c35742',   // 1141: was c4c2a9b5a1d3… (the BEGIN marker)
  'circle_exercise_inner_ring.html': '679131acc9f29b2b564251893983558e90ca6de79944271c0fafc93ede423fab',   // 2026-12-11-1146 (deliberate: one exercise template; the panel fills its block)
  'circle_exercise_key_to_signature.html': '198be6aa4dfa68fcc028ffb452c695d87ef5541f62cfe65326987e53cf0fcb24',
  'circle_exercise_neighbours.html': '8f43c268eaecb5d3b7e17d3e780176114ce4a1cbdf21049efa6c133e2b561192',
  'circle_exercise_outer_ring.html': 'ffc5562cdc1378b096d268a779b275e468af6beac3df6645afb12e9b83a84b7c',   // 2026-12-11-1146 (deliberate, as the inner ring)
  'circle_exercise_signature_counts.html': '1c08193ce9313d7f8fae59ddb526030c2d619b9774300c069c0e2b19fa1be87e',
  'circle_exercise_signature_to_key.html': '7ec78dcd527d78a5faaaa169ed2ddeae57fc428c4a4f183cea33149a5e98a097',
  'circle_history_timeline.html': '23b4941b99109c91651a5da3e8be1095565f374b8ee7be162de96cf7c0fad81d',          // 2026-12-11-1145 (deliberate: the margins, R7)
  'circle_of_fifths.html': '828233fe210da9632d507309a42d71a6b5c8a3d9237fa5187cd656c7b7dc9620',
};
// The twelve seats: the leading tone of the major key of each sector, spelled as the scale core spells the key's 7th degree. Sector 6 has both spellings, like its key (F♯ major: E♯; G♭ major: F).
const SEATS = [
  { label: 'B°', pc: 11, key: 'C' }, { label: 'F♯°', pc: 6, key: 'G' }, { label: 'C♯°', pc: 1, key: 'D' }, { label: 'G♯°', pc: 8, key: 'A' },
  { label: 'D♯°', pc: 3, key: 'E' }, { label: 'A♯°', pc: 10, key: 'B' }, { label: 'E♯°', pc: 5, key: 'F♯', alt: 'F°', altKey: 'G♭' }, { label: 'C°', pc: 0, key: 'D♭' },
  { label: 'G°', pc: 7, key: 'A♭' }, { label: 'D°', pc: 2, key: 'E♭' }, { label: 'A°', pc: 9, key: 'B♭' }, { label: 'E°', pc: 4, key: 'F' },
];

test('1140 P3: with the ring off, every circle gadget is byte for byte as shipped (SHA-256 of the whole file), the wheel block is the same text in every file that carries it, and only the variant has the ring', () => {
  for (const [f, want] of Object.entries(SHIPPED)) assert.equal(sha(withoutGeneratedHeader(read(f))), want, `${f} changed`);
  const wheel = (h: string) => { const a = h.indexOf('// ==== circle wheel BEGIN'), e = h.indexOf('// ==== circle wheel END'); assert.ok(a > 0 && e > a); return h.slice(a, e); };
  const ref = wheel(read('circle_of_fifths.html'));
  assert.equal(wheel(read(DIM)), ref, 'the variant carries the same wheel block');
  for (const f of Object.keys(SHIPPED)) { const h = read(f); if (h.includes('// ==== circle wheel BEGIN')) assert.equal(wheel(h), ref, f); assert.doesNotMatch(h, /circle dim|buildDimRing|ciDim|seg dim|BEGIN -->|END -->/, `${f}: no trace of the ring`); }
  assert.match(read(DIM), /\/\/ ==== circle dim core BEGIN/); assert.match(read(DIM), /\/\/ ==== circle dim ring BEGIN/);
});

test('1140: the twelve diminished seats, pure: root (the key\'s 7th degree as the scale core spells it), pitch class one half step under the tonic, label and words, for every sector and both spellings of the sixth', () => {
  const g = pureOf(scriptOf(read(DIM)));
  SEATS.forEach((s, i) => {
    assert.equal(g.ciDimName(i, false), s.label, `sector ${i}`);
    assert.equal(g.ciDimPc(i), s.pc, `sector ${i} pitch class`);
    assert.equal(g.ciDimPc(i), (g.ciPc(i) + 11) % 12, 'one half step under the tonic');
    assert.deepEqual(plain(g.ciDimRoot(i, false)), plain(g.ciScale(i, false)[6]), 'the 7th degree of the key');
    assert.deepEqual(plain(g.ciDimMidis(i)), [60 + s.pc, 63 + s.pc, 66 + s.pc], 'root, minor third, diminished fifth');
  });
  assert.equal(g.ciDimName(6, true), 'F°'); assert.equal(g.ciDimWords(0, false), 'B diminished'); assert.equal(g.ciDimWords(6, false), 'E sharp diminished'); assert.equal(g.ciDimWords(6, true), 'F diminished');
});

function open() {
  const h = read(DIM); const stub = audioStub(); const errors: string[] = []; const win: any = new Window({ url: 'http://localhost/' });
  const queue: Array<() => void> = [];
  win.console.error = (...a: unknown[]) => { errors.push(a.map(String).join(' ')); }; win.AudioContext = stub.Ctx; win.Float32Array = Float32Array;
  win.__schedule = (fn: () => void) => { queue.push(fn); return queue.length; }; win.__unschedule = () => {};
  const m = /<script>([\s\S]*?)<\/script>/.exec(h)!; win.document.write(h.replace(m[0], '')); win.eval(m[1]);
  const doc = win.document;
  const click = (e: any) => e.dispatchEvent(new win.MouseEvent('click', { bubbles: true }));
  const key = (e: any, k: string) => e.dispatchEvent(new win.KeyboardEvent('keydown', { key: k, bubbles: true }));
  const seat = (ring: string, k: number) => doc.querySelector(`.seg.${ring}[data-sector="${k}"]`);
  const cls = (ring: string, k: number) => seat(ring, k).getAttribute('class');
  const text = (e: any) => [...e.querySelectorAll('tspan')].length ? [...e.querySelectorAll('tspan')].map((t: any) => t.textContent).join(' ') : e.textContent;
  return { win, doc, stub, errors, click, key, seat, cls, text, change: () => doc.getElementById('change').textContent, link: () => doc.querySelector('#wheel .dimlink') };
}
const hz = (m: number) => 440 * Math.pow(2, (m - 69) / 12);

test('1140: the page draws a third ring of 12 seats outside the major ring, one per sector, labelled B° … E°; the sixth shows both names; the wheel is no wider than before (the same box, a wider viewBox)', () => {
  const p = open();
  const dims = [...p.doc.querySelectorAll('#wheel .seg.dim')] as any[];
  assert.equal(dims.length, 12); assert.equal(p.doc.querySelectorAll('#wheel .seg.major').length, 12); assert.equal(p.doc.querySelectorAll('#wheel .seg.minor').length, 12);
  SEATS.forEach((s, i) => assert.equal(p.text(p.seat('dim', i).querySelector('text')), s.alt ? `${s.label} ${s.alt}` : s.label, `sector ${i}`));
  const vb = p.doc.getElementById('wheel').getAttribute('viewBox').split(' ').map(Number);
  assert.ok(vb[0] < 0 && vb[2] > 300, `the viewBox grows round the 300 wheel: ${vb}`);
  // every dim seat lies outside the major ring (radius 144) and inside the viewBox
  for (const g of dims) { const t = g.querySelector('text'); const x = Number(t.getAttribute('x')) - 150, y = Number(t.getAttribute('y')) - 150, r = Math.hypot(x, y); assert.ok(r > 144 && r < -vb[0] + 150, `label radius ${r}: outside the major ring, inside the viewBox`); }
  assert.deepEqual(p.errors, []);
});

test('1140: pressing a diminished seat sounds its triad (root, minor third, diminished fifth, together), names it in plain words, chooses its key and joins its seat to the key\'s I seat with a thin outline', () => {
  SEATS.forEach((s, i) => {
    const p = open(); const before = p.stub.osc.length;
    p.click(p.seat('dim', i));
    const got = p.stub.osc.slice(before).map((f) => Math.round(f * 100) / 100), want = [60 + s.pc, 63 + s.pc, 66 + s.pc].map((m) => Math.round(hz(m) * 100) / 100);
    assert.deepEqual(got, want, `sector ${i}: the three notes`);
    assert.equal(new Set(p.stub.times.slice(before)).size, 1, 'together');
    assert.equal(p.change(), `${s.label} is the vii° of ${s.key} major. It wants to go home to ${s.key}.`);
    assert.match(p.cls('major', i), /\blit\b/, 'the key is chosen'); assert.match(p.cls('dim', i), /\bvii\b/); assert.match(p.cls('dim', i), /\bpicked\b/);
    assert.equal(p.link().getAttribute('class'), 'dimlink'); assert.equal(p.link().getAttribute('data-sector'), String(i));
    assert.deepEqual(p.errors, []);
  });
  const p = open(); p.click(p.seat('dim', 6)); p.click(p.seat('dim', 6));
  assert.equal(p.change(), 'F° is the vii° of G♭ major. It wants to go home to G♭.', 'a second press switches the sixth to its flat spelling, as on the major ring');
});

test('1140: choosing a key on the major or minor ring lights its six chords as before and its seventh, the diminished seat above it, in its own colour; the outline and the sentence go; nothing is lit before a choice', () => {
  const p = open();
  for (let k = 0; k < 12; k++) { assert.equal(p.cls('dim', k), 'seg dim'); }
  assert.equal(p.link().getAttribute('class'), 'dimlink off');
  p.click(p.seat('dim', 3)); p.click(p.seat('major', 0));
  assert.match(p.cls('major', 0), /\blit\b/); assert.match(p.cls('major', 1), /\bnb\b/); assert.match(p.cls('major', 11), /\bnb\b/); assert.match(p.cls('minor', 1), /\bnb\b/);
  assert.equal(p.cls('dim', 0), 'seg dim vii'); for (let k = 1; k < 12; k++) assert.equal(p.cls('dim', k), 'seg dim', `sector ${k}: only the key's own vii°`);
  assert.equal(p.link().getAttribute('class'), 'dimlink off'); assert.equal(p.change(), 'Choose a key on the wheel.');
  p.click(p.seat('minor', 2)); assert.equal(p.cls('dim', 2), 'seg dim vii');
  assert.deepEqual(p.errors, []);
});

test('1140: by keyboard: every one of the 36 seats is a button; each ring has one place in the tab order and the arrow keys walk its 12 seats round; Enter and Space on a diminished seat press it', () => {
  const p = open();
  for (const ring of ['major', 'minor', 'dim']) {
    const segs = [...p.doc.querySelectorAll(`#wheel .seg.${ring}`)] as any[];
    assert.equal(segs.length, 12); for (const g of segs) assert.equal(g.getAttribute('role'), 'button');
    assert.equal(segs.filter((g) => g.getAttribute('tabindex') === '0').length, 1, `${ring}: one tab stop`);
    const seen = new Set<string>(); let at = segs.find((g) => g.getAttribute('tabindex') === '0'); at.focus();
    for (let n = 0; n < 12; n++) { seen.add(p.doc.activeElement.getAttribute('data-sector')); p.key(p.doc.activeElement, 'ArrowRight'); }
    assert.equal(seen.size, 12, `${ring}: the right arrow visits all 12`); assert.equal(p.doc.activeElement.getAttribute('data-sector'), at.getAttribute('data-sector'), 'and comes round');
    p.key(p.doc.activeElement, 'ArrowLeft'); assert.equal(p.doc.activeElement.getAttribute('data-sector'), '11', `${ring}: the left arrow goes back`);
  }
  const before = p.stub.osc.length; p.key(p.seat('dim', 1), 'Enter'); assert.equal(p.stub.osc.length - before, 3); assert.equal(p.change(), 'F♯° is the vii° of G major. It wants to go home to G.');
  p.key(p.seat('dim', 11), ' '); assert.equal(p.change(), 'E° is the vii° of F major. It wants to go home to F.');
  assert.deepEqual(p.errors, []);
});

test('1140: the words of the ring: no aria-label and no title on anything new (each seat is named by a hidden span through aria-labelledby, in words); the caption is the vault\'s and the page carries none', () => {
  const p = open();
  for (let k = 0; k < 12; k++) {
    const g = p.seat('dim', k); assert.equal(g.getAttribute('aria-label'), null); assert.equal(g.getAttribute('title'), null);
    const id = g.getAttribute('aria-labelledby'); assert.ok(id, `sector ${k}`); const span = p.doc.getElementById(id); assert.ok(span, id); assert.ok(span.closest('.sr'), `${id}: inside a visually hidden .sr element`);
  }
  assert.equal(p.doc.getElementById(p.seat('dim', 0).getAttribute('aria-labelledby')).textContent, 'B diminished, the seventh chord of C major');
  assert.equal(p.doc.getElementById(p.seat('dim', 6).getAttribute('aria-labelledby')).textContent, 'E sharp diminished or F diminished, the seventh chord of F sharp major or G flat major');
  const h = read(DIM); assert.doesNotMatch(h, /\stitle="/);
  const ring = h.slice(h.indexOf('// ==== circle dim ring BEGIN'), h.indexOf('// ==== circle dim ring END')); assert.doesNotMatch(ring, /aria-label"|title/);
  const caps = JSON.parse(fs.readFileSync(path.join(VAULT, 'captions.json'), 'utf8')) as Record<string, { title: string; line: string }>;
  const cap = caps[`circle_of_fifths/resources/html/${DIM}`]; assert.ok(cap, 'the vault has its caption');
  assert.ok(!h.includes(cap.line), 'not baked in (1132)'); assert.match(h, new RegExp(`<title>${cap.title}</title>`));
});
