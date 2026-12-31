// 2026-12-16-1163: a held note is now a PITCH shared by the four instruments (the state's `held` is one list of MIDI numbers); the tests below that spoke of per-instrument holds were changed by title, the new rules are in src/instruments-shared-pitch-1163.test.ts.
// 2026-12-15-1157 - the ONE instruments widget (music-theory: music_instruments/resources/html/instruments.html): guitar, lute, mandolin and piano behind one switch, with the instrument, the tuning system and each instrument's held
// positions remembered by the HOST (the page runs in a blob: iframe sandboxed with allow-scripts only: no storage, never allow-same-origin).
//   * the pitch math, run as the page runs it (the page's pure block, the node harness convention of the old widgets: `document` undefined -> module.exports): every instrument sounds what its OLD widget sounded, for every position and
//     every tuning system the old widget offered (guitar E2 A2 D3 G3 B3 E4 to fret 12, lute G2 C3 F3 A3 D4 G4 to fret 12, mandolin G3 D4 A4 E5 to fret 15, piano C3 to C5), each compared with the OLD file's own exported functions AND with
//     an independent table; the old held-position and play-order behaviour (together / ascending / descending, equal pitches keep the low string first);
//   * the state: the protocol messages in a DOM (happy-dom, a stand-in host): the page asks on load, applies the host's answer, tells the host on every change, ignores a bad answer field by field, keeps its defaults when nobody answers;
//     validateState on its own (never throws); the worst case (every position held) stays well under the host's 4 KB cap;
//   * the page: the switch, the dropdown only where an instrument offers a choice, per-instrument holds, keyboard use, the voices, ZERO tooltips (no `title`, no `aria-label`; hidden names + aria-labelledby), the same plucked / piano blocks
//     as the old widgets, the caption entry; CONTROLS that fail (a damaged tuning constant goes red);
//   * how it LOOKS (heights at 360 and 700 px, no dead space) is measured in real Chrome: scripts/dev/measure-instruments-1157.mjs, not here.
// The widget is read through vault-source.ts (sibling or bundle; disagreement allowed on purpose: the new file and captions.json exist in the sibling before the bundle sync step).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import vm from 'node:vm';
import { Window } from 'happy-dom';
import { undoThrough } from './test-support/page-undo-registry.ts';

import { audioStub } from './test-support/web-audio-stub.ts';
import { resolveVaultFile } from './test-support/vault-source.ts';
import { retiredFile } from '../scripts/dev/retired-pages.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');
const HTML_DIR = 'music_instruments/resources/html';
/** A vault file's text; fails (so the test is red, not skipped) when the file is not there. */
function vaultText(rel: string): string {
  const r = resolveVaultFile('music-theory', rel, { cwd: ROOT, allowDisagreement: true }) ?? retiredFile(rel);
  assert.ok(r, `${rel} is not in the sibling vault or the bundle`);
  return fs.readFileSync(r.path, 'utf8');
}
const widget = (): string => vaultText(`${HTML_DIR}/instruments.html`);
/** doesNotMatch without dumping the whole file when it fails: names the first match instead. */
function noMatch(text: string, re: RegExp, why: string): void { const m = re.exec(text); assert.ok(!m, `${why}: found ${JSON.stringify(m && text.slice(Math.max(0, m.index - 30), m.index + 60))}`); }
const scriptOf = (h: string): string => /<script>([\s\S]*?)<\/script>/.exec(h)![1];
// 2026-12-16-1161: the old mandolin widget is gone; what it sounded is FROZEN in src/test-support/mandolin-frozen-1161.json (generated from it in the same commit, its `note` says where from).
const OLD = { guitar: 'guitar_fretboard.html', lute: 'lute_fretboard.html', piano: 'piano_keyboard.html' } as const;
type OldInst = 'guitar' | 'lute' | 'piano';
const MANDOLIN_FROZEN = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/test-support/mandolin-frozen-1161.json'), 'utf8')) as { note: string; tuning: number[]; frets: number; systems: string[]; midi: number[][]; hz: Record<string, number[][]>; plans: { held: string[]; mode: string; sys: string; plan: any[] }[] };
type Inst = 'guitar' | 'lute' | 'mandolin' | 'piano';
const INSTS: Inst[] = ['guitar', 'lute', 'mandolin', 'piano'];
const FRETTED: Inst[] = ['guitar', 'lute', 'mandolin'];

/** The page's pure math as the node harness sees it (no `document`, so the script exports it). `source` lets a control run a damaged copy. */
function pure(source: string = scriptOf(widget())): any {
  const mod: { exports: any } = { exports: {} };
  vm.runInNewContext(source, { module: mod, Math, Array, Set, Object, Float32Array, isFinite });
  return mod.exports;
}
/** An OLD widget's pure functions, by the same convention (the old files' own exports). */
function old(inst: OldInst): any { return pure(scriptOf(vaultText(`${HTML_DIR}/${OLD[inst]}`))); }

// ---- independent facts (published numbers, not read back from any file) -----------------------------------------------------------------------------------------------------------------
const OPEN: Record<Exclude<Inst, 'piano'>, { midi: number[]; names: string[]; frets: number; systems: string[]; dflt: string }> = {
  guitar: { midi: [40, 45, 50, 55, 59, 64], names: ['E2', 'A2', 'D3', 'G3', 'B3', 'E4'], frets: 12, systems: ['equal'], dflt: 'equal' },
  lute: { midi: [43, 48, 53, 57, 62, 67], names: ['G2', 'C3', 'F3', 'A3', 'D4', 'G4'], frets: 12, systems: ['roe', 'equal', 'pythagorean', 'meantone', 'well'], dflt: 'roe' },
  mandolin: { midi: [55, 62, 69, 76], names: ['G3', 'D4', 'A4', 'E5'], frets: 15, systems: ['equal', 'pythagorean', 'meantone', 'well'], dflt: 'equal' },
};
const hzEqual = (midi: number): number => 440 * Math.pow(2, (midi - 69) / 12);

/** The new mandolin against the FROZEN numbers of the old mandolin widget (open courses, fret count, the systems offered, every position's MIDI note and its frequency under every system, bit for bit): a list of failures (empty = all hold). */
function frozenMandolinFailures(g: any): string[] {
  const bad: string[] = [], I = g.INSTRUMENTS.mandolin, F = MANDOLIN_FROZEN;
  if (JSON.stringify([...I.tuning]) !== JSON.stringify(F.tuning)) bad.push(`open courses ${JSON.stringify([...I.tuning])} !== ${JSON.stringify(F.tuning)}`);
  if (I.frets !== F.frets) bad.push(`frets ${I.frets} !== ${F.frets}`);
  if (JSON.stringify([...I.systems]) !== JSON.stringify(F.systems)) bad.push(`systems ${JSON.stringify([...I.systems])} !== ${JSON.stringify(F.systems)}`);
  for (let s = 0; s < F.tuning.length; s++) for (let f = 0; f <= F.frets; f++) {
    if (g.midiAt('mandolin', s, f) !== F.midi[s][f]) bad.push(`midi ${s}:${f}`);
    for (const sys of F.systems) if (g.hzAt('mandolin', s, f, sys) !== F.hz[sys][s][f]) bad.push(`${sys} ${s}:${f}: ${g.hzAt('mandolin', s, f, sys)} !== ${F.hz[sys][s][f]}`);
  }
  return bad;
}

/** Every claim about the instruments table and the pitches, as a list of failures (empty = all hold): independent of the page. */
function pitchFailures(g: any): string[] {
  const bad: string[] = [];
  const eq = (what: string, got: unknown, want: unknown) => { if (JSON.stringify(got) !== JSON.stringify(want)) bad.push(`${what}: ${JSON.stringify(got)} !== ${JSON.stringify(want)}`); };
  eq('instrument order', [...g.INSTRUMENT_ORDER], INSTS);
  for (const inst of FRETTED as Array<Exclude<Inst, 'piano'>>) {
    const I = g.INSTRUMENTS[inst], want = OPEN[inst];
    eq(`${inst} open strings (MIDI)`, [...I.tuning], want.midi);
    eq(`${inst} open string names`, I.tuning.map((m: number) => g.midiToName(m)), want.names);
    eq(`${inst} frets drawn`, I.frets, want.frets);
    eq(`${inst} systems offered`, [...I.systems], want.systems);
    eq(`${inst} default system`, I.defaultSystem, want.dflt);
    for (let s = 0; s < want.midi.length; s++) for (let f = 0; f <= want.frets; f++) {
      eq(`${inst} MIDI at string ${s} fret ${f}`, g.midiAt(inst, s, f), want.midi[s] + f);
      const eqHz = g.hzAt(inst, s, f, 'equal'), w = hzEqual(want.midi[s] + f);
      if (Math.abs(eqHz - w) > 1e-9) bad.push(`${inst} Hz at string ${s} fret ${f} (equal): ${eqHz} !== ${w}`);
    }
  }
  const P = g.INSTRUMENTS.piano;
  eq('piano range', [P.low, P.high], [48, 72]);
  eq('piano offers the four tunings (2026-12-28-1317, deliberate: it had none)', [...P.systems], ['equal', 'pythagorean', 'meantone', 'well']);
  eq('nothing held at start (1163: one shared set of pitches)', [...g.defaultState().held], []);
  for (let m = 48; m <= 72; m++) if (Math.abs(g.midiToHz(m, 'equal') - hzEqual(m)) > 1e-9) bad.push(`piano Hz at MIDI ${m}`);
  return bad;
}

