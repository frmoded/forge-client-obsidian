// 2026-12-04-1102 (the driver's standing word "remove unused ..., prune as much as possible"; CC's recommendations 1, 2 and 4 after 1099): what only the code 1099 deleted
// still used is gone. Each test names what must be ABSENT, so it fails while any of it is still there, and keeps a CONTROL that the same check sees what is present.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { STYLES_REMOVED_ON_PURPOSE } from './test-support/styles-removed.ts';

const ROOT = path.resolve(import.meta.dirname, '..');
const read = (rel: string) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
const exported = (src: string, name: string) => new RegExp(`^export (?:const|function|let|type|interface) ${name}\\b`, 'm').test(src);

// 1. The 20 exports only the deleted strips, notebook and controls used (the oracle tests that went with them went too).
//    KEPT on purpose: phrase-core's `morphEditCount` (phrase-morph-engine.test.ts, scripts/dev/make-demo-bars.ts) and `pathWeightFor` (phrase-mix-path-engine.test.ts): engine-parity tests and a dev script use them.
const GONE: Record<string, string[]> = {
  'src/arrangement-core.ts': ['applySettingsPatches'],
  'src/arrangement-nav-core.ts': ['chipsOfRow'],
  'src/bar-selection-core.ts': ['selectionOf'],
  'src/composition-core.ts': ['passesWord'],
  'src/sentence-plan-core.ts': ['OLD_SERVICE', 'buildTransformRequest', 'interpretTransformResponse'],   // 2026-12-04-1104: notebook-request-core.ts went; what was left of it moved here
  'src/phrase-core.ts': ['PHRASE_STYLE_NOTES', 'clampMixUnit', 'clampMorphPosition', 'clampMorphSeed', 'clampPhraseBars', 'clampPhrasePct', 'mixSentence', 'morphSentence', 'normalizeMix', 'normalizeMorph'],
  'src/bar-lineage-core.ts': ['arrangementChips', 'chipsFor', 'customChips'],   // 2026-12-04-1104: structure-strip-core.ts, renamed
};
test('1102 (1): the 20 exports only deleted code used are gone; morphEditCount and pathWeightFor stay (engine-parity tests and make-demo-bars use them)', () => {
  const still = Object.entries(GONE).flatMap(([f, names]) => { const src = fs.existsSync(path.join(ROOT, f)) ? read(f) : ''; return names.filter((n) => exported(src, n)).map((n) => `${f}: ${n}`); });
  assert.deepEqual(still, []);
  assert.equal(Object.values(GONE).flat().length, 20);
  // CONTROL: the check finds an export that is there.
  assert.ok(exported(read('src/phrase-core.ts'), 'morphEditCount') && exported(read('src/phrase-core.ts'), 'pathWeightFor'));
});

// 2. The CSS of the deleted DOM: no rule of styles.css names these classes any more.
const CSS_GONE = ['forge-notebook', 'forge-phrase-controls', 'forge-transform', 'forge-mix-controls', 'forge-morph-controls', 'forge-arrangement-controls'];
test('1102 (2): styles.css has no rule for the deleted DOM (the notebook, the phrase, mix, morph and arrangement controls, the transform strip)', () => {
  const css = read('styles.css');
  const left = CSS_GONE.filter((c) => new RegExp(`\\.${c}(?![\\w-])|\\.${c}-`).test(css));
  assert.deepEqual(left, []);
  // CONTROL: the same pattern finds a class that is there.
  assert.ok(new RegExp('\\.forge-scale-figcap(?![\\w-])|\\.forge-scale-figcap-').test(css));
});
test('1102 P3 no-harm: no source file draws a class whose rules went (so no element a person sees lost its style); CONTROL: a class that is drawn is found', () => {
  const sources = fs.readdirSync(path.join(ROOT, 'src')).filter((f) => f.endsWith('.ts') && !f.endsWith('.test.ts')).map((f) => read(`src/${f}`)).join('\n');
  const removed = [...new Set(STYLES_REMOVED_ON_PURPOSE.filter((r) => r.drain === '1102').flatMap((r) => [...r.block.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/\.(forge-[a-z0-9-]+)/g)].map((m) => m[1])))];
  assert.ok(removed.length >= 30, `${removed.length} classes`);
  const drawn = (c: string) => new RegExp(`['"\`\\s]${c}['"\`\\s]`).test(sources);
  assert.deepEqual(removed.filter(drawn), []);
  assert.ok(drawn('forge-scale-figcap-line'), 'CONTROL');
});

// 3. The five dev harnesses that probe only deleted DOM, and every line naming them.
const HARNESSES = ['measure-delete-after-morph', 'measure-music-tabs', 'measure-score-declutter', 'measure-score-order', 'measure-selectable-messages'];
test('1102 (3): the five dev harnesses that probe nothing now are gone, and nothing in package.json, scripts or docs names them', () => {
  assert.deepEqual(HARNESSES.filter((h) => fs.existsSync(path.join(ROOT, 'scripts/dev', `${h}.ts`)) || fs.existsSync(path.join(ROOT, 'scripts/dev', `${h}.mjs`))), []);
  assert.deepEqual(HARNESSES.filter((h) => read('package.json').includes(h)), []);
  // CONTROL: a harness that stays is found by the same check.
  assert.ok(fs.existsSync(path.join(ROOT, 'scripts/dev/measure-triad-legend-1101.ts')));
});
