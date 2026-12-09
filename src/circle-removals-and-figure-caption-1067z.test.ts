// 2026-11-30-1067z (driver requests) - (1) no `Start over` button in the three ring exercises, and no code only it used; (2) no visible "Or type it" in the counts exercise (2026-11-30-1068z: and no field to type in at all); (3) no "After G♯ comes A again." in the outer and inner ring, seen or spoken;
// (4) the figure `fifths_on_a_line.svg` has the caption the other widgets have (title 15 px, ONE line of 12 px, their colours, font and spacing), at a phone's column and at a wide one: an image scales with its column, so the figure sizes its caption by media queries on its own width.
// The gadgets are read from what scripts/dev/make-circle-gadgets.mjs writes into a scratch vault; the figure is the vault's drawing captioned by scripts/dev/apply-captions.mjs from the vault's captions.json. What Chrome draws: scripts/dev/measure-circle-gadgets.mjs.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { test } from 'node:test';
import { Window } from 'happy-dom';

import * as C from '../scripts/dev/caption-core.mjs';
import { applyCaptionsTo } from '../scripts/dev/apply-captions.mjs';
import { seeded } from './test-support/interval-ear-core-checks.ts';

const ROOT = path.resolve(import.meta.dirname, '..');
const VAULT = path.join(ROOT, 'assets/vaults/music-theory');
const LIVE = path.join(os.homedir(), 'projects/music-theory');
const OUTER = 'circle_exercise_outer_ring.html', INNER = 'circle_exercise_inner_ring.html', COUNTS = 'circle_exercise_signature_counts.html';
const RING_FILES = [OUTER, INNER, COUNTS];
const FIGURE = 'circle_of_fifths/resources/images/fifths_on_a_line.svg';
const same = (a: unknown, b: unknown, m?: string): void => assert.equal(JSON.stringify(a), JSON.stringify(b), m);
const scratch = (name: string): string => { const tmp = fs.mkdtempSync(path.join(os.tmpdir(), name)); process.on('exit', () => { try { fs.rmSync(tmp, { recursive: true, force: true }); } catch { /* the system cleans the temp dir */ } }); return tmp; };
const source = fs.existsSync(path.join(LIVE, 'captions.json')) ? LIVE : VAULT;
let generated: string | null = null;
function generatedDir(): string {
  if (generated) return generated;
  const tmp = scratch('circle-1067z-');
  fs.mkdirSync(path.join(tmp, 'scales/resources/html'), { recursive: true }); fs.copyFileSync(path.join(VAULT, 'scales/resources/html/scale_player.html'), path.join(tmp, 'scales/resources/html/scale_player.html')); fs.copyFileSync(path.join(source, 'captions.json'), path.join(tmp, 'captions.json'));
  const r = spawnSync(process.execPath, [path.join(ROOT, 'scripts/dev/make-circle-gadgets.mjs'), '--vault', tmp], { encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr);
  generated = path.join(tmp, 'circle_of_fifths/resources/html'); return generated;
}
const read = (f: string): string => fs.readFileSync(path.join(generatedDir(), f), 'utf8');
const withoutComments = (h: string): string => h.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/<!--[\s\S]*?-->/g, ' ').split('\n').filter((l) => !/^\s*\/\//.test(l)).map((l) => l.replace(/\s\/\/\s.*$/, '')).join('\n');
function open(file: string, seed = 7) {
  const h = read(file); const errors: string[] = []; const win: any = new Window({ url: 'http://localhost/' });
  win.console.error = (...a: unknown[]) => { errors.push(a.map(String).join(' ')); }; win.__earRandom = seeded(seed);
  const m = /<script>([\s\S]*?)<\/script>/.exec(h)!; win.document.write(h.replace(m[0], '')); win.eval(m[1]);
  const doc = win.document;
  const click = (e: any) => e.dispatchEvent(new win.MouseEvent('click', { bubbles: true }));
  return {
    doc, errors, click, keydown: (e: any, k: string) => e.dispatchEvent(new win.KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true })),
    tile: (id: number): any => doc.getElementById(`tile-${id}`), btn: (n: number): any => doc.getElementById(n === 0 ? 'count-0' : n > 0 ? `count-s${n}` : `count-f${-n}`),
    text: (id: string): string => doc.getElementById(id).textContent.trim(),
    said: (): string => [doc.body.textContent, ...[...doc.querySelectorAll('[aria-label],[aria-description],[title],[placeholder]')].flatMap((e: any) => ['aria-label', 'aria-description', 'title', 'placeholder'].map((a) => e.getAttribute(a)))].filter(Boolean).join(' | '),
  };
}
/** Play a ring exercise from fresh to finished, calling `look` in every state. */
function playThrough(file: string, look: (p: ReturnType<typeof open>, what: string) => void): ReturnType<typeof open> {
  const p = open(file); look(p, 'fresh');
  p.click(file === COUNTS ? p.btn(1) : p.tile(file === OUTER ? 11 : 1)); look(p, 'a wrong answer');
  if (file === COUNTS) for (let k = 0; k < 12; k++) { p.click(p.btn(k <= 6 ? k : k - 12)); look(p, `count ${k}`); }
  else for (let k = file === OUTER ? 1 : 0; k < 12; k++) { p.click(p.tile(k)); look(p, `tile ${k}`); }
  assert.match(p.text('prompt'), /^Exercise done\./); same(p.errors, []); return p;
}

