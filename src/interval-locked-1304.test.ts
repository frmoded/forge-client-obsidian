// 2026-12-28-1304 - the interval widget from its embed line: `interval_widget.html#tab=explore&locked` stands for the older page Two notes (interval_pair.html), `#tab=explore&locked&steps` for Whole steps and half steps (whole_half_steps.html).
//   * the settings (ivAsk): what is read, what is refused and with which sentence;
//   * the locked page against the OLD page, both run in a DOM and clicked the same way, for EVERY pair of the 13 keys: the same words, the same lit keys, the same W and H, and the same frequencies at the same times;
//   * a tab alone (`#tab=shift&locked`), a tab to open on (`#tab=chart`), and the page without settings as it was.
// How it LOOKS (the same pixels, the same height) is measured in real Chrome: scripts/dev/measure-merged-pages.mjs.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import vm from 'node:vm';
import { Window } from 'happy-dom';

import { audioStub } from './test-support/web-audio-stub.ts';
import { resolveVaultFile } from './test-support/vault-source.ts';
import { retiredFile } from '../scripts/dev/retired-pages.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');
const text = (page: string): string => { const r = resolveVaultFile('music-theory', `music_instruments/resources/html/${page}.html`, { cwd: ROOT, allowDisagreement: true }) ?? retiredFile(`music_instruments/resources/html/${page}.html`); assert.ok(r, `${page} is not in the sibling vault or the bundle`); return fs.readFileSync(r.path, 'utf8'); };
const scriptOf = (h: string): string => /<script>([\s\S]*?)<\/script>/.exec(h)![1]!;

function open(page: string, hash = ''): any {
  const errors: string[] = [], html = text(page), win: any = new Window({ url: `http://localhost/${hash}` });
  win.console.error = (...a: unknown[]) => { errors.push(a.map(String).join(' ')); }; win.addEventListener('error', (e: any) => errors.push(String(e.message ?? e)));
  const stub = audioStub(); win.AudioContext = stub.Ctx; win.Float32Array = Float32Array;
  win.document.write(html.replace(/<script>[\s\S]*?<\/script>/, '')); win.eval(scriptOf(html));
  const $ = (s: string): any => win.document.querySelector(s), $$ = (s: string): any[] => [...win.document.querySelectorAll(s)];
  const key = (m: number): any => $$('.key').find((k) => k.getAttribute('data-midi') === String(m)), tap = (m: number): void => { key(m).dispatchEvent(new win.MouseEvent('click', { bubbles: true })); };
  const lit = (cls: string): string[] => $$(`.key.${cls}`).map((k) => k.getAttribute('data-midi')).sort();
  const play = (): string[] => { const n = stub.all.length; $('#play').click(); return stub.all.slice(n).map((hz, i) => `${hz.toFixed(6)} at ${stub.allTimes[n + i]}`); };      // every oscillator, 20 to a note
  const state = (): unknown => [$('#readout').textContent, $('#play').disabled, $('#mode').textContent, lit('held'), lit('between'), $$('.chip').map((c) => c.textContent)];
  return { win, $, $$, errors, tap, play, state };
}

test('ivAsk reads the tab, locked and steps, and says in a sentence what it cannot read', () => {
  const mod: { exports: any } = { exports: {} }; vm.runInNewContext(scriptOf(text('interval_widget')), { module: mod, Math, Array, Object, Float32Array, isFinite });
  const ask = (h: string): any => { const x = mod.exports.ivAsk(h); return x && JSON.parse(JSON.stringify(x)); };
  assert.equal(ask(''), null); assert.equal(ask('#'), null);
  assert.deepEqual(ask('#tab=explore&locked'), { tab: 'Explore', locked: true, steps: false });
  assert.deepEqual(ask('#tab=explore&locked&steps'), { tab: 'Explore', locked: true, steps: true });
  assert.deepEqual(ask('#tab=Shift'), { tab: 'Shift', locked: false, steps: false });
  for (const [h, re] of [['#locked', /needs a tab.*explore, chart, trainer, shift/], ['#tab=play', /needs a tab/], ['#tab=shift&locked&steps', /steps goes with tab=explore&locked/], ['#tab=explore&steps', /steps goes with/], ['#tab=chart&keys=2', /no setting "keys"/]] as const) assert.match(ask(h).message, re, h);
});

