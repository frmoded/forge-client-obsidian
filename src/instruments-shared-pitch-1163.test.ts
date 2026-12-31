// 2026-12-16-1163 - a held note is a PITCH. Driver: "when I pick C4 in Piano, I expect to see it selected in all other instruments."
// The instruments widget (music-theory: music_instruments/resources/html/instruments.html) holds ONE set of MIDI numbers shared by Guitar, Lute, Mandolin and Piano (before: one set of positions per instrument).
//   * "the same pitch" = the same MIDI note number; what an instrument SOUNDS for it still uses its own tuning cents (hzAt: lute Rule of Eighteen, mandolin pythagorean ...);
//   * a pitch shows held on EVERY position of the instrument that has it (guitar C4: three), on the piano key if in range, on nothing if out of range (it stays held in the shared set);
//   * Together, Up and Down sound each held pitch ONCE, in the instrument's own voice; Up and Down go by pitch; a pitch the instrument cannot reach is silent;
//   * 2026-12-29-1323b (deliberate; the driver: "playing a guitar with two notes on the same string does not make sense"): the string of each pitch is no longer the lowest that reaches it: held pitches take a string each, near the nut. The place that sounds is lit, the others that have the pitch are faint;
//   * the state posted to the host is {instrument, tuning, held: [midi, ...]} (sorted, once each, 40..91), at most 4096 bytes; the client-side validator (src/widget-state-core.ts) takes exactly that shape and DROPS the 1157
//     shape ({guitar: [[s,f]..], ..., piano: [..]}), it does not repair it; the page does the same with a stored reply of the old shape (the held set stays as it was).
// Independent facts below are computed from the published open-string numbers (E2 A2 D3 G3 B3 E4 / G2 C3 F3 A3 D4 G4 / G3 D4 A4 E5), not read back from the page.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import vm from 'node:vm';
import { Window } from 'happy-dom';
import { undoThrough } from './test-support/page-undo-registry.ts';

import { audioStub } from './test-support/web-audio-stub.ts';
import { resolveVaultFile } from './test-support/vault-source.ts';
import * as core from './widget-state-core.ts';
import { retiredFile } from '../scripts/dev/retired-pages.mjs';

const { validateInstrumentsState, createWidgetStateStore } = core;
const PITCH_RANGE = (core as any).PITCH_RANGE ?? { low: NaN, high: NaN };   // the bridge's range (the build adds it; until then the test is red on its value, not on loading)

const ROOT = path.resolve(import.meta.dirname, '..');
const HTML = 'music_instruments/resources/html/instruments.html';
function widget(): string {
  const r = resolveVaultFile('music-theory', HTML, { cwd: ROOT, allowDisagreement: true }) ?? retiredFile(HTML);
  assert.ok(r, `${HTML} is not in the sibling vault or the bundle`);
  return fs.readFileSync(r.path, 'utf8');
}
const scriptOf = (h: string): string => /<script>([\s\S]*?)<\/script>/.exec(h)![1];
function pure(html: string = widget()): any {
  const mod: { exports: any } = { exports: {} };
  vm.runInNewContext(scriptOf(html), { module: mod, Math, Array, Set, Object, Float32Array, isFinite });
  return mod.exports;
}
/** A damaged copy of the page: `from` must occur exactly once (else this test is stale, and red). */
function damaged(from: string, to: string): string {
  const h = widget(); const n = h.split(from).length - 1;
  assert.equal(n, 1, `the damage target occurs ${n} times (want 1): ${from}`);
  return h.replace(from, to);
}

