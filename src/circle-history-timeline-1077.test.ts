// 2026-11-30-1077 - the TIMELINE gadget of the note `history of the circle`: ten dates on a line, the date big, a short title, and one line of text that a tap opens; arrow keys move between the dates. What the generator writes into a scratch vault is
// opened in happy-dom. That the file fits its frame at 360, 400, 700 and 800 px with no inner scrollbar is measured in real Chrome (scripts/dev/measure-circle-gadgets.mjs).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { test } from 'node:test';
import { Window } from 'happy-dom';

import * as C from '../scripts/dev/caption-core.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');
const VAULT = path.join(ROOT, 'assets/vaults/music-theory');
const LIVE = path.join(os.homedir(), 'projects/music-theory');
const FILE = 'circle_history_timeline.html', REL = `circle_of_fifths/resources/html/${FILE}`;
const CAPTION = { title: 'History of the circle', line: 'Tap a date to read more. The spacing is not to scale' };          // a caption line has no final full stop (captions-inside-figure.test.ts)
const source = fs.existsSync(path.join(LIVE, 'captions.json')) ? LIVE : VAULT;
// the prompt's wording, as given: [date, short title, the line a tap opens]
const WANT = [
  ['c. 500 BCE', 'Pythagoras', 'Twelve pure fifths overshoot seven octaves by a quarter of a semitone.'],
  ['c. 4th c. BCE', 'China', 'Shí-èr-lǜ: the same fifths, found without the Greeks.'],
  ['11th c.', 'Guido', 'Hexachords on C, F and G: tonic and its two neighbours.'],
  ['16th–17th c.', 'Salinas and Mersenne', 'Circles of tunings, notes still in order.'],
  ['1679', 'Diletsky', 'Usually credited with the first circle of fifths.'],
  ['1713–1739', 'Mattheson', 'Each key gets a feeling.'],
  ['1728', 'Heinichen', 'All 24 keys on one ring: the picture we use.'],
  ['18th–19th c.', 'Temperament', 'Shrink each fifth two cents and the circle closes.'],
  ['1739', 'Euler, then Riemann', 'Fifths and thirds on a grid.'],
  ['20th c.', 'Coltrane', 'A hand-drawn wheel, read for patterns.'],
];

let generated: string | null = null;
function read(): string {
  if (!generated) {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'timeline-1077-')); process.on('exit', () => { try { fs.rmSync(tmp, { recursive: true, force: true }); } catch { /* the system cleans the temp directory */ } });
    fs.mkdirSync(path.join(tmp, 'scales/resources/html'), { recursive: true }); fs.copyFileSync(path.join(VAULT, 'scales/resources/html/scale_player.html'), path.join(tmp, 'scales/resources/html/scale_player.html')); fs.copyFileSync(path.join(source, 'captions.json'), path.join(tmp, 'captions.json'));
    const r = spawnSync(process.execPath, [path.join(ROOT, 'scripts/dev/make-circle-gadgets.mjs'), '--vault', tmp], { encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr);
    generated = path.join(tmp, 'circle_of_fifths/resources/html');
  }
  return fs.readFileSync(path.join(generated, FILE), 'utf8');
}
function open() {
  const h = read(); const errors: string[] = []; const win: any = new Window({ url: 'http://localhost/' });
  win.console.error = (...a: unknown[]) => { errors.push(a.map(String).join(' ')); };
  const m = /<script>([\s\S]*?)<\/script>/.exec(h)!; win.document.write(h.replace(m[0], '')); win.eval(m[1]);
  const doc = win.document; const nodes = (): any[] => [...doc.querySelectorAll('#timeline .node')];
  const openOnes = (): number[] => nodes().flatMap((n, i) => (n.getAttribute('aria-expanded') === 'true' ? [i] : []));
  const shown = (): number[] => [...doc.querySelectorAll('#timeline .more')].flatMap((p: any, i: number) => (p.hidden ? [] : [i]));
  const tab = (): number[] => nodes().flatMap((n, i) => (n.getAttribute('tabindex') === '0' ? [i] : []));
  const click = (i: number) => nodes()[i].dispatchEvent(new win.MouseEvent('click', { bubbles: true }));
  const key = (name: string) => { const e = new win.KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true }); (doc.activeElement ?? doc.body).dispatchEvent(e); return e.defaultPrevented; };
  const focused = () => nodes().indexOf(doc.activeElement);
  return { win, doc, errors, nodes, openOnes, shown, tab, click, key, focused };
}

