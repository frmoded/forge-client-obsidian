// 2026-12-19-1210: the SPELLING RULE as a pure module (scripts/dev/templates/spelling.js), written once, tested, and NOT included in any page yet (no page, vault, bundle or site byte changes in this prompt).
// Four code paths spell today (inventory 1201b section 3): spellScale (scale core), ciScale and friends (circle core), spellTriad (triad template), spellForKey (tune_shifter). The rule (inventory 3.3):
//  1 a key is a spelled tonic {l, a} chosen by the caller (F-sharp and G-flat are two keys); 2 letters are structural (a scale: one letter per degree; a chord: root, +2, +4; a signature: the seven letters in order of fifths), the accidental is
//  whatever makes that letter hit the pitch; 3 a per-note override {l, a} replaces the structural choice for one note and round-trips through staffPos; 4 double accidentals are allowed; 5 keys of more than six accidentals work (the UI offers none).
// Driver answers (recorded as STANDING by prompt 1210 step 1): (a) the scale pages can ask for G-flat major; (b) the default minor on the sixth sector is E-flat minor for the SCALE pages and D-sharp minor (the wheel's rule, `alt` gives E-flat) for the CIRCLE
// pages, one test pins both; (c) a double sharp is drawn as the cross sign and spoken as "double sharp", `♯♯` is written nowhere new; (e) tune_shifter is not forced to adopt the rule.
// The rule is checked AGAINST the output of the real page scripts in the bundle (the inventory's spell.mjs, now a test): equal where it is equal, and every difference is a named, dated, PINNED known difference.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { test } from 'node:test';

const ROOT = path.resolve(import.meta.dirname, '..');
const BUNDLE = path.join(ROOT, 'assets/vaults/music-theory');
const TEMPLATE = path.join(ROOT, 'scripts/dev/templates/spelling.js');

type N = { l: number; a: number; pc?: number };
const loadRule = (): any => {
  const ctx: any = { Math }; vm.createContext(ctx); vm.runInContext(fs.readFileSync(TEMPLATE, 'utf8'), ctx); return ctx;
};
/** A page's script as the inventory's spell.mjs loaded it: module.exports plus `__ev`, which evaluates a name inside the page's own scope. */
const loadPage = (rel: string): any => {
  const html = fs.readFileSync(path.join(BUNDLE, rel), 'utf8');
  const s = /<script>([\s\S]*?)<\/script>/.exec(html)![1].replace('module.exports = {', 'module.exports = { __ev: function (n) { return eval(n); },');
  const mod: any = { exports: {} }; vm.runInNewContext(s, { module: mod, Math, Float32Array, window: undefined }); return mod.exports;
};
const show = (n: N): string => 'CDEFGAB'[n.l] + (n.a === 0 ? '' : n.a > 0 ? '♯'.repeat(n.a) : '♭'.repeat(-n.a));
const line = (ns: N[]): string => ns.map(show).join(' ');
/** Arrays and objects built inside the rule's vm context are of another realm: compare them as plain data. */
const plain = (x: unknown): any => JSON.parse(JSON.stringify(x));

// the 12 major keys by pitch class, as the pages spell them (and G-flat, a thirteenth KEY: the same pitch class as F-sharp)
const T_ = (l: number, a: number): N => ({ l, a });
const MAJOR_TONICS: Record<string, N> = { C: T_(0, 0), G: T_(4, 0), D: T_(1, 0), A: T_(5, 0), E: T_(2, 0), B: T_(6, 0), 'F♯': T_(3, 1), 'D♭': T_(1, -1), 'A♭': T_(5, -1), 'E♭': T_(2, -1), 'B♭': T_(6, -1), F: T_(3, 0) };
const PCS: Record<string, number> = { C: 0, G: 7, D: 2, A: 9, E: 4, B: 11, 'F♯': 6, 'D♭': 1, 'A♭': 8, 'E♭': 3, 'B♭': 10, F: 5 };
const GB = T_(4, -1);   // G-flat

let R: any; const rule = (): any => (R ??= loadRule());
const P = (): any => loadPage('scales/resources/html/scale_player.html');
const C = (): any => loadPage('circle_of_fifths/resources/html/circle_of_fifths.html');
const TR = (): any => loadPage('triads/resources/html/triad_build_a_triad.html');
const TS = (): any => loadPage('music_instruments/resources/html/tune_shifter.html');

