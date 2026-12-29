// 2026-12-25-1298 (goal b, stage b4): "Hear it on the wheel". On the web the two pages with a chord lane carry a plain link to the locked wheel page (wheel_show.html, 1277), with the key and the chords that stand on the lane. The link opens in the frame of the lane page, which can be lower than a wheel with its Play button: such a wheel now fits the frame's height.
// In the plugin a page has no address (a blob: URL in a sandboxed frame), so a link beside it leads nowhere: the page draws none there, and the note has the wheel under the page instead.
// The proof is on the text: for all 13 keys, what the wheel page says it shows is the key and the chords of the lane, in order.
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import vm from 'node:vm';
import { Window } from 'happy-dom';

import { nameOf, openPage } from './test-support/staff-names-1251.ts';
import { undoThrough } from './test-support/page-undo-registry.ts';
import { pagePath } from '../scripts/dev/retired-pages.mjs';

const BUNDLE = path.resolve(import.meta.dirname, '../assets/vaults/music-theory'), read = (p: string): string => fs.readFileSync(pagePath(path.join(BUNDLE, p)), 'utf8');
const CHORDS = read('chord_progressions/resources/html/chords_of_a_key.html'), QUIZ = read('triads/resources/html/triad_build_the_triads_of_a_key.html'), WHEEL = read('circle_of_fifths/resources/html/wheel_show.html');
const sha = (t: string): string => crypto.createHash('sha256').update(t).digest('hex');
const KEYS = ['C', 'G', 'D', 'A', 'E', 'B', 'F♯', 'G♭', 'D♭', 'A♭', 'E♭', 'B♭', 'F'];
/** What the wheel page shows for the link of a page: the page's own reader on the link's own address. */
const wheel = ((): any => { const mod: any = { exports: {} }; vm.runInNewContext(/<script>([\s\S]*?)<\/script>/.exec(WHEEL)![1], { module: mod, Math, Array }); return mod.exports; })();
const target = (win: any): any => { const a = win.document.getElementById('onwheel'); assert.ok(a, 'the link is there'); assert.equal(a.textContent, 'Hear it on the wheel'); const url = new URL(a.getAttribute('href'), 'https://x.test/theory/assets/gadgets/page.html'); assert.equal(url.pathname, '/theory/assets/gadgets/wheel_show.html', 'a page beside this one'); const settings = wheel.seSplit(url.hash), shown = wheel.whWhat(settings); assert.equal(shown.error, undefined); assert.equal(settings.play, true, 'with its Play button'); return shown; };
/** The chords in words, as each side says them: "1 C major, 2 D minor" on the wheel, "I, C major; ii, D minor" on the lane. */
const wheelSays = (s: any): string[] => /The chords in order: (.*)\.$/.exec(s.words)![1].split(', ').map((c) => c.replace(/^\d+ /, '').replace(/ \(.*\)$/, ''));
const laneSays = (win: any): string[] => { const l = win.document.getElementById('lane'), named = nameOf(l) ?? l.textContent; return /Under the staff: (.*)$/.exec(named)![1].split('; ').map((c: string) => c.replace(/^[^,]*, /, '')); };
const pick = (win: any, id: string, i: number): void => { const s = win.document.getElementById(id); s.selectedIndex = i; s.dispatchEvent(new win.Event('change', { bubbles: true })); };
const keyWords = (k: string): string => `${k[0]}${k[1] === '♯' ? ' sharp' : k[1] === '♭' ? ' flat' : ''} major`;

test('1298: the seven chords of a key: in all 13 major keys the link opens the wheel in the same key with the same seven chords', () => {
  const win = openPage(CHORDS), names = [...win.document.querySelectorAll('#tonic option')].map((o: any) => o.textContent), seen: string[] = [];
  for (let i = 0; i < names.length; i++) { pick(win, 'tonic', i); const s = target(win); assert.deepEqual(wheelSays(s), laneSays(win), names[i]); assert.equal(wheelSays(s).length, 7); assert.ok(s.words.includes(`in the key of ${keyWords(names[i])}`), `${names[i]}: ${s.words}`); seen.push(names[i]); }
  assert.deepEqual(seen.sort(), [...KEYS].sort()); assert.deepEqual(win.__errors, []);
});

