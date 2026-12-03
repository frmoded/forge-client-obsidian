// 2026-12-03-1093: the settings are pruned. Removed (forge-core's classes, the FEEDBACK has the inventory): `Use dev iframe (localhost:5173)` (C: a dev switch whose ON path nothing tests; the bundled iframe is the only one
// shipped), `Server URL` and its heading `Local engine (dev)` (B: the in-process engine is always wired, so the HTTP engine is a dev fallback that start-up never contacts), `Open rhythm data notes in Beat Box by default` (C: the
// driver asked for the Beat Box as THE default; nothing tests it off) and `Show bar numbers` (C: the driver asked for the numbers, not for a switch). The tab lists exactly the kept rows in both editions; an old data.json that still
// carries a removed key loads, keeps the key untouched (nothing rewrites or deletes it) and changes nothing, because no code reads the removed keys any more.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { Window } from 'happy-dom';

import { settingsRows, defaultSettings } from './test-support/settings-tab-rig.ts';
import { readUiFlags } from './ui-flags-core.ts';
import { bundleRealPlugin } from './test-support/bundle-real-plugin.ts';

const win: any = new Window({ url: 'http://localhost/' });
Object.assign(globalThis, { document: win.document, window: win, HTMLElement: win.HTMLElement });

const REMOVED = ['useDevIframe', 'serverUrl', 'openRhythmNotesInBeatBox', 'showBarNumbers'] as const;
const LEAN = [
  'Build', '# Transpile service', 'Transpile service URL', 'Transpile service token', 'Use my own Anthropic API key',
  '# Music tabs', 'Show legacy controllers (editing strips)', 'Preview before applying', 'Show the bar inspector', 'Show source chips', 'Forge Description edits at once', 'Music ribbon buttons',
];
const MUSIC_ONLY = ['Ask the service in script mode', 'Let my own agent suggest lines', 'Keep unprocessed sentences for review'];
const names = (rows: { name: string | null; heading: boolean }[]) => rows.map((r) => (r.heading ? `# ${r.name}` : r.name));

test('the settings tab lists exactly the kept rows, in order: lean', async () => {
  assert.deepEqual(names(await settingsRows('lean', {})), LEAN);
});

test('the settings tab lists exactly the kept rows, in order: music (the three music-only rows after Preview before applying)', async () => {
  const music = [...LEAN.slice(0, 8), ...MUSIC_ONLY, ...LEAN.slice(8)];
  assert.deepEqual(names(await settingsRows('music', {})), music);
});

test('the key field still appears only when the own-key toggle is on (a kept behaviour)', async () => {
  const on = names(await settingsRows('lean', { useOwnAnthropicKey: true }));
  assert.ok(on.includes('Your Anthropic API key')); assert.ok(!names(await settingsRows('lean', {})).includes('Your Anthropic API key'));
});

test('the removed keys are gone from the defaults, and no source file outside tests reads them (`settings.<key>`, `getSettings().<key>`) or gives them a value', async () => {
  const d = await defaultSettings();
  for (const k of REMOVED) assert.ok(!(k in d), `${k} is still a default`);
  const src = path.resolve(import.meta.dirname);
  const files = fs.readdirSync(src).filter((f) => f.endsWith('.ts') && !f.endsWith('.test.ts') && !f.includes('generated'));
  assert.ok(files.length > 300, `non-vacuity: ${files.length} files`);
  const reads = files.flatMap((f) => { const s = fs.readFileSync(path.join(src, f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').split('\n').filter((l) => !/^\s*\/\//.test(l)).map((l) => l.replace(/\s\/\/\s.*$/, '')).join('\n'); return REMOVED.filter((k) => new RegExp(`(settings|getSettings\\(\\))\\??\\.${k}\\b|\\b${k}\\??: (true|false|'http)`).test(s)).map((k) => `${f}: ${k}`); });
  assert.deepEqual(reads, []);
});

test('an old data.json that still carries every removed key (with its non-default value) loads: nothing throws, the keys are kept as they were (never rewritten or deleted), and the bar numbers stay on', async () => {
  const real = await bundleRealPlugin();
  const old = { serverUrl: 'http://localhost:9999', useDevIframe: true, openRhythmNotesInBeatBox: false, showBarNumbers: false, transpileServiceUrl: 'https://svc.example' };
  const saves: unknown[] = [];
  const p: any = Object.create(real.ForgePlugin.prototype);
  p.loadData = async () => ({ ...old }); p.saveData = async (d: unknown) => { saves.push(d); };
  await p.loadSettings();
  for (const [k, v] of Object.entries(old)) assert.equal(p.settings[k], v, `${k} is kept as it was`);
  assert.deepEqual(saves, [], 'loading writes nothing back');
  assert.ok(!('showBarNumbers' in readUiFlags(p.settings)), 'no flag carries the stored showBarNumbers: false (the Score always numbers its bars: bar-numbers-core.test.ts)');
});
