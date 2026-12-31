#!/usr/bin/env node
// 2026-12-24-1274 (goal f, stage f1) - build THE WIDGET PARTITION of the music-theory vault, the folder widgets/: an index (`all widgets`) and, since 2026-12-29-1323, ONE NOTE PER WIDGET: the widget with its default line, a table of its settings (widget-settings.json) and its variants, one for each way the lessons use it. Every html page of the vault is live in exactly one of them.
// Read from the vault: the pages (**/*.html), their titles (captions.json), their heights (the notes that show them). Never by hand: a new page appears by a run of this script; a page no area takes goes to "other widgets".
//   node scripts/dev/make-widget-partition.mjs [--vault ~/projects/music-theory] [--check]
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { isMain } from './is-main.mjs';
import { captionFor } from '../../src/figure-caption-core.ts';

export const FOLDER = 'widgets', INDEX = `${FOLDER}/all widgets.md`, MOST_LINES = 80, PURPOSE = 'TODO(wizard)';
/** Pages that are not shown, by name. None since 2026-12-24-1293: of the six demos two were deleted, one moved out of the vault, three are shown (the driver's verdicts: forge-moda-bootstrap projects/f2-demos-to-review-2026-12-24.md). */
export const LEFT_OUT = [];
/** 2026-12-28-1314: old page -> the page that has it as a setting (merged-pages.json, prompts 1303 to 1311). The old page is listed while a lesson shows it; the new one as soon as a lesson does. */
export const MERGED = new Map(JSON.parse(fs.readFileSync(new URL('./merged-pages.json', import.meta.url), 'utf8')).map((m) => [m.old, { page: m.new.split('#')[0], hash: `#${m.new.split('#')[1]}` }]));
/** Is it the same line? The settings after the # in any order; no # is a line too. */
const settings = (hash, but) => (hash ?? '').replace(/^#/, '').split('&').filter((x) => x && x !== but).sort().join('&');
export const sameLine = (a, b, but) => a.page === b.page && settings(a.hash, but) === settings(b.hash, but);
/** 1323: what each page takes after its `#`: { everywhere: [setting], pages: { page: { settings, also, ways, shapes, titles } } }. `also`: names that work like a listed one; `ways`: settings whose VALUE makes another use (of the others only the name does); `shapes`: a setting's value by its form; `titles`: a use with no title in captions.json. */
export const SETTINGS = JSON.parse(fs.readFileSync(new URL('./widget-settings.json', import.meta.url), 'utf8'));
const pairs = (hash) => (hash ?? '').replace(/^#/, '').split('&').filter(Boolean).map((x) => { const i = x.indexOf('='); let v = i < 0 ? '' : x.slice(i + 1); try { v = decodeURIComponent(v); } catch { /* a lone % stands for itself */ } return [i < 0 ? x : x.slice(0, i), v]; });
export const namesOf = (hash) => pairs(hash).map(([k]) => k);
/** The settings of a line that the list does not have for this page. */
export const unlisted = (page, hash) => { const at = SETTINGS.pages[page], known = [...SETTINGS.everywhere, ...(at?.settings ?? [])].map((x) => x.name).concat(...Object.values(at?.also ?? {})); return namesOf(hash).filter((n) => !known.includes(n)); };
/** Which use of a page a line is: two lessons with the same key show the same thing with other notes. */
export function wayOf(page, hash) {
  const at = SETTINGS.pages[page] ?? {}, shape = (k, v) => (at.shapes?.[k] ?? []).find(([, form]) => new RegExp(form).test(v))?.[0];
  return pairs(hash).filter(([k]) => k !== 'locked' && k !== 'play').map(([k, v]) => (at.ways?.includes(k) ? `${k}=${v}` : shape(k, v) ? `${k}:${shape(k, v)}` : k)).sort().join('&');
}

/** What the notes of the partition show now, a person's choice: page -> { hash, height, caption }, its first line. */
export const chosen = (written = {}) => new Map(Object.values(written).flatMap((text) => [...text.matchAll(/^(?:> )?```html-embed\n(?:> )?([^\s#]+)(#\S*)?\n(?:> )?(\d+)\n(?:(?:> )?caption: (.+)\n)?/gm)].map((m) => [m[1], { page: m[1], hash: m[2] ?? '', height: +m[3], caption: m[4] ?? null }])).reverse());
/** The pages no teaching note shows: their frame, and the settings a page needs to show anything (score_show.html is a picture named after the #). */
export const OWN = {
  guitar_fretboard: { height: 310 },
  triad_page: { height: 558, hash: '#tab=scale', title: 'Triads', caption: 'Six tabs: the four kinds, a triad from a scale or a degree, the triads of a key, build a triad, name one by ear' },          // 1311: all six tabs, so its height is the tallest tab's and not a lesson's; 1322: open on Scale, where a key can be picked
  interval_pair: { height: 147, title: 'Two notes', caption: 'Two notes, and the distance between them' },
  interval_widget: { height: 704, title: 'Interval widget', caption: 'Interval widget: Explore, Chart, Trainer and Shift' },
  piano_keyboard_c_major_triad: { height: 303, title: 'C major on the piano', caption: 'Piano keyboard with C, E and G held' },
  score_show: { height: 100, hash: '#locked&key=C&scale=major', title: 'Locked score', caption: 'C major as a picture: the notes and their names, nothing to press' },
  score_edit: { height: 694, title: 'Write a score', caption: 'Write a melody with the keyboard, repair it, put chords over it and drums under it, and play it' },
  wheel_show: { height: 356, hash: '#locked&key=C', title: 'Locked wheel', caption: 'C major on the circle of fifths as a picture: its relative minor, its neighbours and its opposite, nothing to press' },
  rhythm_show: { height: 246, hash: '#meter=4/4&tempo=100&kick=x...|..x.|....|x...', title: 'A rhythm from its line', caption: 'The tresillo in one bar of 4/4: play it, move a hit, and Reset brings it back' },
  chord_explorer: { height: 371, hash: '#free&key=C&scale=major&diatonic', title: 'Chord explorer', caption: 'Press keys and read the chord they make in C major, with the seven chords of the key' },
};
/** Pages that are one widget with different settings: one entry, a pick per page. */
export const VARIANTS = [
  ['Build one scale', /^scale_build_(one|major|natural_minor)$/], ['Build a chosen scale', /^scale_(build_chosen|build_modes_and_minor|build_other_scales|ear_build_the_scale)$/],
  ['Interval ear trainer', /^interval_ear_/], ['Circle of fifths', /^circle_of_fifths(_with_diminished)?$/], ['A triad from a scale', /^triad_from_a_scale(_by_degree)?$/], ['Progression wheel', /^progression_/],
  ['Tuning keyboard', /^(tuning_keyboard|piano_keyboard_(equal|meantone|pythagorean|well)\w*)$/],
];
/** The names of the notes, where the title of the widget is not one (`<title> widget`, in small letters): a page of the widget -> its name. */
export const NAMES = {
  score_edit: 'score widget',          // the driver's name (2026-12-28)
  scale_ear_name_the_scale: 'name the scale widget', scale_write_the_scale: 'write the scale widget', interval_widget: 'interval widget', tune_shifter: 'tune shifter widget', triad_page: 'triad widget', chords_of_a_key: 'chords of a key widget', rhythm_show: 'written rhythm widget',
  circle_exercise_augmented_ring: 'build the outer ring widget', circle_exercise_inner_ring: 'build the inner ring widget', circle_exercise_outer_ring: 'build the middle ring widget', circle_exercise_signature_counts: 'add the sharps and flats widget',
  circle_exercise_hear_distance: 'hear the distance widget', circle_to_score: 'draw a progression widget',
};
/** 1349 (driver): the two folders of the notes, and the heading of each in the index. */
export const GROUPS = [['common', 'Common widgets'], ['mt only', 'MT only widgets']];
/** The widgets that are not restricted to the theory vault: another vault or the plugin itself uses the page, or the line in the note brings its own music. Any other widget is `mt only`. Only for a note that is not there yet: one that is stays in the folder it is in, so a person can move it, and the index follows. */
export const COMMON = new Set([
  'draw a progression widget', 'write the scale widget',                                        // the workbench of music-playground shows them
  'score widget', 'rhythm box widget',                                                          // the plugin has code for these pages: it keeps and saves a score, and edits the bars of a song vault
  'instruments widget', 'locked score widget', 'written rhythm widget', 'locked wheel widget', 'chord explorer widget',          // the notes, the beats, the chords or the key come from the line
]);
/** The areas in reading order: name, the heading in the index, which pages (the first area that takes a page keeps it). */
export const AREAS = [
  ['scale widgets', 'Scales', /^scales\/(?!.*\/score_edit\.html$)/],
  ['score widget', 'Writing a score', /\/score_edit\.html$/],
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
  for (const note of files.filter((f) => f.endsWith('.md'))) for (const m of fs.readFileSync(path.join(root, note), 'utf8').matchAll(/^```html-embed\n([^\s#]+)(#\S*)?\n(\d+)?(?:\ncaption: (.+))?/gm)) (shown[m[1]] ??= []).push({ note, height: m[3] === undefined ? null : +m[3], ...(m[2] ? { hash: m[2] } : {}), ...(m[4] ? { caption: m[4] } : {}) });
  return { pages: files.filter((f) => f.endsWith('.html')), captions: JSON.parse(fs.readFileSync(path.join(root, 'captions.json'), 'utf8')), shown, notes: files.filter((f) => f.endsWith('.md')),
    written: Object.fromEntries(every.filter((f) => f.startsWith(`${FOLDER}/`) && f.endsWith('.md')).map((f) => [f, fs.readFileSync(path.join(root, f), 'utf8')])) };
}

/** What stands where: [{ area, says, entries: [{ note, title, picks: [{ page, title, height, hash, caption, taught }] }] }], empty areas left out. Throws on anything it would have to guess.
 * 1314: a page stands once, whatever lines the lessons use it with. Its line is the one the partition shows already (a person chose it), else OWN's, else the first lesson's without `locked`; its teachers are every lesson that shows the page in any line. 1317: a page that became a setting of another one is out as soon as no lesson shows it. */
export function plan({ pages, captions, shown, written }) {
  const taken = new Set(), out = [], now = chosen(written), index = [...(written?.[INDEX] ?? '').matchAll(/^- \[\[([^\]|]+)/gm)].map((m) => m[1]), old = (page) => [...MERGED].filter(([, line]) => line.page === page).map(([p]) => p);
  const hidden = (page) => LEFT_OUT.includes(nameOf(page)) || (MERGED.has(page) && !shown[page] && [MERGED.get(page).page, ...old(MERGED.get(page).page)].some((p) => shown[p])) || (!shown[page] && old(page).some((p) => shown[p]));
  for (const [area, says, takes] of AREAS) {
    const entries = [];
    for (const page of pages) {
      const name = nameOf(page); if (hidden(page) || taken.has(page) || !takes.test(page)) continue;
      taken.add(page);
      const own = OWN[name] ?? {}, at = shown[page] ?? [], is = now.get(page), first = `#${(at[0]?.hash ?? '').slice(1).split('&').filter((x) => x !== 'locked').join('&')}`;
      const here = { page, hash: is?.hash ?? own.hash ?? (first === '#' ? '' : first) }, same = (but) => at.filter((a) => sameLine({ ...a, page }, here, but)), these = same().length ? same() : own.height && own.hash === here.hash ? [] : same('locked');          // 1280: a height belongs to a line, so only a lesson with the same line speaks for it (the same but for `locked` is the next best); 1322: but OWN's height for its own line goes before the locked one: a tab row takes room
      const heights = [...new Set(these.map((a) => a.height))];
      if (heights.length > 1) throw new Error(`${page}: the notes give it different heights: ${these.map((a) => `${a.note} ${a.height}`).join(', ')}`);
      const family = VARIANTS.find(([, test]) => test.test(name))?.[0], height = heights[0] ?? is?.height ?? own.height, title = captions[page]?.title ?? own.title ?? family;
      if (!height) throw new Error(`${page}: no note gives it a height; measure it and add it to OWN`);
      if (!title) throw new Error(`${page}: no title in captions.json; add one there or in OWN`);
      const lessons = [...new Set(at.map((a) => a.note))], pick = { page, title, height, hash: here.hash, caption: is ? is.caption : captions[page] ? null : own.caption ?? null, taught: lessons }, there = family && entries.find((e) => e.family === family);
      if (there) there.picks.push(pick); else entries.push({ family, title: family ?? title, picks: [pick] });
    }
    for (const e of entries) { e.note = nameFor(e); e.group = GROUPS.map(([g]) => g).find((g) => written?.[`${FOLDER}/${g}/${e.note}.md`] !== undefined) ?? (COMMON.has(e.note) ? 'common' : 'mt only'); const has = new Set([...now.keys()].reverse()), at = (p) => { const i = [...has].indexOf(p.page); return i < 0 ? has.size : i; }; e.picks.sort((a, b) => at(a) - at(b)); }          // the pages of one widget: in the order a person gave them
    const place = (e) => { const i = index.indexOf(e.note); return i < 0 ? index.length : i; };          // the widgets of an area: in the order of the index; a new one goes to the end
    if (entries.length) out.push({ area, says, entries: entries.map((e, i) => [e, place(e), i]).sort((a, b) => a[1] - b[1] || a[2] - b[2]).map(([e]) => e) });
  }
  const names = out.flatMap((a) => a.entries.map((e) => e.note)), twice = names.find((n, i) => names.indexOf(n) !== i); if (twice) throw new Error(`two widgets are called "${twice}"; give one a name in NAMES`);
  return out;
}

const embed = (p) => ['```html-embed', p.page + p.hash, String(p.height), ...(p.caption ? [`caption: ${p.caption}`] : []), '```'];
/** [[note]], by its path when another note has the same name. */
const linker = (notes) => (file) => { const name = path.posix.basename(file, '.md'); return notes.filter((n) => path.posix.basename(n, '.md').toLowerCase() === name.toLowerCase()).length > 1 ? `[[${file.slice(0, -3)}|${name}]]` : `[[${name}]]`; };
/** The lessons, in the order the note names them already; the new ones after them. */
const teaches = (p, link, was = '') => { const at = was.indexOf(`\n${p.page}`) < 0 ? was.indexOf(`> ${p.page}`) : was.indexOf(`\n${p.page}`), line = at < 0 ? '' : /^(?:> )?Taught in .*$/m.exec(was.slice(at))?.[0] ?? '', place = (l) => (line.includes(l) ? line.indexOf(l) : line.length);
  return p.taught.length ? `Taught in ${p.taught.map(link).map((l, i) => [l, place(l), i]).sort((a, b) => a[1] - b[1] || a[2] - b[2]).map(([l]) => l).join(', ')}.` : 'No note teaches this one yet.'; };
const front = (says) => ['---', `description: ${JSON.stringify(says)}`, '---'];

/** 1346: how much higher a page is with its folded Settings line (dev-panel.mjs). */
export const PANEL_LINE = 28;
/** 1347: a note that took in the note of another widget may be longer by the rows and the boxes that came with it. */
const LONGER = { 'instruments widget': 20 };          // 1347: 12, the ear exercises; 1350: 8 more, the lute
const NO_SETTINGS = 'This widget has no settings: it always opens the same way.';
/** The title of the first box a note has. */
const titleOf = (text) => /^> \[!example\]- (.+)$/m.exec(text ?? '')?.[1];

const nameFor = (e) => NAMES[nameOf(e.picks[0].page)] ?? e.picks.map((p) => NAMES[nameOf(p.page)]).find(Boolean) ?? `${e.title.replace(/^[^:]*: /, '').replace(/[_-]/g, ' ').replace(/^[A-Z](?=[a-z ])/, (c) => c.toLowerCase())} widget`;
/** What a person wrote above the first block of a note: the way back and the sentence. */
const above = (text) => text.replace(/^---\n[^]*?\n---\n/, '').split(/^```html-embed/m)[0].trim();
/** One line for each way the lessons use the page, but for the line the note shows at its top: [{ hash, height, caption, title, notes: the lessons with this very line, more: those with other notes }]. */
export function variants(vault, page, shownHash) {
  const captions = new Map(Object.entries(vault.captions)), ways = new Map();
  for (const a of vault.shown[page] ?? []) { if (sameLine({ page, hash: a.hash }, { page, hash: shownHash })) continue; const k = wayOf(page, a.hash); if (!ways.has(k)) ways.set(k, []); ways.get(k).push(a); }
  return [...ways].map(([way, at]) => {
    const { hash = '', height, caption = null } = at[0], own = captionFor(captions, page, [], hash), known = own && own !== captions.get(page) ? own.title : null, parts = way.split('&');
    const title = known ?? SETTINGS.pages[page]?.titles?.find(([asks]) => asks.split('&').every((x) => parts.some((p) => p === x || (!/[=:]/.test(x) && p.split(/[=:]/)[0] === x))))?.[1] ?? (way ? null : own?.title);
    if (!title) throw new Error(`${page}${hash} (${at[0].note}): a use with no title; add one to captions.json or to "titles" in widget-settings.json`);
    const names = [...new Set(at.filter((a) => sameLine({ page, hash: a.hash }, { page, hash })).map((a) => a.note))]; return { page, hash, height, caption, title, notes: names, more: [...new Set(at.map((a) => a.note))].filter((n) => !names.includes(n)) };
  });
}
const cell = (t) => t.replace(/\|/g, '\\|'), box = (title, p, last) => [`> [!example]- ${title}`, ...embed(p).map((l) => `> ${l}`), `> ${last}`];
const HEAD = ['| setting | values | without it | what it does |', '|---|---|---|---|'], cellsOf = (row) => row.split(/(?<!\\)\|/).slice(1, -1).map((c) => c.trim());
/** 1340: the table of the settings. A row is known by its first two cells; a row the note has stays as it is, in its place, and the data only adds what the note does not have, after the last row of the same setting. A data row that lists several values (`a`, `b` or `c`) is there when the note has them in rows of their own; of a part, only the missing values are added. `own`: the rows the data does not know. */
export function settingsTable(at, before) {
  const data = at.settings.map((x) => ({ name: [x.name, ...(at.also?.[x.name] ?? [])].map((n) => `\`${n}\``).join(', '), values: cell(x.values), rest: `${cell(x.without)} | ${cell(x.does)}` })), line = (d, values = d.values) => `| ${d.name} | ${values} | ${d.rest} |`;
  const part = /\n## Settings\n([^]*?)(?=\n## |$)/.exec(before ?? '')?.[1] ?? '', rows = part.split('\n').filter((l) => l.startsWith('|')).slice(2), listed = (values) => (/^`[^`]+`(?:(?:, | or |, or | and )`[^`]+`)*$/.test(values) ? values.match(/`[^`]+`/g) : [values]);
  if (!rows.length) return { lines: [...HEAD, ...data.map((d) => line(d))], own: [] };
  const out = [...rows], known = new Set(), names = (row) => cellsOf(row)[0];
  for (const d of data) {
    const wanted = listed(d.values), same = rows.filter((r) => names(r) === d.name), whole = same.filter((r) => cellsOf(r)[1] === d.values), parts = same.filter((r) => listed(cellsOf(r)[1]).every((v) => wanted.includes(v)));
    for (const r of whole.length ? whole : parts) known.add(r);
    const missing = whole.length ? [] : wanted.filter((v) => !parts.some((r) => listed(cellsOf(r)[1]).includes(v))); if (!missing.length) continue;
    const last = out.findLastIndex((r) => names(r) === d.name), row = line(d, missing.length === wanted.length ? d.values : missing.join(', ')); out.splice(last < 0 ? out.length : last + 1, 0, row);
  }
  return { lines: [...HEAD, ...out], own: rows.filter((r) => !known.has(r)) };
}

/** The files of the partition: { 'widgets/….md': text }. What a person wrote there stays; the pages, heights, links, tables and lists are made again. */
export function partition(vault, tell = () => {}) {
  const link = linker(vault.notes), areas = plan(vault), files = {}, list = (notes) => notes.map(link).join(', ');
  for (const a of areas) for (const e of a.entries) {
    const file = `${FOLDER}/${e.group}/${e.note}.md`, before = vault.written?.[file], [first, ...others] = e.picks, at = SETTINGS.pages[first.page], uses = variants(vault, first.page, first.hash);
    const was = [...(before ?? '').matchAll(/^> \[!example\]- (.+)\n> ```html-embed\n> ([^\s#]+)(#\S*)?$/gm)].map((m) => ({ title: m[1], page: m[2], hash: m[3] ?? '' })), place = (u) => { const i = was.findIndex((w) => sameLine(w, u)); return i < 0 ? was.length : i; }; uses.sort((x, y) => place(x) - place(y));          // 1337: the order of the uses is a person's too; a new one comes last
    const titled = (u) => (was.find((w) => sameLine(w, u)) ?? was.find((w) => w.page === u.page && wayOf(u.page, w.hash) === wayOf(u.page, u.hash)))?.title ?? u.title;          // 1338: and so is the title of a box; a new box takes its title from captions.json
    if (at && others.length) throw new Error(`${e.note}: a widget of several pages whose first page takes settings: make them two widgets`);
    const out = [...front(`The ${e.note}, live${at ? `, with its settings${uses.length ? ' and the ways the lessons use it' : ''}` : ''}.`), (before && above(before)) || `Back to [[all widgets]].\n\n${PURPOSE}`, '', ...embed(first), '', teaches(first, link, before)];
    const settings = at && settingsTable(at, before); for (const row of settings?.own ?? []) tell(`${e.note}: a settings row only the note has, kept: ${row}`);
    if (at) out.push('', '## Settings', '', 'They stand after the `#` in the first line of the block, with `&` between them.', '', ...settings.lines); else out.push('', '## Settings', '', NO_SETTINGS);          // 1330: every note has both sections, as the wizard wrote them (task 487)
    const boxes = [...others.map((p) => box(titled(p), p, teaches(p, link, before))), ...uses.map((u) => box(titled(u), u, `Used in ${list(u.notes)}${u.more.length ? `; with other ${u.hash.includes('notes=') ? 'notes' : 'values'} in ${list(u.more)}` : ''}.`))];
    const bar = at?.settings.some((x) => x.name === 'dev') && { page: first.page, hash: `${first.hash || '#'}${first.hash ? '&' : ''}dev`, height: first.height + PANEL_LINE, caption: null, title: 'With its Settings panel' };          // 1346: the only line with `dev` in the vault; no lesson has one
    if (!boxes.length) boxes.push(box(titleOf(before) ?? first.title, first, first.taught.length ? `Used in ${list(first.taught)}.` : teaches(first, link)));          // one use: the widget itself, under the title a person gave it
    if (bar) boxes.push(box(titled(bar), bar, 'Open Settings under the widget. Each change there changes the widget and the line to copy into a note.'));
    out.push('', '## Variants', ...boxes.flatMap((b) => ['', ...b]));
    files[file] = `${out.join('\n')}\n`; const n = files[file].split('\n').length - 1; const most = MOST_LINES + (bar ? 8 : 0) + (LONGER[e.note] ?? 0); if (n > most) throw new Error(`${e.note}: ${n} lines, at most ${most}; put uses together with "ways" or "shapes" in widget-settings.json`);
  }
  const was = vault.written?.[INDEX]?.replace(/^---\n[^]*?\n---\n/, '').split(/^## |^- \[\[/m)[0].trim();
  files[INDEX] = `${[...front('Every widget of this vault, one note each, area by area.'), was || 'Every widget of this vault, live, area by area. No lessons here: each one links to the note that teaches it.', ...GROUPS.flatMap(([group, says]) => { const of = areas.map((a) => [a.says, a.entries.filter((e) => e.group === group)]).filter(([, l]) => l.length); return of.length ? ['', `## ${says}`, ...of.flatMap(([area, l]) => ['', `### ${area}`, '', ...l.map((e) => `- [[${e.note}]]`)])] : []; })].join('\n')}\n${/\n## Count log\n[^]*$/.exec(vault.written?.[INDEX] ?? '')?.[0] ?? ''}`;          // 1330: the log of the count is a person's
  return files;
}

if (isMain(import.meta.url)) {
  const unknown = process.argv.slice(2).filter((a, n, all) => !['--vault', '--check'].includes(a) && all[n - 1] !== '--vault');          // 2026-12-29-1324: `--help` once wrote 32 notes into the vault: an argument that is not known writes nothing
  if (unknown.length || process.argv.at(-1) === '--vault') { console.error(`usage: node scripts/dev/make-widget-partition.mjs [--vault <vault>] [--check]${unknown.length ? `   (not known: ${unknown.join(' ')})` : ''}`); process.exit(2); }
  const args = process.argv.slice(2), i = args.indexOf('--vault'), root = (i < 0 ? '~/projects/music-theory' : args[i + 1]).replace(/^~(?=$|\/)/, os.homedir()), vault = readVault(root), own = [], files = partition(vault, (l) => own.push(l)), areas = plan(vault);
  const dir = path.join(root, FOLDER), old = fs.existsSync(dir) ? walk(root, FOLDER) : [], differ = Object.keys(files).filter((f) => !old.includes(f) || fs.readFileSync(path.join(root, f), 'utf8') !== files[f]), extra = old.filter((f) => !(f in files));
  for (const a of areas) console.log(`${a.says}: ${a.entries.length} widgets, ${a.entries.reduce((n, e) => n + e.picks.length, 0)} pages`);
  for (const l of own) console.log(l);
  if (extra.length) console.log(`not written by this script, left alone: ${extra.join(', ')}`);
  if (args.includes('--check')) { console.log(differ.length ? `differs: ${differ.join(', ')}` : 'up to date'); process.exit(differ.length ? 1 : 0); }
  fs.mkdirSync(dir, { recursive: true }); for (const f of differ) fs.writeFileSync(path.join(root, f), files[f]); console.log(`${differ.length} of ${Object.keys(files).length} notes written`);
}
