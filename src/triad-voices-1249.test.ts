// 2026-12-23-1249 (driver, "[3.1]"): the Instrument dropdown of the two triad pages changes the SOUND: the piano keeps the piano voice; the guitar, the mandolin and the lute are plucked, each with its own kind of the shared plucked voice (music_instruments/resources/html/guitar_fretboard.html
// and its sisters, the same block byte for byte). 1243 drew four instruments and played every one as a piano. The notes and their times are 1243's. Written and run red before the pages changed. How the four SOUND (peak, decay, centroid): real Chrome, scripts/dev/measure-triad-voices-1249.mjs.
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { Window } from 'happy-dom';

import { gadgetSha } from './test-support/gadget-shas.ts';
import { undoThrough, undoTo } from './test-support/page-undo-registry.ts';
import { audioStub } from './test-support/web-audio-stub.ts';
import { pagePath } from '../scripts/dev/retired-pages.mjs';

const BUNDLE = path.resolve(import.meta.dirname, '../assets/vaults/music-theory'), T = 'triads/resources/html/', M = 'music_instruments/resources/html/';
const SCALE = T + 'triad_from_a_scale.html', DEGREE = T + 'triad_from_a_scale_by_degree.html', KINDS = T + 'triad_kinds.html', KEY = 'chord_progressions/resources/html/chords_of_a_key.html';
const read = (f: string): string => fs.readFileSync(pagePath(path.join(BUNDLE, f)), 'utf8'), sha = (t: string): string => crypto.createHash('sha256').update(t).digest('hex');
const blockOf = (h: string, name: string): string => { const a = h.indexOf(`  // ==== ${name} BEGIN`), e = h.indexOf(`  // ==== ${name} END`); assert.ok(a > 0 && e > a, `no "${name}" block`); return h.slice(a, h.indexOf('\n', e)); };
type Note = { voice: string; hz: number; at: number; length: number; level: number };
/** The page with a line at the top of each voice that notes the call (the voice itself still runs, on the Web Audio stub). */
function open(file: string) {
  const errors: string[] = [], notes: Note[] = [], stub = audioStub(), win: any = new Window({ url: 'http://localhost/' });
  win.console.error = (...a: unknown[]) => { errors.push(a.map(String).join(' ')); }; win.AudioContext = class extends stub.Ctx { close() {} }; win.__schedule = () => 1; win.__note = (n: Note) => { notes.push(n); };
  const h = read(file), m = /<script>([\s\S]*?)<\/script>/.exec(h)!; let code = m[1], spied = 0;
  code = code.replace(/^  function (piano|plucked)Voice\((ctx, destination, hz, when, length, velocity(?:, kind)?, level(?:, params)?)\) \{$/gm, (l, v) => { spied++; return `${l}\n    window.__note({ voice: ${v === 'piano' ? '"piano"' : 'kind'}, hz: hz, at: when, length: length, level: level });`; });
  win.document.write(h.replace(m[0], '')); win.eval(code);
  const d = win.document, click = (e: any): void => { notes.length = 0; e.dispatchEvent(new win.MouseEvent('click', { bubbles: true })); }, pick = (id: string, v: string): void => { const s = d.getElementById(id); s.value = v; s.dispatchEvent(new win.Event('change', { bubbles: true })); };
  return { d, errors, notes, spied, click, pick, midis: (): number[] => [...win.__tp.state().midis] };
}
const hzOf = (m: number): number => 440 * 2 ** ((m - 69) / 12), cents = (a: number, b: number): number => Math.abs(1200 * Math.log2(a / b));

test('1249.1 the instrument changes the voice: piano, guitar, mandolin and lute each sound with their own, in both pages; the notes of the triad and their times are the same in all four (2026-12-29-1323b, deliberate: a plucked instrument plays the three notes where a hand takes them, so an octave can differ from the staff)', () => {
  for (const f of [SCALE, DEGREE]) {
    const p = open(f); assert.equal(p.spied, 2, `${f}: both voices are on the page`);
    for (const inst of ['piano', 'guitar', 'mandolin', 'lute', 'piano']) for (const degree of f === DEGREE ? ['1', '6'] : ['-']) {
      if (degree !== '-') p.pick('degree', degree); p.pick('instrument', inst); assert.equal(p.d.getElementById('instrument').value, inst);
      for (const [button, times] of [['arp', [0, 0.45, 0.9]], ['tog', [0, 0, 0]]] as [string, number[]][]) {
        p.click(p.d.getElementById(button)); const where = `${f} ${inst} ${button} ${degree}`, n = p.notes; assert.equal(n.length, 3, where); assert.deepEqual(n.map((x) => x.voice), [inst, inst, inst], where);
        assert.deepEqual(n.map((x) => Math.round((x.at - n[0].at) * 1000) / 1000), times, where); const lit = [...p.d.querySelectorAll('#neck .dot.on')].map((d: any) => +d.getAttribute('data-midi')).sort((a, b) => a - b), want = inst === 'piano' ? p.midis() : lit; assert.deepEqual(want.map((m) => m % 12).sort(), p.midis().map((m) => m % 12).sort(), where); want.forEach((m, i) => assert.ok(cents(n[i].hz, hzOf(m)) < 0.01, where));
      }
    }
    assert.deepEqual(p.errors, []);
  }
});

test('1249.2 a press on a place of the neck sounds that place\'s own pitch on that instrument; a press on a piano key is the piano', () => {
  const p = open(SCALE);
  for (const [inst, low] of [['guitar', 40], ['mandolin', 55], ['lute', 43]] as [string, number][]) {
    p.pick('instrument', inst); const dots = [...p.d.querySelectorAll('#neck .dot')] as any[]; assert.ok(dots.length > 10); assert.ok(Math.min(...dots.map((d) => +d.getAttribute('data-midi'))) >= low);
    for (const dot of dots) { p.click(dot); assert.deepEqual(p.notes.map((n) => n.voice), [inst]); assert.ok(cents(p.notes[0].hz, hzOf(+dot.getAttribute('data-midi'))) < 0.01); }
  }
  p.pick('instrument', 'piano'); p.click(p.d.querySelector('#strip .key[data-midi="64"]')); assert.deepEqual(p.notes.map((n) => n.voice), ['piano']); assert.deepEqual(p.errors, []);
});

test('1249.3 three strings plucked together are each softer than one alone (1 over the root of three, as the instrument pages do), and one alone or in an arpeggio is at full level; the piano is as it was', () => {
  const p = open(SCALE), level = (inst: string, button: string): number[] => { p.pick('instrument', inst); p.click(p.d.getElementById(button)); return p.notes.map((n) => Math.round(n.level * 1000) / 1000); };
  for (const inst of ['guitar', 'mandolin', 'lute']) { assert.deepEqual(level(inst, 'tog'), [0.577, 0.577, 0.577]); assert.deepEqual(level(inst, 'arp'), [1, 1, 1]); }
  assert.deepEqual(level('piano', 'tog'), [1, 1, 1]); assert.deepEqual(level('piano', 'arp'), [1, 1, 1]);
});

test('1249.4 the plucked block is the instrument pages\' own, byte for byte, in the two pages with the dropdown and in no other; it has a kind for each of the three', () => {
  const block = blockOf(read(M + 'guitar_fretboard.html'), 'plucked voice'); assert.equal(sha(block), sha(blockOf(read(M + 'lute_fretboard.html'), 'plucked voice')));
  for (const f of [SCALE, DEGREE]) { assert.equal(sha(blockOf(read(f), 'plucked voice')), sha(block), f); assert.equal(read(f).split('plucked voice BEGIN').length, 2); assert.equal(open(f).d.querySelectorAll('#instrument option').length, 4); }
  for (const f of [KINDS, KEY]) { assert.equal(read(f).includes('pluckedVoice'), false, f); assert.equal(open(f).d.getElementById('instrument') === null, true, f); }
  for (const k of ['guitar', 'mandolin', 'lute']) assert.match(block, new RegExp(`^    ${k}: +\\{ gain`, 'm'));
});

test('1249.5 with 1249 taken back the two pages are the ones music-theory 0.11.239 shipped; the other two pages did not change at all', () => {
  for (const [f, was] of [[SCALE, 'ecfc94e1558237382f0c37a0de5b408bff7667eca6ad0fc2447735ebe741b6d4'], [DEGREE, '07e803b594ae1566b306cfba843f837808a031071bc96b88911ba4551c0869cd']]) { assert.equal(sha(undoThrough(read(f), '1249')), was, f); assert.notEqual(sha(read(f)), was, f); }
  for (const f of [KINDS, KEY]) { assert.equal(undoThrough(read(f), '1249'), undoTo(read(f), '1249'), `${f}: 1249 is not in it`); assert.equal(gadgetSha(f).whole, sha(read(f)), f); }   // their pins in the SHA table did not move (the FEEDBACK of 1249 names them)
});