// ---- the known differences, pinned (filled from the first run, dated 2026-12-19-1210; the pages do not change in this prompt)
const KNOWN_HARMONIC_DIFFERENCES: string[] = [];   // none: the rule equals spellScale for all 12 harmonic minors (checked 2026-12-19-1210)

test('1210.1 the module exists, is PURE (no DOM, no page, no file, no timer), is a marked block, and is included in no page and no generator yet', () => {
  assert.ok(fs.existsSync(TEMPLATE), 'scripts/dev/templates/spelling.js');
  const t = fs.readFileSync(TEMPLATE, 'utf8');
  assert.ok(t.startsWith('  // ==== spelling BEGIN')); assert.ok(/  \/\/ ==== spelling END[^\n]*\s*$/.test(t));
  assert.doesNotMatch(t.replace(/\/\/[^\n]*/g, ''), /\b(document|window|navigator|require|import|setTimeout|fetch|Date|Math\.random|console)\b/, 'no DOM, no environment, no clock, no randomness');
  for (const f of fs.readdirSync(path.join(ROOT, 'scripts/dev')).filter((x) => /^make-.*\.mjs$|^gadget-template-core\.mjs$/.test(x))) assert.doesNotMatch(fs.readFileSync(path.join(ROOT, 'scripts/dev', f), 'utf8'), /spelling\.js/, `${f} does not include the rule yet`);
  const stack = (d: string): string[] => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => e.isDirectory() ? stack(path.join(d, e.name)) : /\.html$/.test(e.name) ? [path.join(d, e.name)] : []);
  for (const f of stack(BUNDLE)) assert.ok(!fs.readFileSync(f, 'utf8').includes('==== spelling BEGIN'), `${path.relative(BUNDLE, f)} does not carry the block`);
});

test('1210.2 the 12 majors: the rule equals spellScale AND ciScale (alt false) for every key, and the signature equals ciSignature', () => {
  const r = rule(), p = P(), c = C();
  for (const [name, tonic] of Object.entries(MAJOR_TONICS)) {
    const got = r.spScale(r.spTonic(tonic.l, tonic.a), r.SP_MAJOR);
    const sector = (PCS[name] * 7) % 12;                                   // the sector i with 7 * i = pc (mod 12)
    assert.equal(line(got), line(p.spellScale(PCS[name], 'major', 'up')), `${name}: spellScale`);
    assert.equal(line(got), line(c.__ev('ciScale')(sector, false)), `${name}: ciScale`);
    const sig = r.spSignature(r.spTonic(tonic.l, tonic.a)), old = c.__ev('ciSignature')(sector, false);
    assert.deepEqual(plain(sig.map((s: N) => [s.l, s.a])), plain(old.map((s: N) => [s.l, s.a])), `${name}: the signature, letters in order of fifths`);
  }
  assert.equal(line(r.spScale(r.spTonic(0, 0), r.SP_MAJOR)), 'C D E F G A B');
});

test('1210.3 S1: G-flat is a KEY the rule can be asked for (driver a): it equals the circle with alt, and the scale pages\' own answer for the pitch class stays F-sharp (known difference, pinned)', () => {
  const r = rule(), c = C(), p = P();
  const gb = r.spScale(r.spTonic(GB.l, GB.a), r.SP_MAJOR);
  assert.equal(line(gb), 'G♭ A♭ B♭ C♭ D♭ E♭ F');
  assert.equal(line(gb), line(c.__ev('ciScale')(6, true)), 'the circle with alt = true');
  assert.deepEqual(plain(r.spSignature(r.spTonic(GB.l, GB.a)).map((s: N) => [s.l, s.a])), plain(c.__ev('ciSignature')(6, true).map((s: N) => [s.l, s.a])), 'six flats, B E A D G C');
  // 2026-12-19-1210 KNOWN DIFFERENCE (pinned, the pages do not change here): the scale pages have ONE spelling for pitch class 6 and cannot be asked for G-flat major.
  assert.equal(line(p.spellScale(6, 'major', 'up')), 'F♯ G♯ A♯ B C♯ D♯ E♯');
  assert.equal(line(r.spScale(r.spTonic(3, 1), r.SP_MAJOR)), 'F♯ G♯ A♯ B C♯ D♯ E♯', 'F-sharp stays a key of its own, the same pitch class');
  assert.notEqual(line(gb), line(r.spScale(r.spTonic(3, 1), r.SP_MAJOR)));
});

