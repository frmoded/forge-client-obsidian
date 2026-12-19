// 2026-12-19-1208 (driver, 2026-12-18, "[12] accept recommendation": recommendations of 1195 and 1196; standing answer 3): every scripts/dev/measure-*.mjs that reads a page through window.probe() goes through trackProbe (a probe that answers 'ERR ...' is a
// false verdict with the element and the place), and every reading a measure records is checked against the SENTINEL RULE: a value that cannot be a real reading (NaN, Infinity, no value, a placeholder the measure itself starts from such as 99, an empty result,
// fewer elements than expected) is a FALSE verdict that names the number, never a pass. scripts/dev/probe-errors-core.mjs holds the pure part; finishMeasure() merges both into the verdict list; a wiring test reads every measure's text.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';

import { callerLocation, finishMeasure, readingChecker, sentinelReason, sentinelVerdicts, trackProbe } from './dev/probe-errors-core.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), DEV = path.join(ROOT, 'scripts', 'dev');

test('callerLocation: the first stack frame that is not this helper and not node internals, as file:line; empty when there is none', () => {
  const stack = ['Error', '    at trackProbe (file:///x/scripts/dev/probe-errors-core.mjs:30:5)', '    at node:internal/process/task_queues:95:5', '    at probe (file:///x/scripts/dev/measure-mini-gadgets.mjs:123:44)', '    at async main (file:///x/scripts/dev/measure-mini-gadgets.mjs:200:3)'].join('\n');
  assert.equal(callerLocation(stack), 'measure-mini-gadgets.mjs:123');
  assert.equal(callerLocation('Error\n    at f (/abs/path/measure-x.mjs:7:1)'), 'measure-x.mjs:7', 'a plain path, not a file: URL');
  assert.equal(callerLocation('Error: see other.mjs:9:9\n    at f (/abs/measure-x.mjs:7:1)'), 'measure-x.mjs:7', 'the message line is not a frame');
  assert.equal(callerLocation('Error\n    at trackProbe (file:///x/probe-errors-core.mjs:30:5)'), ''); assert.equal(callerLocation(''), ''); assert.equal(callerLocation(undefined), '');
});

test('trackProbe: with no step function the error says WHERE in the measure the probe was called (file:line); a step function still wins', async () => {
  const errors = []; const ev = async () => 'ERR TypeError: x is null';
  const probe = trackProbe(ev, errors); await probe("document.querySelector('#gone').click()");
  assert.equal(errors.length, 1); assert.match(errors[0].step, /^measure-sentinel-1208\.test\.mjs:\d+$/, errors[0].step); assert.equal(errors[0].element, '#gone');
  const named = []; await trackProbe(ev, named, () => 'w360 pick3')("document.querySelector('#gone').click()"); assert.equal(named[0].step, 'w360 pick3');
});

test('sentinelReason: what cannot be a real reading, and what can', () => {
  for (const [v, spec, re] of [[NaN, {}, /NaN/], [Infinity, {}, /not finite/], [-Infinity, {}, /not finite/], [null, {}, /no value/], [undefined, {}, /no value/], ['NaN', {}, /text "NaN"/], ['undefined', {}, /text "undefined"/], ['null', {}, /text "null"/], [' NaN ', {}, /text "NaN"/],
    [99, { placeholders: [99] }, /placeholder 99/], [0, { atLeast: 1 }, /below the least a real reading can be \(1\)/], [3, { atMost: 2 }, /above the most a real reading can be \(2\)/], ['', { nonEmpty: true }, /empty/], ['  ', { nonEmpty: true }, /empty/], [[], { nonEmpty: true }, /empty/], [{}, { nonEmpty: true }, /empty/]])
    assert.match(sentinelReason(v, spec) ?? '', re, `${JSON.stringify(v)} ${JSON.stringify(spec)}`);
  for (const [v, spec] of [[0, {}], [4.5, { placeholders: [99] }], [99, {}], [1, { atLeast: 1 }], [2, { atMost: 2 }], ['', {}], [[], {}], [{}, {}], ['text', { nonEmpty: true }], [[0], { nonEmpty: true }], [false, {}], [true, {}], ['Play: up', {}]])
    assert.equal(sentinelReason(v, spec), null, `${JSON.stringify(v)} ${JSON.stringify(spec)} is fine`);
});