for (const [page, hash, steps] of [['interval_pair', '#tab=explore&locked', false], ['whole_half_steps', '#tab=explore&locked&steps', true]] as const) {
  test(`${page}: the locked page starts, answers and sounds as the old page does, for every pair of the 13 keys`, () => {
    const a = open(page), b = open('interval_widget', hash); assert.deepEqual([a.errors, b.errors], [[], []]);
    const same = (what: string): void => assert.deepEqual(b.state(), a.state(), what), both = (f: (p: any) => void): void => { f(a); f(b); };
    assert.deepEqual(b.$$('.key').map((k: any) => k.getAttribute('data-midi')), a.$$('.key').map((k: any) => k.getAttribute('data-midi'))); assert.equal(b.$$('.key').length, 13);
    assert.deepEqual(b.$$('button').map((x: any) => x.textContent), ['Play', 'Play: up']); assert.equal(b.$$('select').length, 0, 'no tuning menu'); assert.equal(b.$$('.tab').length, 0, 'no tabs');
    same('at the start'); let pairs = 0;
    for (let m = 60; m <= 72; m++) for (let n = 60; n <= 72; n++) {
      both((p) => p.tap(m)); same(`${m}`); both((p) => p.tap(n)); same(`${m}, ${n}`); pairs++;
      if (m === n && !steps) { both((p) => p.tap(m)); both((p) => p.tap(m === 72 ? 71 : m + 1)); same('after the same key twice'); }       // the first key again cleared it
    }
    assert.equal(pairs, 169);
    for (const [m, n] of [[60, 67], [72, 61], [65, 65]] as const) { if (m === n && !steps) continue; both((p) => { p.tap(m); p.tap(n); }); same('before Play');
      for (let i = 0; i < 2; i++) { const x = a.play(), y = b.play(); assert.equal(x.length, m === n ? 20 : 40); assert.deepEqual(y, x, `${m}, ${n}: ${a.$('#mode').textContent}`); both((p) => p.$('#mode').click()); same('after the mode'); } }
    if (steps) assert.equal(b.$('#note').textContent, a.$('#note').textContent); else assert.equal(b.$('#note'), null);
    assert.deepEqual([a.errors, b.errors], [[], []]);
  });
}

test('a tab alone, a tab to open on, a line that cannot be read, and the page without settings', () => {
  const shown = (p: any): string[] => p.$$('section').filter((s: any) => !s.hidden).map((s: any) => s.id), locked = (p: any): boolean => p.win.document.body.classList.contains('locked');
  const none = open('interval_widget'); assert.deepEqual([shown(none), locked(none), none.$$('.tab').length], [['pExplore'], false, 4]);
  for (const [t, id] of [['explore', 'pExplore'], ['chart', 'pChart'], ['trainer', 'pTrainer'], ['shift', 'pShift']] as const) { const p = open('interval_widget', `#tab=${t}`); assert.deepEqual([shown(p), locked(p), p.errors], [[id], false, []]); assert.equal(p.$('.tab[aria-selected="true"]').textContent.toLowerCase(), t); }
  const s = open('interval_widget', '#tab=shift&locked'); assert.deepEqual([shown(s), locked(s), s.errors], [['pShift'], true, []]); assert.match(text('interval_widget'), /\.locked \.top \{ display: none; \}/);
  const bad = open('interval_widget', '#tab=play'); assert.match(bad.$('.wrap').textContent, /^This page needs a tab/); assert.equal(bad.$('svg'), null); assert.deepEqual(bad.errors, []);
});