test('1210.4 relative minors: equal for eleven sectors; S2, the sixth sector, is pinned BOTH ways (driver b): E-flat minor for the scale pages, D-sharp minor for the circle (alt gives E-flat)', () => {
  const r = rule(), c = C(), p = P();
  for (let i = 0; i < 12; i++) {
    if (i === 6) continue;
    const pc = (7 * i) % 12, minorPc = (pc + 9) % 12;
    const circleMinor = c.__ev('ciMinorTonic')(i, false), scaleMinor = p.spellScale(minorPc, 'natural_minor', 'up')[0];
    assert.equal(show(circleMinor), show(scaleMinor), `sector ${i}: the two old paths agree`);
    const viaScale = r.spMinorTonic(minorPc, 'scale', false), viaCircle = r.spMinorTonic(minorPc, 'circle', false);
    assert.equal(show(viaScale), show(scaleMinor), `sector ${i}: scale context`); assert.equal(show(viaCircle), show(circleMinor), `sector ${i}: circle context`);
    assert.equal(line(r.spScale(viaScale, r.SP_NATURAL_MINOR)), line(p.spellScale(minorPc, 'natural_minor', 'up')), `sector ${i}: the natural minor scale`);
  }
  // sixth sector, pitch class 3 (D-sharp = E-flat)
  assert.equal(show(r.spMinorTonic(3, 'scale', false)), 'E♭', 'scale pages: E-flat minor');
  assert.equal(show(r.spMinorTonic(3, 'circle', false)), 'D♯', 'circle pages: D-sharp minor (the sixth degree of F-sharp major)');
  assert.equal(show(r.spMinorTonic(3, 'circle', true)), 'E♭', 'circle pages with alt (G-flat major): E-flat minor');
  assert.equal(show(r.spMinorTonic(3, 'scale', true)), 'E♭', 'alt changes nothing for the scale pages');
  // the old outputs, pinned (2026-12-19-1210, KNOWN DIFFERENCE between the two old paths: the pages do not change here)
  assert.equal(show(p.spellScale(3, 'natural_minor', 'up')[0]), 'E♭'); assert.equal(show(c.__ev('ciMinorTonic')(6, false)), 'D♯'); assert.equal(show(c.__ev('ciMinorTonic')(6, true)), 'E♭');
  assert.equal(line(r.spScale(r.spMinorTonic(3, 'scale', false), r.SP_NATURAL_MINOR)), 'E♭ F G♭ A♭ B♭ C♭ D♭');
  assert.equal(line(r.spScale(r.spMinorTonic(3, 'circle', false), r.SP_NATURAL_MINOR)), 'D♯ E♯ F♯ G♯ A♯ B C♯');
  assert.equal(show(r.spRelativeMinor(r.spTonic(3, 1))), 'D♯'); assert.equal(show(r.spRelativeMinor(r.spTonic(GB.l, GB.a))), 'E♭');
});

test('1210.5 harmonic minor: the rule against spellScale for all 12 tonics (double sharps included)', () => {
  const r = rule(), p = P(); const diffs: string[] = [];
  for (let pc = 0; pc < 12; pc++) {
    const tonic = r.spMinorTonic(pc, 'scale', false);
    const got = line(r.spScale(tonic, r.SP_HARMONIC_MINOR)), old = line(p.spellScale(pc, 'harmonic_minor', 'up'));
    if (got !== old) diffs.push(`${pc}: old ${old} | new ${got}`);
  }
  assert.deepEqual(diffs, KNOWN_HARMONIC_DIFFERENCES);
  assert.equal(line(r.spScale(r.spTonic(4, 1), r.SP_HARMONIC_MINOR)), 'G♯ A♯ B C♯ D♯ E F♯♯', 'G-sharp harmonic minor has a double sharp on the seventh');
});

