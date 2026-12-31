// 2026-12-24-1284 - in the notes of the course's `widgets/` folder, starting one widget stops the others; nowhere else than there and in a score-first vault (1275). The sound itself, with real clicks: scripts/dev/measure-widgets-folder-1284.mjs.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';

import { isCourseWidgetsNote } from './course-widgets-note-core.ts';

const ROOT = path.resolve(import.meta.dirname, '..'), toml = (vault: string): string => fs.readFileSync(path.join(ROOT, 'assets/vaults', vault, 'forge.toml'), 'utf8'), COURSE = toml('music-theory');
/** A vault with this forge.toml (null = none); `reads` counts how often it is read. */
const vault = (body: string | null) => { const v = { reads: 0, exists: async (p: string) => p === 'forge.toml' && body !== null, read: async () => { v.reads++; return body as string; } }; return v; };

test('1284.1 the shipped course: every note of widgets/ takes part, no other note does', async () => {
  const dir = path.join(ROOT, 'assets/vaults/music-theory'), notes = (fs.readdirSync(dir, { recursive: true }) as string[]).filter((f) => f.endsWith('.md')), yes: string[] = [];
  for (const n of notes) if (await isCourseWidgetsNote(vault(COURSE), n)) yes.push(n);
  assert.deepEqual(yes.sort(), (fs.readdirSync(path.join(dir, 'widgets'), { recursive: true, encoding: 'utf8' }) as string[]).filter((f) => f.endsWith('.md')).map((f) => `widgets/${f}`).sort()); assert.ok(yes.length >= 9 && notes.length > 100);
});

test('1284.2 any other vault: the tutorial, music-core, a vault with no forge.toml, a copy of the course in a subfolder: not even its widgets/ notes', async () => {
  for (const body of [toml('forge-tutorial'), toml('music-core'), toml('forge-moda'), null, '', 'domains = []\n', '# name = "music-theory"\n']) assert.equal(await isCourseWidgetsNote(vault(body), 'widgets/tuning widgets.md'), false, String(body).slice(0, 40));
  for (const p of ['music-theory/widgets/tuning widgets.md', 'tuning/widgets/a.md', 'widgets.md', 'Widgets/a.md', '']) assert.equal(await isCourseWidgetsNote(vault(COURSE), p), false, p);
});

test('1284.3 a forge.toml that cannot be read is no, and a teaching note does not even ask for it', async () => {
  const broken = { exists: async () => { throw new Error('gone'); }, read: async () => { throw new Error('gone'); } }; assert.equal(await isCourseWidgetsNote(broken, 'widgets/a.md'), false);
  const teaching = vault(COURSE); await isCourseWidgetsNote(teaching, 'tuning/a.md'); assert.equal(teaching.reads, 0);
});

test('1284.4 the embed asks with the path of the note the block stands in, in the music edition only', () => {
  const v = fs.readFileSync(path.join(ROOT, 'src/html-embed-view.ts'), 'utf8');
  assert.match(v, /renderHtmlEmbed\(plugin, source, el, follower, captions, ctx\?\.sourcePath \?\? ''\)/); assert.match(v, /const bench = music && adapter !== undefined && \(await isScoreFirstVault\(\{ adapter \}\) \|\| await isCourseWidgetsNote\(adapter, notePath\)\);/);
});