// ---- the file itself ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------
test('the file: ONE self-contained page (no external script, style or link), no storage of any kind, nothing that touches the frame sandbox, the first <script> is the plain one the measuring harness injects before', () => {
  const h = widget();
  assert.match(h, /^<!DOCTYPE html>/);
  noMatch(h, /<script[^>]*\ssrc=|<link\b|@import|https?:\/\/(?!www\.w3\.org\/2000\/svg")/i, 'self-contained: nothing is loaded from anywhere (the SVG namespace name is not a load)');
  noMatch(h, /localStorage|sessionStorage|indexedDB|document\.cookie|caches\./, 'the page never stores: it runs in a sandbox with no storage');
  noMatch(h, /allow-same-origin/, 'the sandbox is never loosened');
  assert.equal(h.indexOf('<script>'), h.lastIndexOf('<script>'), 'one plain <script>');
  assert.match(h, /window\.parent\.postMessage\(msg, "\*"\)/, 'the host is told through window.parent.postMessage(msg, "*")');
});

test('ZERO tooltips: no `title` and no `aria-label` anywhere in the file (names are hidden spans pointed at by aria-labelledby), and no pointer-rest behaviour', () => {
  const h = widget();
  noMatch(h, /title/i, 'the word title is nowhere in the file (no attribute, no element, no property)');
  noMatch(undoThrough(h, '1347'), /aria-label(?!ledby)/, 'no aria-label attribute');          // 2026-12-31-1347 (deliberate): the page without the ear exercises, whose keyboard keeps the spoken names of the old ear pages
  noMatch(h, /:hover|mouseover|mouseenter|mouseleave|mouseout|pointerenter|pointerleave|pointerover|pointerout|mousemove|pointermove|setTooltip|data-tooltip/i, 'nothing happens because the pointer rests on something');
});

test('the same plucked block and the same piano block as the old widgets, byte for byte (the voices are copied, not rewritten), and the tuning maths (tables, construction) is the old files\'', () => {
  const h = widget();
  const blockOf = (t: string, begin: string, end: string): string => { const a = t.indexOf(begin), b = t.indexOf(end); assert.ok(a > 0 && b > a, `${begin} is there`); return t.slice(a, t.indexOf('\n', b)); };
  const plucked = blockOf(h, '// ==== plucked voice BEGIN', '// ==== plucked voice END'), piano = blockOf(h, '// ==== piano voice BEGIN', '// ==== piano voice END');
  for (const f of [OLD.guitar, OLD.lute]) assert.equal(plucked, blockOf(vaultText(`${HTML_DIR}/${f}`), '// ==== plucked voice BEGIN', '// ==== plucked voice END'), `plucked block = ${f}`);
  assert.equal(piano, blockOf(vaultText(`${HTML_DIR}/${OLD.piano}`), '// ==== piano voice BEGIN', '// ==== piano voice END'), 'piano block = piano_keyboard.html');
  assert.ok(plucked.length > 4000 && piano.length > 5000, 'non-vacuity: the whole blocks');
  // the tuning construction lines are the old lines (fifthChainCents, the cents tables, fretCents)
  const lute = vaultText(`${HTML_DIR}/${OLD.lute}`);
  for (const line of lute.split('\n').filter((l) => /^\s*var (PYTH_CENTS|WERCK_CENTS|PURE_FIFTH|SYNTONIC_COMMA|MEANTONE_FIFTH|ROE_STEP_CENTS) = /.test(l))) {
    const code = line.replace(/\s*\/\/.*$/, '').trim();
    assert.ok(h.includes(code), `the old line is in the new page: ${code.slice(0, 70)}`);
  }
});

// ---- the pitch math ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------
test('the table: guitar E2 A2 D3 G3 B3 E4 to fret 12, lute G2 C3 F3 A3 D4 G4 to fret 12, mandolin G3 D4 A4 E5 to fret 15, piano C3 to C5 (nothing held at start, 1163); the pitches are the published equal-tempered ones', () => {
  assert.deepEqual(pitchFailures(pure()), []);
});

test('EVERY instrument sounds what its OLD widget sounded: every position of every instrument under every tuning system the old widget offered (lute and mandolin: the old file\'s own hzAt, bit for bit; guitar: its midiToHz)', () => {
  const g = pure();
  // guitar: the old widget has no dropdown, equal temperament only
  const og = old('guitar');
  assert.deepEqual([...og.TUNING], [...g.INSTRUMENTS.guitar.tuning]);
  assert.equal(og.FRETS, g.INSTRUMENTS.guitar.frets);
  let n = 0;
  for (let s = 0; s < 6; s++) for (let f = 0; f <= og.FRETS; f++) {
    assert.equal(g.midiAt('guitar', s, f), og.midiAt(s, f));
    const a = g.hzAt('guitar', s, f, 'equal'), b = og.midiToHz(og.midiAt(s, f));
    assert.ok(Math.abs(a - b) <= 1e-12 * b, `guitar ${s}:${f}: ${a} vs ${b}`); n++;
  }
  assert.deepEqual(frozenMandolinFailures(g), [], 'the mandolin sounds what the old mandolin widget sounded (the frozen table: every position under every system, bit for bit)'); n += 4 * 16 * 4;
  for (const inst of ['lute'] as const) {
    const o = old(inst), I = g.INSTRUMENTS[inst];
    assert.deepEqual([...o.TUNING], [...I.tuning], `${inst} open strings`);
    assert.equal(o.FRETS, I.frets, `${inst} frets`);
    assert.deepEqual([...o.SYSTEMS], [...I.systems], `${inst}: the old widget's dropdown offers exactly the systems the table offers, in the same order`);
    for (const sys of o.SYSTEMS) for (let s = 0; s < o.TUNING.length; s++) for (let f = 0; f <= o.FRETS; f++) {
      assert.equal(g.midiAt(inst, s, f), o.midiAt(s, f));
      assert.equal(g.hzAt(inst, s, f, sys), o.hzAt(s, f, sys), `${inst} ${sys} ${s}:${f}`); n++;
    }
  }
  // the piano: every key, every system the old keyboard knows
  const op = old('piano');
  assert.equal(g.INSTRUMENTS.piano.low, op.LOW); assert.equal(g.INSTRUMENTS.piano.high, op.HIGH);
  for (const sys of [undefined, 'equal', ...op.TUNINGS]) for (let m = op.LOW; m <= op.HIGH; m++) { assert.equal(g.midiToHz(m, sys), op.midiToHz(m, sys), `piano ${sys} ${m}`); n++; }
  assert.ok(n > 800, `non-vacuity: ${n} pitches compared`);
});

test('the tuning construction: the tables, the chain of fifths and fretCents are the old lute widget\'s for every system, string and fret', () => {
  const g = pure(), o = old('lute');
  assert.deepEqual([...g.PYTH_CENTS], [...o.PYTH_CENTS]); assert.deepEqual([...g.WERCK_CENTS], [...o.WERCK_CENTS]); assert.deepEqual([...g.MEAN_CENTS], [...o.MEAN_CENTS]);
  assert.equal(g.ROE_STEP_CENTS, o.ROE_STEP_CENTS);
  for (const sys of o.SYSTEMS) for (let pc = 0; pc < 12; pc++) for (let n = 0; n <= 15; n++) assert.equal(g.fretCents(n, sys, pc), o.fretCents(n, sys, pc), `${sys} pc ${pc} fret ${n}`);
  // independent: Rule of Eighteen = 18/17 per fret, equal = 100 cents, a Pythagorean fifth is the pure 3:2
  assert.ok(Math.abs(g.fretCents(1, 'roe', 0) - 1200 * Math.log2(18 / 17)) < 1e-12);
  assert.equal(g.fretCents(7, 'equal', 3), 700);
  assert.ok(Math.abs(g.hzAt('mandolin', 0, 7, 'pythagorean') / g.hzAt('mandolin', 0, 0, 'pythagorean') - 1.5) < 1e-4);
  // every system closes at the octave on every string of every instrument that offers it
  for (const inst of FRETTED) for (const sys of g.INSTRUMENTS[inst].systems) for (let s = 0; s < g.INSTRUMENTS[inst].tuning.length; s++) {
    if (sys === 'roe') continue;       // the Rule of Eighteen's fret 12 is a few cents off the octave by construction
    assert.ok(Math.abs(g.hzAt(inst, s, 12, sys) / g.hzAt(inst, s, 0, sys) - 2) < 1e-9, `${inst} ${sys} string ${s}: fret 12 is an octave`);
  }
});

test('the system an instrument uses: the stored one when it offers it, else its own default (guitar: equal always; mandolin: equal for the lute\'s roe; piano: equal)', () => {
  const g = pure();
  assert.equal(g.systemFor('lute', 'roe'), 'roe'); assert.equal(g.systemFor('lute', 'well'), 'well');
  assert.equal(g.systemFor('mandolin', 'roe'), 'equal'); assert.equal(g.systemFor('mandolin', 'meantone'), 'meantone');
  assert.equal(g.systemFor('guitar', 'pythagorean'), 'equal'); assert.equal(g.systemFor('guitar', 'roe'), 'equal');
  assert.equal(g.systemFor('piano', 'well'), 'well'); assert.equal(g.systemFor('piano', 'roe'), 'equal');          // 2026-12-28-1317 (deliberate): the piano has the four tunings
});

// ---- the old held-position and play-order behaviour ----------------------------------------------------------------------------------------------------------------------------------------
test('planPlay (1163: held PITCHES): together is one onset, ascending / descending are staggered 0.2 s low-to-high and high-to-low, nothing held is nothing; a pitch sounds ONCE, on a string of its own (2026-12-29-1323b, deliberate: it was the lowest string that reaches it); the current system sounds', () => {
  const g = pure(), plan = (...a: unknown[]): any[] => JSON.parse(JSON.stringify(g.planPlay(...a)));   // the page builds its arrays in its own realm: compare by value
  const held = new Set([76, 55, 69]);                                           // mandolin: E5, G3, A4 (three open strings)
  assert.deepEqual(plan('mandolin', held, 'together', 'equal').map((n: any) => [n.midi, n.when]), [[55, 0], [69, 0], [76, 0]]);
  assert.deepEqual(plan('mandolin', held, 'up', 'equal').map((n: any) => [n.midi, n.when]), [[55, 0], [69, 0.2], [76, 0.4]]);
  assert.deepEqual(plan('mandolin', held, 'down', 'equal').map((n: any) => [n.midi, n.when]), [[76, 0], [69, 0.2], [55, 0.4]]);
  assert.deepEqual(plan('mandolin', new Set(), 'together', 'equal'), []);
  assert.notEqual(plan('mandolin', new Set([59]), 'together', 'pythagorean')[0].hz, plan('mandolin', new Set([59]), 'together', 'equal')[0].hz);
  // guitar: B3 (59) is on strings 2, 3 and 4: ONE note, on the one nearest to the nut (the open B string); a pitch listed twice is still one note
  const same = [59, 59, 40];
  assert.deepEqual(plan('guitar', same, 'up', 'equal').map((n: any) => [n.s, n.f, n.midi]), [[0, 0, 40], [4, 0, 59]]);
  assert.deepEqual(plan('guitar', same, 'down', 'equal').map((n: any) => [n.s, n.f, n.midi]), [[4, 0, 59], [0, 0, 40]]);
  // lute: the roe system sounds
  const lute = new Set([79, 43]);
  assert.deepEqual(plan('lute', lute, 'up', 'roe').map((n: any) => [n.s, n.f, n.midi]), [[0, 0, 43], [5, 12, 79]]);
  // piano: a plan of {midi, hz, when}; a pitch outside C3..C5 is silent
  assert.deepEqual(plan('piano', new Set([60, 48]), 'up', 'equal').map((n: any) => [n.midi, n.when]), [[48, 0], [60, 0.2]]);
  assert.deepEqual(plan('piano', new Set([60, 48]), 'down', 'equal').map((n: any) => [n.midi, n.when]), [[60, 0], [48, 0.2]]);
  assert.deepEqual(plan('piano', new Set([40, 60, 91]), 'up', 'equal').map((n: any) => [n.midi, n.when]), [[60, 0]], 'the stagger counts the notes that sound');
  assert.deepEqual(plan('piano', new Set(), 'up', 'equal'), []);
});

test('planPlay equals the OLD widget\'s planPlay (guitar, lute, piano) and the frozen mandolin plans: for random held PITCH sets the page sounds what the old widget sounded at the same places, every mode, every system the old widget offered; 2026-12-29-1323b (deliberate): the places are one a string, no longer the lowest string of each pitch', () => {
  const g = pure(), plan = (...a: unknown[]): any[] => JSON.parse(JSON.stringify(g.planPlay(...a)));   // the page builds its arrays in its own realm: compare by value
  let seed = 11; const rnd = (n: number) => { seed = (seed * 16807) % 2147483647; return seed % n; };
  const norm = (plan: any[]) => plan.map((p) => ({ ...p, hz: +p.hz.toFixed(9) }));
  /** The position set an old widget would have been given for the notes the page plays; 1323b: one note a string, and every one a held pitch. */
  const canonical = (mine: any[], pitches: number[]) => { assert.equal(new Set(mine.map((n) => n.s)).size, mine.length); assert.ok(mine.every((n) => pitches.includes(n.midi))); return new Set(mine.map((n) => g.posKey(n.s, n.f))); };
  let compared = 0, frozenAt = 0;
  for (const inst of FRETTED) {
    const o = inst === 'mandolin' ? null : old(inst as OldInst), I = g.INSTRUMENTS[inst];
    for (let round = 0; round < 40; round++) {
      const held = new Set<string>(); const count = rnd(7);
      for (let i = 0; i < count; i++) held.add(g.posKey(rnd(I.tuning.length), rnd(I.frets + 1)));
      const pitches = [...new Set([...held].map((k) => { const q = g.parseKey(k); return g.midiAt(inst, q.s, q.f) as number; }))];
      for (const mode of ['together', 'up', 'down']) for (const sys of inst === 'guitar' ? ['equal'] : inst === 'mandolin' ? MANDOLIN_FROZEN.systems : o.SYSTEMS) {
        const mine = plan(inst, new Set(pitches), mode, sys);
        if (inst === 'mandolin') {      // the old mandolin widget is gone: its plans for these same seeded position sets are in the frozen table; one note per pitch, re-staggered
          const fz = MANDOLIN_FROZEN.plans[frozenAt++];
          assert.deepEqual([fz.held, fz.mode, fz.sys], [[...held].sort(), mode, sys], 'the frozen plans are for these held sets');
          // each pitch that has a string sounds once, at the frozen frequency of its position under this system
          canonical(mine, pitches); const F = MANDOLIN_FROZEN, order = pitches.filter((m) => mine.some((n) => n.midi === m)).sort((a, b) => (mode === 'down' ? b - a : a - b));
          const want = order.map((m, i) => { const s = mine.find((n) => n.midi === m).s; return { s, f: m - F.tuning[s], midi: m, hz: +F.hz[sys][s][m - F.tuning[s]].toFixed(9), when: mode === 'together' ? 0 : +(i * 0.2).toFixed(9) }; });
          assert.deepEqual(norm(mine).map((n) => ({ ...n, when: +n.when.toFixed(9) })), want, `${inst} ${mode} ${sys}`); compared++;
          // and every note of the OLD plan at a place the page plays is in the new plan unchanged (position, pitch, frequency)
          for (const n of fz.plan) if (mine.some((x) => x.s === n.s && x.f === n.f)) assert.ok(want.some((w) => w.s === n.s && w.f === n.f && w.midi === n.midi && w.hz === +n.hz.toFixed(9)), `the old note ${n.s}:${n.f} ${sys}`);
          continue;
        }
        const theirs = inst === 'guitar' ? o.planPlay(canonical(mine, pitches), mode) : o.planPlay(canonical(mine, pitches), mode, sys);
        assert.deepEqual(norm(mine), norm(theirs), `${inst} ${mode} ${sys}`); compared++;
      }
    }
  }
  assert.equal(frozenAt, MANDOLIN_FROZEN.plans.length, 'every frozen plan was used');
  const op = old('piano');
  for (let round = 0; round < 40; round++) {
    const held = new Set<number>(); const count = rnd(8);
    for (let i = 0; i < count; i++) held.add(48 + rnd(25));
    for (const mode of ['together', 'up', 'down']) { assert.deepEqual(norm(plan('piano', held, mode, 'equal')), norm(op.planPlay(held, mode, 'equal'))); compared++; }
  }
  assert.ok(compared >= 500, `non-vacuity: ${compared} plans compared`);
});

test('CONTROL: the pitch checks can fail - a wrong open string, a wrong fret count, a wrong semitone ratio each turn them red (and the undamaged page passes)', () => {
  const src = scriptOf(widget());
  const damaged = (from: string, to: string): string => { assert.ok(src.includes(from), `the control's premise: the page contains ${from}`); return src.replace(from, to); };
  assert.deepEqual(pitchFailures(pure(src)), [], 'the undamaged page passes');
  assert.ok(pitchFailures(pure(damaged('tuning: [55, 62, 69, 76], frets: 15', 'tuning: [55, 62, 69, 75], frets: 15'))).length > 0, 'E5 written as Eb5');
  assert.ok(pitchFailures(pure(damaged('tuning: [40, 45, 50, 55, 59, 64], frets: 12', 'tuning: [40, 45, 50, 55, 58, 64], frets: 12'))).length > 0, 'a guitar with a flat B string');
  assert.ok(pitchFailures(pure(damaged('tuning: [43, 48, 53, 57, 62, 67]', 'tuning: [43, 48, 53, 58, 62, 67]'))).length > 0, 'the lute\'s major third made a fourth');
  assert.ok(pitchFailures(pure(damaged('(m - 69) / 12)', '(m - 69) / 11)'))).length > 0, 'a wrong semitone ratio');
  assert.ok(pitchFailures(pure(damaged('tuning: [55, 62, 69, 76], frets: 15', 'tuning: [55, 62, 69, 76], frets: 12'))).length > 0, 'a wrong fret count');
});

// moved here (2026-12-16-1161) from the retired mandolin widget's own test file, by title: what is still true of the mandolin is checked against the instruments widget's table
test('position markers: the plan puts every dot between two ADJACENT courses, singles between D4 and A4, the octave one between each outer pair', () => {
  const g = pure(), plan = [...g.INSTRUMENTS.mandolin.inlays].map((d: any) => [d.fret, [...d.between]]);   // spread: the page's arrays come from the vm context
  assert.deepEqual(plan, [[3, [1, 2]], [5, [1, 2]], [7, [1, 2]], [10, [1, 2]], [12, [2, 3]], [12, [1, 2]], [15, [1, 2]]]);
  for (const d of g.INSTRUMENTS.mandolin.inlays) assert.equal(d.between[1] - d.between[0], 1, `fret ${d.fret}: adjacent courses`);
});

/** The mandolin's position markers on the instruments page: subtle (the text colour at 0.12 to 0.2, no stroke), never a click target (the CSS and the attribute), drawn BEHIND the strings, the fret wires and every clickable point. A list of failures. */
function markerLookFailures(html: string): string[] {
  const bad: string[] = [];
  const p = openPage(html); choose(p, 'mandolin');
  const rule = /(?:^|\n)\s*\.inlay\s*\{([^}]*)\}/.exec(html)?.[1] ?? '';   // the rule for `.inlay` ALONE (not the shared transition rule that lists it)
  const op = /fill-opacity:\s*([\d.]+)/.exec(rule)?.[1];
  if (!(op !== undefined && +op >= 0.12 && +op <= 0.2)) bad.push(`fill-opacity ${op} is not within 0.12 to 0.2`);
  if (!/fill:\s*var\(--ink\)/.test(rule)) bad.push('the markers are not the text colour (var(--ink))');
  if (!/stroke:\s*none/.test(rule)) bad.push('a marker has a stroke');
  if (!/pointer-events:\s*none/.test(rule)) bad.push('.inlay does not say pointer-events: none');
  const kids = [...$(p, '#svg').children] as any[], dots = kids.filter((c) => c.getAttribute('class') === 'inlay');
  if (dots.length !== 7) bad.push(`${dots.length} markers`);
  for (const d of dots) if (d.getAttribute('pointer-events') !== 'none') bad.push(`marker at fret ${d.getAttribute('data-fret')} lacks pointer-events="none"`);
  const lastDot = Math.max(...dots.map((d) => kids.indexOf(d)));
  const others = kids.filter((c) => c.tagName.toLowerCase() === 'line' || (c.getAttribute('class') || '').split(' ').some((k: string) => k === 'pt' || k === 'wire-seg'));
  if (!others.length) bad.push('no strings, wires or points found');
  if (others.some((c) => kids.indexOf(c) < lastDot)) bad.push('a string, wire or point is drawn BEHIND a marker');
  return bad;
}
test('position markers: the mandolin\'s dots are subtle (0.12-0.2 of the text colour, no stroke); behind strings, wires and points; never a click target', () => {
  assert.deepEqual(markerLookFailures(widget()), []);
});
test('CONTROL: the marker-look check can fail - a loud marker, a marker with a stroke and a marker that is a click target each go red', () => {
  const h = widget();
  const damaged = (from: string, to: string): string => { assert.ok(h.includes(from), `the control's premise: the page contains ${from}`); return h.replace(from, to); };
  assert.ok(markerLookFailures(damaged('fill-opacity: 0.16; stroke: none; pointer-events: none;', 'fill-opacity: 0.6; stroke: none; pointer-events: none;')).length > 0, 'a loud marker');
  assert.ok(markerLookFailures(damaged('fill-opacity: 0.16; stroke: none; pointer-events: none;', 'fill-opacity: 0.16; stroke: #000; pointer-events: none;')).length > 0, 'a marker with a stroke');
  assert.ok(markerLookFailures(damaged('fill-opacity: 0.16; stroke: none; pointer-events: none;', 'fill-opacity: 0.16; stroke: none;')).length > 0, 'a marker that takes clicks');
});

test('CONTROL: the comparison with the frozen mandolin can fail - a wrong open string, a wrong fret count and a wrong semitone ratio each turn it red (and the undamaged page passes)', () => {
  const src = scriptOf(widget());
  const damaged = (from: string, to: string): string => { assert.ok(src.includes(from), `the control's premise: the page contains ${from}`); return src.replace(from, to); };
  assert.deepEqual(frozenMandolinFailures(pure(src)), [], 'the undamaged page passes');
  assert.ok(frozenMandolinFailures(pure(damaged('tuning: [55, 62, 69, 76], frets: 15', 'tuning: [55, 62, 69, 75], frets: 15'))).length > 0, 'E5 written as Eb5');
  assert.ok(frozenMandolinFailures(pure(damaged('tuning: [55, 62, 69, 76], frets: 15', 'tuning: [55, 62, 69, 76], frets: 12'))).length > 0, 'a wrong fret count');
  assert.ok(frozenMandolinFailures(pure(damaged('(m - 69) / 12)', '(m - 69) / 11)'))).length > 0, 'a wrong semitone ratio');
  assert.ok(MANDOLIN_FROZEN.plans.length === 480 && MANDOLIN_FROZEN.note.includes('FROZEN'), 'the frozen table is whole and says where it came from');
});

// ---- the state: validateState on its own ---------------------------------------------------------------------------------------------------------------------------------------------
const FULL = (_g: any) => ({ instrument: 'mandolin', tuning: 'well', held: Array.from({ length: 52 }, (_, i) => 40 + i) });   // every pitch 40..91 (1163)

test('validateState: the defaults are guitar, the Rule of Eighteen and NOTHING held (1163: one shared set of pitches); a good state comes back as it was (sorted, once each); it is idempotent', () => {
  const g = pure(), d = g.defaultState();
  assert.deepEqual(JSON.parse(JSON.stringify(d)), { instrument: 'guitar', tuning: 'roe', held: [] });
  assert.deepEqual(JSON.parse(JSON.stringify(g.validateState(undefined))), JSON.parse(JSON.stringify(d)));
  const good = { instrument: 'lute', tuning: 'meantone', held: [72, 48, 48, 60, 40, 91] };
  const once = JSON.parse(JSON.stringify(g.validateState(good)));
  assert.deepEqual(once, { instrument: 'lute', tuning: 'meantone', held: [40, 48, 60, 72, 91] });
  assert.deepEqual(JSON.parse(JSON.stringify(g.validateState(once))), once, 'idempotent');
  assert.deepEqual(JSON.parse(JSON.stringify(g.validateState({ instrument: 'piano', tuning: 'equal', held: [] }).held)), [], 'an empty list is a real, empty list (the player cleared it)');
});

test('validateState: a bad field is ignored FIELD BY FIELD (wrong type, unknown instrument or tuning, out-of-range pitches, bad entries dropped one by one; the 1157 shape is no list: dropped) and nothing throws', () => {
  const g = pure(), clean = (x: unknown, base?: unknown) => JSON.parse(JSON.stringify(g.validateState(x, base)));
  const d = clean(undefined);
  for (const junk of [null, undefined, 0, 1, 'x', true, [], [1, 2], () => 1, NaN]) assert.deepEqual(clean(junk), d, `not an object: ${String(junk)}`);
  assert.equal(clean({ instrument: 'banjo' }).instrument, 'guitar');
  assert.equal(clean({ instrument: 3 }).instrument, 'guitar');
  assert.equal(clean({ instrument: 'constructor' }).instrument, 'guitar');
  assert.equal(clean({ instrument: '__proto__' }).instrument, 'guitar');
  assert.equal(clean({ instrument: 'mandolin', tuning: 'just' }).tuning, 'roe');
  assert.equal(clean({ instrument: 'mandolin', tuning: 7 }).tuning, 'roe');
  assert.equal(clean({ instrument: 'mandolin', tuning: 'well' }).tuning, 'well', 'a good field next to a bad one is applied');
  assert.equal(clean({ instrument: 'banjo', tuning: 'well' }).tuning, 'well', 'a bad instrument does not spoil a good tuning');
  // pitches: integers 40..91 only, each once; a bad entry is dropped on its own
  assert.deepEqual(clean({ held: [39, 40, 91, 92, 60.5, '60', null, 61, [1, 2], {}, NaN, Infinity, 61] }).held, [40, 61, 91], 'MIDI 40-91, integers, once each');
  // a field that is not even a list, or a list of nothing but junk, keeps its previous value (the default; or the page's own when a base is given)
  const base = { instrument: 'lute', tuning: 'pythagorean', held: [50] };
  assert.deepEqual(clean({ held: 'C3' }, base).held, [50]); assert.deepEqual(clean({ held: [1, 2, 3] }, base).held, [50]); assert.deepEqual(clean({ held: [] }, base).held, []);
  assert.deepEqual(clean({ held: 'x' }).held, d.held); assert.deepEqual(clean({ held: null }).held, d.held);
  // the 1157 shape (one list of positions per instrument) is dropped, never repaired into pitches
  assert.deepEqual(clean({ held: { guitar: [[0, 3]], lute: [], mandolin: [], piano: [60] } }, base).held, [50]);
  assert.deepEqual(clean({ held: { guitar: { 0: [0, 0] } } }).held, []);
  assert.deepEqual(clean({ held: [[0, 0], [1, 2]] }, base).held, [50], 'a list of positions is a list of junk');
  assert.deepEqual(clean({ instrument: 'banjo', tuning: 'well', held: 'x' }, base), { instrument: 'lute', tuning: 'well', held: [50] }, 'a bad field keeps the BASE value');
  // hostile input: a throwing getter, a throwing Proxy, a cycle, a huge list, prototype pollution keys
  const hostile = { get instrument(): string { throw new Error('boom'); }, tuning: 'equal', held: [61, 62] };
  assert.deepEqual(clean(hostile).held, [61, 62]); assert.equal(clean(hostile).tuning, 'equal'); assert.equal(clean(hostile).instrument, 'guitar');
  const hostile2 = { instrument: 'lute', get held(): unknown { throw new Error('boom'); } };
  assert.deepEqual(clean(hostile2, base).held, [50]); assert.equal(clean(hostile2).instrument, 'lute');
  const proxy = new Proxy({}, { get() { throw new Error('boom'); }, has() { throw new Error('boom'); }, ownKeys() { throw new Error('boom'); }, getPrototypeOf() { throw new Error('boom'); } });
  assert.deepEqual(clean(proxy), d);
  const cyc: any = { instrument: 'lute' }; cyc.held = [cyc]; cyc.self = cyc;
  assert.equal(clean(cyc).instrument, 'lute');
  assert.deepEqual(clean({ held: Array.from({ length: 100000 }, () => 60) }).held, [60], 'a huge list is bounded and deduplicated');
  assert.ok(JSON.stringify(clean({ held: Array.from({ length: 100000 }, (_, i) => 40 + (i % 52)) })).length < 4096, 'and stays under the cap');
  assert.deepEqual(clean(JSON.parse('{"__proto__": {"instrument": "lute"}, "held": {"__proto__": [60]}}')), d);
});

test('the state stays well under the host\'s 4 KB cap in the WORST case: every pitch 40..91 held (and it survives validateState whole)', () => {
  const g = pure(), worst = FULL(g);
  const message = { type: 'widget-state', key: 'instruments', state: worst };
  const size = JSON.stringify(worst).length;
  assert.ok(size < 4096, `the state is ${size} bytes`);
  assert.ok(size < 400, `far under the cap: ${size} bytes`);
  assert.ok(JSON.stringify(message).length < 4096);
  assert.equal(worst.held.length, 52);
  assert.deepEqual(JSON.parse(JSON.stringify(g.validateState(worst))), worst);
});

// ---- the page, in a DOM, with a stand-in host ----------------------------------------------------------------------------------------------------------------------------------------------
type Page = { win: any; doc: any; errors: string[]; osc: number[]; posts: any[]; host: any; reply: (state: unknown, over?: Record<string, unknown>) => void };
/** The page in happy-dom, framed by a stand-in host: `host.postMessage` records what the page posts, `reply` sends the host's answer (from the host, as a frame would get it). `html` lets a control run a damaged page. */
function openPage(html: string = widget()): Page {
  const errors: string[] = [], posts: any[] = [];
  const win: any = new Window({ url: 'http://localhost/' });
  win.console.error = (...a: unknown[]) => { errors.push(a.map(String).join(' ')); };
  win.addEventListener('error', (e: any) => errors.push(String(e.message ?? e)));
  const stub = audioStub(); win.AudioContext = stub.Ctx; win.Float32Array = Float32Array;
  const host = { postMessage(msg: unknown, target: unknown) { posts.push({ msg: JSON.parse(JSON.stringify(msg)), target }); } };
  Object.defineProperty(win, 'parent', { value: host, configurable: true });             // a frame: window.parent is the host, not the window itself
  const m = /<script>([\s\S]*?)<\/script>/.exec(html)!;
  win.document.write(html.replace(m[0], ''));
  win.eval(m[1]);
  const reply = (state: unknown, over: Record<string, unknown> = {}) => win.dispatchEvent(new win.MessageEvent('message', { data: { type: 'widget-state', key: 'instruments', state, ...over }, source: host }));
  return { win, doc: win.document, errors, osc: stub.osc, posts, host, reply };
}
const $ = (p: Page, sel: string): any => p.doc.querySelector(sel);
const $$ = (p: Page, sel: string): any[] => [...p.doc.querySelectorAll(sel)];
const click = (p: Page, el: any) => el.dispatchEvent(new p.win.MouseEvent('click', { bubbles: true }));
const choose = (p: Page, inst: string) => click(p, $(p, `#sw button[data-inst="${inst}"]`));
const point = (p: Page, s: number, f: number) => $(p, `#pn-${s}-${f}`).parentNode;
const key = (p: Page, el: any, k: string) => el.dispatchEvent(new p.win.KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }));
const pressed = (p: Page): string[] => $$(p, '#svg [aria-pressed="true"]').map((e) => (e.querySelector('text') as any).textContent);
const heldNow = (p: Page): string[] => $$(p, '#svg [aria-pressed="true"]').map((e) => e.getAttribute('aria-labelledby'));
const selVisible = (p: Page): boolean => !$(p, '#tuning').hidden;
const lastState = (p: Page): any => p.posts[p.posts.length - 1].msg.state;
const STATE_MSG = 'widget-state';

