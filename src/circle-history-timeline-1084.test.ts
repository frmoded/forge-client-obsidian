// 2026-12-02-1084 - the history TIMELINE is a horizontal strip (the driver: "[7] still vertical, thought we are switching to horizontal"): ten dates and names on one line, no text under a date (the note's sections hold the text: DRY), the gap-in-time
// marker kept; a tap or ArrowLeft / ArrowRight / Home / End chooses a date, centres it and posts `{ openSection: i }` to the parent (the plugin then folds every other section: section-fold-1084.test.ts). The first state chooses
// nothing. Replaces 1077's vertical tests (circle-history-timeline-1077.test.ts) and 1081's height pins for the vertical layout (circle-timeline-fit-1081.test.ts), deliberately. Heights in real Chrome: scripts/dev/measure-circle-gadgets.mjs.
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
const source = fs.existsSync(path.join(LIVE, 'captions.json')) ? LIVE : VAULT;
const WANT = [['c. 500 BCE', 'Pythagoras'], ['c. 4th c. BCE', 'China'], ['11th c.', 'Guido'], ['16th–17th c.', 'Salinas and Mersenne'], ['1679', 'Diletsky'], ['1713–1739', 'Mattheson'], ['1728', 'Heinichen'], ['18th–19th c.', 'Temperament'], ['1739', 'Euler, then Riemann'], ['20th c.', 'Coltrane']];
// The contract between the strip and its note: the i-th date opens the i-th level-2 section. A wizard change to these headings turns this red on purpose (the order is the mapping).
const HEADINGS = ['c. 500 BCE · Pythagoras', 'c. 4th century BCE · China', '11th century · Guido of Arezzo', '16th and 17th centuries · circles before the circle', '1679 · Diletsky', '1713 to 1739 · Mattheson', '1728 · Heinichen', '18th century and after · temperament', '19th century · harmony as geometry', "20th century · Coltrane's wheel"];

let generated: string | null = null;
function read(): string {
  if (!generated) {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'timeline-1084-')); process.on('exit', () => { try { fs.rmSync(tmp, { recursive: true, force: true }); } catch { /* the system cleans the temp directory */ } });
    fs.mkdirSync(path.join(tmp, 'scales/resources/html'), { recursive: true }); fs.copyFileSync(path.join(VAULT, 'scales/resources/html/scale_player.html'), path.join(tmp, 'scales/resources/html/scale_player.html')); fs.copyFileSync(path.join(source, 'captions.json'), path.join(tmp, 'captions.json'));
    const r = spawnSync(process.execPath, [path.join(ROOT, 'scripts/dev/make-circle-gadgets.mjs'), '--vault', tmp], { encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr);
    generated = path.join(tmp, 'circle_of_fifths/resources/html/circle_history_timeline.html');
  }
  return fs.readFileSync(generated, 'utf8');
}
function open() {
  const h = read(); const errors: string[] = []; const posted: unknown[] = []; const centred: string[] = []; const win: any = new Window({ url: 'http://localhost/' });
  win.console.error = (...a: unknown[]) => { errors.push(a.map(String).join(' ')); };
  win.postMessage = (data: unknown) => { posted.push(data); };          // the frame's parent is itself here: every postMessage the strip sends is recorded
  win.HTMLElement.prototype.scrollIntoView = function (o: any) { centred.push(`${this.id}:${o?.inline}`); };
  const m = /<script>([\s\S]*?)<\/script>/.exec(h)!; win.document.write(h.replace(m[0], '')); win.eval(m[1]);
  const doc = win.document; const nodes = (): any[] => [...doc.querySelectorAll('#strip .node')];
  const pressed = (): number[] => nodes().flatMap((n, i) => (n.getAttribute('aria-pressed') === 'true' ? [i] : []));
  const tab = (): number[] => nodes().flatMap((n, i) => (n.getAttribute('tabindex') === '0' ? [i] : []));
  const click = (i: number) => nodes()[i].dispatchEvent(new win.MouseEvent('click', { bubbles: true }));
  const key = (name: string) => { const e = new win.KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true }); (doc.activeElement ?? doc.body).dispatchEvent(e); return e.defaultPrevented; };
  const plain = (): unknown[] => JSON.parse(JSON.stringify(posted));          // the messages are objects of the page's own realm: compared as data
  return { h, doc, errors, posted, plain, centred, nodes, pressed, tab, click, key, focused: () => nodes().indexOf(doc.activeElement) };
}