// ---- (1) no Start over -----------------------------------------------------------------------------------------------------------------------------------------------------------------------
test('1067z (1) the three ring exercises have no Start over: no button, no words, spoken or seen, in any state, and no code that only it used', () => {
  for (const f of RING_FILES) {
    const code = withoutComments(read(f)); assert.doesNotMatch(code, /startover|rgStartOver|Start(ed)? over|"again"/i, `${f}: the file`);
    playThrough(f, (p, what) => {
      assert.ok(p.doc.getElementById('startover') === null, `${f}: ${what}`); assert.doesNotMatch(p.said(), /start(ed)? over/i, `${f}: ${what}`);
      const others = [...p.doc.querySelectorAll('button')].filter((b: any) => !/^(tile-|count-)/.test(b.id)); assert.equal(others.length, 0, `${f}: ${what}: only the tiles or counts`);          // 2026-11-30-1068z (deliberate): no Enter button
    });
  }
});

test('1067z (1) the end state stays as built, and a fresh load starts again', () => {
  for (const f of RING_FILES) {
    const done = playThrough(f, () => {}); assert.match(done.said(), /Exercise done\./);
    const again = open(f, 8); assert.doesNotMatch(again.text('prompt'), /^Exercise done/); assert.equal(again.doc.querySelectorAll('.seg.found').length, f === OUTER ? 1 : 0, `${f}: nothing is kept`);
  }
});

// ---- (2) nothing to type ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------
// 2026-11-30-1068z (deliberate; driver: "the Count the sharps and flats widget still has a keyboard enter thing"): the typed-count field and its Enter button that 1067z kept are gone, with the code and words only they used. Tapping a count is the
// only way to answer; the count buttons are ordinary buttons (Tab, Enter, Space) and the wheel keeps its own keys (1061).
const COUNT_IDS = ['count-0', 'count-s1', 'count-s2', 'count-s3', 'count-s4', 'count-s5', 'count-s6', 'count-f1', 'count-f2', 'count-f3', 'count-f4', 'count-f5', 'count-f6'];
test('1068z the counts exercise has nothing to type: no field and no Enter button in any state, no button but the thirteen counts, and no code, style or word that only the field used', () => {
  const html = read(COUNTS); assert.doesNotMatch(html, /Or type it/i);
  assert.doesNotMatch(withoutComments(html), /typed|c3Parse|C3_WORDS|Type the count|\bor type\b|type the (count|number)|(^|[\s}])input(:focus-visible)?\s*\{/im);
  playThrough(COUNTS, (p, what) => {
    assert.equal(p.doc.querySelectorAll('input,textarea,select,form,label,[contenteditable],[type="submit"]').length, 0, what);
    same([...p.doc.querySelectorAll('button')].map((b: any) => b.id), COUNT_IDS, what);
    assert.doesNotMatch(p.said(), /\btype[ds]?\b|\bEnter\b/, what);
  });
});