test('on load: the page posts ONE message, {type: widget-state-get, key: instruments}, to its parent with target "*", and nothing else (no state is posted just for loading); no console error', () => {
  const p = openPage();
  assert.deepEqual(p.errors, []);
  assert.deepEqual(p.posts, [{ msg: { type: 'widget-state-get', key: 'instruments' }, target: '*' }]);
});

test('a page that gets no reply keeps its defaults: Guitar shown, six strings x 13 positions, nothing held, no dropdown; the page SAYS which instrument it shows', () => {
  const p = openPage();
  assert.equal($$(p, '#sw button').map((b) => b.textContent).join(','), 'Guitar,Lute,Mandolin,Piano');
  assert.deepEqual($$(p, '#sw button').map((b) => b.getAttribute('aria-pressed')), ['true', 'false', 'false', 'false']);
  assert.match($(p, '#which').textContent, /^Guitar: six strings, E2 A2 D3 G3 B3 E4$/);
  assert.equal($$(p, '#svg .pt').length, 6 * 13);
  assert.deepEqual(heldNow(p), []);
  assert.equal(selVisible(p), false, 'the guitar offers equal temperament only: no dropdown (as the old guitar widget)');
  const labels = $$(p, '#svg > text').map((t) => t.textContent);
  for (const n of ['E2', 'A2', 'D3', 'G3', 'B3', 'E4']) assert.ok(labels.includes(n), `open string label ${n}`);
  assert.equal($$(p, '#svg > .wire-seg').length, 6 * 12);
  assert.equal($(p, '#svgName').textContent.startsWith('Guitar fretboard, standard tuning, frets 0 to 12'), true);
  assert.equal(p.posts.length, 1, 'still only the ask');
});