test('1210.6 triads: root, +2, +4 letters; the rule against spellTriad for major, minor, diminished and augmented on all 12 roots (B-sharp, E-sharp and double sharps appear)', () => {
  const r = rule(), t = TR(); const diffs: string[] = [];
  const stacked: Record<string, number[]> = { major: [4, 3], minor: [3, 4], diminished: [3, 3], augmented: [4, 4] };
  const ROOTS = [[0, 0], [1, -1], [1, 0], [2, -1], [2, 0], [3, 0], [3, 1], [4, 0], [5, -1], [5, 0], [6, -1], [6, 0]];
  for (const q of Object.keys(stacked)) for (let pc = 0; pc < 12; pc++) {
    const got = line(r.spChord(r.spTonic(ROOTS[pc][0], ROOTS[pc][1]), stacked[q])), old = line(t.spellTriad(pc, q));
    if (got !== old) diffs.push(`${q} ${pc}: old ${old} | new ${got}`);
  }
  assert.deepEqual(diffs, []);
  assert.equal(line(r.spChord(r.spTonic(6, 0), [4, 4])), 'B D♯ F♯♯', 'B augmented ends on a double sharp');
  assert.equal(line(r.spChord(r.spTonic(3, 1), [4, 4])), 'F♯ A♯ C♯♯');
  assert.equal(line(r.spChord(r.spTonic(2, 0), [4, 4])), 'E G♯ B♯');
  assert.equal(line(r.spChord(r.spTonic(0, 0), [4, 3, 3])), 'C E G B♭', 'a seventh chord takes a fourth letter');
});

test('1210.7 S3: tune_shifter spells F-sharp major\'s seventh degree F (no letter per degree); the other 11 keys agree. Pinned as a known difference (driver e: tune_shifter is not forced to adopt the rule)', () => {
  const r = rule(), ts = TS(); const diffs: string[] = [];
  for (const [name, tonic] of Object.entries(MAJOR_TONICS)) {
    const pc = PCS[name];
    const old = [0, 2, 4, 5, 7, 9, 11].map((st) => ts.__ev('spellForKey')(60 + pc + st, pc)).map((x: any) => show({ l: 'CDEFGAB'.indexOf(x.letter), a: x.acc })).join(' ');
    const got = line(r.spScale(r.spTonic(tonic.l, tonic.a), r.SP_MAJOR));
    if (old !== got) diffs.push(`${name}: old ${old} | new ${got}`);
  }
  assert.deepEqual(diffs, ['F♯: old F♯ G♯ A♯ B C♯ D♯ F | new F♯ G♯ A♯ B C♯ D♯ E♯']);   // 2026-12-19-1210 KNOWN DIFFERENCE, tune_shifter unchanged
});

test('1210.8 the per-note override {l, a}: replaces one structural choice, must name the same pitch, and round-trips through the page\'s own staffPos', () => {
  const r = rule(), staffPos = P().__ev('staffPos');
  const cMajor = r.spScale(r.spTonic(0, 0), r.SP_MAJOR);
  const over = r.spOverride(cMajor, { 6: { l: 0, a: -1 }, 3: { l: 2, a: 1 }, 0: { l: 6, a: 1 } });            // B as C-flat, F as E-sharp, C as B-sharp
  assert.equal(line(over), 'B♯ D E E♯ G A C♭', 'the three notes are respelled, the other four stay structural');
  assert.deepEqual(plain(over.map((n: N) => n.pc)), plain(cMajor.map((n: N) => n.pc)), 'the pitches do not move');
  assert.equal(line(r.spOverride(cMajor, {})), line(cMajor)); assert.equal(line(r.spOverride(cMajor, undefined)), line(cMajor));
  assert.throws(() => r.spOverride(cMajor, { 3: { l: 4, a: -1 } }), /different pitch/, 'F is not G-flat: that is another note');
  // the round trip: for every MIDI note from C2 to C7 and every spelling of its pitch class (a letter and the accidental that hits the pitch, -2..2), staffPos then spPosToMidi gives the note back, and the position is the page\'s
  let cases = 0;
  for (let midi = 36; midi <= 96; midi++) for (let l = 0; l < 7; l++) {
    const a = r.spAcc(l, midi % 12); if (Math.abs(a) > 2) continue;
    const pos = staffPos(midi, { l, a }); assert.ok(Number.isInteger(pos), 'a whole staff position');
    assert.equal(r.spPosToMidi(pos, { l, a }), midi, `midi ${midi} spelled ${show({ l, a })}`); cases++;
  }
  assert.ok(cases > 150, `the round trip ran over ${cases} spellings`);
  // a respelled note sits on its OWN letter's line or space: the same pitch as B (midi 71) is one step higher spelled C-flat (C5, position 5, B4 is 4); midi 65 spelled E-sharp stays on E's line (0), spelled F it is on 1
  assert.equal(staffPos(71, { l: 0, a: -1 }), 5); assert.equal(staffPos(71, { l: 6, a: 0 }), 4); assert.equal(staffPos(65, { l: 2, a: 1 }), 0); assert.equal(staffPos(65, { l: 3, a: 0 }), 1);
});

