// 2026-12-29-1318 - a figure that shows a merged page has its own title: a key of captions.json may name a page TOGETHER WITH settings (`page.html#instrument=piano&tuning=equal`). It counts for every line that has all of its settings, in any order; the key with the most settings wins; a key without settings
// works as before, and the block's own `caption:` still wins for the line. That all of them really stand under their figures is measured in real Chrome: scripts/dev/measure-figure-titles-1318.mjs.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';

import { captionFor, parseCaptions } from './figure-caption-core.ts';
import { EMBED_CAPTION_MAX, parseHtmlEmbedSource } from './html-embed-view-core.ts';

const ROOT = path.resolve(import.meta.dirname, '..'), VAULT = path.join(ROOT, 'assets/vaults/music-theory'), LIB = ['music-theory'];
const text = fs.readFileSync(path.join(VAULT, 'captions.json'), 'utf8'), captions = parseCaptions(text), file = JSON.parse(text) as Record<string, { title: string; line: string }>, WITH = Object.keys(file).filter((k) => k.includes('#'));
const of = (line: string) => { const [p, h] = line.split('#'); return captionFor(captions, p!, LIB, h === undefined ? undefined : `#${h}`); };
const notes = (dir = ''): string[] => fs.readdirSync(path.join(VAULT, dir), { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? notes(path.join(dir, e.name)) : e.name.endsWith('.md') ? [path.join(dir, e.name)] : []));
const blocks = notes().flatMap((note) => [...fs.readFileSync(path.join(VAULT, note), 'utf8').matchAll(/^(?:> ?)?```html-embed\n([\s\S]*?)^(?:> ?)?```/gm)].map((m) => ({ note, ...parseHtmlEmbedSource(m[1]!.replace(/^> ?/gm, '')) })));

test('1318: a key with settings counts for a line that has them all, in any order and beside others; the most settings win; else the page alone', () => {
  const c = parseCaptions(JSON.stringify({ 'a/p.html': { title: 'Page', line: 'p' }, 'a/p.html#x=1': { title: 'One', line: 'o' }, 'a/p.html#x=1&y=2': { title: 'Two', line: 't' }, 'a/p.html#n=C4,D%234': { title: 'Coded', line: 'c' }, 'a/q.html#z': { title: 'Only', line: 'q' } }));
  const t = (p: string, h?: string) => captionFor(c, p, ['lib'], h)?.title ?? null;
  assert.equal(t('a/p.html'), 'Page'); assert.equal(t('a/p.html', ''), 'Page'); assert.equal(t('a/p.html', '#x=2'), 'Page'); assert.equal(t('a/p.html', '#x=11'), 'Page'); assert.equal(t('a/p.html', '#y=2'), 'Page');
  assert.equal(t('a/p.html', '#x=1'), 'One'); assert.equal(t('a/p.html', '#locked&x=1&menu'), 'One'); assert.equal(t('a/p.html', '#y=2&locked&x=1'), 'Two'); assert.equal(t('lib/a/p.html', '#x=1&y=2'), 'Two'); assert.equal(t('./a/p.html', '#x=1'), 'One');
  assert.equal(t('a/p.html', '#n=C4,D#4'), 'Coded'); assert.equal(t('a/p.html', '#n=C4%2CD%234'), 'Coded'); assert.equal(t('a/p.html', '#n=%E0%A4%A'), 'Page', 'a broken code is text, never an error');
  const order = parseCaptions(JSON.stringify({ 'a/p.html#x=1&y=2': { title: 'Two', line: 't' }, 'a/p.html#x=1': { title: 'One', line: 'o' }, 'a/p.html#y=2': { title: 'Other', line: 'r' } }));
  assert.equal(captionFor(order, 'a/p.html', [], '#x=1&y=2')?.title, 'Two', 'the most settings, wherever the key stands'); assert.equal(captionFor(parseCaptions(JSON.stringify({ 'a/p.html#y=2': { title: 'First', line: 'f' }, 'a/p.html#x=1': { title: 'Second', line: 's' } })), 'a/p.html', [], '#x=1&y=2')?.title, 'First', 'of equals the first');
  assert.equal(t('a/q.html'), null); assert.equal(t('a/q.html', '#z'), 'Only'); assert.equal(t('other/a/p.html', '#x=1'), null);
});