test('each instrument draws what its old widget drew: positions (6x13 guitar, 6x13 lute, 4x16 mandolin, 25 keys), fret wires, fret numbers, the position markers, the dropdown only where the old widget had one', () => {
  const p = openPage();
  const want: Record<string, { pts: number; wires: number; nums: string[]; inlays: number; sel: string[] | null; summary: RegExp; viewBox: string }> = {
    guitar: { pts: 78, wires: 72, nums: ['0', '3', '5', '7', '9', '12'], inlays: 6, sel: null, summary: /^Guitar: six strings/, viewBox: '0 0 650 214' },
    lute: { pts: 78, wires: 72, nums: ['0', '3', '5', '7', '9', '12'], inlays: 6, sel: ['roe', 'equal', 'pythagorean', 'meantone', 'well'], summary: /^Lute: six courses, G2 C3 F3 A3 D4 G4$/, viewBox: '0 0 650 246' },
    mandolin: { pts: 64, wires: 60, nums: ['0', '3', '5', '7', '10', '12', '15'], inlays: 7, sel: ['equal', 'pythagorean', 'meantone', 'well'], summary: /^Mandolin: four courses, G3 D4 A4 E5$/, viewBox: '0 0 760 186' },
  };
  for (const inst of FRETTED) {
    choose(p, inst);
    const w = want[inst];
    assert.deepEqual(p.errors, []);
    assert.equal($$(p, '#svg .pt').length, w.pts, `${inst} positions`);
    assert.equal($$(p, '#svg .wire-seg').length, w.wires, `${inst} wire segments`);
    assert.deepEqual($$(p, '#svg > text').map((t) => t.textContent).filter((t) => /^\d+$/.test(t)), w.nums, `${inst} fret numbers`);
    assert.equal($$(p, '#svg > circle').length, w.inlays, `${inst} position markers`);
    assert.ok($(p, '#nut'), `${inst} nut`);
    assert.equal($(p, '#svg').getAttribute('viewBox'), w.viewBox);
    assert.match($(p, '#which').textContent, w.summary);
    if (w.sel) { assert.equal(selVisible(p), true, `${inst}: dropdown shown`); assert.deepEqual($$(p, '#tuning option').map((o) => o.value), w.sel); } else assert.equal(selVisible(p), false);
  }
  // the mandolin's markers are the old subtle ones (class inlay, pointer-events none); the guitar's and the lute's are the old fixed pale dots
  assert.equal($$(p, '#svg > circle.inlay').length, 7); assert.ok($$(p, '#svg > circle.inlay').every((c) => c.getAttribute('pointer-events') === 'none'));
  choose(p, 'lute'); assert.equal($$(p, '#svg > circle.inlay').length, 0); assert.ok($$(p, '#svg > circle').every((c) => c.getAttribute('fill') === '#F2F2EC'));
  choose(p, 'piano');
  assert.equal($$(p, '#svg .key').length, 25); assert.equal($$(p, '#svg .key.white').length, 15); assert.equal($$(p, '#svg .key.black').length, 10);
  assert.equal($(p, '#svg').getAttribute('viewBox'), '0 0 604 154');
  assert.deepEqual(pressed(p), [], 'the piano starts with nothing held (1163: one shared set, empty at the start)');
  assert.equal(selVisible(p), true, 'the piano has a tuning dropdown since 2026-12-28-1317');
  assert.equal($$(p, '#tuning option').length, 16, 'four tunings and twelve examples');
  assert.match($(p, '#which').textContent, /^Piano: C3 to C5$/);
});

