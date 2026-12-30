// 2026-12-18-1188 (renamed from names-for-triads-1182.test.ts: this file pins the SAME note under its new name, so its history stays in one file): the wizard's TASK cc renamed `triads/names for triads` to `triads/naming triads` and added ONE table of the four kinds (the driver's decision 2026-12-17); every pin below now names the new note, the old name is one more name that no note may link to (A2), the line limit is 80 (the table's lead-in and six table lines were added to the 69-line note), and A7 pins the table.
// 2026-12-17-1182: the wizard's TASK ca merged the notes `the four kinds of triad` and `triads in a key` into ONE note, `triads/names for triads` (since 1188 `triads/naming triads`) (the driver's R2: "just give names to triads, nothing new here"), and edited the hub line (R1). This file pins what the bundled vault must hold after
// that sync, in the vault's own terms, so a note that still points at a deleted note, a lost definition id or a moved embed fails here by name.
//   A1 the two old notes are gone and the new one is there; A2 no note links to an old note (a wikilink or a nav data-href), backup notes `*_bu.md` aside; A3 the shape of the new note (at most 80 lines (1188: with the table), frontmatter, no `# ` line, a final newline, the nine definition ids once each in the
//   whole vault, exactly the two embeds with their heights, no forge-scale block, no explorer or cadence embed); A4 the hub list reads 1 to 5 and its first line is the driver's R1 text; A5 every `[[note#^def-id|...]]` link in any note names a note that exists and an id that sits in it (the Glossary's nine
//   lines are the ones that moved); A6 the two triad gadgets are embedded in `names for triads` and nowhere else, at the heights the gadget files and the old notes carried.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';

