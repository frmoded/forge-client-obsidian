// 2026-12-19-1202 - the selector (scripts/gate-select-core.mjs, scripts/gate-select.mjs): given the changed files, which tests and measures, and is the full gate required. A fixture tree stands in for the repo (the core is pure: file names and texts are injected), and a
// real fixture git repo runs the command line. The checks on the real history are scripts/dev/gate-select-validate.mjs (the last 15 commits: no miss), in the FEEDBACK of 1202.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import { MEASURE_RE, TEST_RE, TEST_SUPPORT_RE, formatSelection, pagesOfTemplate, selectGate } from './gate-select-core.mjs';
import { commitSources } from './gate-select.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PAGE_A = 'assets/vaults/music-theory/circle_of_fifths/resources/html/demo_alpha_page.html', PAGE_B = 'assets/vaults/music-theory/circle_of_fifths/resources/html/demo_beta_page.html';
const TREE = {
  'package.json': '{}', 'src/util.ts': 'export const u = 1;\n', 'src/lib.ts': "import { u } from './util.ts';\nexport const x = u;\n", 'src/loner.ts': 'export const l = 1;\n',
  'src/lib.test.ts': "import { x } from './lib.ts';\n", 'src/util-only.test.ts': "import { u } from './util.ts';\n", 'src/unrelated.test.ts': "import fs from 'node:fs';\n",
  'src/reads-path.test.ts': "const P = 'circle_of_fifths/resources/html/demo_alpha_page.html';\n", 'src/reads-name.test.ts': "read('demo_alpha_page.html');\n", 'src/reads-beta.test.ts': "read('demo_beta_page.html');\n",
  'src/walks-dir.test.ts': "readdir('circle_of_fifths/resources/html');\n", 'src/support.ts': "export const p = 'demo_alpha_page.html';\n", 'src/via-support.test.ts': "import { p } from './support.ts';\n",
  'scripts/tool.mjs': "// reads demo_alpha_page.html\nimport fs from 'node:fs'; fs.readFileSync('demo_alpha_page.html');\n", 'scripts/spawns-tool.test.mjs': "spawn('node', ['scripts/tool.mjs']);\n",
  'scripts/dev/measure-demo.mjs': "// the demo measure\nconst PAGES = ['demo_alpha_page'];\n", 'scripts/dev/measure-other.mjs': "const PAGES = ['something_else_entirely'];\n",
  'scripts/dev/make-demo.mjs': "const T = 'scripts/dev/templates/demo';\nconst FILES = [\n  { file: 'demo_alpha_page.html', template: 'main.template.html', ask: 'alpha' },\n  { file: 'demo_beta_page.html', template: 'main.template.html', ask: 'beta' },\n];\n",
  'scripts/dev/templates/demo/main.template.html': '<html>', 'scripts/dev/templates/demo/exercise/alpha/core.js': 'x', 'scripts/dev/templates/demo/exercise/beta/core.js': 'y',
  'src/test-support/gadget-shas.ts': "export const t = JSON.parse(read('gadget-shas.json'));\n", 'src/test-support/gadget-shas.json': '{ "circle_of_fifths/resources/html/demo_alpha_page.html": { "whole": "x" }, "circle_of_fifths/resources/html/demo_gamma_page.html": { "whole": "y" } }',
  'src/pinned.test.ts': "import { t } from './test-support/gadget-shas.ts';\n", 'src/comment-only.ts': "// see demo_alpha_page.html\nexport const c = 1;\n", 'src/names-a-test.ts': "export const n = 'src/lib.test.ts';\n",
  'src/generic-names.ts': "export const g = 'core.js';\n", 'scripts/drain-run-user.test.mjs': "spawn('node', ['scripts/dev/drain-run.mjs']);\n", 'scripts/dev/drain-run.mjs': 'export {};\n',
  'src/note.test.ts': "read('triads/building a triad.md'); read('chord_progressions/walking the circle of fifths');\n",
  'src/wide-a.test.ts': "import './wide.ts';", 'src/wide-b.test.ts': "import './wide.ts';", 'src/wide.ts': 'export {};',
  'src/generic-names.test.ts': "read('core.js');\n", 'src/comment-names.test.ts': "// reads demo_alpha_page.html\nexport {};\n", 'src/meta.test.ts': "const T = 'src/lib.test.ts';\n",
  'scripts/gen-user.test.mjs': "spawn('node', ['scripts/dev/make-demo.mjs']);\n", 'src/lists-src.test.ts': "readdir('src/');\n", 'scripts/dev/run-it.mjs': 'export {};\n', 'scripts/dev/tool.mjs': 'export {};\n', 'src/short-names.test.ts': "run('run-it.mjs'); run('tool.mjs');\n",
  'assets/vaults/music-theory/a/resources/html/page.html': null, 'assets/vaults/music-theory/b/resources/html/page.html': null, 'src/tail.test.ts': "read('a/resources/html/page.html');\n",
  'assets/vaults/music-theory/w/duplicate_name.json': null, 'assets/vaults/music-theory/x/duplicate_name.json': null, 'assets/vaults/music-theory/y/duplicate_name.json': null, 'assets/vaults/music-theory/z/duplicate_name.json': null, 'src/ambiguous.test.ts': "read('duplicate_name.json');\n",
  'src/test-support/big.ts': 'export {};', 'src/big-a.test.ts': "import './test-support/big.ts';", 'src/big-b.test.ts': "import './test-support/big.ts';",
  'scripts/dev/measure-wide.mjs': 'export {};', 'src/mw-a.test.ts': "import '../scripts/dev/measure-wide.mjs';", 'src/mw-b.test.ts': "import '../scripts/dev/measure-wide.mjs';",
  'assets/vaults/music-theory/p/a_b_c.html': null, 'src/stem.test.ts': "const s = 'a_b_c';\n", 'src/noext.test.ts': "import { u } from './util';\n",
  'assets/vaults/music-theory/circle_of_fifths/resources/html/demo_gamma_page.html': null,
  [PAGE_A]: null, [PAGE_B]: null, 'assets/vaults/music-theory/triads/building a triad.md': null, 'assets/vaults/music-theory/chord_progressions/walking the circle of fifths.md': null,
};
const files = Object.keys(TREE), readText = (p) => (p in TREE ? TREE[p] : null);
const sel = (changed, extra = {}) => selectGate({ changed, files, readText, ...extra });