test('the tuning dropdown exists only where an instrument offers a choice: visible (and listing exactly its systems) for the lute and the mandolin, hidden for the guitar (the piano has one since 1317)', () => {
  const p = openPage();
  const seen: Record<string, boolean> = {};
  for (const inst of INSTS) { choose(p, inst); seen[inst] = selVisible(p) && $$(p, '#tuning option').length > 0; }
  assert.deepEqual(seen, { guitar: false, lute: true, mandolin: true, piano: true });
});

test('the state messages: a click on a position, the switch, the dropdown and Clear each post {type: widget-state, key: instruments, state: {instrument, tuning, held: [midi...]}} with the exact shape; a click that changes nothing posts nothing', () => {
  const p = openPage();
  const n0 = p.posts.length;
  click(p, point(p, 0, 3));                                                              // G2 = 43
  assert.equal(p.posts.length, n0 + 1);
  assert.equal(p.posts[n0].target, '*');
  assert.deepEqual(p.posts[n0].msg, { type: STATE_MSG, key: 'instruments', state: { instrument: 'guitar', tuning: 'roe', held: [43] } });
  click(p, point(p, 5, 12)); click(p, point(p, 0, 3));                                   // hold another (E5 = 76), release the first
  assert.deepEqual(lastState(p).held, [76]);
  choose(p, 'lute');
  assert.deepEqual(p.posts[p.posts.length - 1].msg, { type: STATE_MSG, key: 'instruments', state: { instrument: 'lute', tuning: 'roe', held: [76] } });
  const nSwitch = p.posts.length;
  choose(p, 'lute'); assert.equal(p.posts.length, nSwitch, 'choosing the instrument that is already shown changes nothing: nothing is posted');
  const sel = $(p, '#tuning'); sel.value = 'pythagorean'; sel.dispatchEvent(new p.win.Event('change'));
  assert.equal(lastState(p).tuning, 'pythagorean');
  click(p, point(p, 2, 4));                                                              // A3 = 57
  assert.deepEqual(lastState(p).held, [57, 76]);
  click(p, $(p, '#bC'));
  assert.deepEqual(lastState(p).held, [], 'Clear releases the pitches everywhere (1163)');
  const nClear = p.posts.length; click(p, $(p, '#bC')); assert.equal(p.posts.length, nClear, 'Clear with nothing held changes nothing: nothing is posted');
  choose(p, 'piano'); click(p, $(p, '#svg [data-midi="50"]'));
  assert.deepEqual(lastState(p), { instrument: 'piano', tuning: 'pythagorean', held: [50] });
  for (const q of p.posts.slice(1)) { assert.equal(q.msg.type, STATE_MSG); assert.equal(q.msg.key, 'instruments'); assert.ok(JSON.stringify(q.msg.state).length < 4096); }
  assert.deepEqual(p.errors, []);
});

