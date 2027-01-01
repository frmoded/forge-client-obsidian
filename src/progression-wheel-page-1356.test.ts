// 2026-12-31-1356 - the five progression wheel pages are one page with a setting, progression_wheel.html#mode=...:
//   on_the_wheel (also without the setting) progression_on_the_wheel.html, jobs progression_jobs_on_the_wheel.html, play_and_reorder progression_play_and_reorder.html, cadences progression_cadences_on_the_wheel.html, free progression_free_on_the_wheel.html
// With each mode the page is the old one, element for element, after every press, drag, key and written line, with the same notes at the same times. How it LOOKS (0 different pixels, the same height, light and dark) is measured in real Chrome: scripts/dev/measure-merged-pages.mjs --only "progression".
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { Window } from 'happy-dom';

import { audioStub } from './test-support/web-audio-stub.ts';
import { panelSettings } from '../scripts/dev/dev-panel.mjs';
import { PROGRESSION_MODES, PROGRESSION_PAGE, buildProgressionPage } from '../scripts/dev/make-progression-gadget.mjs';
import { RETIRED, pagePath } from '../scripts/dev/retired-pages.mjs';

const VAULT = path.resolve(import.meta.dirname, '../assets/vaults/music-theory'), DIR = 'chord_progressions/resources/html/', read = (f: string): string => fs.readFileSync(pagePath(path.join(VAULT, f)), 'utf8'), page = read(PROGRESSION_PAGE);
const OLD: Record<string, string> = { on_the_wheel: 'progression_on_the_wheel', jobs: 'progression_jobs_on_the_wheel', play_and_reorder: 'progression_play_and_reorder', cadences: 'progression_cadences_on_the_wheel', free: 'progression_free_on_the_wheel' }, NAMES = Object.keys(OLD);
const scriptOf = (h: string): string => [...h.matchAll(/<script>([\s\S]*?)<\/script>/g)].at(-1)![1]!;
function open(html: string, hash = ''): any {
  const errors: string[] = [], win: any = new Window({ url: `http://localhost/${hash}` }); win.console.error = (...a: unknown[]) => { errors.push(a.map(String).join(' ')); }; win.addEventListener('error', (e: any) => errors.push(String(e.message ?? e)));
  const stub = audioStub(); win.AudioContext = stub.Ctx; win.Float32Array = Float32Array; let n = 7; win.__random = () => { n = (n * 48271) % 2147483647; return n / 2147483647; };
  const due: any[] = []; win.__schedule = (fn: any, ms: number) => { due.push({ fn, ms }); return due.length; }; win.__unschedule = (id: number) => { if (due[id - 1]) due[id - 1].fn = null; };
  win.document.write(html.replace(/<script[^>]*>[\s\S]*?<\/script>/g, '')); win.eval(scriptOf(html)); return { win, d: win.document, errors, stub, due };
}
/** What a page shows: its elements, and the values and states no attribute says. */
const seen = (p: any): string => p.d.body.innerHTML.replace(/\n+/g, '') + [...p.d.querySelectorAll('select, input, button')].map((e: any) => `\n${e.id} ${e.value} ${e.disabled}`).join('');
const heard = (p: any): string => p.stub.osc.map((hz: number, i: number) => `${hz} at ${p.stub.times[i]}`).join('\n') + p.due.map((t: any) => `\n${t.ms} ${t.fn ? 'waits' : 'gone'}`).join('');
const press = (p: any, id: string): void => { const e = p.d.getElementById(id); assert.ok(e, id); e.dispatchEvent(new p.win.MouseEvent('click', { bubbles: true })); };
const put = (p: any, id: string, v: string, type: string): void => { const e = p.d.getElementById(id); e.value = v; e.dispatchEvent(new p.win.Event(type, { bubbles: true })); };
const WHEEL_BOX = (w: any): void => { w.getBoundingClientRect = () => ({ left: 0, top: 0, right: 348, bottom: 348, width: 348, height: 348, x: 0, y: 0 }); };
const pointer = (p: any, step: number, type: string, x: number, y: number): void => { const e: any = new p.win.Event(type, { bubbles: true, cancelable: true }); Object.assign(e, { pointerId: 1, button: 0, clientX: x, clientY: y }); p.d.querySelectorAll('#marks .mark')[step].dispatchEvent(e); };