test('1068z the counts are answered by tapping, stay reachable from the keyboard, and the wheel keeps its arrows, Enter and Space', () => {
  const p = open(COUNTS); const seg = (k: number): any => p.doc.querySelector(`.seg.major[data-sector="${k}"]`); const slot = (k: number): string => p.doc.querySelector(`.seg.major[data-sector="${k}"] .count`)!.textContent;
  for (const id of COUNT_IDS) {
    const b = p.doc.getElementById(id) as any; assert.equal(b.tagName, 'BUTTON', id); assert.equal(b.getAttribute('type'), 'button', id); assert.notEqual(b.getAttribute('tabindex'), '-1', id); assert.equal(b.disabled, false, id); assert.ok(b.getAttribute('aria-label'), id);
    for (const key of ['Enter', ' ', 'Tab']) assert.equal(p.keydown(b, key), true, `${id}: the page leaves ${JSON.stringify(key)} to the button`);
  }
  p.click(p.btn(0)); assert.equal(slot(0), '0'); p.click(p.btn(1)); assert.equal(slot(1), '1♯');
  p.keydown(seg(3), 'ArrowRight'); assert.equal(p.doc.activeElement, seg(4), 'the arrows move between the keys'); p.keydown(seg(4), 'Enter'); assert.match(p.text('prompt'), /E major is lit\./);
  p.keydown(seg(9), ' '); assert.match(p.text('prompt'), /E♭ major is lit\./); p.click(p.btn(-3)); assert.equal(slot(9), '3♭'); same(p.errors, []);
});

// ---- (3) no wrap note ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------
test('1067z (3) the outer and inner ring: the strip stays; the sentence about G sharp is neither shown nor spoken', () => {
  const LIST = 'The twelve note names, a half step apart: A, A sharp or B flat, B, C, C sharp or D flat, D, D sharp or E flat, E, F, F sharp or G flat, G, G sharp or A flat.';
  for (const f of [OUTER, INNER]) {
    assert.doesNotMatch(read(f), /comes A again|wrapnote/, f);
    const p = open(f); const strip = p.doc.getElementById('notestrip') as any; assert.equal(strip.children.length, 12);
    assert.equal(strip.getAttribute('aria-label'), f === OUTER ? `${LIST} Marked: C, the key you count from.` : LIST, f);
    playThrough(f, (q, what) => assert.doesNotMatch(q.said(), /comes A again/i, `${f}: ${what}`));
  }
});

// ---- (4) the figure's caption --------------------------------------------------------------------------------------------------------------------------------------------------------------------
const LINE = 'Seven half steps from C to G, and from B to F♯';
let figure: string | null = null;
function captioned(): string {
  if (figure) return figure;
  const tmp = scratch('figure-1067z-'); fs.mkdirSync(path.join(tmp, path.dirname(FIGURE)), { recursive: true });
  const caps = JSON.parse(fs.readFileSync(path.join(source, 'captions.json'), 'utf8')); fs.writeFileSync(path.join(tmp, 'captions.json'), JSON.stringify({ [FIGURE]: caps[FIGURE] }));
  fs.writeFileSync(path.join(tmp, FIGURE), C.stripSvgCaption(fs.readFileSync(path.join(source, FIGURE), 'utf8')));
  // 2026-12-09-1132 (deliberate, reversing 2026-11-19 "the caption lives inside the figure" and 1129/1131): the build no longer bakes the caption, so this builds it with the retained library engine (applySvgCaption): the layout rules below are the engine's.
  figure = C.applySvgCaption(fs.readFileSync(path.join(tmp, FIGURE), 'utf8'), caps[FIGURE]); return figure;
}
const captionBlock = (svg: string): string => svg.slice(svg.indexOf(C.SVG_BEGIN), svg.indexOf(C.SVG_END));
/** The size and place of a caption row, in CSS px, when the picture is drawn `column` px wide (never wider than itself): the row's attributes, then its inline style with `vw` = a hundredth of the drawn width. */
function drawnAt(svg: string, cls: 't' | 'l', column: number): { px: number; x: number; y: number; scale: number } {
  const rows = [...captionBlock(svg).matchAll(/<text\b([^>]*)>/g)].map((m) => m[1]); const row = rows[cls === 't' ? 0 : 1]; assert.ok(row, `the ${cls} row`);
  const width = Number(/<svg\b[^>]*\swidth="([\d.]+)"/.exec(svg)![1]), box = /viewBox="([^"]+)"/.exec(svg)![1].split(' ').map(Number); const shown = Math.min(column, width), scale = shown / box[2];
  const attr = (n: string): number => Number(new RegExp(`\\s${n}="([\\d.]+)"`).exec(row)![1]);
  let size = attr('font-size'), x = attr('x'), y = attr('y'); const style = /\sstyle="([^"]*)"/.exec(row)?.[1];
  if (style) {
    const clamps = [...style.matchAll(/clamp\(([-\d.]+)px,calc\(([-\d.]+)px - ([-\d.]+)vw\),([-\d.]+)px\)/g)].map((m) => { const [lo, a, b, hi] = m.slice(1).map(Number); return Math.min(hi, Math.max(lo, a - b * (shown / 100))); });
    assert.equal(clamps.length, 3, `size, x and y: ${style}`); assert.match(style, /^font-size:clamp\(.*\);transform:translate\(clamp\(.*\),clamp\(.*\)\)$/); size = clamps[0]; x += clamps[1]; y += clamps[2];
  }
  return { px: size * scale, x: x * scale, y: y * scale, scale };
}