test('the held set is SHARED by the four instruments (1163): switching away and back keeps the same pitches, on the screen and in the state (the full rules: src/instruments-shared-pitch-1163.test.ts)', () => {
  const p = openPage();
  click(p, point(p, 1, 2)); click(p, point(p, 4, 0));                                    // guitar: A2+2 = B2 (47) and the open B3 (59)
  choose(p, 'lute'); assert.deepEqual(heldNow(p), ['pn-0-4 pd-0-4', 'pn-1-11 pd-1-11', 'pn-2-6 pd-2-6', 'pn-3-2 pd-3-2'], 'lute: 47 is G2+4; 59 is C3+11, F3+6 and A3+2');
  choose(p, 'piano'); assert.deepEqual(pressed(p), ['B3'], 'only 59 is on the keyboard (47 is below C3)');
  click(p, $(p, '#svg [data-midi="72"]'));
  choose(p, 'guitar'); assert.deepEqual(lastState(p).held, [47, 59, 72]);
  assert.ok(heldNow(p).includes('pn-1-2 pd-1-2') && heldNow(p).includes('pn-4-0 pd-4-0') && heldNow(p).includes('pn-0-7 pd-0-7'));
});

test('the host\'s reply is applied (instrument, tuning, the shared held pitches), and nothing is posted back for it; the other instruments show the same pitches when chosen', () => {
  const p = openPage(), n0 = p.posts.length;
  p.reply({ instrument: 'mandolin', tuning: 'well', held: [58, 91, 50, 52] });
  assert.equal(p.posts.length, n0, 'applying a reply posts nothing (no correction on load)');
  assert.deepEqual($$(p, '#sw button').map((b) => b.getAttribute('aria-pressed')), ['false', 'false', 'true', 'false']);
  assert.match($(p, '#which').textContent, /^Mandolin:/);
  assert.equal($$(p, '#svg .pt').length, 64);
  assert.equal($(p, '#tuning').value, 'well');
  assert.deepEqual(heldNow(p), ['pn-0-3 pd-0-3', 'pn-3-15 pd-3-15'], 'mandolin: 58 is G3+3, 91 is E5+15; 50 and 52 are below its range');
  choose(p, 'guitar'); assert.deepEqual(heldNow(p), ['pn-0-10 pd-0-10', 'pn-0-12 pd-0-12', 'pn-1-5 pd-1-5', 'pn-1-7 pd-1-7', 'pn-2-0 pd-2-0', 'pn-2-2 pd-2-2', 'pn-2-8 pd-2-8', 'pn-3-3 pd-3-3'], 'guitar: 50, 52 and 58 on every string that has them (91 is out of reach)');
  choose(p, 'lute'); assert.equal($(p, '#tuning').value, 'well', 'the tuning system is ONE value shared by the fretted instruments');
  choose(p, 'piano'); assert.deepEqual(pressed(p), ['D3', 'E3', 'A#3'], 'the keyboard shows 50, 52 and 58');
});