test('1210.9 the double sharp vocabulary (driver c): drawn as the cross sign, spoken "double sharp", and the rule writes ♯♯ nowhere', () => {
  const r = rule();
  assert.equal(r.spAccGlyph(2), '×'); assert.equal(r.spAccGlyph(1), '♯'); assert.equal(r.spAccGlyph(0), ''); assert.equal(r.spAccGlyph(-1), '♭'); assert.equal(r.spAccGlyph(-2), '♭♭');
  assert.equal(r.spAccWords(2), ' double sharp'); assert.equal(r.spAccWords(-2), ' double flat'); assert.equal(r.spAccWords(1), ' sharp'); assert.equal(r.spAccWords(-1), ' flat'); assert.equal(r.spAccWords(0), '');
  assert.equal(r.spName({ l: 3, a: 2 }), 'F×'); assert.equal(r.spWords({ l: 3, a: 2 }), 'F double sharp'); assert.equal(r.spName({ l: 6, a: -2 }), 'B♭♭'); assert.equal(r.spWords({ l: 4, a: -1 }), 'G flat');
  assert.doesNotMatch(fs.readFileSync(TEMPLATE, 'utf8').replace(/\/\/[^\n]*/g, ''), /♯♯/, 'no ♯♯ in the code of the rule');
  assert.throws(() => r.spAccGlyph(3), /accidental/); assert.throws(() => r.spAccWords(-3), /accidental/);
});

test('1210.11 the small pure parts: the accidental that hits a pitch (wrapped -5..6), a tonic from any letter number, the default major tonic and what `alt` may change', () => {
  const r = rule();
  assert.equal(r.spAcc(0, 6), 6, 'the wrap point: six above is +6, not -6'); assert.equal(r.spAcc(0, 7), -5); assert.equal(r.spAcc(0, 11), -1); assert.equal(r.spAcc(6, 0), 1); assert.equal(r.spAcc(7, 1), 1, 'a letter number past 6 wraps');
  assert.deepEqual(plain(r.spTonic(7, 0)), { l: 0, a: 0, pc: 0 }); assert.deepEqual(plain(r.spTonic(-1, 0)), { l: 6, a: 0, pc: 11 }); assert.deepEqual(plain(r.spTonic(2, 1)), { l: 2, a: 1, pc: 5 });
  assert.equal(show(r.spMajorTonic(0, true)), 'C', 'alt changes only pitch class 6'); assert.equal(show(r.spMajorTonic(7, true)), 'G'); assert.equal(show(r.spMajorTonic(6, false)), 'F♯'); assert.equal(show(r.spMajorTonic(6, true)), 'G♭'); assert.equal(show(r.spMajorTonic(18, true)), 'G♭', 'a pitch class past 11 wraps');
});

test('1210.10 keys of more than six accidentals work (the UI offers none): C-sharp major has seven sharps, G-sharp major eight (F double sharp), and signatures past seven repeat with double accidentals', () => {
  const r = rule();
  assert.equal(r.spSignedCount(r.spTonic(0, 1)), 7); assert.equal(line(r.spScale(r.spTonic(0, 1), r.SP_MAJOR)), 'C♯ D♯ E♯ F♯ G♯ A♯ B♯');
  assert.equal(r.spSignedCount(r.spTonic(0, -1)), -7); assert.equal(r.spSignedCount(r.spTonic(4, 1)), 8);
  assert.equal(line(r.spScale(r.spTonic(4, 1), r.SP_MAJOR)), 'G♯ A♯ B♯ C♯ D♯ E♯ F♯♯');
  const sig = r.spSignature(r.spTonic(4, 1)); assert.equal(sig.length, 8); assert.deepEqual(plain(sig.map((s: N) => [s.l, s.a])), [[3, 1], [0, 1], [4, 1], [1, 1], [5, 1], [2, 1], [6, 1], [3, 2]]);
  assert.deepEqual(plain(r.spSignature(r.spTonic(0, 0))), []);
  assert.equal(r.spSignedCount(r.spTonic(5, -1)), -4);
});
