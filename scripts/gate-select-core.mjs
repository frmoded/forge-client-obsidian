// 2026-12-19-1202 - THE SELECTOR: given the changed files of a change, which test files and which real-Chrome measures must run, and is the full suite + matrix required? Pure: no file is read, no process is started here; the CLI (scripts/gate-select.mjs) injects `files`
// (every tracked path) and `readText(path)` (a file's text, null when it has none). The selector exists so that a `Gate: batch with the next` prompt (1193) runs the RIGHT targeted tests, not the ones somebody remembered.
//
// HOW (a reverse walk over a graph of what reads what; nothing here is a list of test names):
//   a node is a code file (.ts .tsx .mjs .cjs .js .sh under src/ or scripts/, never under assets/); an edge A -> B means "A uses B", for any of:
//     (1) A imports B (a relative `from './b'`, `import('./b')`, `require('./b')`, resolved with the usual extensions);
//     (2) A names B by a path (`'scripts/dev/templates/circle/head.html'`, `'circle_of_fifths/resources/html/x.html'`: the path is the tail of B's path), which is how a test reads a bundled page, a template, a JSON table or a script it spawns;
//     (3) A names B by its file name alone (a token such as `circle_exercise_hear_distance.html` or `drain-run.mjs`: 7 characters or more before the extension, or 5 with a - or _ in them; carried by at most 3 tracked files) or by its stem (`circle_exercise_hear_distance`, 8 characters or more with a - or _ in it: how a measure names a page);
//     (4) A names a DIRECTORY (`'scripts/dev/templates/circle'`, `'circle_of_fifths/resources/html'`: two segments or more, no extension) and B lies under it, which is how a test walks every page of a folder.
//   From the changed files the walk goes backwards over the edges; a changed CODE file follows every kind of edge, transitively; a changed DATA file (a page, a template, a JSON table: nothing in it runs) selects what reads it directly (kinds 2 to 4) and what
//   imports those readers (kind 1, transitively), and no further: a script that walks a whole folder is not a reason to run every test that names the script (the first version did, and selected 755 of 814 files for one page). Every test file (src/*.test.ts, scripts/*.test.mjs) and every measure (scripts/dev/measure-*.mjs|ts) it reaches is selected. A changed test or measure selects itself.
//   Two things a change makes without saying so are added to the changed set first: (a) the pages a changed TEMPLATE generates (the generator that names the template folder lists its pages; `exercise/<ask>/` parts narrow it to the pages of that ask), (b) the SHA table
//   (src/test-support/gadget-shas.json) when a changed page has a row in it.
// FULL SUITE + MATRIX are required (the output says why, one reason per file) when a changed file is: package.json / a lockfile / a tsconfig / the manifests; anything under assets/ (the bundle and the bundled vault; a generated page counts: it changes the bundle); the gate's own
//   machinery (this selector, the test runners, the heavy guard, the matrix, the drain wrapper); or a SHARED module: a code file from which the walk reaches SHARED_TESTS test files or more (a change to it can break any of them).
// A miss is the failure that matters (a test that goes red later and was not selected), so every rule errs towards selecting more. scripts/dev/gate-select-validate.mjs replays the last commits of the client against it.
import path from 'node:path';

export const SHARED_TESTS = 40, NEAREST_DEPTH = 2, LIST_LIMIT = 40;
export const TEST_RE = /^(?:src\/[^/]+\.test\.ts|scripts\/[^/]+\.test\.mjs)$/;
export const MEASURE_RE = /^scripts\/dev\/measure[^/]*\.(?:mjs|ts)$/;
export const TEST_SUPPORT_RE = /^(?:src\/test-support\/|scripts\/test-support\/)/;
const CODE_RE = /\.(?:ts|tsx|mjs|cjs|js|sh)$/;
const NOT_A_NODE_RE = /^(?:assets|obsidian_sandbox|node_modules|test\/fixtures|scripts\/dev\/templates)\//;   // templates are DATA: their .js parts are pasted into pages, nothing runs them
const FULL_FILE_RES = [
  [/^package(?:-lock)?\.json$/, 'package.json / lockfile'], [/^tsconfig[^/]*\.json$/, 'a tsconfig'], [/^(?:manifest|versions)\.json$/, 'the plugin manifest'],
  [/^scripts\/(?:gate-select|run-tests|test-groups|test-chunked|heavy-|drain-matrix)/, "the gate's own machinery"], [/^scripts\/dev\/(?:drain-run|heavy-lock|mem-)/, "the gate's own machinery"],
];
const MAX_BARE_CARRIERS = 3, MIN_STEM = 8;
const bareOk = (b) => { const s = b.replace(/\.[^.]+$/, ''); return s.length >= 7 || (s.length >= 5 && /[-_]/.test(s)); };   // `core.js`, `page.js`, `css.css` are no names
const base = (p) => p.slice(p.lastIndexOf('/') + 1);
const stemOf = (b) => b.replace(/\.[^.]+$/, '');
const isNode = (p) => CODE_RE.test(p) && !NOT_A_NODE_RE.test(p);
const add = (m, k, v) => { let s = m.get(k); if (!s) m.set(k, s = new Set()); s.add(v); };