test('a stored tuning system the instrument does not offer falls back to the instrument\'s default, and NO correction is posted (the stored value stays for the instruments that offer it)', () => {
  const p = openPage(), n0 = p.posts.length;
  p.reply({ instrument: 'mandolin', tuning: 'roe' });
  assert.equal(p.posts.length, n0);
  assert.equal($(p, '#tuning').value, 'equal', 'the mandolin has no Rule of Eighteen: its own default');
  choose(p, 'lute'); assert.equal($(p, '#tuning').value, 'roe', 'the lute shows the stored one');
  choose(p, 'guitar'); assert.equal(selVisible(p), false);
  // the sounding system follows the same rule: the guitar sounds equal under a stored Pythagorean
  p.reply({ instrument: 'guitar', tuning: 'pythagorean', held: [47] });
  click(p, $(p, '#bT'));
  assert.ok(Math.abs(p.osc[p.osc.length - 1] - hzEqual(47)) < 1e-6, `the guitar sounded ${p.osc[p.osc.length - 1]}`);
  choose(p, 'lute'); click(p, point(p, 0, 7)); click(p, $(p, '#bT'));
  assert.ok(Math.abs(p.osc[p.osc.length - 1] - hzEqual(43) * Math.pow(2, 701.96 / 1200)) < 0.05, 'the lute under Pythagorean: a pure fifth above G2');
});

test('a BAD reply is ignored field by field and never throws: wrong types, out-of-range positions, an unknown instrument or tuning, junk shapes, a message from elsewhere, a message for another key', () => {
  const p = openPage(); const n0 = p.posts.length;
  const before = () => JSON.stringify([$$(p, '#sw button').map((b) => b.getAttribute('aria-pressed')), $$(p, '#svg [aria-pressed="true"]').length, $(p, '#which').textContent]);
  const was = before();
  for (const junk of [null, undefined, 7, 'x', true, [], [[1, 2]], { instrument: 'banjo' }, { instrument: 5, tuning: 5, held: 5 }, { instrument: 'lute', tuning: 'nope', held: { lute: [[9, 9], [-1, 0], 'x'] } }, { instrument: 'lute', tuning: 'nope', held: [999, -1, 'x', [1, 2], 39, 92] }]) {
    p.reply(junk);
    assert.deepEqual(p.errors, []);
  }
  // nothing above set a valid instrument except {instrument:'lute'...} (a good field next to bad ones): the page is on the lute with nothing held
  assert.match($(p, '#which').textContent, /^Lute:/);
  assert.equal($(p, '#tuning').value, 'roe', 'the bad tuning was ignored');
  assert.deepEqual(heldNow(p), [], 'the bad positions were dropped');
  p.reply({ instrument: 'guitar', tuning: 'roe', held: { guitar: [] } });
  assert.equal(before(), was);
  // other senders, other keys, other types: not for this page
  p.win.dispatchEvent(new p.win.MessageEvent('message', { data: { type: STATE_MSG, key: 'instruments', state: { instrument: 'piano' } }, source: p.win }));   // not from the host
  p.win.dispatchEvent(new p.win.MessageEvent('message', { data: { type: STATE_MSG, key: 'instruments', state: { instrument: 'piano' } } }));                    // no source
  p.reply({ instrument: 'piano' }, { key: 'other' });
  p.reply({ instrument: 'piano' }, { type: 'widget-state-get' });
  p.win.dispatchEvent(new p.win.MessageEvent('message', { data: 'widget-state', source: p.host }));
  p.win.dispatchEvent(new p.win.MessageEvent('message', { data: null, source: p.host }));
  p.win.dispatchEvent(new p.win.MessageEvent('message', { data: { q: '1+1', id: 4 }, source: p.host }));
  assert.equal(before(), was, 'none of those changed the page');
  assert.equal(p.posts.length, n0, 'and none of them made it post');
  assert.deepEqual(p.errors, []);
});

test('the reply can arrive after the player has clicked: it replaces the state (the host is the truth) and the page does not post it back', () => {
  const p = openPage();
  click(p, point(p, 0, 0)); const n = p.posts.length;
  p.reply({ instrument: 'guitar', tuning: 'roe', held: [52] });
  assert.deepEqual(heldNow(p), ['pn-0-12 pd-0-12', 'pn-1-7 pd-1-7', 'pn-2-2 pd-2-2'], 'E3 (52) is on three strings');
  assert.equal(p.posts.length, n);
});

test('a page that is not framed (window.parent is the window) neither posts nor listens: opening the file on its own works', () => {
  const win: any = new Window({ url: 'http://localhost/' }); const errors: string[] = [];
  win.console.error = (...a: unknown[]) => { errors.push(a.map(String).join(' ')); };
  win.AudioContext = audioStub().Ctx; win.Float32Array = Float32Array;
  let self = 0; const post = win.postMessage; win.postMessage = (...a: unknown[]) => { self++; return post?.apply(win, a as any); };
  const h = widget(), m = /<script>([\s\S]*?)<\/script>/.exec(h)!;
  win.document.write(h.replace(m[0], '')); win.eval(m[1]);
  win.document.querySelector('#sw button[data-inst="lute"]').dispatchEvent(new win.MouseEvent('click', { bubbles: true }));
  assert.equal(self, 0); assert.deepEqual(errors, []);
  assert.match(win.document.querySelector('#which').textContent, /^Lute:/);
});

// ---- names, keyboard, the voices --------------------------------------------------------------------------------------------------------------------------------------------------------------
test('zero tooltips in the live page, every instrument: no element has a `title` or an `aria-label`; every aria-labelledby names elements that exist and read as words; every position says its note, string and fret', () => {
  const p = openPage();
  for (const inst of INSTS) {
    choose(p, inst);
    assert.equal($$(p, '[title], [aria-label]').length, 0, `${inst}: no title, no aria-label`);
    for (const e of $$(p, '[aria-labelledby]')) for (const id of e.getAttribute('aria-labelledby').split(' ')) assert.ok(p.doc.getElementById(id), `${inst}: #${id} exists`);
  }
  choose(p, 'lute');
  const g = point(p, 2, 5);
  assert.equal(g.getAttribute('aria-labelledby').split(' ').map((id: string) => p.doc.getElementById(id).textContent).join(' '), 'A#3 course 3, fret 5', 'lute course 3 (F3) fret 5 is A#3');
  choose(p, 'guitar'); assert.equal(point(p, 4, 0).getAttribute('aria-labelledby').split(' ').map((id: string) => p.doc.getElementById(id).textContent).join(' '), 'B3 string 5, fret 0');
  choose(p, 'piano'); assert.equal($(p, '#svg [data-midi="61"]').getAttribute('aria-labelledby'), 'kn-61'); assert.equal(p.doc.getElementById('kn-61').textContent, 'C#4');
  assert.equal($(p, '#sw').getAttribute('aria-labelledby'), 'swName'); assert.equal(p.doc.getElementById('swName').textContent, 'Instrument');
  for (const [id, name] of [['bT', 'Play together'], ['bU', 'Play ascending'], ['bD', 'Play descending'], ['bC', 'Clear']]) assert.equal(p.doc.getElementById($(p, `#${id}`).getAttribute('aria-labelledby')).textContent, name);
  assert.equal(p.doc.getElementById($(p, '#tuning').getAttribute('aria-labelledby')).textContent, 'Tuning system');
});

test('keyboard use as in the old widgets: one Tab stop (roving tabindex), the arrow keys move between positions, Enter and Space hold or release one; the piano walks its keys in pitch order', () => {
  const p = openPage();
  assert.deepEqual($$(p, '#svg .pt').filter((e) => e.getAttribute('tabindex') === '0').length, 1);
  assert.equal(point(p, 0, 0).getAttribute('tabindex'), '0');
  key(p, point(p, 0, 0), 'ArrowRight'); assert.equal(point(p, 0, 1).getAttribute('tabindex'), '0'); assert.equal(point(p, 0, 0).getAttribute('tabindex'), '-1');
  key(p, point(p, 0, 1), 'ArrowUp'); assert.equal(point(p, 1, 1).getAttribute('tabindex'), '0');
  key(p, point(p, 1, 1), 'ArrowDown'); key(p, point(p, 0, 1), 'ArrowLeft'); assert.equal(point(p, 0, 0).getAttribute('tabindex'), '0');
  key(p, point(p, 0, 0), 'ArrowLeft'); key(p, point(p, 0, 0), 'ArrowDown'); assert.equal(point(p, 0, 0).getAttribute('tabindex'), '0', 'the edges stop');
  const n = p.posts.length;
  key(p, point(p, 0, 0), 'Enter'); assert.deepEqual(heldNow(p), ['pn-0-0 pd-0-0']); assert.equal(p.posts.length, n + 1);
  key(p, point(p, 0, 0), ' '); assert.deepEqual(heldNow(p), []);
  for (let i = 0; i < 12; i++) key(p, point(p, 0, Math.min(i, 11)), 'ArrowRight'); assert.equal(point(p, 0, 12).getAttribute('tabindex'), '0');
  choose(p, 'mandolin'); assert.equal($$(p, '#svg .pt').filter((e) => e.getAttribute('tabindex') === '0').length, 1);
  choose(p, 'piano');
  const keys = () => $$(p, '#svg .key').filter((e) => e.getAttribute('tabindex') === '0').map((e) => +e.getAttribute('data-midi'));
  assert.deepEqual(keys(), [48], 'the keyboard is ONE Tab stop');
  key(p, $(p, '#svg [data-midi="48"]'), 'ArrowRight'); assert.deepEqual(keys(), [49]);
  key(p, $(p, '#svg [data-midi="49"]'), 'ArrowRight'); assert.deepEqual(keys(), [50]);
  key(p, $(p, '#svg [data-midi="50"]'), 'End'); assert.deepEqual(keys(), [72]);
  key(p, $(p, '#svg [data-midi="72"]'), 'Home'); assert.deepEqual(keys(), [48]);
  key(p, $(p, '#svg [data-midi="48"]'), 'Enter'); assert.deepEqual(pressed(p), ['C3']);
  assert.deepEqual(lastState(p).held, [48]);
});

