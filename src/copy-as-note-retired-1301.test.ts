// 2026-12-25-1301 (retry of 1289; the driver, 2026-12-24): "Copy as note" left the Time board (circle_to_score.html); "Copy as lane" (1280) and the sentence that uses a lane (1281) are the way from the board to a score. The board's own drum bar, its line and its sound stay (1250, 1253). Real Chrome: scripts/dev/measure-copy-as-lane-1280.mjs, scripts/dev/measure-drum-line-1250.mjs.
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { Window } from 'happy-dom';

import { buildCircleToScore } from '../scripts/dev/make-circle-to-score.mjs';
import { lnRead } from './chord-lane-core.mjs';
import { pureOf } from './test-support/interval-ear-core-checks.ts';
import { undoThrough, undoTo } from './test-support/page-undo-registry.ts';
import { audioStub } from './test-support/web-audio-stub.ts';

const VAULT = path.resolve(import.meta.dirname, '../assets/vaults/music-theory'), HTML = buildCircleToScore(VAULT), script = /<script>([\s\S]*?)<\/script>/.exec(HTML)![1], page: any = pureOf(script), plain = (x: unknown): any => JSON.parse(JSON.stringify(x));
const bar = (ring: string, sector: number, beats = 4) => ({ seat: { ring, sector }, beats });

test('1301.1 the button, its text, the writer of a Description and a Recipe, and the hashes only it needed are gone; no page and no note of the vault speaks of it', () => {
  assert.doesNotMatch(HTML, /cs-copy\b|csNoteText|csSha|csPitch|CS_NOTE_VOICES|# Recipe|# Description|source_facet|chord_stream|play_at_offsets|voices_list|\[\[[a-z_]+\]\]/); assert.equal(fs.readFileSync(path.join(VAULT, 'circle_of_fifths/resources/html/circle_to_score.html'), 'utf8'), HTML);
  const files = fs.readdirSync(VAULT, { recursive: true, encoding: 'utf8' }).filter((f) => /\.(html|md|json)$/.test(f)); assert.ok(files.length > 60); for (const f of files) assert.doesNotMatch(fs.readFileSync(path.join(VAULT, f), 'utf8'), /copy as note/i, f);
});

test('1301.2 the board as data is its key, its tempo and its chords; the drums are the page\'s own', () => {
  assert.deepEqual(plain(page.csBoardData([bar('major', 1, 2), bar('minor', 0, 1)], page.csKey('0'), 90)), { key: 'C major', tempo_bpm: 90, bars: [{ chord: 'G', beats: 2 }, { chord: 'Am', beats: 1 }] });
});

test('1301.3 the box that "Copy as lane" kept: read only, all of its text selected, also when the copy throws; a new tempo puts the old text away; the drums make no difference to a lane', () => {
  const stub = audioStub(), win: any = new Window({ url: 'http://localhost/' }), doc = win.document, got: string[] = [], M = '  mount($("app"), { ask: true });'; let answer = (): boolean => true; win.AudioContext = stub.Ctx; win.__schedule = () => 1; win.__unschedule = () => {};
  doc.execCommand = () => { const t = doc.getElementById('cs-note'); got.push(t.value.slice(t.selectionStart, t.selectionEnd)); return answer(); };
  doc.write(HTML.replace(/<script>[\s\S]*?<\/script>/, '')); win.__cfg = { ask: true, tempo: 90, bars: [bar('major', 0), bar('major', 1)] }; assert.equal(script.split(M).length, 2); win.eval(script.replace(M, '  mount($("app"), window.__cfg);'));
  const $ = (id: string): any => doc.getElementById(id), click = (id: string): void => { $(id).dispatchEvent(new win.MouseEvent('click', { bubbles: true })); };
  assert.equal($('cs-copy'), null); click('cs-lane'); assert.equal($('cs-note').readOnly, true); assert.equal(got[0], $('cs-note').value); assert.equal((lnRead(got[0]) as any).ok, true);
  answer = () => { throw new Error('refused'); }; click('cs-lane'); assert.equal($('cs-copied').textContent, 'The text is selected: press Cmd+C or Ctrl+C to copy it.');
  click('cs-drums'); answer = () => true; click('cs-lane'); assert.equal(got.at(-1), got[0]);
  $('cs-tempo').value = '140'; $('cs-tempo').dispatchEvent(new win.Event('input', { bubbles: true })); assert.equal($('cs-notebox').hidden, true); click('cs-lane'); assert.equal((lnRead(got.at(-1)!) as any).lane.tempo_bpm, 140);
});

test('1301.4 with 1301 taken back the page is the one of music-theory 0.11.268, byte for byte', () => {
  const was = undoThrough(HTML, '1301'); assert.deepEqual([Buffer.byteLength(was), crypto.createHash('sha256').update(was).digest('hex').slice(0, 16)], [147945, '78e2ebedb0b1a92e']); assert.equal(Buffer.byteLength(undoTo(HTML, '1301')), 142374); assert.match(was, /id="cs-copy"/);
});
