#!/usr/bin/env node
// 2026-12-24-1274 (goal f, stage f1) - build THE WIDGET PARTITION of the music-theory vault, the folder widgets/: an overview note and one note per area, every html page of the vault live in exactly one of them.
// Read from the vault: the pages (**/*.html), their titles (captions.json), their heights (the notes that show them). Never by hand: a new page appears by a run of this script; a page no area takes goes to "other widgets".
//   node scripts/dev/make-widget-partition.mjs [--vault ~/projects/music-theory] [--check]
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { isMain } from './is-main.mjs';

export const FOLDER = 'widgets', MOST = 6, PURPOSE = 'TODO(wizard)';
/** Pages that are not shown, by name. None since 2026-12-24-1293: of the six demos two were deleted, one moved out of the vault, three are shown (the driver's verdicts: forge-moda-bootstrap projects/f2-demos-to-review-2026-12-24.md). */
// 2026-12-28-1308: tuning_keyboard.html waits here until the wizard's lines name it (`widgets/tuning widgets.md` still shows the twelve pages it stands for). 1310: so do the two scale-building pages (`widgets/scale widgets.md` shows their five).
export const LEFT_OUT = ['tuning_keyboard', 'scale_build_one', 'scale_build_chosen'];
/** The pages no teaching note shows: their frame, and the settings a page needs to show anything (score_show.html is a picture named after the #). */
export const OWN = {
  guitar_fretboard: { height: 310 },
  interval_pair: { height: 147, title: 'Two notes', caption: 'Two notes, and the distance between them' },
  interval_widget: { height: 704, title: 'Interval widget', caption: 'Interval widget: Explore, Chart, Trainer and Shift' },
  piano_keyboard_c_major_triad: { height: 303, title: 'C major on the piano', caption: 'Piano keyboard with C, E and G held' },
  score_show: { height: 100, hash: '#locked&key=C&scale=major', title: 'Locked score', caption: 'C major as a picture: the notes and their names, nothing to press' },
  score_edit: { height: 390, title: 'Write a score', caption: 'Write a melody with the keyboard, play it, and copy it as text' },
  wheel_show: { height: 356, hash: '#locked&key=C', title: 'Locked wheel', caption: 'C major on the circle of fifths as a picture: its relative minor, its neighbours and its opposite, nothing to press' },
  rhythm_show: { height: 246, hash: '#meter=4/4&tempo=100&kick=x...|..x.|....|x...', title: 'A rhythm from its line', caption: 'The tresillo in one bar of 4/4: play it, move a hit, and Reset brings it back' },
  chord_explorer: { height: 371, hash: '#free&key=C&scale=major&diatonic', title: 'Chord explorer', caption: 'Press keys and read the chord they make in C major, with the seven chords of the key' },
};
/** Pages that are one widget with different settings: one entry, a pick per page. */
export const VARIANTS = [
  ['Build one scale', /^scale_build_(major|natural_minor)$/], ['Build a chosen scale', /^scale_(build_modes_and_minor|build_other_scales|ear_build_the_scale)$/],
  ['Interval ear trainer', /^interval_ear_/], ['Circle of fifths', /^circle_of_fifths(_with_diminished)?$/], ['A triad from a scale', /^triad_from_a_scale(_by_degree)?$/], ['Progression wheel', /^progression_/],
  ['Equal temperament', /^piano_keyboard_equal/], ['Meantone', /^piano_keyboard_meantone/], ['Pythagorean tuning', /^piano_keyboard_pythagorean/], ['Well temperament', /^piano_keyboard_well/],
];
/** The notes in reading order: name, what the overview says, which pages (the first note that takes a page keeps it). */
export const AREAS = [
  ['scale widgets', 'Scales', /^scales\/(?!.*\/score_edit\.html$)/],
  ['score widgets', 'Writing a score', /\/score_edit\.html$/],          // 2026-12-25-1300: its own note; the scales have their six
  ['interval widgets', 'Intervals', /\/(interval_\w+|tune_shifter|whole_half_steps)\.html$/],
  ['circle of fifths widgets', 'Circle of fifths: the wheel and how to build it', /\/circle_(of_fifths\w*|history_timeline|exercise_(outer_ring|inner_ring|augmented_ring|signature_counts))\.html$/],
  ['circle of fifths practice widgets', 'Circle of fifths: practice, a wheel that writes a score, and a wheel as a picture', /^circle_of_fifths\//],
  ['triad widgets', 'Triads and chords', /^(triads|chord)\//],
  ['chord progression widgets', 'Chord progressions', /^chord_progressions\//],
  ['rhythm widgets', 'Rhythm', /\/rhythm_\w+\.html$/],
  ['tuning widgets', 'Tuning', /^tuning\//],
  ['instrument widgets', 'Instruments', /^music_instruments\//],
  ['other widgets', 'Others', /./],
];
const nameOf = (page) => path.basename(page, '.html');
const walk = (root, dir = '') => fs.readdirSync(path.join(root, dir), { withFileTypes: true }).filter((e) => !e.name.startsWith('.')).flatMap((e) => e.isDirectory() ? walk(root, path.posix.join(dir, e.name)) : [path.posix.join(dir, e.name)]).sort();

/** The vault as the partition sees it: { pages, captions, shown: page -> [{ note, height, hash }], notes, written }. Its own notes are no teaching notes: they are in `written`, for the words a person put there. */
export function readVault(root) {
  const every = walk(root), files = every.filter((f) => !f.startsWith(`${FOLDER}/`)), shown = {};
  for (const note of files.filter((f) => f.endsWith('.md'))) for (const m of fs.readFileSync(path.join(root, note), 'utf8').matchAll(/^```html-embed\n([^\s#]+)(#\S*)?\n(\d+)?/gm)) (shown[m[1]] ??= []).push({ note, height: m[3] === undefined ? null : +m[3], ...(m[2] ? { hash: m[2] } : {}) });
  return { pages: files.filter((f) => f.endsWith('.html')), captions: JSON.parse(fs.readFileSync(path.join(root, 'captions.json'), 'utf8')), shown, notes: files.filter((f) => f.endsWith('.md')),
    written: Object.fromEntries(every.filter((f) => f.startsWith(`${FOLDER}/`) && f.endsWith('.md')).map((f) => [f, fs.readFileSync(path.join(root, f), 'utf8')])) };
}

/** What stands where: [{ note, says, entries: [{ title, picks: [{ page, title, height, hash, caption, taught }] }] }], empty areas left out. Throws on anything it would have to guess. */
export function plan({ pages, captions, shown }) {
  const taken = new Set(), out = [];
  for (const [note, says, takes] of AREAS) {
    const entries = [];
    for (const page of pages) {
      const name = nameOf(page); if (LEFT_OUT.includes(name) || taken.has(page) || !takes.test(page)) continue;
      taken.add(page);
      const own = OWN[name] ?? {}, at = shown[page] ?? [], heights = [...new Set(at.filter((a) => !own.hash || a.hash === own.hash).map((a) => a.height))];          // 1280: a page that takes a # line has a height per line: only a note with the same line speaks for it
      if (heights.length > 1) throw new Error(`${page}: the notes give it different heights: ${at.map((a) => `${a.note} ${a.height}`).join(', ')}`);
      const height = heights[0] ?? own.height, title = captions[page]?.title ?? own.title;
      if (!height) throw new Error(`${page}: no note gives it a height; measure it and add it to OWN`);
      if (!title) throw new Error(`${page}: no title in captions.json; add one there or in OWN`);
      const pick = { page, title, height, hash: own.hash ?? '', caption: captions[page] ? null : own.caption ?? null, taught: [...new Set(at.map((a) => a.note))] };
      const family = VARIANTS.find(([, test]) => test.test(name))?.[0], there = family && entries.find((e) => e.family === family);
      if (there) there.picks.push(pick); else entries.push({ family, title: family ?? title, picks: [pick] });
    }
    if (entries.length > MOST) throw new Error(`${note}: ${entries.length} widgets, at most ${MOST}; split the area in AREAS`);
    if (entries.length) out.push({ note, says, entries });
  }
  return out;
}

const embed = (p) => ['```html-embed', p.page + p.hash, String(p.height), ...(p.caption ? [`caption: ${p.caption}`] : []), '```'];
/** [[note]], by its path when another note has the same name. */
const linker = (notes) => (file) => { const name = path.posix.basename(file, '.md'); return notes.filter((n) => path.posix.basename(n, '.md').toLowerCase() === name.toLowerCase()).length > 1 ? `[[${file.slice(0, -3)}|${name}]]` : `[[${name}]]`; };
const teaches = (p, link) => p.taught.length ? `Taught in ${p.taught.map(link).join(', ')}.` : 'No note teaches this one yet.';
const front = (says) => ['---', `description: ${JSON.stringify(says)}`, '---'];

/** The words a person wrote into a note of the partition: { top: what stands above the first widget (or the list), lines: heading -> what stands between it and its first block }. */
function words(text) {
  if (!text) return { top: null, lines: {} };
  const [head, ...widgets] = text.replace(/^---\n[^]*?\n---\n/, '').split(/^## /m), lines = {};
  for (const w of widgets) { const nl = w.indexOf('\n'); lines[w.slice(0, nl)] = w.slice(nl).split(/^(?:```html-embed|> \[!example\])/m)[0].trim(); }
  return { top: head.split(/^- \[\[/m)[0].trim() || null, lines };
}

/** The files of the partition: { 'widgets/….md': text }. What a person wrote there stays; the pages, heights, links and lists are made again. */
export function partition(vault) {
  const link = linker(vault.notes), areas = plan(vault), files = {}, count = (a) => `${a.entries.length} ${a.entries.length === 1 ? 'widget' : 'widgets'}`;
  for (const a of areas) {
    const was = words(vault.written?.[`${FOLDER}/${a.note}.md`]), out = [...front(`Every widget about ${a.says.charAt(0).toLowerCase()}${a.says.slice(1)}, live on one page.`), was.top ?? 'Back to [[all widgets]].'];
    for (const e of a.entries) {
      out.push('', `## ${e.title}`, '', was.lines[e.title] || PURPOSE);
      if (e.picks.length === 1) out.push('', ...embed(e.picks[0]), '', teaches(e.picks[0], link));
      else e.picks.forEach((p, i) => out.push('', `> [!example]${i ? '-' : '+'} ${p.title}`, ...embed(p).map((l) => `> ${l}`), '>', `> ${teaches(p, link)}`));
    }
    files[`${FOLDER}/${a.note}.md`] = `${out.join('\n')}\n`;
  }
  files[`${FOLDER}/all widgets.md`] = `${[...front('Every widget of this vault in one place, area by area.'), words(vault.written?.[`${FOLDER}/all widgets.md`]).top ?? 'Every widget of this vault, live, area by area. No lessons here: each one links to the note that teaches it.', '', ...areas.map((a) => `- [[${a.note}]]: ${a.says} (${count(a)})`)].join('\n')}\n`;
  return files;
}

if (isMain(import.meta.url)) {
  const args = process.argv.slice(2), i = args.indexOf('--vault'), root = (i < 0 ? '~/projects/music-theory' : args[i + 1]).replace(/^~(?=$|\/)/, os.homedir()), vault = readVault(root), files = partition(vault), areas = plan(vault);
  const dir = path.join(root, FOLDER), old = fs.existsSync(dir) ? walk(root, FOLDER) : [], differ = Object.keys(files).filter((f) => !old.includes(f) || fs.readFileSync(path.join(root, f), 'utf8') !== files[f]), extra = old.filter((f) => !(f in files));
  for (const a of areas) console.log(`${a.note}: ${a.entries.length} widgets, ${a.entries.reduce((n, e) => n + e.picks.length, 0)} pages`);
  if (extra.length) console.log(`not written by this script, left alone: ${extra.join(', ')}`);
  if (args.includes('--check')) { console.log(differ.length ? `differs: ${differ.join(', ')}` : 'up to date'); process.exit(differ.length ? 1 : 0); }
  fs.mkdirSync(dir, { recursive: true }); for (const f of differ) fs.writeFileSync(path.join(root, f), files[f]); console.log(`${differ.length} of ${Object.keys(files).length} notes written`);
}
