// 2026-12-04-1104 (CC's recommendation "1102b"; the driver's standing word "prune as much as possible"): what 1102's deletions left without a user is gone.
// Each test names what must be ABSENT (so it fails while any of it is there) and keeps a CONTROL that the same check sees what is present.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const has = (rel: string) => fs.existsSync(path.join(ROOT, rel));
const read = (rel: string) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
const exportsOf = (rel: string) => [...read(rel).matchAll(/^export (?:const|function|let|type|interface) (\w+)/gm)].map((m) => m[1]).sort();
const sources = () => fs.readdirSync(path.join(ROOT, 'src')).filter((f) => f.endsWith('.ts')).map((f) => [f, read(`src/${f}`)] as const);
const importersOf = (mod: string) => sources().filter(([, s]) => new RegExp(`from '\\./${mod}(?:\\.ts)?'`).test(s)).map(([f]) => f);

test('1104 (1): notebook-request-core.ts is gone; the two answers of it other code used (answerVersion, versionAtLeast) live in sentence-plan-core.ts, and nothing imports the old module', () => {
  assert.equal(has('src/notebook-request-core.ts'), false);
  assert.deepEqual(importersOf('notebook-request-core'), []);
  const plan = exportsOf('src/sentence-plan-core.ts');
  assert.ok(plan.includes('answerVersion') && plan.includes('versionAtLeast'), 'moved, not lost');
  // CONTROL: the importer check finds a module that is imported.
  assert.ok(importersOf('sentence-plan-core').length > 0);
});

test('1104 (2): the strip module is gone; what is left of it is bar-lineage-core.ts with exactly the five lineage helpers, and nothing imports the old name', () => {
  assert.equal(has('src/structure-strip-core.ts'), false);
  assert.deepEqual(importersOf('structure-strip-core'), []);
  assert.deepEqual(exportsOf('src/bar-lineage-core.ts'), ['barCount', 'barParent', 'barsContributedBy', 'litBarIds', 'litEvidence']);
  // CONTROL: the new module is imported where the old one was.
  assert.ok(importersOf('bar-lineage-core').includes('phrase-dom.ts'));
});

test('1104 (3): the sixth dead harness (measure-custom-controls) is gone and nothing names it', () => {
  assert.equal(has('scripts/dev/measure-custom-controls.ts'), false);
  assert.equal(read('package.json').includes('measure-custom-controls'), false);
  assert.equal(read('scripts/dev/README.md').includes('measure-custom-controls'), false);
  // CONTROL: a harness that stays is found.
  assert.ok(has('scripts/dev/measure-triad-legend-1101.ts'));
});
