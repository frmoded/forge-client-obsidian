// 2026-12-18-1195 (driver, from the 1194 finding): scripts/dev/measure-circle-gadgets.mjs asked its gadget page things through window.probe(), which answers an exception as the STRING 'ERR <message>': a click on a missing element therefore never failed anything (the same family as 1180: a verdict that cannot go red).
// scripts/dev/probe-errors-core.mjs is the pure part: it recognises that string, names the element and the step, and turns the list into verdicts (one false per missing element, one true per mount that had none). This file pins the pure part and, as a MECHANISM pin
// (it reads the script's text), that every mount of the measure goes through it and that the exit reports what is left. The behaviour on a real page with a missing element is shown by the stub run in the FEEDBACK of 1195 (real Chrome: not in the suite).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';

import { elementOf, isProbeError, probeVerdicts, trackProbe } from './dev/probe-errors-core.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SCRIPT = fs.readFileSync(path.join(ROOT, 'scripts/dev/measure-circle-gadgets.mjs'), 'utf8');

test('isProbeError: only the page probe\'s own exception string counts', () => {
  assert.equal(isProbeError("ERR TypeError: Cannot read properties of null (reading 'dispatchEvent')"), true);
  for (const ok of [1, 0, null, undefined, false, 'ERROR is a word', 'err lowercase', '', { a: 1 }, ['ERR x']]) assert.equal(isProbeError(ok), false, JSON.stringify(ok));
});

test('elementOf names the element a probe snippet asks for', () => {
  assert.equal(elementOf('(function(){ var e = document.querySelector(".seg.major[data-sector=\\"3\\"]"); e.dispatchEvent(1); })()'), '.seg.major[data-sector="3"]');
  assert.equal(elementOf("document.querySelector('#again').click()"), '#again');
  assert.equal(elementOf('document.querySelectorAll("#counts button").length'), '#counts button');
  assert.equal(elementOf("document.getElementById('feedback').textContent"), '#feedback');
  assert.equal(elementOf('Math.ceil(document.body.getBoundingClientRect().height)'), '(no element named)');
  assert.equal(elementOf(undefined), '(no element named)');
});

test('trackProbe passes every answer through UNCHANGED and records only an ERR one, with the step and the element', async () => {
  const errors = []; let step = 'fresh';
  const answers = { a: 505, b: "ERR TypeError: Cannot read properties of null (reading 'dispatchEvent')", c: null, d: 'fine' };
  const probe = trackProbe(async (js) => answers[js[0]], errors, () => step);
  assert.equal(await probe('a'), 505); assert.equal(await probe('c'), null); assert.equal(await probe('d'), 'fine');
  assert.equal(errors.length, 0, 'ordinary answers, null included, are not errors');
  step = 'k3_notes'; assert.equal(await probe('b document.querySelector("#count-s3")'), answers.b, 'the answer is still returned');
  assert.equal(errors.length, 1); assert.equal(errors[0].step, 'k3_notes'); assert.equal(errors[0].element, '#count-s3');
  assert.match(errors[0].error, /Cannot read properties of null/);
  const e2 = []; const p2 = trackProbe(async () => 'ERR TypeError: x', e2, () => 'sector4'); await p2('document.querySelector(".seg.minor[data-sector=\\"4\\"]").click()');
  assert.equal(e2[0].element, '.seg.minor[data-sector="4"]'); assert.equal(e2[0].step, 'sector4');
});

test('probeVerdicts: a mount with no error is ONE true; each missing element is a false verdict naming the element and the step (the first step it failed at, once per element)', () => {
  assert.deepEqual(probeVerdicts('neighbours360', []), { neighbours360_everyTapFoundItsElement: true });
  const v = probeVerdicts('neighbours360', [
    { step: 'k0_a_right1', element: '.seg.major[data-sector="1"]', error: 'x' }, { step: 'k0_a_right11', element: '.seg.major[data-sector="1"]', error: 'x' }, { step: 'k0_b_wrong0', element: '#again', error: 'x' }]);
  assert.equal(v.neighbours360_everyTapFoundItsElement, false);
  const named = Object.entries(v).filter(([k]) => k !== 'neighbours360_everyTapFoundItsElement');
  assert.equal(named.length, 2, 'one per distinct element'); assert.ok(named.every(([, x]) => x === false));
  assert.ok(named.some(([k]) => k.includes('.seg.major[data-sector="1"]') && k.includes('k0_a_right1')), JSON.stringify(Object.keys(v)));
  assert.ok(named.some(([k]) => k.includes('#again') && k.includes('k0_b_wrong0')));
});

test('MECHANISM PIN: the measure builds every probe through trackProbe, keeps every mount\'s errors, and reports them as verdicts before it counts', () => {
  assert.match(SCRIPT, /from '\.\/probe-errors-core\.mjs'/);
  assert.match(SCRIPT, /probe = trackProbe\(\(js\) => page\.ev\(/, 'mount() builds its probe with trackProbe');
  assert.match(SCRIPT, /reportProbeErrors\(/, 'the errors become verdicts');
  assert.match(SCRIPT, /reportLeftoverProbeErrors\(\);\s*\n(?:finishMeasure\([^\n]*\n)?console\.log\(JSON\.stringify\(numbers\)\)/, 'the leftovers are reported at the end, before the numbers and the verdicts are printed (2026-12-19-1208: finishMeasure, the sentinel scan, may stand between)');
  assert.doesNotMatch(SCRIPT, /const probe = \(js\) => page\.ev\(/, 'no bare probe is left');
});