/**
 * The index of what-uses-what. `files` = every tracked path, `readText(path)` = its text or null.
 * 2026-12-19-1215 (the 1213 finding, commit 1209): `readOldText(path)` (optional) = the text of a CHANGED file before the change, or null. What the base text names counts too: a reader that was edited in the same commit to drop its reference to a page
 * the commit deleted (1209 deleted scale_player_basic.html and dropped measure-step-gadgets.mjs's three verdicts on it) is still a reader of that page, and the gate has to run it. The CALLER decides which files have a base text (the files the change touched:
 * a replay may take a measure out of the inputs and still ask whether the others reach it); every other file gets null, so nothing is parsed twice for no reason.
 */
export function buildGraph(files, readText, readOldText = null) {
  const set = new Set(files), byBase = new Map(), byStem = new Map();
  for (const f of files) {
    const b = base(f); add(byBase, b, f);
    const s = stemOf(b); if (s.length >= MIN_STEM && /[-_]/.test(s)) add(byStem, s, f);
  }
  const rev = new Map(), revImport = new Map(), dirRefs = [], nodes = new Set();
  const resolveImport = (from, spec) => {
    const p = path.posix.normalize(path.posix.join(path.posix.dirname(from), spec));
    for (const c of [p, `${p}.ts`, `${p}.tsx`, `${p}.mjs`, `${p}.js`, `${p}/index.ts`, `${p}/index.js`, p.replace(/\.js$/, '.ts'), p.replace(/\.mjs$/, '.ts')]) if (set.has(c)) return c;
    return null;
  };
  for (const f of files) {
    if (!isNode(f)) continue;
    const texts = [readText(f), readOldText ? readOldText(f) : null].filter((x) => x != null); if (!texts.length) continue;
    nodes.add(f);
    const deps = new Set(), imports = new Set(), dirs = new Set();
    for (const src0 of texts) {
    const text = src0.replace(/^[ \t]*\/\*[\s\S]*?\*\//gm, '').replace(/^[ \t]*(?:\/\/|#).*$/gm, '');   // a comment that names a file is no use of it (src/music-edition.ts names scripts/build-main.test.mjs in one)
    for (const m of text.matchAll(/(?:\bfrom\s*|\bimport\s*\(?\s*|\brequire\(\s*)['"](\.{1,2}\/[^'"]+)['"]/g)) { const r = resolveImport(f, m[1]); if (r) { deps.add(r); imports.add(r); } }
    for (const t of new Set(text.match(/[\w.-]+/g) ?? [])) {
      const hit = byBase.get(t);
      if (hit && bareOk(t) && hit.size <= MAX_BARE_CARRIERS) for (const h of hit) deps.add(h);
      const st = byStem.get(t); if (st) for (const h of st) deps.add(h);
    }
    for (const m of text.matchAll(/(['"`])([^'"`\n]*? [^'"`\n]*?\.[A-Za-z0-9]{1,5})\1/g)) {   // a quoted path with a space in it (a note: 'triads/building a triad.md')
      const frag = m[2].replace(/^\.\//, '');
      for (const c of byBase.get(base(frag)) ?? []) if (c === frag || c.endsWith(`/${frag}`)) deps.add(c);
    }
    for (const m of text.matchAll(/(['"`])([^'"`\n]*?\/[^'"`\n]*? [^'"`\n]*?)\1/g)) {   // a note named by its path without the extension: 'chord_progressions/walking the circle of fifths'
      const frag = `${m[2].replace(/^\.\//, '')}.md`;
      for (const c of byBase.get(base(frag)) ?? []) if (c === frag || c.endsWith(`/${frag}`)) deps.add(c);
    }
    for (const raw of new Set(text.match(/(?:[\w@.-]+\/)+[\w@.-]*/g) ?? [])) {
      const frag = raw.replace(/^\.\//, '');
      if (!frag || frag.startsWith('.') || frag.startsWith('@')) continue;
      const last = base(frag.replace(/\/$/, ''));
      if (/\.[A-Za-z0-9]+$/.test(frag) && !frag.endsWith('/')) {                                   // a file path: its tail is the tail of some tracked path
        for (const c of byBase.get(last) ?? []) if (c === frag || c.endsWith(`/${frag}`)) deps.add(c);
      } else if (frag.replace(/\/$/, '').split('/').length >= 2 && !/\.[A-Za-z0-9]+$/.test(last)) dirs.add(frag.replace(/\/$/, ''));   // a directory
    }
    }
    deps.delete(f);
    for (const d of [...deps]) if (TEST_RE.test(d) && !imports.has(d)) deps.delete(d);   // nothing "uses" a test file by naming it
    for (const d of deps) add(rev, d, f);
    for (const d of imports) add(revImport, d, f);
    if (dirs.size) dirRefs.push([f, [...dirs]]);
  }
  return { files, set, rev, revImport, dirRefs, nodes };
}

/** Who uses `p`: the files that import it, name it, or name a directory above it (`importsOnly`: only the importers). */
function usersOf(g, p, importsOnly = false) {
  const out = new Set(g.revImport.get(p) ?? []);
  if (!importsOnly) {
    for (const u of g.rev.get(p) ?? []) out.add(u);
    for (const [n, dirs] of g.dirRefs) if (dirs.some((d) => p.startsWith(`${d}/`) || p.includes(`/${d}/`))) out.add(n);
  }
  out.delete(p);
  return out;
}

/** The reverse walk from `starts`: Map(reached -> the file it was reached from). A code start follows every edge; a data start reaches its readers, and from those only importers (see the header). */
export function walk(g, starts) {
  const from = new Map(), mode = new Map(); const queue = [];       // mode: 'all' follows every edge, 'imports' only importers
  const reach = (u, via, m) => { if (!from.has(u)) from.set(u, via); if (mode.get(u) === 'all' || mode.get(u) === m) return; mode.set(u, m); queue.push(u); };
  for (const s of starts) { from.set(s, null); if (g.nodes.has(s)) reach(s, null, 'all'); else { for (const u of usersOf(g, s)) reach(u, s, 'imports'); } }
  for (let i = 0; i < queue.length; i++) { const cur = queue[i], m = mode.get(cur); for (const u of usersOf(g, cur, m === 'imports')) reach(u, cur, m); }
  return from;
}

/** The pages a changed template makes: a list of page file names, or [] when the path is no template or no generator names its folder. */
export function pagesOfTemplate(changedPath, g, readText) {
  const gen = /^scripts\/dev\/make-[^/]*\.mjs$/.test(changedPath);                       // a changed generator makes all its pages again
  const m = /^scripts\/dev\/templates\/([^/]+)(?:\/(.*))?$/.exec(changedPath); if (!m && !gen) return { pages: [], generators: [] };
  const top = m ? m[1] : '', rest = m ? m[2] ?? '' : '', generators = [], pages = new Set();
  for (const f of g.files) {
    if (!/^scripts\/dev\/make-[^/]*\.mjs$/.test(f) || (gen && f !== changedPath)) continue;
    const text = readText(f); if (text == null || (!gen && !text.includes(`templates/${top}`))) continue;
    generators.push(f);
    const records = [...text.matchAll(/\{[^{}]*?\bfile:\s*'([^']+\.html)'[^{}]*?\}/g)].map((r) => ({ file: r[1], ask: /\bask:\s*'([^']+)'/.exec(r[0])?.[1] ?? null, template: /\btemplate:\s*'([^']+)'/.exec(r[0])?.[1] ?? null }));
    const all = records.length ? records.map((r) => r.file) : [...text.matchAll(/['"`]([\w./-]*?[\w-]+\.html)['"`]/g)].map((r) => base(r[1])).filter((n) => !/\.template\.html$/.test(n));
    const ask = /^exercise\/([^/]+)\//.exec(rest)?.[1];
    const mine = ask ? records.filter((r) => r.ask === ask).map((r) => r.file) : records.filter((r) => r.template === rest).map((r) => r.file);
    for (const p of (mine.length ? mine : all)) pages.add(base(p));
  }
  return { pages: [...pages], generators };
}

/**
 * The selection. `changed` = the changed paths (repo-relative, forward slashes). Returns { tests, measures, full: {required, reasons}, derived, reached, unreached, graph }.
 * `reached` is the walk's parent map (why a file was selected). `sharedTests` is injectable for the tests.
 */
export function selectGate({ changed, files, readText, readOldText = null, sharedTests = SHARED_TESTS, graph = null }) {
  const g = graph ?? buildGraph(files, readText, readOldText);
  const seen = new Set(files), touched = new Set(changed.filter((c) => c), ), derived = [], reasons = [];
  for (const c of [...touched]) {
    const { pages, generators } = pagesOfTemplate(c, g, readText);
    for (const page of pages) for (const f of g.files) if (f.startsWith('assets/') && base(f) === page && !touched.has(f)) { touched.add(f); derived.push({ path: f, why: `generated from ${c} by ${generators.join(', ')}` }); }
  }
  const table = 'src/test-support/gadget-shas.json', tableText = seen.has(table) ? readText(table) : null;
  if (tableText) for (const c of [...touched]) {
    const rel = c.replace(/^assets\/vaults\/[^/]+\//, '');
    if (c !== table && /\.html$/.test(c) && tableText.includes(`"${rel}"`)) { touched.add(table); derived.push({ path: table, why: `${rel} has a row in it` }); break; }
  }
  const reached = walk(g, touched);
  for (const [path_, label] of FULL_FILE_RES) for (const c of touched) if (path_.test(c)) reasons.push(`${c}: ${label}`);
  for (const c of touched) if (c.startsWith('assets/')) reasons.push(`${c}: the bundle${derived.some((d) => d.path === c) ? ' (a generated page)' : ''}`);
  for (const c of touched) {
    if (!g.nodes.has(c) || TEST_RE.test(c) || MEASURE_RE.test(c)) continue;
    const n = [...walk(g, [c]).keys()].filter((p) => TEST_RE.test(p)).length;
    if (n >= sharedTests) reasons.push(`${c}: a shared module (${n} test files reach it, the limit is ${sharedTests})`);
  }
  const tests = [...reached.keys()].filter((p) => TEST_RE.test(p)).sort(), measures = [...reached.keys()].filter((p) => MEASURE_RE.test(p)).sort();
  const unreached = [...touched].filter((c) => g.nodes.has(c) && !TEST_RE.test(c) && !MEASURE_RE.test(c) && !usersOf(g, c).size);
  const depth = (p) => { let n = 0; for (let q = p; reached.get(q) != null; q = reached.get(q)) n++; return n; };
  const nearest = tests.filter((t) => depth(t) <= NEAREST_DEPTH);   // the tests at most two uses away from a changed file: where to look first when the reach is the whole suite
  return { tests, nearest, measures, full: { required: reasons.length > 0, reasons }, derived, reached, unreached, totalTests: g.files.filter((f) => TEST_RE.test(f)).length, graph: g };
}

/** The lines the CLI prints (and gate-line.py shows at the start of a batch prompt's run). */
export function formatSelection(sel, { changedCount, why = false, listLimit = LIST_LIMIT } = {}) {
  const out = [`gate-select: ${changedCount ?? '?'} changed file(s)${sel.derived.length ? `, ${sel.derived.length} derived (${sel.derived.map((d) => d.path).slice(0, 3).join(', ')}${sel.derived.length > 3 ? ', ...' : ''})` : ''}`];
  const chain = (p) => { const c = []; for (let q = p; q != null && c.length < 8; q = sel.reached.get(q)) c.push(q); return c.join(' <- '); };
  if (sel.tests.length > listLimit && sel.nearest.length < sel.tests.length) {                 // a reach this wide is "the whole suite": print the nearest tests, say how many more reach the change
    out.push(`tests nearest the change (${sel.nearest.length} of the ${sel.tests.length} that reach it, of ${sel.totalTests}; the rest are covered by the full suite):`, ...(sel.nearest.length ? sel.nearest.map((t) => `  ${t}${why ? `   [${chain(t)}]` : ''}`) : ['  none']));
  } else out.push(`tests (${sel.tests.length} of ${sel.totalTests}):`, ...(sel.tests.length ? sel.tests.map((t) => `  ${t}${why ? `   [${chain(t)}]` : ''}`) : ['  none']));
  out.push(`measures (${sel.measures.length}):`, ...(sel.measures.length ? sel.measures.map((t) => `  ${t}${why ? `   [${chain(t)}]` : ''}`) : ['  none']));
  out.push(sel.full.required ? `full suite + matrix: REQUIRED` : `full suite + matrix: not required by this change (the batch's last gate still runs them)`);
  for (const r of sel.full.reasons.slice(0, 12)) out.push(`  ${r}`);
  if (sel.full.reasons.length > 12) out.push(`  ... and ${sel.full.reasons.length - 12} more`);
  if (sel.unreached.length) out.push(`no test or measure uses: ${sel.unreached.join(', ')}`);
  return out;
}