test('sentinelVerdicts: scans every number the measure recorded, names the path and the reason, and passes a clean record; the rules by path add placeholders and minimum counts', () => {
  assert.deepEqual(sentinelVerdicts('t', { a: 1, b: { c: [2, 3] }, d: 'x', e: false }), { t_everyReadingIsReal: true });
  const v = sentinelVerdicts('t', { heights: { w360: [100, NaN] }, contrast: { ratio: 99 }, count: 0, list: [], ok: 1, text: 'NaN', gone: undefined, nul: null, nn: null },
    [{ path: /^contrast\.ratio$/, placeholders: [99] }, { path: /^count$/, atLeast: 1 }, { path: /^list$/, nonEmpty: true }, { path: /^nn$/, nonNull: true }]);
  assert.equal(v.t_everyReadingIsReal, false);
  for (const k of ['t_unreal heights.w360.1: NaN', 't_unreal contrast.ratio: the placeholder 99 (nothing was measured)', 't_unreal count: 0 is below the least a real reading can be (1)', 't_unreal list: empty list', 't_unreal text: the text "NaN"', 't_unreal gone: no value', 't_unreal nn: no value'])
    assert.equal(v[k], false, `${k} in ${Object.keys(v).join(' | ')}`);
  assert.ok(!('t_unreal ok: 1' in v) && !('t_unreal nul: no value' in v) && Object.keys(v).length === 8, Object.keys(v).join(' | '));
  assert.equal(sentinelVerdicts('t', { n: null }).t_everyReadingIsReal, true, 'a recorded null is a real "none" unless a rule says nonNull'); assert.equal(sentinelVerdicts('t', { n: null }, [{ path: /^n$/, nonNull: true }]).t_everyReadingIsReal, false);
  assert.deepEqual(sentinelVerdicts('t', {}), { t_everyReadingIsReal: true }, 'nothing recorded is not itself a verdict here (the measure\'s own verdicts say what it needs)'); assert.deepEqual(sentinelVerdicts('t', undefined), { t_everyReadingIsReal: true }); assert.deepEqual(sentinelVerdicts('t', NaN), { t_everyReadingIsReal: true }, 'a scalar is not a record of readings: no verdict with an empty path');
});

test('readingChecker: the author-facing way to write a verdict: the number is recorded under the SAME key as the verdict, and a sentinel makes the verdict false whatever the predicate says (the 1196 case: a lost regex gave 99 and passed)', () => {
  const verdict = {}, numbers = {}, R = readingChecker(verdict, numbers);
  assert.equal(R.check('contrast', 5.2, (v) => v >= 4.5, { placeholders: [99] }), true); assert.equal(verdict.contrast, true); assert.equal(numbers.contrast, 5.2);
  assert.equal(R.check('contrast2', 3.1, (v) => v >= 4.5), false, 'a real reading that fails the predicate'); assert.equal(numbers.contrast2, 3.1); assert.ok(!('contrast2__unreal' in numbers));
  assert.equal(R.check('contrast3', 99, (v) => v >= 4.5, { placeholders: [99] }), false, 'the placeholder passes the predicate and still fails'); assert.equal(numbers.contrast3, 99); assert.match(numbers.contrast3__unreal, /placeholder 99/);
  assert.equal(R.check('count', 0, (v) => v >= 0, { atLeast: 1 }), false); assert.match(numbers.count__unreal, /below the least/);
  assert.equal(R.check('truthy', 1, () => 1), false, 'only a predicate that returns true passes: a truthy number is not a verdict'); assert.equal(R.check('nan', NaN, () => true), false); assert.equal(R.check('throws', 1, () => { throw new Error('boom'); }), false, 'a predicate that throws is a false verdict, not a crash');
});

test('finishMeasure: merges the probe errors and the unreal readings into the verdict list and says what is red; a clean run adds two true verdicts and no red', () => {
  const clean = { x_ok: true }, r = finishMeasure({ tag: 't', verdict: clean, numbers: { a: 1 }, errors: [] });
  assert.deepEqual(clean, { x_ok: true, t_everyTapFoundItsElement: true, t_everyReadingIsReal: true }); assert.deepEqual(r.reds, []);
  const verdict = {}, bad = finishMeasure({ tag: 't', verdict, numbers: { z: NaN }, errors: [{ step: 'm.mjs:5', element: '#gone', error: 'TypeError' }] });
  assert.equal(verdict.t_everyTapFoundItsElement, false); assert.equal(verdict['t_missing #gone at m.mjs:5'], false); assert.equal(verdict.t_everyReadingIsReal, false); assert.equal(verdict['t_unreal z: NaN'], false);
  assert.deepEqual(bad.reds, ['t_everyTapFoundItsElement', 't_missing #gone at m.mjs:5', 't_everyReadingIsReal', 't_unreal z: NaN']);
  const v2 = {}; finishMeasure({ tag: 't', verdict: v2, numbers: {}, errors: [] }); assert.equal(Object.keys(v2).length, 2);
});