test('Play together / ascending / descending sound the held notes in each instrument\'s own voice at the pitches of the current system (guitar, lute, mandolin: plucked; piano: the piano voice); Clear empties the held set; nothing held makes no sound', () => {
  const p = openPage();
  click(p, $(p, '#bT')); assert.deepEqual(p.osc, [], 'nothing held on the guitar: no sound');
  click(p, point(p, 0, 0)); click(p, point(p, 5, 12)); click(p, point(p, 3, 4));       // E2, E5, B3
  click(p, $(p, '#bU')); assert.deepEqual(p.osc.map((x) => +x.toFixed(2)), [82.41, 246.94, 659.26]);
  p.osc.length = 0; click(p, $(p, '#bD')); assert.deepEqual(p.osc.map((x) => +x.toFixed(2)), [659.26, 246.94, 82.41]);
  p.osc.length = 0; click(p, $(p, '#bT')); assert.equal(p.osc.length, 3);
  click(p, $(p, '#bC')); assert.deepEqual(heldNow(p), []); p.osc.length = 0; click(p, $(p, '#bT')); assert.deepEqual(p.osc, []);
  choose(p, 'piano'); click(p, $(p, '#svg [data-midi="48"]')); click(p, $(p, '#svg [data-midi="60"]')); p.osc.length = 0; click(p, $(p, '#bU')); assert.deepEqual(p.osc.map((x) => +x.toFixed(2)), [130.81, 261.63], 'the piano plays its held C3 and C4');
  choose(p, 'mandolin'); click(p, $(p, '#bC')); click(p, point(p, 2, 0)); p.osc.length = 0; click(p, $(p, '#bT'));
  assert.ok(Math.abs(p.osc[0] * Math.pow(2, 2.5 / 1200) - 440) < 0.01, 'the mandolin\'s first string of the A4 course is 2.5 cents flat of 440');
  assert.deepEqual(p.errors, []);
});

test('the voices: the guitar, the lute and the mandolin each ask the plucked voice for THEIR kind, the piano asks the piano voice (the table says which)', () => {
  const g = pure();
  assert.deepEqual(INSTS.map((i) => g.INSTRUMENTS[i].voice), ['guitar', 'lute', 'mandolin', 'piano']);
  const src = scriptOf(widget());
  assert.match(src, /pluckedVoice\(c, pluckedBus\(c\), hz, c\.currentTime \+ \(when \|\| 0\), 4\.4, 0\.8, voice, peak \/ 0\.28\)/);
  assert.match(src, /pianoVoice\(c, pianoBus\(c\), hz, c\.currentTime \+ \(when \|\| 0\), 4\.4, 0\.8, peak \/ 0\.28\)/);
  assert.match(src, /var voice = INSTRUMENTS\[curInst\]\.voice/);
});

test('the tuning dropdown moves the frets as the old widgets did: Pythagorean breaks the lute\'s frets into a zigzag, going back to the Rule of Eighteen straightens them; a stored non-base system is drawn in place on load', () => {
  const p = openPage(); choose(p, 'lute');
  const tr = (f: number, s: number): number => parseFloat(($(p, `.wire-seg[data-fret="${f}"][data-string="${s}"]`).style.transform || 'translateX(0px)').replace('translateX(', ''));
  const sel = $(p, '#tuning');
  for (let s = 0; s < 6; s++) assert.ok(Math.abs(tr(5, s)) < 1e-9, 'roe: every wire is on the base line');
  sel.value = 'pythagorean'; sel.dispatchEvent(new p.win.Event('change'));
  const moved = new Set([0, 1, 2, 3, 4, 5].map((s) => Math.round(tr(6, s) * 1000)));
  assert.ok(moved.size > 1, 'the fret breaks into a zigzag (different positions per course)');
  sel.value = 'roe'; sel.dispatchEvent(new p.win.Event('change'));
  for (let s = 0; s < 6; s++) assert.ok(Math.abs(tr(6, s)) < 1e-9);
  // the same page, started on a stored Pythagorean mandolin: the geometry is already there (and the points moved with the wires)
  const q = openPage(); q.reply({ instrument: 'mandolin', tuning: 'pythagorean' });
  const trq = (f: number, s: number): number => parseFloat(($(q, `.wire-seg[data-fret="${f}"][data-string="${s}"]`).style.transform || 'translateX(0px)').replace('translateX(', ''));
  assert.ok(Math.abs(trq(6, 0) - trq(6, 2)) > 0.5, 'frets of different courses sit apart');
  assert.equal($(q, '#pn-0-6').parentNode.style.transform, $(q, '.wire-seg[data-fret="6"][data-string="0"]').style.transform, 'the point moves with its wire');
  const m = $$(q, '#svg > circle.inlay').filter((c) => c.getAttribute('data-fret') === '12');
  assert.ok(m.every((c) => c.style.transform.startsWith('translateX(')), 'the mandolin\'s markers follow the tuning');
});

// ---- the heights (pure part; the real layout is measured in Chrome) -----------------------------------------------------------------------------------------------------------------------------
test('board sizes: the board is drawn at the column\'s width, never narrower than its minimum (a fretboard scrolls sideways there) nor wider than its maximum; the lute is the tallest board at 360 and at 700 px', () => {
  const g = pure();
  for (const inst of INSTS) { const I = g.INSTRUMENTS[inst]; assert.ok(I.minW < I.maxW); assert.ok(Math.abs(g.boardSize(inst, 5000).w - I.maxW) < 1e-9); assert.ok(Math.abs(g.boardSize(inst, 100).w - (inst === 'piano' ? 100 : I.minW)) < 1e-9); }          // 1335 (deliberate): the keyboard gets narrower keys, its height stays
  assert.equal(g.boardSize('piano', 100).h, g.boardSize('piano', 560).h);
  assert.ok(Math.abs(g.boardSize('lute', 680).h - 680 * 246 / 650) < 1e-9);
  for (const cw of [340, 680]) { const hs = INSTS.map((i) => g.boardSize(i, cw).h); assert.equal(hs.indexOf(Math.max(...hs)), 1, `at ${cw}: the lute board is the tallest (${hs.map((x) => x.toFixed(1)).join(', ')})`); }
  const geo = g.geom('mandolin'); assert.ok(Math.abs(geo.end - (geo.fretXBase(15) + 30)) < 1e-9); assert.equal(g.geom('lute').end, 632); assert.equal(g.geom('guitar').end, 632);
});

// ---- the caption (drawn by the host from captions.json) ---------------------------------------------------------------------------------------------------------------------------------------
test('captions.json has an entry for instruments.html in the same shape and style as the three old entries (title + line, no final full stop), and the old entries are gone with their pages', () => {
  const caps = JSON.parse(vaultText('captions.json'));
  const mine = caps[`${HTML_DIR}/instruments.html`];
  assert.ok(mine, 'an entry for instruments.html');
  assert.deepEqual(Object.keys(mine).sort(), ['line', 'title']);
  assert.ok(typeof mine.title === 'string' && mine.title.length > 0 && typeof mine.line === 'string' && mine.line.length > 20);
  assert.doesNotMatch(mine.line, /[.!?]$/, 'no final full stop');
  assert.doesNotMatch(mine.line, /\s$|^\s/);
  // 2026-12-29-1320 (deliberate): the guitar and piano pages are retired and their entries gone; 2026-12-31-1350 (deliberate): the lute page's too, its title is the key of its line
  for (const f of Object.values(OLD)) assert.equal(caps[`${HTML_DIR}/${f}`], undefined, f);
  const e = caps[`${HTML_DIR}/instruments.html#instrument=lute`]; assert.deepEqual(Object.keys(e).sort(), ['line', 'title']); assert.doesNotMatch(e.line, /[.!?]$/);
});

test('the old widgets are untouched by this step: the guitar and lute files and the piano still carry their own scripts (nothing was moved out of them), and no bundled gadget other than the new one names the state protocol', () => {
  for (const f of Object.values(OLD)) {
    const t = vaultText(`${HTML_DIR}/${f}`);
    assert.doesNotMatch(t, /widget-state/, `${f} does not speak the state protocol`);
    assert.ok(t.length > 10000);
  }
});
