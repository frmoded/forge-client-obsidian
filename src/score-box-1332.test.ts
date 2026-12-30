// 2026-12-30-1332 - the score editor: a larger zoom makes the box wider, up to the frame, before it scrolls; the open panels (Mixer, Palettes, Properties) are there again when the page is built again (the app goes from light to dark). Widths and bars per line in real Chrome: scripts/dev/measure-score-box-1332.mjs.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';

import { buildScoreEdit, SCORE_EDIT_FILE } from '../scripts/dev/make-score-edit.mjs';
import { openPage } from './test-support/staff-names-1251.ts';

const BUNDLE = path.resolve(import.meta.dirname, '../assets/vaults/music-theory'), html = fs.readFileSync(path.join(BUNDLE, SCORE_EDIT_FILE), 'utf8');
const NAMES: Record<string, string> = { Up: 'ArrowUp', Down: 'ArrowDown', Left: 'ArrowLeft', Right: 'ArrowRight', Esc: 'Escape', Space: ' ' };
const event = (word: string): any => { const cmd = word.includes('cmd+'), shift = word.includes('shift+'), alt = word.includes('alt+'), k = word.replace(/^(cmd\+|shift\+|alt\+)+(?=.)/, ''); return { key: NAMES[k] ?? (/^[A-Z]$/.test(k) && !shift ? k.toLowerCase() : k), cmd, shift, alt }; };
/** The editor in a page of its own, or (framed) inside a host that answers what it keeps. */
const page = (framed = false): any => {
  const told: any[] = [], parent = { postMessage: (m: any): void => { if (m.type === 'widget-state') told.push(JSON.parse(JSON.stringify(m.state))); } }, hosted = html.replaceAll('window.parent', 'window.__parent').replace('window.addEventListener("message", ', 'window.__on("message", ').replace('"use strict";', '"use strict"; window.__parent = window.__host; window.__on = function (t, f) { window.__receive = f; };');
  const w = framed ? openPage(hosted, '', { __host: parent }) : openPage(html), d = w.document, sheet = d.getElementById('sheet');
  return { w, told, press: (keys: string): void => { for (const k of keys.split(' ')) { const e = event(k); sheet.dispatchEvent(new w.KeyboardEvent('keydown', { key: e.key, metaKey: e.cmd, shiftKey: e.shift, altKey: e.alt, bubbles: true, cancelable: true })); } assert.deepEqual(w.__errors, []); },
    pick: (what: string, v: string): void => { const c = d.querySelector(`[data-set=${what}]`); c.value = v; c.dispatchEvent(new w.Event('change', { bubbles: true })); }, data: (): any => { d.getElementById('copy').click(); return JSON.parse(d.getElementById('text').value); },
    answer: (state: any): void => { w.__receive({ data: { type: 'widget-state', key: 'score', state, files: true }, source: parent }); } };
};
const PANELS = ['mixer', 'palette', 'props'], open = (p: any): string[] => PANELS.filter((id) => !p.w.document.getElementById(id).hidden), last = (p: any): any => p.told.at(-1);
/** The page built again by its host: a new one, given what the old one told last. */
const again = (p: any): any => { const q = page(true); q.answer(last(p)); assert.deepEqual(q.w.__errors, []); return q; };