test('1318: every key without settings gives what it gave before, whatever settings a line has that no key names', () => {
  for (const [k, v] of Object.entries(file)) if (!k.includes('#')) { assert.deepEqual(of(k), v, k); if (k.endsWith('.html')) assert.deepEqual(of(`${k}#nothing=of&this`), v, k); }
});

// [the page's line without what is common to all, title]: the titles of the old pages
const T: Record<string, [string, string][]> = {
  'circle_of_fifths/resources/html/wheel_show.html': [['key=C&chords=I,ii,iii,IV,V,vi,vii°', 'The seven chords of C major on the wheel']],          // 2026-12-29-1319 (deliberate): a figure that had no caption at all
  'music_instruments/resources/html/instruments.html': [['instrument=piano&hold=C3,C4', 'Piano keyboard'], ['instrument=lute', 'Lute fretboard'], ['exercise=ear_sequence', 'Ear exercise: one after the other'], ['exercise=ear_together', 'Ear exercise: both at once'], ['exercise=ear_triads', 'Ear exercise: triads']],
  'chord_progressions/resources/html/progression_wheel.html': [['mode=cadences', 'Four ways to end a progression'], ['mode=free', 'Any chords on the wheel'], ['mode=jobs', 'The jobs of the chords on the wheel'], ['mode=on_the_wheel', 'A progression on the wheel'], ['mode=play_and_reorder', 'Play and reorder a progression']],
  'scales/resources/html/scale_build_one.html': [['scale=major', 'Exercise: major scales'], ['scale=natural_minor', 'Exercise: natural minor'], ['scale=major&menu', 'Exercise: build a scale']],
  'scales/resources/html/scale_build_chosen.html': [['scales=modes_and_minor', 'Exercise: modes and minor scales'], ['scales=other', 'Exercise: pentatonic, blues and more'], ['scales=common', 'Exercise: build any scale'], ['scales=all', 'Exercise: build any scale'], ['scales=modes_and_minor&menu', 'Exercise: build a chosen scale']],
  'music_instruments/resources/html/interval_widget.html': [['tab=explore&steps', 'Whole steps and half steps']], 'circle_of_fifths/resources/html/circle_of_fifths.html': [['ring=diminished', 'The circle of fifths with the diminished chords'], ['exercise=sharps_flats', 'Exercise: add the sharps and flats'], ['exercise=inner_ring', 'Exercise: build the inner ring'], ['exercise=middle_ring', 'Exercise: build the middle ring'], ['exercise=outer_ring', 'Exercise: build the outer ring']],
  'triads/resources/html/triad_page.html': [['tab=kinds', 'The four kinds of triad'], ['tab=scale&locked', 'A triad from a scale'], ['tab=scale', 'Triads'], ['tab=degree', 'Same key, a different start'], ['tab=key', 'Build the triads of a key'], ['tab=build', 'Build a triad'], ['tab=ear', 'Play and name the triad']],
};
for (const [ask, title] of [['equal&example=scale', 'C to C in equal temperament'], ['equal&example=fifth', 'A fifth in equal temperament'], ['equal&example=wolf', 'The wolf in equal temperament'], ['meantone&example=scale', 'C to C in meantone'], ['meantone&example=triad', 'A major chord in meantone'], ['meantone&example=wolf', 'The wolf in meantone'], ['pythagorean&example=scale', 'C to C in Pythagorean tuning'], ['pythagorean&example=fifth', 'A fifth in Pythagorean tuning'], ['pythagorean&example=wolf', 'The wolf in Pythagorean tuning'], ['well&example=scale', 'C to C in well temperament'], ['well&example=fifth_e_b', 'E to B in well temperament'], ['well&example=fifth_d_a', 'D to A in well temperament']] as const) {
  T['music_instruments/resources/html/instruments.html']!.push([`instrument=piano&tuning=${ask}`, title]);
}
test('1318: the titles: each merged page with its settings has the title its old page had, today\'s lines and the ones the notes are about to get', () => {
  for (const [page, list] of Object.entries(T)) for (const [settings, title] of list) assert.equal(of(`${page}#${settings}`)?.title, title, `${page}#${settings}`);
  assert.deepEqual(WITH.map((k) => k).sort(), Object.entries(T).flatMap(([p, l]) => l.map(([s]) => `${p}#${s}`)).sort(), 'and no key more');
});

