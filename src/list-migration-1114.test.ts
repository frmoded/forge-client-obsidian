// 2026-12-05-1114 (stage B, CC's question 1 in its 1110/1111/1109z/1112 message; forge-core accepted it): phrase_011 (a real note in two vaults) has `"mode": "vote"` in its json cache, and today's writer leaves the key out (vote is the
// default). 1111 refused it ("its json cache would change": byte-equal or refused). This NARROWS that rule, and only that: the caches are compared after a `mode` key whose value is the default `vote` is taken out of the old cache and the
// new one; any other difference (another mode, another key, another value) is refused as before. The migrated note carries the cache as today's writer writes it, so a later Forge changes nothing.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { dryRunText, migrateNote, type NotePlan } from './list-migration-core.ts';
import { noteMigrationStack } from './group-note-core.ts';
import { extractPhraseJsonBlock } from './phrase-notes-core.ts';
import type { GrammarVault } from './phrase-grammar-core.ts';

const ROOT = join(import.meta.dirname, '..', 'test', 'fixtures', 'list-migration');
const TS = 1796500000000;
const names = (v: string): GrammarVault => JSON.parse(readFileSync(join(ROOT, v, 'vault.json'), 'utf8')) as GrammarVault;
const read = (v: string, p: string): string => readFileSync(join(ROOT, v, p), 'utf8');
const plan = (v: string, p: string, text = read(v, p)): NotePlan => migrateNote(p, text, names(v), TS, noteMigrationStack);
const cacheOf = (t: string): string => { const b = extractPhraseJsonBlock(t); assert.ok(b.ok); return t.slice(b.contentStart, b.contentEnd); };
const P11 = 'phrases/phrase_011.md', VAULTS = ['music-playground', 'music-sandbox'];

test('1114 phrase_011 (both vaults) migrates now: its cache differs only by the default mode, and the migrated note carries the cache without it, as today\'s writer writes it', () => {
  for (const v of VAULTS) {
    const p = plan(v, P11); assert.equal(p.verdict, 'migrate', `${v}: ${p.why}`);
    const before = JSON.parse(cacheOf(read(v, P11))) as Record<string, unknown>, after = JSON.parse(cacheOf(p.after as string)) as Record<string, unknown>;
    assert.equal(before.mode, 'vote'); assert.equal('mode' in after, false, 'the writer leaves the default out');
    const { mode: _m, ...rest } = before; assert.deepEqual(after, rest, 'every other key and value the same');
  }
});

test('1114 only the DEFAULT mode is let through: the same note with another mode, or any other changed key or value, or an extra key, is refused as before', () => {
  const t = read('music-sandbox', P11); assert.match(t, /"mode": "vote"/);
  const refused = (text: string, label: string) => { const p = plan('music-sandbox', P11, text); assert.equal(p.verdict, 'refused', label); assert.equal(p.why, 'its json cache would change', label); };
  refused(t.replace('"mode": "vote"', '"mode": "path"'), 'a different mode');
  refused(t.replace('"mode": "vote"', '"mode": "VOTE"'), 'the default spelled another way');
  refused(t.replace('"mode": "vote"', '"mode": null'), 'a null mode');
  refused(t.replace('"weight": 0.7', '"weight": 0.71'), 'another weight (with the default mode)');
  refused(t.replace('"mode": "vote"', '"mode": "vote",\n  "extra": 1'), 'an extra key beside the default mode');
});

test('1114 the control: with no mode key the old byte-equal rule still holds (a changed value is refused; the unchanged note migrates); a formatting-only difference is not let through', () => {
  const t = read('music-sandbox', P11), noMode = t.replace(/,\n\s*"mode": "vote"/, '');
  assert.notEqual(noMode, t);
  assert.equal(plan('music-sandbox', P11, noMode).verdict, 'migrate', 'no mode key: the cache is already what the writer writes');
  assert.equal(plan('music-sandbox', P11, noMode.replace('"weight": 0.7', '"weight": 0.71')).verdict, 'refused');
  assert.equal(plan('music-sandbox', P11, noMode.replace('  "kind"', '    "kind"')).verdict, 'refused', 'whitespace in the cache is a difference when there is no default mode to take out');
});

test('1114 idempotence: the migrated note is "already migrated", and migrating it again changes nothing', () => {
  for (const v of VAULTS) {
    const once = plan(v, P11).after as string, again = plan(v, P11, once);
    assert.equal(again.verdict, 'skip-done'); assert.equal(again.after, undefined);
  }
});

test('1114 the dry run: the count line agrees with its number ("1 refused (left as it is)", "2 refused (left as they are)"); the note line stays "(left as it is)"', () => {
  const refused = (n: number) => Array.from({ length: n }, (_, i) => ({ path: `phrases/p${i}.md`, verdict: 'refused' as const, before: '', why: 'x' }));
  const first = (n: number) => dryRunText(refused(n), 'b', true).lines[0];
  assert.match(first(1), /1 refused \(left as it is\)\.$/); assert.match(first(2), /2 refused \(left as they are\)\.$/); assert.match(first(0), /0 refused \(left as they are\)\.$/);
  assert.ok(dryRunText(refused(1), 'b', true).lines.includes('phrases/p0.md: refused (left as it is): x.'));
});

test('1114 the dry run says what the cache check is: the same, apart from the default mode the writer leaves out', () => {
  assert.match(dryRunText([], 'b', true).lines[1], /json cache stay byte for byte the same \(apart from a default "mode": "vote", which is no longer written\)/);
  assert.match(dryRunText([], 'b', false).lines[1], /json cache stay byte for byte the same \(apart from a default "mode": "vote", which is no longer written\)/);
});
