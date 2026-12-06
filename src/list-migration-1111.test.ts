// 2026-12-05-1111 (stage B of the Description/Recipe plan, section 2): the one-time migration "Migrate notes to Description and Recipe", built and tested ONLY (never run on a real vault). The fixtures are COPIES of all 86 files in the
// list folders (bars, phrases, arrangements, compositions; the four README.md included) of the three vaults that have list notes: music-playground, music-sandbox and bwv1007-mock (copied 2026-12-05, never edited), with each vault's note
// names in vault.json. The runner is driven through an in-memory vault (no `obsidian`).
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { MIGRATE_COMMAND_NAME, RESTORE_COMMAND_NAME, dryRunText, linesOnlyStack, migrateNote, restorePlan, sha256, type NotePlan } from './list-migration-core.ts';
import { noteMigrationStack } from './group-note-core.ts';
import { readGroups } from './group-note-core.ts';
import { lineGroups, reconcile } from './group-core.ts';
import { listOfNote } from './sentence-list-note-core.ts';
import { extractPythonSection, extractDescription } from './v2-note-core.ts';
import { extractPhraseJsonBlock } from './phrase-notes-core.ts';
import { isListFormat2 } from './list-format-core.ts';
import type { GrammarVault } from './phrase-grammar-core.ts';

const ROOT = join(import.meta.dirname, '..', 'test', 'fixtures', 'list-migration');
const VAULTS = ['music-playground', 'music-sandbox', 'bwv1007-mock'] as const;
const FOLDERS = ['bars', 'phrases', 'arrangements', 'compositions'] as const;
const TS = 1796500000000;
interface Fx { vault: string; path: string; text: string; names: GrammarVault }
const names = (v: string): GrammarVault => JSON.parse(readFileSync(join(ROOT, v, 'vault.json'), 'utf8')) as GrammarVault;
const FIXTURES: Fx[] = VAULTS.flatMap((v) => FOLDERS.flatMap((d) => readdirSync(join(ROOT, v, d)).sort().map((f) => ({ vault: v, path: `${d}/${f}`, text: readFileSync(join(ROOT, v, d, f), 'utf8'), names: names(v) }))));
const fx = (vault: string, path: string): Fx => FIXTURES.find((f) => f.vault === vault && f.path === path) as Fx;
const plan = (f: Fx, stack = noteMigrationStack): NotePlan => migrateNote(f.path, f.text, f.names, TS, stack);
const cacheOf = (t: string): string | null => { const b = extractPhraseJsonBlock(t); return b.ok ? t.slice(b.contentStart, b.contentEnd) : null; };
const section = (t: string, name: string): string => extractDescription(t.slice(t.search(new RegExp(`^# ${name}[ \\t]*\\r?$`, 'm'))).replace(new RegExp(`^# ${name}`), '# Description'));
const descriptionLines = (t: string): string[] => section(t, 'Description').split(/\r?\n/).filter((l) => l.trim() !== '').map((l) => l.replace(/^\d+\.\s+/, ''));
const kindOf = (path: string) => (path.startsWith('phrases/') ? 'phrase' : path.startsWith('arrangements/') ? 'arrangement' : 'composition') as 'phrase' | 'arrangement' | 'composition';

test('1111 the fixtures: all 86 files of the list folders of the three vaults (40 bars, 36 phrases, 3 arrangements, 7 compositions, README.md included)', () => {
  assert.equal(FIXTURES.length, 86);
  const per = (d: string) => FIXTURES.filter((f) => f.path.startsWith(`${d}/`)).length;
  assert.deepEqual(FOLDERS.map(per), [40, 36, 3, 7]);
});