/** 2026-12-29-1320 (deliberate): two showroom figures whose settings are no page of their own: the wheel with its menu has the plain page's title, and the picture of C major has a caption in its block. */
const PLAIN = ['#menu', '#locked&key=C'];
test('1318: the 77 figures (28 until 1319, 30 with 1322, 49 with 1323, 57 with 1337, 63 with 1347, 66 with 1350, 77 with 1356: the widget notes show each use as a variant) of the notes that show a merged page have a title and a line, one key each', () => {
  const pages = new Set(WITH.map((k) => k.split('#')[0])), shown = blocks.filter((b) => pages.has(b.path!) && b.hash && !PLAIN.includes(b.hash) && !/[#&]dev$/.test(b.hash)); assert.equal(shown.length, 77);
  for (const b of shown) {
    const name = `${b.note}: ${b.path}${b.hash}`, cap = captionFor(captions, b.path!, LIB, b.hash); assert.ok(cap, name); assert.notDeepEqual(cap, file[b.path!], `${name}: not the title of the plain page`);
    const settings = b.hash!.slice(1).split('&').map(decodeURIComponent), fits = WITH.filter((k) => k.startsWith(`${b.path}#`)).map((k) => k.split('#')[1]!.split('&')).filter((k) => k.every((s) => settings.includes(s))), most = Math.max(...fits.map((k) => k.length)); assert.equal(fits.filter((k) => k.length === most).length, 1, `${name}: one key fits best`);
  }
});

// 2026-12-31-1346 (deliberate): the example with the Settings panel (`dev`) is no figure with a title of its own, because its settings are there to be changed
test('1346: an example with the Settings panel has the caption of its line without `dev`', () => {
  const panels = blocks.filter((b) => b.hash && /[#&]dev$/.test(b.hash)); assert.equal(panels.length, 12);
  for (const b of panels) { const bare = b.hash!.replace(/[#&]dev$/, ''); assert.deepEqual(captionFor(captions, b.path!, LIB, b.hash), captionFor(captions, b.path!, LIB, bare || undefined), `${b.note}: ${b.path}${b.hash}`); }
});

test('1318: a title and a line of a key with settings have at most 120 characters and no full stop at the end; its page is there', () => {
  assert.ok(WITH.length >= 30, `${WITH.length}`);
  for (const k of WITH) { const { title, line } = file[k]!; assert.ok(fs.existsSync(path.join(VAULT, k.split('#')[0]!)), k); const most = k.includes('/progression_wheel.html#') ? 180 : EMBED_CAPTION_MAX;          // 2026-12-31-1356 (deliberate): the captions of the five older pages, word for word; the limit of 120 is the block's own `caption:` line's, not this file's
    for (const s of [title, line]) assert.ok(s.length <= most && !/\.$/.test(s), `${k}: ${s.length} ${s}`); assert.ok(!line.startsWith(title), `${k}: the line does not say the title again`); }
});

test('1318: the page of a note asks with its settings (html-embed-view.ts)', () => {
  assert.match(fs.readFileSync(path.join(ROOT, 'src/html-embed-view.ts'), 'utf8'), /captionFor\(await captions\.get\(\), parsed\.path, BUNDLED_VAULT_NAMES, parsed\.hash\)/);
});