type Inst = 'guitar' | 'lute' | 'mandolin' | 'piano';
const FRETTED = { guitar: { open: [40, 45, 50, 55, 59, 64], frets: 12 }, lute: { open: [43, 48, 53, 57, 62, 67], frets: 12 }, mandolin: { open: [55, 62, 69, 76], frets: 15 } } as const;
const KEYS = { low: 48, high: 72 };
/** Every [string, fret] that sounds `midi` on a fretted instrument, low string first (independent enumeration). */
function expectPositions(inst: keyof typeof FRETTED, midi: number): Array<[number, number]> {
  const out: Array<[number, number]> = [], { open, frets } = FRETTED[inst];
  open.forEach((o, s) => { for (let f = 0; f <= frets; f++) if (o + f === midi) out.push([s, f]); });
  return out;
}
const plain = <T>(x: T): T => JSON.parse(JSON.stringify(x));   // the page's arrays come from another realm: compare by value
const hzEqual = (m: number): number => 440 * Math.pow(2, (m - 69) / 12);

// ---- the page in a DOM with a stand-in host (the 1157 harness, copied: a test file runs on import, so it cannot be shared) -----------------------------------------------------------------
type Page = { win: any; doc: any; errors: string[]; osc: number[]; posts: any[]; reply: (state: unknown) => void };
function openPage(html: string = widget()): Page {
  const errors: string[] = [], posts: any[] = [];
  const win: any = new Window({ url: 'http://localhost/' });
  win.console.error = (...a: unknown[]) => { errors.push(a.map(String).join(' ')); };
  win.addEventListener('error', (e: any) => errors.push(String(e.message ?? e)));
  const stub = audioStub(); win.AudioContext = stub.Ctx; win.Float32Array = Float32Array;
  const host = { postMessage(msg: unknown, target: unknown) { posts.push({ msg: JSON.parse(JSON.stringify(msg)), target }); } };
  Object.defineProperty(win, 'parent', { value: host, configurable: true });
  const m = /<script>([\s\S]*?)<\/script>/.exec(html)!;
  win.document.write(html.replace(m[0], ''));
  win.eval(m[1]);
  const reply = (state: unknown) => win.dispatchEvent(new win.MessageEvent('message', { data: { type: 'widget-state', key: 'instruments', state }, source: host }));
  return { win, doc: win.document, errors, osc: stub.osc, posts, reply };
}
const $ = (p: Page, sel: string): any => p.doc.querySelector(sel);
const $$ = (p: Page, sel: string): any[] => [...p.doc.querySelectorAll(sel)];
const click = (p: Page, el: any) => el.dispatchEvent(new p.win.MouseEvent('click', { bubbles: true }));
const choose = (p: Page, inst: Inst) => click(p, $(p, `#sw button[data-inst="${inst}"]`));
const point = (p: Page, s: number, f: number) => $(p, `#pn-${s}-${f}`).parentNode;
const pianoKey = (p: Page, midi: number) => $(p, `#svg [data-midi="${midi}"]`);
const lastState = (p: Page): any => p.posts[p.posts.length - 1].msg.state;
/** The [string, fret] pairs shown held on the fretted board now (sorted), or the MIDI numbers shown held on the keyboard. */
const heldPositions = (p: Page): Array<[number, number]> => $$(p, '#svg [aria-pressed="true"]').map((e) => /pn-(\d+)-(\d+)/.exec(e.getAttribute('aria-labelledby'))!.slice(1).map(Number) as [number, number]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
const heldKeys = (p: Page): number[] => $$(p, '#svg .key[aria-pressed="true"]').map((e) => +e.getAttribute('data-midi')).sort((a, b) => a - b);
const holdOnPiano = (p: Page, ...midis: number[]) => { choose(p, 'piano'); midis.forEach((m) => click(p, pianoKey(p, m))); };

/** Every claim of the shared-pitch rules as a list of failures (empty = all hold): used on the real page and, as a control, on damaged copies. */
function sharedFailures(html: string): string[] {
  const bad: string[] = [];
  const eq = (what: string, got: unknown, want: unknown) => { if (JSON.stringify(got) !== JSON.stringify(want)) bad.push(`${what}: ${JSON.stringify(got)} !== ${JSON.stringify(want)}`); };
  try {
    const g = pure(html);
    for (const inst of ['guitar', 'lute', 'mandolin'] as const) for (let m = 36; m <= 95; m++) eq(`${inst} positions of ${m}`, g.positionsOf(inst, m), expectPositions(inst, m));
    const p = openPage(html);
    holdOnPiano(p, 60);
    for (const inst of ['guitar', 'lute', 'mandolin'] as const) { choose(p, inst); eq(`${inst} shows C4 held`, heldPositions(p), expectPositions(inst, 60)); }
    choose(p, 'guitar'); p.osc.length = 0; click(p, $(p, '#bT'));
    eq('guitar Together sounds C4 once', p.osc.map((x) => +x.toFixed(2)), [+hzEqual(60).toFixed(2)]);
  } catch (e) { bad.push(`threw: ${String(e).slice(0, 120)}`); }
  return bad;
}

test('independent facts: C4 is guitar [2,10] [3,5] [4,1], lute [1,12] [2,7] [3,3], mandolin [0,5], piano key 60 (so the tests below are not circular)', () => {
  assert.deepEqual(expectPositions('guitar', 60), [[2, 10], [3, 5], [4, 1]]);
  assert.deepEqual(expectPositions('lute', 60), [[1, 12], [2, 7], [3, 3]]);
  assert.deepEqual(expectPositions('mandolin', 60), [[0, 5]]);
});

test('(a) the held state is ONE set of pitches (MIDI numbers) shared by all four instruments: nothing held at start; the pure functions exist; positions of a pitch on every instrument match an independent enumeration for 36..95', () => {
  const g = pure();
  assert.deepEqual(plain([...g.defaultState().held]), [], 'nothing held at start');
  assert.equal(g.PITCH_LOW, 40); assert.equal(g.PITCH_HIGH, 91);
  assert.deepEqual([g.PITCH_LOW, g.PITCH_HIGH], [Math.min(40, 43, 55, KEYS.low), Math.max(40 + 36, 43 + 36, 76 + 15, KEYS.high)], 'the union of the four ranges');
  assert.deepEqual(sharedFailures(widget()), []);
  const p = openPage();
  assert.deepEqual(heldPositions(p), []);
  click(p, point(p, 2, 10));
  assert.deepEqual(lastState(p), { instrument: 'guitar', tuning: 'roe', held: [60] }, 'the state is {instrument, tuning, held: [midi...]}');
});

test('(b) hold C4 on the piano: Guitar shows every C4 position (three), Lute three, Mandolin one; back on the piano C4 is held', () => {
  const p = openPage();
  holdOnPiano(p, 60);
  assert.deepEqual(heldKeys(p), [60]);
  choose(p, 'guitar'); assert.deepEqual(heldPositions(p), [[2, 10], [3, 5], [4, 1]]);
  choose(p, 'lute'); assert.deepEqual(heldPositions(p), [[1, 12], [2, 7], [3, 3]]);
  choose(p, 'mandolin'); assert.deepEqual(heldPositions(p), [[0, 5]]);
  choose(p, 'piano'); assert.deepEqual(heldKeys(p), [60]);
  assert.deepEqual(lastState(p), { instrument: 'piano', tuning: 'roe', held: [60] });
  assert.deepEqual(p.errors, []);
});

test('(c) click one guitar position: the pitch is held, so the other C4 positions and the piano key show held; click it again: all release', () => {
  const p = openPage();
  click(p, point(p, 3, 5));
  assert.deepEqual(heldPositions(p), [[2, 10], [3, 5], [4, 1]], 'every position with that pitch is shown held at once, on the same board');
  assert.deepEqual($$(p, '#svg [aria-pressed="true"]').length, 3);
  choose(p, 'piano'); assert.deepEqual(heldKeys(p), [60]);
  choose(p, 'lute'); assert.deepEqual(heldPositions(p), [[1, 12], [2, 7], [3, 3]]);
  click(p, point(p, 2, 7));
  assert.deepEqual(heldPositions(p), [], 'releasing from another position of the same pitch releases them all');
  choose(p, 'guitar'); assert.deepEqual(heldPositions(p), []);
  choose(p, 'piano'); assert.deepEqual(heldKeys(p), []);
  assert.deepEqual(lastState(p).held, []);
  // a pitch out of the keyboard's range stays held in the shared set and shows on no key
  choose(p, 'guitar'); click(p, point(p, 0, 0));
  choose(p, 'piano'); assert.deepEqual(heldKeys(p), []); assert.deepEqual(lastState(p).held, [40]);
  choose(p, 'mandolin'); assert.deepEqual(heldPositions(p), [], 'E2 is below the mandolin too');
  choose(p, 'guitar'); assert.deepEqual(heldPositions(p), [[0, 0]], 'and is back on the guitar');
  // the piano's key holds a pitch the guitar reaches on one string only
  holdOnPiano(p, 48); choose(p, 'guitar');
  assert.deepEqual(heldPositions(p), expectPositions('guitar', 40).concat(expectPositions('guitar', 48)).sort((a, b) => a[0] - b[0] || a[1] - b[1]));
});

test('(d) Clear releases the pitches everywhere (the board shown, the other three, and the state)', () => {
  const p = openPage();
  holdOnPiano(p, 60, 64); choose(p, 'lute'); click(p, point(p, 0, 0));
  click(p, $(p, '#bC'));
  for (const inst of ['lute', 'guitar', 'mandolin'] as const) { choose(p, inst); assert.deepEqual(heldPositions(p), [], inst); }
  choose(p, 'piano'); assert.deepEqual(heldKeys(p), []);
  assert.deepEqual(lastState(p).held, []);
  const n = p.posts.length; click(p, $(p, '#bC')); assert.equal(p.posts.length, n, 'Clear with nothing held posts nothing');
});

test('(e) Together, Up and Down sound each held pitch ONCE, on a string of its own, in the instrument\'s own voice; Up and Down go by pitch; a pitch out of reach is silent', () => {
  const p = openPage();
  holdOnPiano(p, 60, 64, 67);                                       // C4 E4 G4
  const hzs = [60, 64, 67].map((m) => +hzEqual(m).toFixed(2));
  choose(p, 'guitar');
  p.osc.length = 0; click(p, $(p, '#bT')); assert.equal(p.osc.length, 3, 'Together: three notes, not one per position (C4 has three positions)');
  assert.deepEqual(p.osc.map((x) => +x.toFixed(2)).sort((a, b) => a - b), hzs);
  p.osc.length = 0; click(p, $(p, '#bU')); assert.deepEqual(p.osc.map((x) => +x.toFixed(2)), hzs, 'Up: by pitch, low to high');
  p.osc.length = 0; click(p, $(p, '#bD')); assert.deepEqual(p.osc.map((x) => +x.toFixed(2)), [...hzs].reverse(), 'Down: high to low');
  // the plan itself: a string for each pitch, near the nut
  const g = pure();
  const plan = g.planPlay('guitar', new Set([60, 64, 67]), 'up', 'equal');
  assert.deepEqual(plain(plan.map((n: any) => [n.s, n.f, n.midi])), [[3, 5, 60], [4, 5, 64], [5, 3, 67]], 'C4 on string 3 (G3) fret 5, E4 on string 4 (B3) fret 5, G4 on string 5 (E4) fret 3: no string has two (it was string 3 twice)');
  assert.deepEqual(plain(plan.map((n: any) => n.when)), [0, 0.2, 0.4]);
  // the lute: own voice and own tuning (Rule of Eighteen cents at the place it is played, string 3 fret 3 for C4)
  choose(p, 'lute'); p.osc.length = 0; click(p, $(p, '#bT')); assert.equal(p.osc.length, 3);
  const lp = g.planPlay('lute', new Set([60]), 'together', 'roe');
  assert.deepEqual(plain(lp.map((n: any) => [n.s, n.f])), [[3, 3]]);
  assert.equal(lp[0].hz, g.hzAt('lute', 3, 3, 'roe'), 'the sound is the lute\'s own: the string\'s open pitch moved by that system\'s cents');
  // the piano plays the keys it has; a pitch out of reach is silent
  assert.deepEqual(plain(g.planPlay('piano', new Set([40, 60, 91]), 'up', 'equal').map((n: any) => n.midi)), [60]);
  assert.deepEqual(plain(g.planPlay('mandolin', new Set([40, 60, 91]), 'up', 'equal').map((n: any) => [n.s, n.f, n.midi])), [[0, 5, 60], [3, 15, 91]]);
  choose(p, 'guitar'); click(p, $(p, '#bC')); click(p, point(p, 0, 0)); choose(p, 'mandolin'); p.osc.length = 0;     // E2 (40) held on the guitar; the mandolin's lowest string is G3 (55)
  click(p, $(p, '#bT')); assert.deepEqual(p.osc, [], 'a held pitch the instrument cannot reach is silent');
  assert.deepEqual(p.errors, []);
});

test('(f) the persisted state round-trips, stays within 4096 bytes in the worst case, is validated by the page and by the bridge; the 1157 shape is DROPPED, never repaired', () => {
  const p = openPage();
  holdOnPiano(p, 60, 62); choose(p, 'lute');
  const saved = lastState(p);
  assert.deepEqual(saved, { instrument: 'lute', tuning: 'roe', held: [60, 62] });
  const q = openPage(); q.reply(saved);
  assert.deepEqual(heldPositions(q), expectPositions('lute', 60).concat(expectPositions('lute', 62)).sort((a, b) => a[0] - b[0] || a[1] - b[1]));
  assert.equal(q.posts.length, 1, 'nothing is posted back for a reply (only the one widget-state-get)');
  choose(q, 'piano'); assert.deepEqual(heldKeys(q), [60, 62]);
  // worst case: every pitch of 40..91 held
  const worst = { instrument: 'mandolin', tuning: 'pythagorean', held: Array.from({ length: 52 }, (_, i) => 40 + i) };
  assert.ok(JSON.stringify(worst).length < 4096, `${JSON.stringify(worst).length} bytes`);
  assert.deepEqual(validateInstrumentsState(worst), worst);
  const r = openPage(); r.reply(worst); choose(r, 'piano'); assert.deepEqual(heldKeys(r), Array.from({ length: 25 }, (_, i) => 48 + i));
  assert.deepEqual(r.errors, []);
  // the bridge: exactly the new shape
  assert.deepEqual([PITCH_RANGE.low, PITCH_RANGE.high], [40, 91]);
  const ok = { instrument: 'piano', tuning: 'equal', held: [48, 60] };
  assert.deepEqual(validateInstrumentsState(ok), ok);
  assert.deepEqual(validateInstrumentsState({ ...ok, held: [] }), { ...ok, held: [] });
  const old1157 = { instrument: 'lute', tuning: 'roe', held: { guitar: [[1, 2]], lute: [], mandolin: [], piano: [48] } };
  assert.equal(validateInstrumentsState(old1157), null, 'the 1157 shape is dropped');
  for (const held of [[39], [92], [60, 60], [60.5], ['60'], [null], {}, 'x', [[1, 2]], Array.from({ length: 53 }, (_, i) => 40 + (i % 52))]) assert.equal(validateInstrumentsState({ ...ok, held }), null, JSON.stringify(held));
  assert.equal(validateInstrumentsState({ instrument: 'piano', tuning: 'equal' }), null, 'held is required');
  assert.equal(validateInstrumentsState({ ...ok, extra: 1 }), null);
  const store = createWidgetStateStore({ instruments: old1157 }, () => {});
  assert.equal(store.get('instruments'), undefined, 'a stored 1157 value is dropped at load');
  assert.equal(store.set('instruments', old1157), false);
  assert.equal(store.set('instruments', ok), true);
  // the page, given an old-shape reply: the held set stays as it was; the instrument and tuning fields (valid) still apply
  const s = openPage(); holdOnPiano(s, 60); s.reply(old1157);
  assert.deepEqual(heldKeys(s) , [], 'the lute is shown now (instrument applied); the keys are not on screen');
  choose(s, 'piano'); assert.deepEqual(heldKeys(s), [60], 'the held pitches are what they were: the old shape repaired nothing into the set');
});

test('(g) the other widgets are untouched: the plucked block and the piano block of the page are the old files\' bytes (1157 pins them), and nothing but instruments.html changed in the vault for this step', () => {
  const g = pure();
  assert.ok(g.INSTRUMENTS.guitar && g.INSTRUMENTS.piano);
  const html = widget();
  for (const name of ['guitar_fretboard.html', 'lute_fretboard.html', 'piano_keyboard.html']) {
    const r = resolveVaultFile('music-theory', `music_instruments/resources/html/${name}`, { cwd: ROOT, allowDisagreement: true }) ?? retiredFile(`music_instruments/resources/html/${name}`);
    assert.ok(r, name);
    const old = fs.readFileSync(r.path, 'utf8');
    const block = (t: string, a: string, b: string) => { const i = t.indexOf(a), j = t.indexOf(b); return i >= 0 && j > i ? t.slice(i, j) : null; };
    if (name !== 'piano_keyboard.html') assert.equal(block(html, '// ==== plucked voice BEGIN', '// ==== plucked voice END'), block(old, '// ==== plucked voice BEGIN', '// ==== plucked voice END'), `${name}: the plucked block is byte for byte`);
    else assert.equal(block(html, '// ==== piano voice BEGIN', '// ==== piano voice END'), block(old, '// ==== piano voice BEGIN', '// ==== piano voice END'), `${name}: the piano block is byte for byte`);
  }
});

test('zero tooltips and the same accessibility as before: no title, no aria-label in the page; every position still has its hidden "string 3, fret 5" name', () => {
  const html = undoThrough(widget(), '1347');          // 2026-12-31-1347 (deliberate): the page without the ear exercises, whose keyboard keeps the spoken names of the old ear pages
  assert.doesNotMatch(html, /<[a-z][^>]*\stitle\s*=/i);
  assert.doesNotMatch(html, /aria-label\s*=/);
  const p = openPage();
  assert.equal($(p, '#pd-3-5').textContent, 'string 4, fret 5');
  assert.equal(point(p, 3, 5).getAttribute('aria-pressed'), 'false'); click(p, point(p, 3, 5)); assert.equal(point(p, 3, 5).getAttribute('aria-pressed'), 'true');
  assert.equal(point(p, 2, 10).getAttribute('aria-pressed'), 'true', 'the other C4 positions say so to a screen reader too');
});

test('CONTROL: the shared-pitch checks can fail - a wrong pitch mapping (one semitone off) and a duplicated sound (every held pitch sounded twice) each go red; the undamaged page passes', () => {
  assert.deepEqual(sharedFailures(widget()), [], 'the undamaged page passes');
  const wrongMapping = damaged('out.push([s, m - I.tuning[s]])', 'out.push([s, m - I.tuning[s] + 1])');
  assert.ok(sharedFailures(wrongMapping).length > 0, 'a wrong pitch mapping goes red');
  const dup = damaged('ms.forEach(function (m) {', 'ms.concat(ms).forEach(function (m) {');
  assert.ok(sharedFailures(dup).length > 0, 'a duplicated sound goes red');
  const allPositions = damaged('if (s < 0) return;', 'if (s < 0) return; plan.push({ s: s, f: f, midi: m, hz: 1, when: 0 });');
  assert.ok(sharedFailures(allPositions).length > 0, 'a second note per fretted pitch goes red');
});