test('the generator writes the timeline with its caption inside, and the caption says the spacing is not to scale', () => {
  assert.deepEqual(C.gadgetCaptionOf(read()), CAPTION);
  assert.match(CAPTION.line, /not to scale/);
});

test('ten dates in the given order, each with its date, short title and line, exactly as worded', () => {
  const g = open(); assert.deepEqual(g.errors, []);
  const got = [...g.doc.querySelectorAll('#timeline li:not(.gap)')].map((li: any) => ['.date', '.name', '.more'].map((s) => li.querySelector(s).textContent));
  assert.deepEqual(got, WANT);
  for (const [i, n] of g.nodes().entries()) { assert.equal(n.tagName, 'BUTTON'); assert.equal(n.textContent, `${WANT[i][0]} ${WANT[i][1]}`, 'its accessible name is its own text'); assert.ok(n.querySelector('.ring[aria-hidden="true"]'), 'a ring marker'); }
});

test('one labelled break in the line, between China and Guido (inside 500 BCE to 1679)', () => {
  const g = open(); const items = [...g.doc.querySelectorAll('#timeline > li')] as any[];
  assert.deepEqual(items.flatMap((li, i) => (li.classList.contains('gap') ? [i] : [])), [2]); assert.equal(items[2].textContent.trim(), 'gap in time');
  assert.equal(items[1].querySelector('.name').textContent, 'China'); assert.equal(items[3].querySelector('.name').textContent, 'Guido');
});

test('exactly one line is open: the first at the start; a tap opens another and closes the one before; a tap on the open one keeps it', () => {
  const g = open(); assert.deepEqual([g.openOnes(), g.shown(), g.tab()], [[0], [0], [0]]);
  g.click(6); assert.deepEqual([g.openOnes(), g.shown(), g.tab()], [[6], [6], [6]]);
  g.click(6); assert.deepEqual([g.openOnes(), g.shown()], [[6], [6]]);
  g.click(9); assert.deepEqual([g.openOnes(), g.shown()], [[9], [9]]);
});

test('arrow keys move between the dates, opening each; they stop at the first and the last; other keys are left alone', () => {
  const g = open(); g.nodes()[0].focus();
  assert.equal(g.key('ArrowDown'), true); assert.deepEqual([g.focused(), g.openOnes(), g.tab()], [1, [1], [1]]);
  assert.equal(g.key('ArrowRight'), true); assert.deepEqual([g.focused(), g.openOnes()], [2, [2]]);
  assert.equal(g.key('ArrowUp'), true); assert.equal(g.key('ArrowLeft'), true); assert.deepEqual([g.focused(), g.openOnes()], [0, [0]]);
  assert.equal(g.key('ArrowUp'), true, 'the page does not scroll at the end'); assert.deepEqual([g.focused(), g.openOnes()], [0, [0]]);
  for (let i = 0; i < 12; i++) g.key('ArrowDown'); assert.deepEqual([g.focused(), g.openOnes()], [9, [9]]);
  assert.equal(g.key('Tab'), false); assert.equal(g.key('a'), false); assert.deepEqual(g.openOnes(), [9]);
});

test('no tooltip, no typed field, no Start over, nothing on hover; one dark theme; in the light theme the wheel\'s own colours', () => {
  const h = read(); const g = open();
  assert.equal(g.doc.querySelectorAll('[title], [aria-label], input, textarea, select').length, 0);
  assert.doesNotMatch(h, /:hover|mouseenter|mouseover|pointerenter|pointerover|Start over|Or type it/);
  assert.equal((h.match(/prefers-color-scheme: dark/g) ?? []).length, 1, '2026-11-30-1078 (deliberate): like the other circle gadgets it follows the theme (circle-gadgets-1078.test.ts)');
  const head = fs.readFileSync(path.join(ROOT, 'scripts/dev/templates/circle/head.html'), 'utf8');
  const palette = new Set([...head.matchAll(/#[0-9A-Fa-f]{6}|#[0-9A-Fa-f]{3}\b/g)].map((m) => m[0].toUpperCase()));
  const own = fs.readFileSync(path.join(ROOT, 'scripts/dev/templates/circle/timeline.template.html'), 'utf8');
  for (const m of own.matchAll(/#(?:[0-9A-Fa-f]{6}|[0-9A-Fa-f]{3})\b/g)) assert.ok(palette.has(m[0].toUpperCase()), `${m[0]} is not a colour of the circle pages`);
});