for (const mode of NAMES) test(`1356: #mode=${mode} is ${OLD[mode]}.html, after every press, drag, key and written line, with the same notes`, async () => {
  const a = open(read(`${DIR}${OLD[mode]}.html`)), b = open(page, `#mode=${mode}`); for (const p of [a, b]) WHEEL_BOX(p.d.getElementById('wheel')); let steps = 0;
  const both = (what: string, f: (p: any) => void): void => { for (const p of [a, b]) f(p); steps++; assert.equal(seen(b), seen(a), `${mode}: ${what}`); assert.equal(heard(b), heard(a), `${mode}, ${what}: the same sounds`); assert.deepEqual([a.errors, b.errors], [[], []], what); };
  both('as it opens', () => {}); assert.equal(b.d.title, a.d.title); assert.ok(b.d.querySelectorAll('#marks .mark').length >= 3);
  both('Play', (p) => press(p, 'play')); assert.ok(b.stub.osc.length > 0, 'it sounds'); both('the second chord', (p) => p.due[1].fn()); both('Stop', (p) => press(p, 'stop'));
  const has = (id: string): boolean => !!b.d.getElementById(id);
  for (const o of [...a.d.querySelectorAll('#prog option')].map((x: any) => x.value)) { both(`progression ${o}`, (p) => put(p, 'prog', o, 'change')); both(`${o}: Play`, (p) => press(p, 'play')); }
  if (has('key')) for (const k of [1, 6, 9, 0]) both(`key ${k}`, (p) => put(p, 'key', String(k), 'change'));
  for (const s of [...Array(9).fill('more'), ...Array(9).fill('less'), 'more', 'more', 'more']) both(s, (p) => press(p, s));
  if (has('random')) for (let i = 0; i < 12; i++) both(`Random ${i}`, (p) => press(p, 'random'));
  if (has('own')) for (const t of ['I ii iii IV V vi vii° I', 'I-IV-vii', 'C Am E♭ F#m', 'C', 'C Bdim', '', 'I X', 'I I I I I I I I I', 'V I', 'G C']) both(`written: ${t}`, (p) => put(p, 'own', t, 'input'));
  both('Play what was written', (p) => press(p, 'play'));
  both('the first progression again', (p) => put(p, 'prog', p.d.querySelector('#prog option').value, 'change'));          // the last written line is not readable in every mode: no marks
  for (let i = 0; i < 26; i++) both(`arrow key ${i}`, (p) => p.d.querySelectorAll('#marks .mark')[i % 2].dispatchEvent(new p.win.KeyboardEvent('keydown', { key: i % 5 === 4 ? 'ArrowLeft' : 'ArrowRight', bubbles: true })));
  for (let i = 0; i < 24; i++) { const r = i % 2 ? 136 : 65, t = (Math.floor(i / 2) * 30 - 90) * Math.PI / 180, x = 174 + r * Math.cos(t), y = 174 + r * Math.sin(t); both(`drag ${i}, held`, (p) => { pointer(p, 1, 'pointerdown', 174, 40); pointer(p, 1, 'pointermove', x, y); }); both(`drag ${i}, let go`, (p) => pointer(p, 1, 'pointerup', x, y)); }
  both('dropped outside', (p) => { pointer(p, 0, 'pointerdown', 174, 40); pointer(p, 0, 'pointermove', 174, 174); pointer(p, 0, 'pointerup', 174, 174); }); both('a seat', (p) => p.d.querySelectorAll('#wheel .seg.major')[4].dispatchEvent(new p.win.MouseEvent('click', { bubbles: true })));
  assert.ok(steps > 100, `${steps} steps`); await a.win.happyDOM.close(); await b.win.happyDOM.close();
});
test('1356: without the setting, and with other settings beside it, the page is #mode=on_the_wheel; a mode it does not have is one plain sentence', async () => {
  const want = open(page, '#mode=on_the_wheel'); for (const h of ['', '#locked', '#mode=on_the_wheel&locked']) { const p = open(page, h); assert.equal(seen(p), seen(want), h); assert.deepEqual(p.errors, []); await p.win.happyDOM.close(); }
  for (const h of ['#mode', '#mode=', '#mode=jazz', '#mode=toString']) { const p = open(page, h); assert.equal(p.d.querySelector('.wrap').textContent, `There is no mode "${/=(.*)/.exec(h)?.[1] ?? ''}" here. Write mode=on_the_wheel, mode=jobs, mode=play_and_reorder, mode=cadences or mode=free.`, h); assert.deepEqual(p.errors, []); await p.win.happyDOM.close(); } await want.win.happyDOM.close();
});
test('1356: one engine: the page is the generator\'s output from the one template, holds one wheel, one piano and one drawing, and is smaller than two of the five', () => {
  assert.equal(page, buildProgressionPage(VAULT), 'regenerate: node scripts/dev/make-progression-gadget.mjs --also assets/vaults/music-theory'); assert.deepEqual(Object.keys(PROGRESSION_MODES), NAMES); assert.deepEqual(Object.values(PROGRESSION_MODES), NAMES.map((n) => `${DIR}${OLD[n]}.html`));
  for (const once of ['function buildWheel(', 'function pianoVoice(', 'function drawArrows(', 'function drawMarks(', 'function play(', 'function dragMove(', 'function pgCadence(']) assert.equal(page.split(once).length, 2, once); assert.equal(page.split('function pgChord(').length, 3, 'a key\'s chords and the free chords: two models');
  assert.ok(page.length < 2 * read(`${DIR}progression_on_the_wheel.html`).length, `${page.length}`); assert.doesNotMatch(page, /<!-- \w+ (BEGIN|END) -->|@@/);
});
test('1356: the five pages are retired; the lessons and the widget note show the new lines at the old heights; the Settings panel offers the modes', () => {
  for (const n of NAMES) { assert.ok(RETIRED.includes(`${DIR}${OLD[n]}.html`)); assert.equal(fs.existsSync(path.join(VAULT, DIR, `${OLD[n]}.html`)), false, n); }
  const shows = (note: string, mode: string, height: number, up = ''): void => assert.equal(fs.readFileSync(path.join(VAULT, note), 'utf8').split(`\n${up}${PROGRESSION_PAGE}#mode=${mode}\n${up}${height}\n`).length, 2, `${note} ${mode}`);
  shows('chord_progressions/how a progression ends.md', 'cadences', 642); shows('chord_progressions/what a progression is.md', 'free', 508); shows('chord_progressions/what a progression is.md', 'play_and_reorder', 553); shows('chord_progressions/the three jobs of a chord.md', 'jobs', 848); shows('chord_progressions/walking the circle of fifths.md', 'on_the_wheel', 828); shows('triads/hearing triads.md', 'on_the_wheel', 828);
  const note = 'widgets/mt only/progression wheel widget.md'; shows(note, 'cadences', 642); for (const [m, h] of [['free', 508], ['jobs', 848], ['on_the_wheel', 828], ['play_and_reorder', 553]] as const) shows(note, m, h, '> '); assert.match(fs.readFileSync(path.join(VAULT, note), 'utf8'), /\| `mode` \|[^\n]*on_the_wheel[^\n]*\n/);
  assert.deepEqual(panelSettings(PROGRESSION_PAGE).map((s: unknown[]) => s[0]), ['mode']); assert.deepEqual(panelSettings(PROGRESSION_PAGE)[0]![3], NAMES);
});