test('1202 1: an import chain: a changed module selects the tests that import it, directly and through another module, and no other test; a change in no test\'s reach selects none and is named', () => {
  const r = sel(['src/util.ts']);
  assert.deepEqual(r.tests, ['src/lib.test.ts', 'src/noext.test.ts', 'src/util-only.test.ts']); assert.equal(r.full.required, false); assert.deepEqual(r.measures, []);
  const l = sel(['src/loner.ts']); assert.deepEqual(l.tests, []); assert.deepEqual(l.unreached, ['src/loner.ts'], 'a changed file nothing uses is said so (a new module not yet imported, or a test that is missing)');
  assert.equal(sel([]).tests.length, 0); assert.equal(sel([]).full.required, false);
});

test('1202 2: a changed test or measure selects itself; a measure that names a page by its stem is selected when the page changes', () => {
  assert.deepEqual(sel(['src/unrelated.test.ts']).tests, ['src/unrelated.test.ts']);
  assert.deepEqual(sel(['scripts/dev/measure-other.mjs']).measures, ['scripts/dev/measure-other.mjs']);
  const r = sel([PAGE_A]); assert.deepEqual(r.measures, ['scripts/dev/measure-demo.mjs'], 'named by the stem demo_alpha_page; the other measure is not');
});

test('1202 3: a changed PAGE (data) selects what reads it: by its path tail, by its name, by the folder a test walks; and what imports those readers; NOT what spawns a script that reads it (the one-hop rule)', () => {
  const r = sel([PAGE_A]);
  assert.deepEqual(r.tests, ['src/pinned.test.ts', 'src/reads-name.test.ts', 'src/reads-path.test.ts', 'src/via-support.test.ts', 'src/walks-dir.test.ts'], 'pinned.test.ts: the page has a row in the SHA table (test 9)');
  assert.ok(!r.tests.includes('scripts/spawns-tool.test.mjs'), 'tool.mjs reads the page, a test spawns tool.mjs: two reading hops, not followed (a script that walks a folder would otherwise pull in every test that names the script: the first version selected 755 of 814 files for one page)');
  assert.ok(!r.tests.includes('src/reads-beta.test.ts'), 'the other page\'s test is not selected');
  assert.ok(r.full.required && r.full.reasons.some((x) => x.startsWith(PAGE_A) && /the bundle/.test(x)), 'a page in the bundle requires the full gate, and says why');
});

