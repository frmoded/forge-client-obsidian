// 2026-12-03-1098 (the driver accepted forge-core's recommendation, "[1] Accept" to the 1093 proposals; the driver's "remove unused setting options, prune as much as possible"): four restore-the-old-way settings go, their
// default (off) inlined: `Show legacy controllers (editing strips)` (showLegacyControllers), `Show the bar inspector` (showInspector), `Show source chips` (showSourceChips) and `Forge Description edits at once`
// (forgeDescriptionAtOnce). KEPT: `Preview before applying` (the driver's safety net) and `Ask the service in script mode` (until every deployed service speaks it). As in 1093 (settings-prune-1093.test.ts): an old data.json that
// still carries a removed key loads, the key is kept untouched (nothing rewrites or deletes it), nothing reads it, and a person on defaults sees no change. The driver's choice (2026-12-04, in chat: "Keep as code-only test
// switches"): the four stay in ui-flags-core.ts, off, as switches only a test can turn on (overrideUiFlagsForTests), so the 95 whole-view tests of the strips, chips, inspector box and at-once replay keep running until a
// follow-up prompt deletes that code with its tests. 2026-12-04-1099: that follow-up deleted them (CC's own recommendation, superseding the choice).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { Window } from 'happy-dom';

import { settingsRows, defaultSettings } from './test-support/settings-tab-rig.ts';
import { DEFAULT_UI_FLAGS, readUiFlags, registerUiFlagsSource, uiFlags } from './ui-flags-core.ts';
import { bundleRealPlugin } from './test-support/bundle-real-plugin.ts';

const win: any = new Window({ url: 'http://localhost/' });
Object.assign(globalThis, { document: win.document, window: win, HTMLElement: win.HTMLElement });

const REMOVED = ['showLegacyControllers', 'showInspector', 'showSourceChips', 'forgeDescriptionAtOnce'] as const;
const NAMES = ['Show legacy controllers', 'Show the bar inspector', 'Show source chips', 'Forge Description edits at once'];
const LEAN = ['Build', '# Transpile service', 'Transpile service URL', 'Transpile service token', 'Use my own Anthropic API key', '# Music tabs', 'Preview before applying', 'Music ribbon buttons'];
const MUSIC_ONLY = ['Ask the service in script mode', 'Let my own agent suggest lines', 'Keep unprocessed sentences for review'];
const names = (rows: { name: string | null; heading: boolean }[]) => rows.map((r) => (r.heading ? `# ${r.name}` : r.name));
const SRC = path.resolve(import.meta.dirname);
/** Every source file outside the tests, comments taken out (a comment may tell the history). */
const sources = (): { file: string; code: string; text: string }[] => fs.readdirSync(SRC).filter((f) => f.endsWith('.ts') && !f.endsWith('.test.ts') && !f.includes('generated')).map((f) => {
  const text = fs.readFileSync(path.join(SRC, f), 'utf8');
  return { file: f, text, code: text.replace(/\/\*[\s\S]*?\*\//g, '').split('\n').filter((l) => !/^\s*\/\//.test(l)).map((l) => l.replace(/\s\/\/\s.*$/, '')).join('\n') };
});

test('1098 the settings tab: the four rows are gone, Preview before applying stays (lean)', async () => {
  assert.deepEqual(names(await settingsRows('lean', {})), LEAN);
});

test('1098 the settings tab: music keeps Ask the service in script mode (and its two neighbours) after Preview before applying', async () => {
  assert.deepEqual(names(await settingsRows('music', {})), [...LEAN.slice(0, 7), ...MUSIC_ONLY, ...LEAN.slice(7)]);
});

test('1098 the removed keys are gone from the stored defaults; 2026-12-04-1099: and from the flags (no code-only switch is left)', async () => {
  const d = await defaultSettings();
  for (const k of REMOVED) assert.ok(!(k in d), `${k} is still a stored default`);
  assert.ok('previewBeforeApplying' in d && 'askServiceInScriptMode' in d, 'the two kept settings');
  for (const k of REMOVED) assert.ok(!(k in DEFAULT_UI_FLAGS), k);
  assert.deepEqual(Object.keys(DEFAULT_UI_FLAGS), ['previewBeforeApplying']);
});

test('1098 no source file outside the tests reads a removed key from the settings (settings.<key>, getSettings().<key>), no code names the test switch (2026-12-04-1099: it is gone), and no text a person sees names a removed setting', () => {
  const files = sources();
  assert.ok(files.length > 300, `non-vacuity: ${files.length} files`);
  const reads = files.flatMap(({ file, code }) => REMOVED.filter((k) => new RegExp(`(settings|getSettings\\(\\))\\??\\.${k}\\b`).test(code)).map((k) => `${file}: ${k}`));
  assert.deepEqual(reads, []);
  assert.deepEqual(files.filter(({ code }) => /overrideUiFlagsForTests/.test(code)).map((f) => f.file), [], 'the test switch is gone (2026-12-04-1099)');
  const said = files.flatMap(({ file, code }) => NAMES.filter((n) => code.includes(n)).map((n) => `${file}: ${n}`));
  assert.deepEqual(said, []);
  for (const doc of ['README.md', 'INSTALL.md', 'RELEASE-NOTES.md']) {
    const p = path.resolve(SRC, '..', doc);
    if (fs.existsSync(p)) for (const n of NAMES) assert.ok(!fs.readFileSync(p, 'utf8').includes(n), `${doc}: ${n}`);
  }
});

test('1099 the code-only switches are gone: a stored ON value of a removed key changes nothing, and there is no way left to turn one on', () => {
  registerUiFlagsSource(() => readUiFlags({ showLegacyControllers: true, showInspector: true, showSourceChips: true, forgeDescriptionAtOnce: true } as never));
  assert.deepEqual(uiFlags(), DEFAULT_UI_FLAGS, 'stored ON values are ignored');
  registerUiFlagsSource(null);
  assert.deepEqual(uiFlags(), { previewBeforeApplying: false });
});

test('1098 an old data.json that still carries every removed key (each ON, the old way) loads: nothing throws, the keys are kept as they were (never rewritten or deleted), and the flags are the defaults', async () => {
  const real = await bundleRealPlugin();
  const old = { showLegacyControllers: true, showInspector: true, showSourceChips: true, forgeDescriptionAtOnce: true, previewBeforeApplying: false, transpileServiceUrl: 'https://svc.example' };
  const saves: unknown[] = [];
  const p: any = Object.create(real.ForgePlugin.prototype);
  p.loadData = async () => ({ ...old }); p.saveData = async (d: unknown) => { saves.push(d); };
  await p.loadSettings();
  for (const [k, v] of Object.entries(old)) assert.equal(p.settings[k], v, `${k} is kept as it was`);
  assert.deepEqual(saves, [], 'loading writes nothing back');
  assert.deepEqual(readUiFlags(p.settings), DEFAULT_UI_FLAGS, 'no flag carries a stored removed key');
});