test('1298: a scale that is not major has no key on the wheel, so there is no link; back in major it is there again', () => {
  const win = openPage(CHORDS), n = win.document.querySelectorAll('#scale option').length; assert.equal(n, 9);
  for (let i = 1; i < n; i++) { pick(win, 'scale', i); assert.equal(win.document.getElementById('onwheel'), null, String(i)); }
  pick(win, 'scale', 0); assert.equal(target(win).chords.length, 7);
});

test('1298: build the triads of a key: the link has the chords that are named, no more, and after the seventh all of them, in all 13 keys', () => {
  const win = openPage(QUIZ), d = win.document, click = (e: any): void => { e.dispatchEvent(new win.MouseEvent('click', { bubbles: true })); }, seen = new Set<string>(); assert.equal(d.getElementById('onwheel'), null, 'no key yet');
  for (let k = 0; k < 13; k++) {
    win.__earRandom = () => (k + 0.5) / 13; click(d.getElementById('next')); assert.equal(d.getElementById('onwheel'), null, 'nothing is named yet, and the link gives nothing away');
    for (const [n, i] of [4, 0, 6, 1, 5, 2, 3].entries()) {
      click(d.querySelector(`#staff [data-degree="${i + 1}"]`)); click(d.querySelector(`#answers [data-kind="${['major', 'minor', 'minor', 'major', 'major', 'minor', 'diminished'][i]}"]`));
      const s = target(win); assert.equal(s.chords.length, n + 1); assert.deepEqual(wheelSays(s), laneSays(win)); if (n === 6) seen.add(/in the key of ([^.]*)\./.exec(s.words)![1]);
    }
  }
  assert.deepEqual([...seen].sort(), KEYS.map(keyWords).sort()); assert.deepEqual(win.__errors, []);
});

test('1298: when the attempts run out the lane shows every answer, and so does the link', () => {
  const win = openPage(QUIZ), d = win.document, click = (e: any): void => { e.dispatchEvent(new win.MouseEvent('click', { bubbles: true })); };
  click(d.getElementById('level-hard')); click(d.getElementById('next')); click(d.querySelector('#staff [data-degree="1"]')); click(d.querySelector('#answers [data-kind="minor"]'));
  const s = target(win); assert.equal(s.chords.length, 7); assert.deepEqual(wheelSays(s), laneSays(win));
});

test('1298: without a web address (the plugin gives the page a blob: URL) there is no link: it would lead nowhere', () => {
  for (const [html, name] of [[CHORDS, 'chords'], [QUIZ, 'quiz']] as const) {
    const win: any = new Window({ url: 'about:blank' }); win.__earRandom = () => 0; const m = /<script>([\s\S]*?)<\/script>/.exec(html)!; win.document.write(html.replace(m[0], '')); win.eval(m[1]); const d = win.document, click = (e: any): void => { e.dispatchEvent(new win.MouseEvent('click', { bubbles: true })); };
    if (name === 'quiz') { click(d.getElementById('level-hard')); click(d.getElementById('next')); click(d.querySelector('#staff [data-degree="1"]')); click(d.querySelector('#answers [data-kind="minor"]')); }
    assert.ok(d.querySelectorAll('#lane span').length >= 7, 'the lane is drawn'); assert.equal(d.getElementById('onwheel'), null, name);
  }
});

test('1298: a wheel with Play is never taller than its frame leaves room for: 44 px for the button and the page; without Play it is as it was', () => {
  const size = (hash: string): string => { const w = openPage(WHEEL, hash); assert.deepEqual(w.__errors, []); return w.document.querySelector('.wheelbox').getAttribute('style') ?? ''; };
  assert.match(size('#locked&play&key=C&chords=I,ii,V'), /max-width: min\(348px, calc\(100vh - 44px\)\)/); assert.doesNotMatch(size('#locked&key=C&chords=I,ii,V'), /calc/); assert.match(WHEEL, /\.wheelbox \{ max-width: 348px; /);
});

test('1298: taking the step back gives the three pages of before, byte for byte', () => {
  assert.equal(sha(undoThrough(CHORDS, '1298')), '89f80e4afc4c9f8dba8f9244e1ad37353332f64f2cfcc271c314e2af231bcb05'); assert.equal(sha(undoThrough(QUIZ, '1298')), 'f19c59ea56c8c2e2f2db30758d90042bfbd753c8aba8a49f9df5eaa3860ab132'); assert.equal(sha(undoThrough(WHEEL, '1298')), 'c1d0b3a943ae9647edeb6dc2ccadfed9f7155b1be3112300c7d5f4dba4edeb7d');
});