test('1202 4: a changed CODE file follows every edge, transitively: a script a test spawns by path, and the script\'s own readers', () => {
  const r = sel(['scripts/tool.mjs']); assert.deepEqual(r.tests, ['scripts/spawns-tool.test.mjs']);
  assert.ok(sel(['scripts/dev/make-demo.mjs']).tests.includes('scripts/gen-user.test.mjs'), 'a changed generator: the test that spawns it');
  assert.equal(sel(['scripts/dev/templates/demo/exercise/alpha/core.js']).tests.includes('scripts/gen-user.test.mjs'), false, 'a changed template part is DATA: the generator reads it, the test that spawns the generator is a second hop');
  assert.deepEqual(sel(['scripts/dev/drain-run.mjs']).tests, ['scripts/drain-run-user.test.mjs'], 'a bare file name of 7 characters or more before the extension, with a dash: a name');
});

test('1202 5: what is NOT a use: a comment that names a file, a code file that names a test file, a generic part name (core.js)', () => {
  assert.ok(!sel([PAGE_A]).tests.includes('src/comment-only.ts') && !sel([PAGE_A]).unreached.includes('src/comment-only.ts'));
  assert.deepEqual(sel(['src/comment-only.ts']).unreached, ['src/comment-only.ts'], 'the comment that names the page makes no edge in either direction');
  assert.deepEqual(sel(['src/lib.test.ts']).tests, ['src/lib.test.ts'], 'src/names-a-test.ts names a test file in a string: it is not a user of it');
  assert.equal(sel(['scripts/dev/templates/demo/exercise/alpha/core.js']).tests.includes('src/generic-names.test.ts'), false, 'a test that says core.js is not a reader of every core.js');
  assert.equal(sel([PAGE_A]).tests.includes('src/comment-names.test.ts'), false, 'a TEST whose comment names the page does not read it');
  assert.equal(sel(['src/lib.test.ts']).tests.includes('src/meta.test.ts'), false, 'a TEST that names another test file in a string does not use it');
});

test('1202 5b: file names and folders: 5 or 6 characters count as a name with a dash only; a name carried by 4 files is no name; a path tail tells two pages of one name apart; a one-segment folder (src/) is no folder reference', () => {
  assert.deepEqual(sel(['scripts/dev/run-it.mjs']).tests, ['src/short-names.test.ts'], 'run-it.mjs (6 with a dash) is a name'); assert.deepEqual(sel(['scripts/dev/tool.mjs']).tests, [], 'tool.mjs (4) is not');
  assert.equal(sel(['assets/vaults/music-theory/w/duplicate_name.json']).tests.includes('src/ambiguous.test.ts'), false, 'the bare name is carried by four files: nobody can tell which one is read');
  assert.deepEqual(sel(['assets/vaults/music-theory/a/resources/html/page.html']).tests, ['src/tail.test.ts']); assert.deepEqual(sel(['assets/vaults/music-theory/b/resources/html/page.html']).tests, [], 'the tail a/resources/html/page.html is not b\'s');
  assert.equal(sel(['src/util.ts']).tests.includes('src/lists-src.test.ts'), false);
  assert.equal(sel(['assets/vaults/music-theory/p/a_b_c.html']).tests.includes('src/stem.test.ts'), false, 'a stem of 5 characters is no name (the stem rule starts at 8)');
  assert.ok(sel(['src/util.ts']).tests.includes('src/noext.test.ts'), 'an import without the extension resolves to the .ts file');
});