test('ten dates on one strip, each a button whose visible text is its date and name; no line of text under a date (the note holds it); the gap-in-time marker after China', () => {
  const g = open(); assert.deepEqual(g.errors, []);
  assert.deepEqual(g.nodes().map((n) => [n.querySelector('.date').textContent, n.querySelector('.name').textContent]), WANT);
  for (const [i, n] of g.nodes().entries()) { assert.equal(n.tagName, 'BUTTON'); assert.equal(n.textContent, `${WANT[i][0]} ${WANT[i][1]}`); assert.ok(n.querySelector('.ring[aria-hidden="true"]')); }
  assert.equal(g.doc.querySelectorAll('.more, #timeline').length, 0, 'no vertical list, no one-line texts');
  const items = [...g.doc.querySelectorAll('#strip > li')] as any[]; assert.deepEqual(items.flatMap((li, i) => (li.classList.contains('gap') ? [i] : [])), [2]); assert.equal(items[2].textContent.trim(), 'gap in time');
  for (const [, , line] of [['', '', 'Twelve pure fifths overshoot'], ['', '', 'Hexachords on C, F and G']]) assert.ok(!g.h.includes(line), `${line}: the note's text is not in the widget`);
});

test('the first state chooses nothing and posts only the question which section the note shows (1113); the first date is the one Tab reaches', () => {
  const g = open(); assert.deepEqual([g.pressed(), g.tab(), g.plain()], [[], [0], [{ sectionAsk: true }]]);
});

test('a tap chooses that date, centres it and asks the note to open its section; another tap moves the choice; the same tap asks again', () => {
  const g = open(); g.click(6);
  assert.deepEqual([g.pressed(), g.tab(), g.plain(), g.centred], [[6], [6], [{ sectionAsk: true }, { openSection: 6 }], ['node-6:center']]);
  g.click(0); g.click(0); assert.deepEqual(g.pressed(), [0]); assert.deepEqual(g.plain().slice(2), [{ openSection: 0 }, { openSection: 0 }]);
});

test('ArrowRight / ArrowLeft move and choose (stopping at the ends), Home and End jump; each posts the section; other keys are left alone', () => {
  const g = open(); g.nodes()[0].focus();
  assert.equal(g.key('ArrowRight'), true); assert.deepEqual([g.focused(), g.pressed()], [1, [1]]);
  assert.equal(g.key('End'), true); assert.deepEqual([g.focused(), g.pressed()], [9, [9]]); assert.equal(g.key('ArrowRight'), true); assert.deepEqual(g.pressed(), [9]);
  assert.equal(g.key('Home'), true); assert.deepEqual([g.focused(), g.pressed()], [0, [0]]); assert.equal(g.key('ArrowLeft'), true); assert.deepEqual(g.pressed(), [0]);
  assert.equal(g.key('ArrowDown'), false); assert.equal(g.key('Tab'), false); assert.equal(g.key('a'), false);
  assert.deepEqual(g.posted.slice(1).map((p: any) => p.openSection), [1, 9, 9, 0, 0]);
});

test('no tooltip, no typed field, no hover rule, the pressed fill only on the ring; one dark block (the 1081 path); the caption is the page\'s (captions.json), not the file\'s', () => {
  const g = open(); assert.equal(g.doc.querySelectorAll('[title], [aria-label], input, textarea, select').length, 0);
  assert.doesNotMatch(g.h, /:hover|mouseenter|mouseover|pointerenter|pointerover/);
  assert.match(g.h, /\.node\[aria-pressed="true"\] \{ background: none; border-color: transparent; \}/);
  assert.equal((g.h.match(/@media \(prefers-color-scheme: dark\)/g) ?? []).length, 1);
  assert.equal(C.gadgetCaptionOf(g.h), null, '2026-12-09-1132 (deliberate, reversing 2026-11-19 "the caption lives inside the figure" and 1129/1131): no caption block in the file'); assert.doesNotMatch(g.h, /class="fig-cap"/);
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(source, 'captions.json'), 'utf8'))['circle_of_fifths/resources/html/circle_history_timeline.html'], { title: 'History of the circle', line: 'Tap a date to read more. The spacing is not to scale' }, 'the entry the page draws under the frame');
});

test('the strip and its note agree: ten dates, and the note\'s first ten level-2 headings are the ten dated sections in the same order (the vault copy the plugin bundles)', () => {
  const note = fs.readFileSync(path.join(VAULT, 'circle_of_fifths/history of the circle.md'), 'utf8');
  const headings = [...note.matchAll(/^## (.+)$/gm)].map((m) => m[1].trim());
  assert.ok(headings.length >= 10, `${headings.length} level-2 headings`); assert.deepEqual(headings.slice(0, 10), HEADINGS);
  assert.equal(open().nodes().length, HEADINGS.length);
  assert.match(note, /```html-embed\ncircle_of_fifths\/resources\/html\/circle_history_timeline\.html\n\d+\n```/, 'the note embeds the strip before its sections');
  assert.ok(note.indexOf('circle_history_timeline.html') < note.indexOf('\n## '), 'the strip sits above the first section, so it is never folded away');
});