test('1067z (4) the caption text: the title and ONE line that still says the fact', () => {
  same(C.svgCaptionOf(captioned()), { title: 'Fifths on a line', line: LINE });
  assert.equal((captionBlock(captioned()).match(/<text\b/g) ?? []).length, 2, 'a title and one line');
  assert.ok(LINE.length * C.CHAR_EM * C.LINE_PX <= 360 - 2 * 12, 'one line fits a 360 px column');
});

test('1067z (4) the caption is the widgets\': their font and colours; title 15 px and line 12 px at a phone\'s column and at a wide one, never outside 11 to 13.5 px between; their spacing', () => {
  const svg = captioned(), block = captionBlock(svg), gadget = C.gadgetBlock({ title: 'T', line: 'L' });
  assert.ok(block.includes(`font-family="${C.CAPTION_FONT}"`) && gadget.includes(C.CAPTION_FONT));
  const rows = [...block.matchAll(/<text\b[^>]*>/g)].map((m) => m[0]); assert.ok(rows[0].includes(`fill="${C.TITLE_FILL}"`) && rows[0].includes('font-weight="600"') && rows[1].includes(`fill="${C.LINE_FILL}"`) && !rows[1].includes('font-weight'), rows.join(' '));
  const drawingBottom = 336;
  assert.doesNotMatch(svg, /<style/, 'no style element in the drawing (1041)');
  for (const column of [360, 600, 700, 800]) {
    const t = drawnAt(svg, 't', column), l = drawnAt(svg, 'l', column);
    assert.ok(Math.abs(t.px - C.TITLE_PX) < 0.05, `${column}: title ${t.px}`); assert.ok(Math.abs(l.px - C.LINE_PX) < 0.05, `${column}: line ${l.px}`);
    assert.ok(Math.abs((l.y - t.y) - 19) < 0.05, `${column}: 19 px between the baselines, got ${l.y - t.y}`);
    assert.ok(Math.abs((t.y - drawingBottom * t.scale) - (C.GAP_PX + 14)) < 0.05, `${column}: the gap above, got ${t.y - drawingBottom * t.scale}`);
    assert.ok(Math.abs(t.x - 12) < 0.05 && Math.abs(l.x - 12) < 0.05, `${column}: 12 px from the panel's edge`);
    const box = /viewBox="([^"]+)"/.exec(svg)![1].split(' ').map(Number); assert.ok(box[3] * t.scale >= l.y + 12 - 0.05, `${column}: 12 px under the line is inside the picture`);
  }
  for (let column = 320; column <= 800; column += 1) { const l = drawnAt(svg, 'l', column), t = drawnAt(svg, 't', column); assert.ok(l.px >= 11 && l.px <= 13.5, `${column}: line ${l.px}`); assert.ok(Math.abs(t.px / l.px - C.TITLE_PX / C.LINE_PX) < 0.01, `${column}`); }
});

test('1067z (4) applying twice is applying once, and stripping gives the bare drawing back', () => {
  const svg = captioned(), cap = C.svgCaptionOf(svg)!;
  assert.equal(C.applySvgCaption(svg, cap), svg);
  assert.deepEqual(/viewBox="([^"]+)"/.exec(C.stripSvgCaption(svg))![1], '0 0 600 336');
});