test('1111 the verdicts over the 86 fixtures (counted): 53 to migrate, 33 without a list, 0 refused, and every one has its reason (1114: phrase_011, once refused for its default "mode": "vote", migrates now: 51 / 33 / 2 before)', () => {
  const plans = FIXTURES.map((f) => ({ f, p: plan(f) }));
  const count = (v: string) => plans.filter((x) => x.p.verdict === v).length;
  assert.deepEqual({ migrate: count('migrate'), 'skip-no-list': count('skip-no-list'), refused: count('refused'), 'skip-custom': count('skip-custom'), 'skip-done': count('skip-done') },
    { migrate: 53, 'skip-no-list': 33, refused: 0, 'skip-custom': 0, 'skip-done': 0 });
  for (const { p } of plans) assert.notEqual(p.why, '', p.path);
  assert.deepEqual(plans.filter((x) => x.p.verdict === 'refused').map((x) => `${x.f.vault}/${x.p.path}: ${x.p.why}`), []);
  const cache = cacheOf(fx('music-sandbox', 'phrases/phrase_011.md').text) as string;
  assert.match(cache, /"mode": "vote"/);          // the difference, as it is: the writer no longer writes the default mode
});

test('1111 every migrated list note: Python and json cache byte-identical, list_format 2, the list reads back as the clean list, every line has its group, the items lose p, no marker is left in the Recipe', () => {
  let lists = 0, bars = 0;
  for (const f of FIXTURES) {
    const p = plan(f);
    if (p.verdict !== 'migrate') continue;
    const a = p.after as string;
    assert.ok(isListFormat2(a), f.path);
    assert.equal(extractPythonSection(a), extractPythonSection(f.text), `${f.vault}/${f.path}: Python`);
    assert.equal(cacheOf(a), f.path === 'phrases/phrase_011.md' ? (cacheOf(f.text) as string).replace(/,\n\s*"mode": "vote"/, '') : cacheOf(f.text), `${f.vault}/${f.path}: cache (1114: phrase_011 without its default mode, as the writer writes it)`);
    if (f.path.startsWith('bars/')) { bars++; assert.equal(a.replace(/^list_format: 2\r?\n/m, ''), f.text, `${f.path}: a bar only gets the key`); continue; }
    lists++;
    const kind = kindOf(f.path);
    const clean = listOfNote(f.text, kind, f.names).list.map((l) => l.replace(/\s*\(you said: [^()]*\)\s*$/, ''));
    assert.deepEqual(listOfNote(a, kind, f.names).list, clean, `${f.path}: the list`);
    assert.doesNotMatch(section(a, 'Recipe'), /\(you said:/, `${f.path}: no marker in the Recipe`);
    const groups = readGroups(a).groups;
    assert.equal(readGroups(a).state, 'ours', f.path);
    assert.equal(groups.length, descriptionLines(a).length, `${f.path}: one Description line per group`);
    assert.equal(reconcile(groups, clean).length, groups.length, `${f.path}: the stack agrees with the list`);
    assert.ok(lineGroups(groups, clean).every((k) => k > 0), `${f.path}: every line has its group`);
    assert.doesNotMatch(a.slice(0, a.indexOf('\n---', 4)), /'\{"p":/, `${f.path}: the items lose p`);
  }
  assert.equal(lists + bars, 53);
  assert.ok(lists >= 30 && bars >= 10, `${lists} list notes, ${bars} bars`);
});

test('1111 idempotent: migrate(migrate(x)) === migrate(x) on every fixture (a migrated note is skipped as already list_format 2, and its text stays)', () => {
  for (const f of FIXTURES) {
    const once = plan(f), x1 = once.after ?? f.text;
    const twice = migrateNote(f.path, x1, f.names, TS + 1, noteMigrationStack);
    assert.equal(twice.after ?? x1, x1, f.path);
    if (once.verdict === 'migrate') assert.equal(twice.verdict, 'skip-done', f.path);
  }
});

test('1111 a note with no groups (84 of 86): one typed group per line, Description line k = Recipe line k, no model, ts = the migration\'s time', () => {
  const f = fx('music-sandbox', 'phrases/phrase_001.md'), a = plan(f).after as string, g = readGroups(a).groups;
  assert.ok(g.length > 0);
  assert.deepEqual(descriptionLines(a), listOfNote(a, 'phrase', f.names).list);
  for (const x of g) { assert.equal(x.who, 'typed'); assert.equal(x.model, undefined); assert.equal(x.ts, TS); assert.equal(x.n, 1); }
});

test('1111 the two notes with groups keep their words: phrase_016 (3 prompts over 14 lines; two re-stamped because their lines lose the marker) and phrase_003 (a line from before the stack gets its own typed group below it)', () => {
  const f16 = fx('music-playground', 'phrases/phrase_016.md'), before16 = readGroups(f16.text).groups, a16 = plan(f16).after as string, g16 = readGroups(a16).groups;
  assert.deepEqual(descriptionLines(a16), before16.map((g) => g.p));
  assert.deepEqual(g16.map(({ h: _h, ...rest }) => rest), before16.map(({ h: _h, ...rest }) => rest));          // words, n, at, rep, who, model, card, ts, len: all kept
  assert.equal(g16[0].h, before16[0].h);          // line 1 has no marker: its fingerprint is the same
  assert.notEqual(g16[1].h, before16[1].h);          // lines 2 and 4 lost their markers: made again over the clean lines
  assert.equal(g16[2].model, 'claude-haiku-4-5-20251001');
  const f3 = fx('music-playground', 'phrases/phrase_003.md'), before3 = readGroups(f3.text).groups, a3 = plan(f3).after as string, g3 = readGroups(a3).groups;
  assert.equal(before3.length, 1);
  assert.equal(g3.length, 2);
  assert.deepEqual(g3[1], before3[0]);
  assert.deepEqual({ who: g3[0].who, ts: g3[0].ts, n: g3[0].n, at: g3[0].at }, { who: 'typed', ts: TS, n: 1, at: 1 });
  assert.deepEqual(descriptionLines(a3), [listOfNote(f3.text, 'phrase', f3.names).list[0], before3[0].p]);
});

test('1111 an old note with markers loses them only from the Recipe: their words go into the Description (bwv1007-mock phrase_001, music-playground phrase_010)', () => {
  for (const [v, p, n] of [['bwv1007-mock', 'phrases/phrase_001.md', 1], ['music-playground', 'phrases/phrase_010.md', 3]] as const) {
    const f = fx(v, p), said = [...f.text.matchAll(/\(you said: ([^()]*)\)/g)].map((m) => m[1].trim());
    assert.equal(said.length, n, p);
    const a = plan(f).after as string;
    assert.doesNotMatch(section(a, 'Recipe'), /you said/);
    for (const w of said) assert.ok(descriptionLines(a).includes(w), `${p}: "${w}" is a Description line`);
  }
});

test('1111 skips are named: a custom note, a note without a list, a bar without lines, a README, a note already list_format 2; an unknown list_format is refused with the 1106 sentence', () => {
  const f = fx('music-sandbox', 'phrases/phrase_001.md');
  const custom = f.text.replace(/^type: data$/m, 'type: data\npython_custom: true');
  assert.equal(migrateNote(f.path, custom, f.names, TS, noteMigrationStack).verdict, 'skip-custom');
  assert.equal(plan(fx('music-playground', 'phrases/phrase_007.md')).verdict, 'skip-no-list');
  assert.equal(plan(fx('music-playground', 'bars/bar_001.md')).verdict, 'skip-no-list');
  assert.equal(plan(fx('music-playground', 'bars/README.md')).verdict, 'skip-no-list');
  const done = plan(f).after as string;
  assert.equal(migrateNote(f.path, done, f.names, TS, noteMigrationStack).verdict, 'skip-done');
  const three = migrateNote(f.path, done.replace(/^list_format: 2$/m, 'list_format: 3'), f.names, TS, noteMigrationStack);
  assert.deepEqual([three.verdict, three.why], ['refused', 'Not saved: this note says list_format: 3, and this Forge reads only 1 and 2. Update Forge, then try again.']);
  const dry = dryRunText([plan(fx('music-playground', 'phrases/phrase_007.md')), migrateNote(f.path, custom, f.names, TS, noteMigrationStack)], '.forge/migration-2026-12-05', true);
  assert.ok(dry.lines.some((l) => l.startsWith('phrases/phrase_007.md: without a list (skipped)')));
  assert.ok(dry.lines.some((l) => l.startsWith('phrases/phrase_001.md: custom (skipped)')));
});

test('1111 a note that fails the check is REFUSED and untouched (its Python edited by hand: the writer would make it again from the list)', () => {
  const f = fx('music-sandbox', 'phrases/phrase_001.md');
  const edited = f.text.replace(/^def compute\(context\):$/m, 'def compute(context):\n  # my own line');
  assert.notEqual(edited, f.text);
  const p = migrateNote(f.path, edited, f.names, TS, noteMigrationStack);
  assert.deepEqual([p.verdict, p.why, p.after], ['refused', 'its Python would change', undefined]);
});

test('1111 lean: a note without groups migrates to the SAME text as the music edition; a note with groups is refused in one sentence', () => {
  let same = 0;
  for (const f of FIXTURES) {
    const music = plan(f), lean = plan(f, linesOnlyStack);
    if (/^groups:/m.test(f.text)) { assert.equal(lean.verdict, 'refused', f.path); assert.match(lean.why, /run the migration from the music edition/); continue; }
    assert.deepEqual([lean.verdict, lean.after], [music.verdict, music.after], `${f.vault}/${f.path}`);
    if (music.verdict === 'migrate') same++;
  }
  assert.equal(same, 51);
});

test('1111 the dry run: the counts, what was checked (music: the engine drew each phrase; lean: Python and cache only, said so), the backup path, each note, the button "Migrate N notes"', () => {
  const plans = FIXTURES.filter((f) => f.vault === 'music-playground').map((f) => plan(f));
  const music = dryRunText(plans, '.forge/migration-2026-12-05', true), lean = dryRunText(plans, '.forge/migration-2026-12-05', false);
  assert.equal(music.title, MIGRATE_COMMAND_NAME);
  assert.equal(music.lines[0], '28 list notes: 16 to migrate, 0 already migrated, 0 custom (skipped), 12 without a list (skipped), 0 refused (left as they are).');
  assert.match(music.lines[1], /the engine drew each phrase before and after/);
  assert.match(lean.lines[1], /This edition has no engine, so no Score was drawn/);
  assert.match(music.lines[2], /\.forge\/migration-2026-12-05\/<its path>, with manifest\.json/);
  assert.match(music.lines[2], new RegExp(RESTORE_COMMAND_NAME));
  assert.equal(music.lines.length, 3 + 28);
  assert.equal(music.button, 'Migrate 16 notes');
  assert.ok(music.lines.some((l) => l.startsWith('phrases/phrase_011.md: migrate: ')), '1114: phrase_011 is to migrate now');
  assert.equal(dryRunText([], 'x', true).button, null);
});

test('1111 restorePlan: only a note that is still exactly what the migration wrote is put back', () => {
  const f = fx('music-sandbox', 'phrases/phrase_001.md'), p = plan(f), a = p.after as string;
  const m = { version: 1 as const, ts: TS, backup: 'b', notes: [{ path: f.path, before: sha256(f.text), after: sha256(a), verdict: 'migrate' as const, why: '' }] };
  assert.deepEqual(restorePlan(m, () => a).map((r) => r.put), [true]);
  assert.deepEqual(restorePlan(m, () => `${a}x`).map((r) => r.why), ['it was changed after the migration (left as it is)']);
  assert.deepEqual(restorePlan(m, () => f.text).map((r) => r.put), [false]);
  assert.deepEqual(restorePlan(m, () => null).map((r) => r.why), ['it is gone']);
});

// ---- the runner, through an in-memory vault -------------------------------------------------------------------------------------------------------------------------------------------------------------------

function memoryVault(vault: string, render: 'none' | 'same' | 'differ' = 'none') {
  const files = new Map<string, string>(FIXTURES.filter((f) => f.vault === vault).map((f) => [f.path, f.text]));
  const writes: string[] = [];
  const io = {
    paths: () => [...files.keys()].filter((p) => FOLDERS.some((d) => p.startsWith(`${d}/`)) && p.endsWith('.md')),
    read: async (p: string) => { const t = files.get(p); if (t === undefined) throw new Error('File not found'); return t; },
    process: async (p: string, fn: (c: string) => string) => { const t = files.get(p) as string, n = fn(t); if (n !== t) { files.set(p, n); writes.push(p); } },
    exists: async (p: string) => [...files.keys()].some((k) => k === p || k.startsWith(`${p}/`)),
    write: async (p: string, d: string) => { files.set(p, d); writes.push(p); },
    readRaw: async (p: string) => files.get(p) ?? null,
    folders: async (p: string) => [...new Set([...files.keys()].filter((k) => k.startsWith(`${p}/`)).map((k) => k.slice(p.length + 1).split('/')[0]))].map((d) => `${p}/${d}`),
    vault: () => names(vault),
    now: () => TS,
    stack: noteMigrationStack,
    engine: render === 'none' ? null : {
      render: async (path: string, content: string) => ({ ok: true as const, xml: `<score-part id="P${'a'.repeat(32)}"/>${render === 'differ' && content.includes('list_format: 2') ? 'x' : ''}`, bars: '[]' }),
      differ: (a: { xml: string; bars: string }, b: { xml: string; bars: string }) => (a.xml === b.xml && a.bars === b.bars ? null : 'the score differs'),
    },
  };
  return { files, writes, io };
}

test('1111 the runner: the dry run writes NOTHING; the run copies every note to the backup and writes manifest.json BEFORE any note, then writes each note; Restore puts every one back byte for byte', async () => {
  const { planMigration, runMigration, restoreMigration } = await import('./list-migration.ts');
  const v = memoryVault('music-playground'), originals = new Map(v.files);
  const dry = await planMigration(v.io);
  assert.deepEqual(v.writes, [], 'the dry run writes nothing');
  assert.equal(dry.backup, '.forge/migration-2026-12-05');
  assert.equal(dry.dry.button, 'Migrate 16 notes');
  const done = await runMigration(v.io, dry.plans, dry.backup);
  const go = dry.plans.filter((p) => p.verdict === 'migrate').map((p) => p.path);
  assert.deepEqual(done.written.sort(), [...go].sort());
  assert.deepEqual(v.writes.slice(0, go.length + 1), [...go.map((p) => `${dry.backup}/${p}`), `${dry.backup}/manifest.json`], 'every backup and the manifest come first');
  for (const p of go) { assert.equal(v.files.get(`${dry.backup}/${p}`), originals.get(p), p); assert.ok(isListFormat2(v.files.get(p) as string), p); }
  const manifest = JSON.parse(v.files.get(`${dry.backup}/manifest.json`) as string);
  assert.equal(manifest.notes.length, 28);
  for (const n of manifest.notes) if (n.verdict === 'migrate') { assert.equal(n.before, sha256(originals.get(n.path) as string)); assert.equal(n.after, sha256(v.files.get(n.path) as string)); }
  for (const [p, t] of originals) if (!go.includes(p)) assert.equal(v.files.get(p), t, `${p}: not a migrated note: untouched`);
  // a note changed after the migration is left as it is; every other one comes back byte for byte
  const changed = go[0];
  v.files.set(changed, `${v.files.get(changed)}\nmy own line\n`);
  const back = await restoreMigration(v.io);
  assert.equal(back.folder, dry.backup);
  assert.deepEqual(back.left.map((l) => l.path), [changed]);
  for (const [p, t] of originals) if (p !== changed) assert.equal(v.files.get(p), t, `${p}: restored byte for byte`);
});

test('1111 the runner: a note changed between the dry run and the run is not written (it is named); a second run the same day backs up to migration-<date>-2', async () => {
  const { planMigration, runMigration } = await import('./list-migration.ts');
  const v = memoryVault('music-sandbox');
  const dry = await planMigration(v.io);
  const one = dry.plans.find((p) => p.verdict === 'migrate') as NotePlan;
  v.files.set(one.path, `${one.before}\n`);
  const done = await runMigration(v.io, dry.plans, dry.backup);
  assert.ok(!done.written.includes(one.path));
  assert.deepEqual(done.changed, [one.path]);
  assert.equal(v.files.get(one.path), `${one.before}\n`);
  const again = await planMigration(v.io);
  assert.equal(again.backup, '.forge/migration-2026-12-05-2');
});

test('1111 the runner\'s engine check (music edition): a phrase drawn differently after is REFUSED with the difference and never written; drawn the same, it migrates', async () => {
  const { planMigration, runMigration } = await import('./list-migration.ts');
  const same = memoryVault('music-sandbox', 'same');
  const ok = await planMigration(same.io);
  assert.equal(ok.plans.filter((p) => p.verdict === 'migrate').length, 19);
  assert.match(ok.dry.lines[1], /the engine drew each phrase/);
  const differ = memoryVault('music-sandbox', 'differ');
  const no = await planMigration(differ.io);
  const phrases = no.plans.filter((p) => p.path.startsWith('phrases/') && p.verdict === 'refused');
  assert.ok(phrases.length >= 14);
  assert.ok(phrases.every((p) => /the engine drew it differently after: the score differs/.test(p.why) || /json cache/.test(p.why)), phrases.map((p) => p.why).join(' | '));
  await runMigration(differ.io, no.plans, no.backup);
  for (const p of phrases) assert.equal(differ.files.get(p.path), p.before, p.path);
});

test('1111 P3: nothing runs on load; the two commands are offered only in a score-first vault (the registration is read, not run)', () => {
  const sf = readFileSync(join(import.meta.dirname, 'score-first.ts'), 'utf8');
  const at = sf.indexOf('MIGRATE_COMMAND_NAME');
  assert.ok(at > 0, 'the command is registered in score-first.ts');
  for (const id of ['MIGRATE_COMMAND_NAME', 'RESTORE_COMMAND_NAME']) {
    const reg = sf.slice(sf.indexOf(`name: ${id}`), sf.indexOf(`name: ${id}`) + 400);
    assert.match(reg, /checkCallback: \(checking: boolean\) => \{\s*if \(!scoreFirst\) return false;/, `${id}: only in a score-first vault`);
  }
  assert.doesNotMatch(sf.replace(/checkCallback: \(checking: boolean\) => \{[\s\S]*?\n {8}\},/g, ''), /planMigration\(|runMigration\(|restoreMigration\(/, 'no migration call outside a command');
});

test('1111 the REAL engine: every migrated phrase of the three vaults draws the same Score after (music21\'s random ids aside) and the same bars', async (t) => {
  const { engine: realEngine, computePhrase, SKIP_REASON } = await import('./test-support/real-rhythm-engine.ts');
  if (SKIP_REASON) { t.skip(SKIP_REASON); return; }
  const { makeNoteRender } = await import('./note-preflight-core.ts');
  const { renderDifference } = await import('./simplify-line-core.ts');
  const py = await realEngine();
  let drawn = 0;
  const notDrawn: string[] = [];
  for (const v of VAULTS) {
    const render = makeNoteRender({ readNote: async (p) => { const f = FIXTURES.find((x) => x.vault === v && x.path === p); if (f === undefined) throw new Error('File not found'); return f.text; }, compute: async (d, p, title) => computePhrase(py, d, p, title), computeArrangement: async () => { throw new Error('none'); }, computeComposition: async () => { throw new Error('none'); } });
    for (const f of FIXTURES.filter((x) => x.vault === v && x.path.startsWith('phrases/'))) {
      const p = plan(f);
      if (p.verdict !== 'migrate') continue;
      const a = await render(f.path, f.text), b = await render(f.path, p.after as string);
      if (!a.ok || !b.ok) { notDrawn.push(`${v}/${f.path}: ${a.ok ? '' : a.message} ${b.ok ? '' : b.message}`); assert.equal(a.ok, b.ok, `${f.path}: drawn before and after alike`); continue; }
      assert.equal(renderDifference({ xml: a.xml, bars: a.bars }, { xml: b.xml, bars: b.bars }), null, `${v}/${f.path}`);
      drawn++;
    }
  }
  console.log(`[1111] real engine: ${drawn} migrated phrases drawn before and after, the same; not drawn: ${notDrawn.length === 0 ? 'none' : notDrawn.join('; ')}`);
  assert.equal(drawn, 31);
  assert.deepEqual(notDrawn.map((n) => n.split(':')[0]), ['music-playground/phrases/phrase_005.md']);          // broken in the vault already: "bar 5 asked for, but there is 1 bar", before AND after
});
