// 2026-12-28-1312 - the Play button of the locked scores stands in ONE place, over the staff at its left edge, where the score editor has its own; and the tuning menu of the interval widget has room for the tuning's name.
// Where they really stand, and how high every line is, is measured in real Chrome: scripts/dev/measure-play-button-1312.mjs.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { Window } from 'happy-dom';

import { undoThrough, undoTo } from './test-support/page-undo-registry.ts';
import { pagePath } from '../scripts/dev/retired-pages.mjs';

const VAULT = path.resolve(import.meta.dirname, '../assets/vaults/music-theory'), read = (f: string): string => fs.readFileSync(pagePath(path.join(VAULT, f)), 'utf8'), SCORE = 'scales/resources/html/score_show.html', INTERVAL = 'music_instruments/resources/html/interval_widget.html', KEYS = 'tuning/resources/html/tuning_keyboard.html', INSTRUMENTS = 'music_instruments/resources/html/instruments.html', CHOSEN = 'scales/resources/html/scale_build_chosen.html';
function open(html: string, hash: string): any { const win: any = new Window({ url: `http://localhost/${hash}` }); win.document.write(html.replace(/<script>[\s\S]*?<\/script>/, '')); win.eval(/<script>([\s\S]*?)<\/script>/.exec(html)![1]!); return win.document; }
const walk = (dir = '.'): string[] => fs.readdirSync(path.join(VAULT, dir), { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name)) : e.name.endsWith('.md') ? [path.join(dir, e.name)] : []));

test('1312: in every locked score of the notes the Play button is the first thing in the page and the staff the second; a score without Play is the staff alone', () => {
  const lines = walk().flatMap((f) => [...read(f).matchAll(/^(?:> )?scales\/resources\/html\/score_show\.html(#\S+)$/gm)].map((m) => m[1]!)); assert.ok(lines.length >= 12, `${lines.length} lines`);
  for (const hash of [...lines, '#locked&key=C&scale=major&play', '#locked&chord=Am&play']) { const d = open(read(SCORE), hash); assert.deepEqual([...d.getElementById('wrap').children].filter((n: any) => n.className !== 'sr').map((n: any) => n.id), hash.includes('&play') ? ['play', 'staff'] : ['staff'], hash); }
});
test('1312: the button stands at the left edge, as the score editor has it: no middle, a gap under it and none over it', () => {
  assert.match(read(SCORE), /^  button \{ display: block; margin: 0 0 6px; /m); assert.doesNotMatch(read(SCORE), /button \{[^}]*auto/);
  const e = read('scales/resources/html/score_edit.html'); assert.ok(e.indexOf('id="play"') < e.indexOf('id="staff"')); assert.match(e, /\.row \{ display: flex; flex-wrap: wrap;/);
});
test('1312: the interval widget: under 446 px the tuning menu has at least 160 px, on a line of its own when the tabs leave less', () => {
  assert.match(read(INTERVAL), /@media \(max-width: 445px\) \{ \.top \{ flex-wrap: wrap; \} \.top select \{ flex-basis: 160px; \} \}/); assert.doesNotMatch(read(INTERVAL), /flex-basis: 100px/);
});
test('1312: the tuning keyboard and a locked instrument: under 280 px the tuning menu is as wide as the page at most (it stood 57 px out of a 216 px frame)', () => {
  assert.match(read(KEYS), /^  @media \(max-width: 279px\) \{ select \{ max-width: 100%; \} \}/m); assert.match(read(INSTRUMENTS), /^  @media \(max-width: 279px\) \{ \.locked select \{ max-width: 100%; \} \}/m);
});
test('1312: the page with chosen scales: under 280 px the first row has no labels, so the Random button stays inside (it stood 24 px out of a 216 px frame); both menus keep their names', () => {
  assert.match(read(CHOSEN), /^  @media \(max-width: 279px\) \{ #choose label \{ display: none; \} \}/m); for (const id of ['tonic', 'scale']) assert.match(read(CHOSEN), new RegExp(`<select id="${id}" aria-label="\\w+"`));
});
test('1312: taken back, the five pages are what they were; every other page is not touched', () => {
  for (const f of [SCORE, INTERVAL, KEYS, INSTRUMENTS, CHOSEN]) { const now = undoTo(read(f), '1312'), before = undoThrough(read(f), '1312'); assert.notEqual(before, now, f); assert.equal(undoThrough(before, '1312'), before, `${f}: twice`); }
  assert.match(undoThrough(read(SCORE), '1312'), /button \{ display: block; margin: 6px auto 0;/); assert.match(undoThrough(read(SCORE), '1312'), /\$\("wrap"\)\.appendChild\(b\); \}/); assert.match(undoThrough(read(INTERVAL), '1312'), /\.top select \{ flex-basis: 100px; \}/);
  const other = read('music_instruments/resources/html/piano_keyboard.html'); assert.equal(undoThrough(other, '1312'), undoTo(other, '1312'));
});
