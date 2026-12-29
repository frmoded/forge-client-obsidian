// 2026-12-16-1161 - the old mandolin widget is retired: the notes `guitar`, `lute` and `mandolin` became `fretted instruments` (the wizard's TASK bx, vault 17f2029),
// which embeds the instruments widget; the old mandolin file was embedded nowhere any more. Its Score staff was not ported on purpose (driver, 2026-12-15: "[4,5] accept recommendation").
// What it sounded is frozen in src/test-support/mandolin-frozen-1161.json (src/instruments-widget-1157.test.ts compares the new widget with it).
// The guitar, lute and piano widgets STAY (guitar_fretboard is a registered input widget; lute and piano are still embedded in notes).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';

import { resolveVaultFile } from './test-support/vault-source.ts';

const ROOT = path.resolve(import.meta.dirname, '..');
const HTML = 'music_instruments/resources/html';
/** The retired file's name, built in two pieces so that THIS file does not name it. */
const NAME = 'mandolin' + '_fretboard';
const FROZEN = 'src/test-support/mandolin-frozen-1161.json';
/** Where the vault's files are: the bundle always, and the folder the repo's own vault resolver picks (the sibling checkout when there is one; the same folder when there is not). */
const BUNDLE = path.join(ROOT, 'assets/vaults/music-theory');
const resolved = resolveVaultFile('music-theory', 'forge.toml', { cwd: ROOT, allowDisagreement: true });
const VAULTS = [...new Set([BUNDLE, resolved ? path.dirname(resolved.path) : BUNDLE])];

/** Every file under `dirs` (relative to `root`) whose text contains `needle`, skipping node_modules, git-ignored scratch, GENERATED files (src/bundled-assets.generated.ts is built from the bundle by the build and inlines every other widget's source, whose comments still say "the SAME block is in ... <old file>"; it is git-ignored) and dot-folders (a vault's .obsidian holds the plugin's own installed copy, not vault content). */
function naming(root: string, dirs: string[], needle: string, allowed: string[]): string[] {
  const hits: string[] = [];
  const walk = (rel: string): void => {
    for (const e of fs.readdirSync(path.join(root, rel), { withFileTypes: true })) {
      const r = path.join(rel, e.name);
      if (e.isDirectory()) { if (e.name !== 'node_modules' && !e.name.startsWith('.') && r !== path.join('scripts', 'dev', 'scratch')) walk(r); continue; }
      if (allowed.includes(r) || e.name.includes('.generated.') || !/\.(ts|tsx|mts|mjs|js|json|md|css|html)$/.test(e.name)) continue;
      if (fs.readFileSync(path.join(root, r), 'utf8').includes(needle)) hits.push(r);
    }
  };
  for (const d of dirs) if (fs.existsSync(path.join(root, d))) walk(d);
  return hits;
}

test('the vault copy and the bundled copy of the old mandolin widget are gone', () => {
  assert.ok(VAULTS.length >= 1, 'the bundle is there');
  for (const v of VAULTS) assert.ok(!fs.existsSync(path.join(v, HTML, `${NAME}.html`)), `${path.basename(path.dirname(v)) + '/' + path.basename(v)} still has ${NAME}.html`);
});

test('captions.json (vault and bundle) has no entry for it, and no note or widget embeds it', () => {
  for (const v of VAULTS) {
    const caps = JSON.parse(fs.readFileSync(path.join(v, 'captions.json'), 'utf8'));
    assert.deepEqual(Object.keys(caps).filter((k) => k.includes(NAME)), [], `${v}: captions.json entry`);
    const md = naming(v, ['.'], NAME, []).filter((r) => r.endsWith('.md'));
    assert.deepEqual(md, [], `${v}: a note names it`);
  }
});

test('nothing in src or scripts names it, except the frozen table\'s own note', () => {
  assert.deepEqual(naming(ROOT, ['src', 'scripts'], NAME, [FROZEN]), []);
  const frozen = JSON.parse(fs.readFileSync(path.join(ROOT, FROZEN), 'utf8'));
  assert.ok(frozen.note.includes(NAME + '.html') && frozen.note.includes('FROZEN'), 'the frozen table says where its numbers came from');
});

test('the lute and Instruments widgets STAY, with their captions.json entries (2026-12-29-1320 (deliberate): the guitar and piano pages are retired too)', () => {
  for (const v of VAULTS) {
    const caps = JSON.parse(fs.readFileSync(path.join(v, 'captions.json'), 'utf8'));
    for (const f of ['lute_fretboard.html', 'instruments.html']) {
      assert.ok(fs.existsSync(path.join(v, HTML, f)), `${f} is in ${v}`);
      assert.ok(caps[`${HTML}/${f}`], `${f} keeps its captions.json entry`);
    }
  }
});

test('CONTROL: the scan can fail - a file naming it is found, one that does not is not, and an allowed file is skipped', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'retired-1161-'));
  try {
    fs.mkdirSync(path.join(tmp, 'src')); fs.mkdirSync(path.join(tmp, 'scripts'));
    fs.writeFileSync(path.join(tmp, 'src', 'a.ts'), `// reads ${NAME}.html\n`);
    fs.writeFileSync(path.join(tmp, 'src', 'b.ts'), '// reads guitar_fretboard.html\n');
    fs.writeFileSync(path.join(tmp, 'scripts', 'c.mjs'), `const f = '${NAME}';\n`);
    fs.writeFileSync(path.join(tmp, 'src', 'built.generated.ts'), `// ${NAME}.html\n`);
    assert.deepEqual(naming(tmp, ['src', 'scripts'], NAME, []).sort(), [path.join('scripts', 'c.mjs'), path.join('src', 'a.ts')]);
    assert.deepEqual(naming(tmp, ['src', 'scripts'], NAME, [path.join('src', 'a.ts')]), [path.join('scripts', 'c.mjs')]);
    assert.deepEqual(naming(tmp, ['src'], 'no such text', []), []);
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
});