test('1202 6: notes with spaces in their names: a quoted path with the extension and a note path without it', () => {
  assert.deepEqual(sel(['assets/vaults/music-theory/triads/building a triad.md']).tests, ['src/note.test.ts']);
  assert.deepEqual(sel(['assets/vaults/music-theory/chord_progressions/walking the circle of fifths.md']).tests, ['src/note.test.ts']);
});

test('1202 7: the full gate: package.json, anything in the bundle, the gate\'s own machinery and a shared module (one reached from the limit\'s number of test files) each require it, each with its reason; a small change does not', () => {
  assert.ok(sel(['package.json']).full.required); assert.match(sel(['package.json']).full.reasons[0], /package\.json: package\.json \/ lockfile/);
  assert.ok(sel(['scripts/gate-select-core.mjs']).full.reasons.some((x) => /the gate's own machinery/.test(x)));
  assert.ok(sel(['scripts/run-tests.mjs']).full.required);
  const w = sel(['src/wide.ts'], { sharedTests: 2 }); assert.ok(w.full.required); assert.match(w.full.reasons[0], /src\/wide\.ts: a shared module \(2 test files reach it, the limit is 2\)/);
  assert.equal(sel(['src/wide.ts'], { sharedTests: 3 }).full.required, false, 'one test file below the limit');
  assert.equal(sel(['src/util.ts']).full.required, false);
  assert.equal(sel(['scripts/dev/measure-wide.mjs'], { sharedTests: 2 }).full.required, false, 'a measure script is a dev tool: the tests that read it are selected, the full gate is not required for it');
  assert.ok(sel(['src/test-support/big.ts'], { sharedTests: 2 }).full.reasons.some((x) => /big\.ts: a shared module \(2 test files/.test(x)), 'a shared test helper too: it can break any of the tests that import it');
});

test('1202 8: a changed TEMPLATE part makes the pages of its ask: only those pages are derived (their readers selected, the other ask\'s not); a changed generator makes all its pages; a shared part all of them', () => {
  const t = 'scripts/dev/templates/demo/exercise/alpha/core.js';
  const a = sel([t]); assert.deepEqual(a.derived.filter((d) => d.path.startsWith('assets/')).map((d) => d.path), [PAGE_A]);
  assert.deepEqual(sel([t, PAGE_A]).derived.filter((d) => d.path === PAGE_A), [], 'a page that is already in the change is not derived a second time');
  assert.ok(a.tests.includes('src/reads-name.test.ts') && !a.tests.includes('src/reads-beta.test.ts')); assert.ok(a.full.required, 'a generated page changes the bundle');
  assert.match(a.derived[0].why, /generated from scripts\/dev\/templates\/demo\/exercise\/alpha\/core\.js by scripts\/dev\/make-demo\.mjs/); assert.match(a.full.reasons.join('\n'), /demo_alpha_page\.html: the bundle \(a generated page\)/);
  assert.deepEqual(pagesOfTemplate('scripts/dev/templates/demo/main.template.html', { files }, readText).pages.sort(), ['demo_alpha_page.html', 'demo_beta_page.html'], 'the template two pages share');
  assert.deepEqual(pagesOfTemplate('scripts/dev/make-demo.mjs', { files }, readText).pages.sort(), ['demo_alpha_page.html', 'demo_beta_page.html']);
  assert.deepEqual(pagesOfTemplate('src/lib.ts', { files }, readText), { pages: [], generators: [] });
  assert.ok(a.measures.includes('scripts/dev/measure-demo.mjs'), 'the measure that names the page is selected by a template change');
});

test('1202 9: the SHA table: a changed page that has a row in it brings the table, and the tests that read the table through its support module', () => {
  const r = sel([PAGE_A]); assert.ok(r.derived.some((d) => d.path === 'src/test-support/gadget-shas.json' && /has a row in it/.test(d.why))); assert.ok(r.tests.includes('src/pinned.test.ts'));
  assert.ok(!sel([PAGE_B]).tests.includes('src/pinned.test.ts'), 'a page without a row does not');
  assert.equal(sel([PAGE_A, 'assets/vaults/music-theory/circle_of_fifths/resources/html/demo_gamma_page.html']).derived.filter((d) => d.path === 'src/test-support/gadget-shas.json').length, 1, 'two pages with rows: the table is brought once');
});

test('1202 10: the printed lines: counts, the full-gate verdict with its reasons, derived files, and with why the chain that selected a file', () => {
  const r = sel(['src/util.ts']), text = formatSelection(r, { changedCount: 1 }).join('\n');
  assert.match(text, /^gate-select: 1 changed file\(s\)/); assert.match(text, /tests \(3 of \d+\):\n  src\/lib\.test\.ts\n  src\/noext\.test\.ts\n  src\/util-only\.test\.ts/); assert.match(text, /measures \(0\):\n  none/); assert.match(text, /full suite \+ matrix: not required by this change/);
  const w = formatSelection(r, { changedCount: 1, why: true }).join('\n'); assert.match(w, /src\/lib\.test\.ts   \[src\/lib\.test\.ts <- src\/lib\.ts <- src\/util\.ts\]/);
  const f = formatSelection(sel(['package.json']), { changedCount: 1 }).join('\n'); assert.match(f, /full suite \+ matrix: REQUIRED\n  package\.json: package\.json/);
  assert.match(formatSelection(sel([PAGE_A]), { changedCount: 1 }).join('\n'), /derived \(src\/test-support\/gadget-shas\.json\)/);
});

test('1202 10b: a reach as wide as the suite prints the NEAREST tests (at most two uses away), says how many more reach the change, and keeps the whole reach in the data', () => {
  const r = sel(['src/util.ts']);                                  // lib.test.ts and util-only.test.ts are one use away (lib.test.ts through lib.ts: two), noext.test.ts one
  assert.deepEqual(r.nearest, ['src/lib.test.ts', 'src/noext.test.ts', 'src/util-only.test.ts']);
  const deep = selectGate({ changed: ['src/a.ts'], files: ['src/a.ts', 'src/b.ts', 'src/c.ts', 'src/d.test.ts', 'src/e.test.ts'], readText: (p) => ({ 'src/b.ts': "import './a.ts';", 'src/c.ts': "import './b.ts';", 'src/d.test.ts': "import './c.ts';", 'src/e.test.ts': "import './a.ts';" })[p] ?? null });
  assert.deepEqual(deep.tests, ['src/d.test.ts', 'src/e.test.ts']); assert.deepEqual(deep.nearest, ['src/e.test.ts'], 'd.test.ts is three uses away (a <- b <- c <- d)');
  const text = formatSelection(deep, { changedCount: 1, listLimit: 1 }).join('\n');
  assert.match(text, /tests nearest the change \(1 of the 2 that reach it, of 2; the rest are covered by the full suite\):\n  src\/e\.test\.ts\n/); assert.doesNotMatch(text, /d\.test\.ts/);
  assert.match(formatSelection(deep, { changedCount: 1, listLimit: 2 }).join('\n'), /tests \(2 of 2\):\n  src\/d\.test\.ts\n  src\/e\.test\.ts/, 'inside the limit: all of them');
});

// ---- 2026-12-19-1215 (the 1213 finding): 1209 modified scripts/dev/measure-step-gadgets.mjs and the selector did not name it ---------------------------------------------------------------------------------------------------
// The commit deleted a page (scale_player_basic.html) AND dropped the measure's three verdicts about it: the measure's text at the commit no longer names the page, so the walk from the deleted page found no reader. The reader's text at the BASE counts too.
test('1215 a: a measure that NAMED a page the commit deleted is still reached (the base text of a changed reader counts: the 1209 shape); without the base text it is missed (the control)', () => {
  const PAGE = 'assets/vaults/music-theory/scales/resources/html/gone_page.html', MEASURE = 'scripts/dev/measure-old-reader.mjs', f = [...files, PAGE, MEASURE];
  const now = (p) => (p === MEASURE ? "const PAGES = ['something_else_entirely'];\n" : readText(p));                                     // the commit's own text of the measure: the reference is already gone
  const base = (p) => (p === MEASURE ? "await run('gone', 'scales/resources/html/gone_page.html', fn);\n" : null);                       // its text before the commit
  assert.deepEqual(selectGate({ changed: [PAGE], files: f, readText: now }).measures, [], 'control: new text only, the reader is missed');
  const r = selectGate({ changed: [PAGE], files: f, readText: now, readOldText: base });
  assert.deepEqual(r.measures, [MEASURE]); assert.equal(r.reached.get(MEASURE), PAGE, 'the chain says why: the deleted page');
  assert.deepEqual(selectGate({ changed: [PAGE], files: f, readText: now, readOldText: (p) => (p === MEASURE ? now(p) : null) }).measures, [], 'a base text that does not name the page changes nothing');
  assert.deepEqual(selectGate({ changed: ['src/loner.ts'], files: f, readText: now, readOldText: base }).measures, [], 'the base text of a reader is only used for the changed paths it names: an unrelated change selects nothing');
});

test('1215 b: a measure that reads a TEMPLATE by its path is reached from a change to that template (pinned: a data file reaches its readers), and so is a measure of a page the template makes', () => {
  const T = 'scripts/dev/templates/score-view.js', M = 'scripts/dev/measure-reads-template.mjs', f = [...files, T, M];
  const rt = (p) => (p === M ? "const src = fs.readFileSync('scripts/dev/templates/score-view.js', 'utf8');\n" : readText(p));
  assert.ok(selectGate({ changed: [T], files: f, readText: rt }).measures.includes(M));
  assert.ok(sel(['scripts/dev/templates/demo/exercise/alpha/core.js']).measures.includes('scripts/dev/measure-demo.mjs'), 'a template that makes a page a measure names');
});

test('1215 c: the command line on a repo: a commit that DELETES a page names the reader that still refers to it (the deleted path stays in the walk although it is gone from the disk)', () => {
  const { dir, g } = fixtureRepo();
  try {
    const page = 'assets/vaults/music-theory/scales/resources/html/gone_page.html', measure = 'scripts/dev/measure-stale-reader.mjs';
    for (const [p, t] of [[page, '<html>gone</html>'], [measure, "await run('gone', 'scales/resources/html/gone_page.html', fn);\n"]]) { fs.mkdirSync(path.dirname(path.join(dir, p)), { recursive: true }); fs.writeFileSync(path.join(dir, p), t); }
    g('add', '-A'); g('commit', '-q', '-m', 'two');
    fs.rmSync(path.join(dir, page)); g('add', '-A'); g('commit', '-q', '-m', 'three');
    const range = JSON.parse(run(dir, 'HEAD~1..HEAD', '--json').stdout);
    assert.deepEqual(range.changed, [page], 'only the deleted page changed: the reader is not edited, so it is named by the walk and by nothing else');
    assert.deepEqual(range.measures, [measure]);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

const HAVE_1209 = spawnSync('git', ['-C', ROOT, 'cat-file', '-e', '1fd6f7ed^{commit}']).status === 0;
test('1215 d: the REPLAY of 1209 (1fd6f7ed): with the measure scripts taken out of the inputs, the selector names scripts/dev/measure-step-gadgets.mjs', { skip: HAVE_1209 ? false : 'commit 1fd6f7ed is not in this clone' }, () => {
  const c = commitSources(ROOT, '1fd6f7ed');
  try {
    assert.ok(c.changed.includes('scripts/dev/measure-step-gadgets.mjs'), 'the commit modified that measure (the oracle)');
    const inputs = c.changed.filter((p) => !TEST_RE.test(p) && !TEST_SUPPORT_RE.test(p) && !MEASURE_RE.test(p));
    const without = selectGate({ changed: inputs, files: c.files, readText: c.readText });
    assert.ok(!without.measures.includes('scripts/dev/measure-step-gadgets.mjs'), 'the control: the commit\'s own text alone misses it (the 1213 finding)');
    const withBase = selectGate({ changed: inputs, files: c.files, readText: c.readText, readOldText: c.readOldText });
    assert.ok(withBase.measures.includes('scripts/dev/measure-step-gadgets.mjs'), `named with the base text: ${withBase.measures.join(', ')}`);
  } finally { c.cleanup(); }
});

// the command line, on a real fixture repo
const run = (cwd, ...args) => spawnSync(process.execPath, [path.join(ROOT, 'scripts/gate-select.mjs'), '--root', cwd, ...args], { encoding: 'utf8' });
function fixtureRepo() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gate-select-'));
  for (const [p, t] of Object.entries(TREE)) if (t !== null) { fs.mkdirSync(path.dirname(path.join(dir, p)), { recursive: true }); fs.writeFileSync(path.join(dir, p), t); }
  const g = (...a) => { const r = spawnSync('git', ['-C', dir, '-c', 'user.name=t', '-c', 'user.email=t@t', ...a], { encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr); return r.stdout; };
  g('init', '-q'); g('add', '-A'); g('commit', '-q', '-m', 'one');
  return { dir, g };
}
test('1202 11: the command line on a repo: a range, an explicit list, the working tree (new files count), --json, --why; a bad option or directory is exit 2', () => {
  const { dir, g } = fixtureRepo();
  try {
    fs.writeFileSync(path.join(dir, 'src/util.ts'), 'export const u = 2;\n'); g('commit', '-q', '-am', 'two');
    const range = run(dir, 'HEAD~1..HEAD'); assert.equal(range.status, 0); assert.match(range.stdout, /tests \(3 of \d+\):\n  src\/lib\.test\.ts\n  src\/noext\.test\.ts\n  src\/util-only\.test\.ts/);
    const list = run(dir, '--files', 'src/lib.ts', '--why'); assert.match(list.stdout, /src\/lib\.test\.ts   \[src\/lib\.test\.ts <- src\/lib\.ts\]/); assert.doesNotMatch(list.stdout, /util-only/);
    fs.writeFileSync(path.join(dir, 'src/fresh.test.ts'), "import { l } from './loner.ts';\n"); fs.writeFileSync(path.join(dir, 'src/loner.ts'), 'export const l = 2;\n');
    const wt = JSON.parse(run(dir, '--json').stdout); assert.deepEqual(wt.changed.sort(), ['src/fresh.test.ts', 'src/loner.ts']); assert.deepEqual(wt.tests, ['src/fresh.test.ts'], 'an untracked new test is in the graph and selected'); assert.equal(wt.full.required, false);
    assert.equal(run(dir, '--nope').status, 2); assert.equal(run(path.join(dir, 'missing')).status, 2); assert.equal(run(dir, '--shared', '0').status, 2); assert.equal(run(dir, 'no-such-rev..HEAD').status, 2);
    const pk = run(dir, '--files', 'package.json'); assert.equal(pk.status, 0, 'it advises: exit 0 even when the full gate is required'); assert.match(pk.stdout, /REQUIRED/);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});