test('1332: an open Mixer is open again after the page is built again, with its values; a closed one stays closed', () => {
  const p = page(true); p.answer(null); p.press('N 5 C D E F Esc F10'); const d = p.w.document, slider = d.querySelector('#mixer [data-strip=master] input'); slider.value = '-12'; slider.dispatchEvent(new p.w.Event('input', { bubbles: true })); d.querySelector('#mixer [data-strip=upper] [data-do=mute]').click(); assert.deepEqual(open(p), ['mixer']);
  const q = again(p), e = q.w.document; assert.deepEqual(open(q), ['mixer']); assert.equal(e.getElementById('faders').getAttribute('aria-pressed'), 'true'); assert.equal(e.querySelector('#mixer [data-strip=master] input').value, '-12'); assert.equal(e.querySelector('#mixer [data-strip=master] output').textContent, '−12 dB'); assert.equal(e.querySelector('#mixer [data-strip=upper] [data-do=mute]').getAttribute('aria-pressed'), 'true'); assert.equal(e.getElementById('msg').textContent, 'Your score is back.');
  q.press('F10'); assert.deepEqual(open(q), []); assert.equal(last(q).open, undefined); assert.deepEqual(open(again(q)), []);
});
test('1332: the palettes and the properties too, by key and by button; all three at once', () => {
  const p = page(true); p.answer(null); p.press('N 5 C D Esc F9'); assert.deepEqual(last(p).open, ['palette']); p.w.document.getElementById('settings').click(); p.w.document.getElementById('faders').click(); const q = again(p); assert.deepEqual(open(q), PANELS); for (const b of ['faders', 'palettes', 'settings']) assert.equal(q.w.document.getElementById(b).getAttribute('aria-pressed'), 'true', b);
});
test('1332: an empty score keeps its open panel and what the Mixer says; with everything closed nothing is kept, as before', () => {
  const p = page(true); p.answer(null); p.press('F10'); assert.deepEqual(last(p), { v: 1, open: ['mixer'] }); p.w.document.getElementById('click').click(); assert.equal(last(p).desk.click, true); const q = again(p); assert.deepEqual(open(q), ['mixer']); assert.equal(q.w.document.getElementById('click').getAttribute('aria-pressed'), 'true'); assert.equal(q.w.document.getElementById('msg').textContent, page().w.document.getElementById('msg').textContent, 'no score came back, so it does not say so'); q.press('F10'); assert.equal(last(q), null);
});
test('1332: what is no panel is not opened; a page that has a score already keeps its own look', () => {
  for (const wrong of ['mixer', ['keys', 'wrap', 7, null], {}, 7]) { const p = page(true); p.answer({ v: 1, open: wrong }); assert.deepEqual(p.w.__errors, []); assert.deepEqual(open(p), []); assert.equal(p.w.document.getElementById('wrap').hidden, false); }
  const p = page(true); p.press('N 5 C'); p.answer({ v: 1, open: ['mixer'] }); assert.deepEqual(open(p), []);
});
test('1332: how far the box is scrolled is kept and given back', () => {
  const p = page(true); p.answer(null); p.press('N 5 C D E F Esc cmd+= cmd+= cmd+= cmd+='); const sheet = p.w.document.getElementById('sheet'); sheet.scrollLeft = 120; p.press('F10'); assert.equal(last(p).left, 120); assert.equal(again(p).w.document.getElementById('sheet').scrollLeft, 120);
});
test('1332: the zoom is told to the box, which takes it for its width; the page is what the script makes', () => {
  const p = page(); p.press('N 5 C D cmd+= cmd+='); const d = p.w.document; assert.equal(d.getElementById('sheet').style.getPropertyValue('--zoom'), '1.5'); assert.equal(d.getElementById('paper').style.width, '150%'); assert.ok(d.getElementById('wrap').classList.contains('zoomed')); p.press('cmd+0'); assert.equal(d.getElementById('wrap').classList.contains('zoomed'), false);
  assert.equal(html, buildScoreEdit(BUNDLE));
});
test('1332: with a panel open the chosen notes are chosen again; with all closed nothing about it is kept; a wrong choice is not taken', () => {
  const p = page(true), who = (x: any): string => x.w.document.getElementById('who').textContent; p.answer(null); p.press('N 5 C D E F G Esc Esc Left shift+Left'); assert.equal(last(p).sel, undefined); p.w.document.getElementById('settings').click(); const kept = last(p); assert.equal(kept.sel.length, 2); assert.match(who(p), /^2 chosen/);
  const q = again(p); assert.equal(who(q), who(p)); assert.deepEqual(last(q), kept); for (const sel of [[0, 99], [-1, 0], [0.5, 1], 'ab', [1]]) { const r = page(true); r.answer({ ...kept, sel }); assert.deepEqual(r.w.__errors, []); assert.match(who(r), /^Nothing is chosen/, JSON.stringify(sel)); }
});