const ROOT = path.resolve(import.meta.dirname, '..');
const VAULT = path.join(ROOT, 'assets/vaults/music-theory');
const read = (rel: string): string => fs.readFileSync(path.join(VAULT, rel), 'utf8');
const walkMd = (dir: string): string[] => fs.readdirSync(path.join(VAULT, dir), { withFileTypes: true }).flatMap((e) => (e.name.startsWith('.') ? [] : e.isDirectory() ? walkMd(`${dir}/${e.name}`) : e.name.endsWith('.md') && !e.name.endsWith('_bu.md') ? [`${dir}/${e.name}`] : []));
const NOTES = walkMd('.').map((n) => n.replace(/^\.\//, ''));
const NEW = 'triads/naming triads.md';
const IDS = ['major-third', 'minor-third', 'major-triad', 'minor-triad', 'diminished-triad', 'augmented-triad', 'chord-symbol', 'roman-numeral', 'primary-chords'];
const OLD_NAMES = ['the four kinds of triad', 'triads in a key', 'names for triads'];       // 1188: and the name the note had until the rename
const embeds = (text: string): Array<{ file: string; height: number }> => { const lines = text.split('\n'), out: Array<{ file: string; height: number }> = []; for (let i = 0; i < lines.length; i++) if (lines[i].trim() === '```html-embed') out.push({ file: lines[i + 1].trim(), height: Number(lines[i + 2]) }); return out; };

// 2026-12-29-1316 (deliberate; the wizard's lines of 1311): the two gadgets are two tabs of the merged triad page
const BUILD = 'triads/resources/html/triad_page.html#tab=build&locked', KEY = 'triads/resources/html/triad_page.html#tab=key&locked';
test('1182 A1 (1188: three old names): the old notes are gone and `triads/naming triads` is there', () => {
  for (const n of OLD_NAMES) assert.equal(fs.existsSync(path.join(VAULT, `triads/${n}.md`)), false, `triads/${n}.md must be deleted`);
  assert.equal(fs.existsSync(path.join(VAULT, NEW)), true);
});
test('1182 A2: no note links to a deleted note: no wikilink and no nav data-href (backup `*_bu.md` notes are not read)', () => {
  const bad: string[] = [];
  for (const n of NOTES) { const t = read(n); for (const old of OLD_NAMES) { if (t.includes(`[[${old}`)) bad.push(`${n}: [[${old}`); if (t.includes(`data-href="${old}"`)) bad.push(`${n}: data-href="${old}"`); } }
  assert.deepEqual(bad, []);
});
test('1182 A3: the new note: at most 80 lines (1188: with the table), frontmatter, no `# ` line, a final newline, the nine ids once each in the whole vault, exactly the two embeds with their heights, no forge-scale block, no explorer or cadence embed', () => {
  const t = read(NEW);
  assert.ok(t.split('\n').length - 1 <= 80, `${t.split('\n').length - 1} lines`);
  assert.ok(t.startsWith('---\n') && /\n---\n/.test(t.slice(4)), 'frontmatter'); assert.match(t, /^---\ndescription: ".+"\n---\n/);
  assert.ok(!t.split('\n').some((l) => l.startsWith('# ')), 'no title line'); assert.ok(t.endsWith('\n'));
  for (const id of IDS) { const hits = NOTES.filter((n) => read(n).split('\n').some((l) => l.endsWith(` ^def-${id}`))); assert.deepEqual(hits, [NEW], `^def-${id}`); assert.equal(read(NEW).split('\n').filter((l) => l.endsWith(` ^def-${id}`)).length, 1, `^def-${id} once`); }
  assert.deepEqual(embeds(t), [{ file: BUILD, height: 522 }, { file: KEY, height: 453 }]);   // 2026-12-30-1330 (deliberate): 462 to 522 and 409 to 453, the heights 1323a measured; 2026-12-24-1286a: 467 to 462 and 426 to 409
  assert.ok(!t.includes('forge-scale')); assert.ok(!/circle_of_fifths(_with_diminished)?\.html|progression_cadences/.test(t));
});
test('1182 A4: the hub `Triads - basic chords` lists 1 to 5 in order, its first line is the driver\'s R1 text, and it is at most 80 lines with a final newline', () => {
  const t = read('triads/Triads - basic chords.md'), list = t.split('\n').filter((l) => /^\d\. /.test(l));
  assert.deepEqual(list.map((l) => l.replace(/^\d\. \[\[([^\]]+)\]\].*$/, '$1')), ['building a triad', 'naming triads', 'building the outer ring of the circle', 'hearing triads', 'triads and the circle of fifths']);
  assert.deepEqual(list.map((l) => l[0]), ['1', '2', '3', '4', '5']);
  assert.equal(list[0], '1. [[building a triad]] — a triad is the 1st, 3rd and 5th notes of a scale, that is all.');
  assert.ok(t.split('\n').length - 1 <= 80 && t.endsWith('\n'));
});
test('1182 A5: every `[[note#^def-id|...]]` link in any note names a note that exists and an id that sits at the end of a line in it', () => {
  const bad: string[] = [], names = new Map(NOTES.map((n) => [path.basename(n, '.md'), n]));
  for (const n of NOTES) for (const m of read(n).matchAll(/\[\[([^\]#|]+)#\^(def-[a-z0-9-]+)(?:\|[^\]]*)?\]\]/g)) {
    const target = names.get(m[1]); if (!target) { bad.push(`${n}: [[${m[1]}#^${m[2]}]] names no note`); continue; }
    if (!read(target).split('\n').some((l) => l.endsWith(` ^${m[2]}`))) bad.push(`${n}: [[${m[1]}#^${m[2]}]] the id is not in ${target}`);
  }
  assert.deepEqual(bad, []);
  // 2026-12-23-1237 (deliberate; wizard iterations 445, 446 and 447): the Glossary is an index of five chapter glossaries, so the triad terms are read in the Triads one; and no definition id stands in two notes (the chord's tonic is now ^def-tonic-chord)
  const g = read('glossary/Triads glossary.md'); for (const id of IDS) assert.ok(g.includes(`[[naming triads#^def-${id}|`), `the Triads glossary links ${id} to naming triads`);
  assert.deepEqual([...read('glossary/Glossary.md').matchAll(/^- \[\[([^\]]+)\]\]/gm)].map((m) => m[1]), ['Intervals', 'Scales', 'Circle of fifths', 'Triads', 'Chord progressions'].map((c) => `${c} glossary`));
  const ids = NOTES.flatMap((n) => [...read(n).matchAll(/ \^(def-[a-z0-9-]+)$/gm)].map((m) => m[1])); assert.deepEqual(ids.filter((x, i) => ids.indexOf(x) !== i), [], 'each definition id stands once');
});
test('1182 A6: the two triad gadgets are embedded in `naming triads` and in no other note, each at ONE height (522 and 453)', () => {          // 2026-12-24-1274 (deliberate): no other TEACHING note; the partition widgets/ shows every page
  const where = new Map<string, string[]>();
  for (const n of NOTES.filter((f) => !f.startsWith('widgets/'))) for (const e of embeds(read(n))) if (/triad_build_|#tab=(build|key)\b/.test(e.file)) where.set(e.file, [...(where.get(e.file) ?? []), `${n}@${e.height}`]);
  assert.deepEqual([...where.entries()].sort(), [[BUILD, [`${NEW}@522`]], [KEY, [`${NEW}@453`]]]);
});
test('1188 A7: the table of the four kinds in `naming triads`: its lead-in, six table lines (the header and the separator, then major, minor, diminished, augmented), each row with seven cells, after the Roman numeral paragraph and before the primary chords paragraph, and the note at most 80 lines', () => {
  const t = read(NEW), lines = t.split('\n'), rows = lines.filter((l) => l.startsWith('|'));
  assert.equal(rows.length, 6, 'six table lines');
  assert.deepEqual(rows[0].split('|').slice(1, -1).map((c) => c.trim()), ['kind', 'thirds', 'on C', 'fifth', 'chord symbol', 'Roman numeral', 'where it lives in a major key']);
  assert.match(rows[1], /^\|(---\|){7}$/);
  assert.deepEqual(rows.slice(2).map((r) => r.split('|')[1].trim()), ['major', 'minor', 'diminished', 'augmented']);
  for (const r of rows) assert.equal(r.split('|').length - 2, 7, `seven cells: ${r}`);
  assert.deepEqual(rows.slice(2).map((r) => r.split('|').slice(2, -1).map((c) => c.trim())), [
    ['4 + 3', 'C E G', 'perfect, 7', 'C', 'I IV V', 'the three major triads'], ['3 + 4', 'C E♭ G', 'perfect, 7', 'Cm', 'ii iii vi', 'the three minor triads'],
    ['3 + 3', 'C E♭ G♭', 'squeezed, 6', 'Cdim or C°', 'vii°', 'the seventh note, once'], ['4 + 4', 'C E G♯', 'stretched, 8', 'Caug or C+', 'none', 'not in a major key']]);
  const lead = lines.indexOf('All four on one sheet.'), first = lines.indexOf(rows[0]), roman = lines.findIndex((l) => l.endsWith(' ^def-roman-numeral')), primary = lines.findIndex((l) => l.endsWith(' ^def-primary-chords'));
  assert.ok(lead > roman && lead < first && first + rows.length <= primary, 'the lead-in and the table sit between the Roman numeral definition and the primary chords one');
  assert.ok(t.split('\n').length - 1 <= 80);
});