test('WIRING: every scripts/dev/measure-*.mjs (and the survey) that reads a page through window.probe goes through trackProbe, takes its sentinels from finishMeasure and puts the call before it prints its verdict; the measure-*.ts files read their pages through page.ev, which THROWS on an exception, so they have no probe to wrap', () => {
  const files = fs.readdirSync(DEV).filter((f) => /^(measure-.*\.mjs|survey-.*\.mjs)$/.test(f)), probing = files.filter((f) => /window\.probe\b/.test(fs.readFileSync(path.join(DEV, f), 'utf8')));
  assert.ok(probing.length >= 24, `the probing scripts are found (${probing.length})`);
  const INSIDE_THE_PAGE = ['measure-figures-1132.mjs', 'survey-gadget-layout-1132.mjs'];          // their probe runs inside the page, so the answer is checked where node reads it: isProbeError, not trackProbe
  for (const f of probing) {
    const s = fs.readFileSync(path.join(DEV, f), 'utf8');
    if (INSIDE_THE_PAGE.includes(f)) { assert.match(s, /import \{[^}]*\bisProbeError\b[^}]*\bfinishMeasure\b[^}]*\} from '\.\/probe-errors-core\.mjs'|import \{[^}]*\bfinishMeasure\b[^}]*\bisProbeError\b[^}]*\} from '\.\/probe-errors-core\.mjs'|import \{[^}]*\bcallerLocation\b[^}]*\} from '\.\/probe-errors-core\.mjs'/, `${f}: imports isProbeError and finishMeasure`); assert.ok(/isProbeError\(/.test(s), `${f}: checks the answer`); assert.equal((s.match(/finishMeasure\(/g) ?? []).length, 1, `${f}: calls finishMeasure exactly once`); continue; }
    assert.match(s, /import \{[^}]*\btrackProbe\b[^}]*\} from '\.\/probe-errors-core\.mjs'/, `${f}: imports trackProbe`); assert.match(s, /import \{[^}]*\bfinishMeasure\b[^}]*\} from '\.\/probe-errors-core\.mjs'/, `${f}: imports finishMeasure`);
    assert.ok(/trackProbe\(/.test(s), `${f}: calls trackProbe`); assert.equal((s.match(/finishMeasure\(/g) ?? []).length, 1, `${f}: calls finishMeasure exactly once`);
    assert.ok(!/(const|let) probe = \(js\) => page\.ev\(`window\.probe/.test(s) && !/probe: \(js\) => page\.ev\(`window\.probe/.test(s), `${f}: no untracked probe definition is left`);
    const at = s.indexOf('finishMeasure('), printed = s.search(/console\.log\(JSON\.stringify\(verdict|for \(const k of bad\) console\.log|const bad = names\.filter|Object\.values\(verdict\)\.every/);
    assert.ok(at >= 0 && (printed < 0 || at < printed), `${f}: finishMeasure comes before the verdict is printed or judged`);
  }
  const ts = fs.readdirSync(DEV).filter((f) => /^measure-.*\.ts$/.test(f)); assert.ok(ts.length >= 40, `${ts.length} .ts measures`);
  for (const f of ts) assert.ok(!/window\.probe\b/.test(fs.readFileSync(path.join(DEV, f), 'utf8')), `${f}: a .ts measure with a page-side probe would need the same wiring`);
  assert.match(fs.readFileSync(path.join(DEV, 'cdp.mjs'), 'utf8'), /exceptionDetails\) throw new Error\(/, 'cdp.mjs: ev throws on an exception: a missing element in a .ts measure crashes it, it is never a silent pass');
});

test('the two wheel measures that started a contrast reading at the placeholder 99 also record the LOWEST ratio actually read (Infinity when no word was read, which the sentinel fails)', () => {
  for (const n of ['measure-progression-wheel-1128.mjs', 'measure-progression-wheels-1130.mjs']) {
    const t = fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), 'dev', n), 'utf8');
    assert.match(t, /lowestRead = Infinity/, n); assert.match(t, /lowestRead = Math\.min\(lowestRead, w\.ratio\)/, n); assert.match(t, /_lowestContrastRead`\] = lowestRead/, n);
  }
  const v = sentinelVerdicts('t', { w328_lowestContrastRead: Infinity }); assert.equal(v.t_everyReadingIsReal, false); assert.equal(sentinelVerdicts('t', { w328_lowestContrastRead: 4.62 }).t_everyReadingIsReal, true);
});
