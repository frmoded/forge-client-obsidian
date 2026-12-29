// 2026-12-24-1274 - the widget partition (scripts/dev/make-widget-partition.mjs): every page once, at most six widgets a note, the teaching notes' heights, links that resolve. The bundled vault is what ships, so it is the vault read here.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { AREAS, FOLDER, LEFT_OUT, MERGED, MOST, OWN, PURPOSE, partition, plan, readVault, sameLine } from './dev/make-widget-partition.mjs';

const VAULT = fileURLToPath(new URL('../assets/vaults/music-theory', import.meta.url));
const vault = readVault(VAULT), files = partition(vault), nameOf = (p) => path.basename(p, '.html');
const embeds = (text) => [...text.matchAll(/^(?:> )?```html-embed\n(?:> )?(\S+)\n(?:> )?(\d+)\n(?:(?:> )?caption: (.+)\n)?(?:> )?```$/gm)].map((m) => ({ page: m[1].split('#')[0], hash: m[1].split('#')[1] ?? '', height: +m[2], caption: m[3] }));
const all = Object.entries(files).flatMap(([note, text]) => embeds(text).map((e) => ({ note, ...e })));

/** A small vault: pages, captions and notes made here. */
const small = (pages, notes = {}, captions = Object.fromEntries(pages.map((p) => [p, { title: nameOf(p), caption: 'a line' }]))) => {
  const shown = {};
  for (const [note, list] of Object.entries(notes)) for (const [page, height] of list) (shown[page] ??= []).push({ note, height });
  return { pages, captions, shown, notes: Object.keys(notes) };
};
const T = (n) => `triads/resources/html/triad_${n}.html`;

test('every page that is not a demo stands in exactly one note, and no demo in any', () => {
  // 2026-12-28-1314 (deliberate): and no page that is a setting of another one now, once the lessons use that one (merged-pages.json): 41 pages, 61 before the merges.
  const gone = vault.pages.filter((p) => MERGED.has(p) && !vault.shown[p] && vault.shown[MERGED.get(p).page]), waits = vault.pages.filter((p) => !vault.shown[p] && [...MERGED].some(([old, line]) => line.page === p && vault.shown[old]));
  const wanted = vault.pages.filter((p) => !LEFT_OUT.includes(nameOf(p)) && !gone.includes(p) && !waits.includes(p));
  assert.ok(wanted.length >= 37, `${wanted.length} pages`); assert.deepEqual(gone, []);          // 2026-12-29-1320 (deliberate): the replaced pages are retired, none is left in the vault
 
  assert.deepEqual(all.map((e) => e.page).sort(), wanted.sort());
  for (const name of LEFT_OUT) assert.ok(vault.pages.some((p) => nameOf(p) === name), `${name} is no page of the vault any more: take it out of LEFT_OUT`);
});

test('no note has more than six widgets, and each widget has one bare placeholder', () => {
  for (const [note, text] of Object.entries(partition({ ...vault, written: {} }))) {          // 1280: a fresh build; in the vault the wizard has written the lines
    const widgets = text.match(/^## /gm)?.length ?? 0;
    assert.ok(widgets <= MOST, `${note}: ${widgets}`);
    assert.equal(text.split('\n').filter((l) => l === PURPOSE).length, widgets, note);
    assert.doesNotMatch(text, /^(> )?\*[^*]/m, `${note} has an italic line`);
    assert.doesNotMatch(text, /^# /m, `${note} repeats its title`);
  }
  assert.equal(MOST, 6);
});

test('each height is the teaching note\'s', () => {
  let taught = 0;
  for (const e of all) {
    const at = vault.shown[e.page]?.filter((a) => sameLine({ ...a, page: e.page }, e));          // 1280: a page that takes a # line: the notes with this very line
    if (!at?.length) continue;          // 1314: the height a person wrote there, or OWN's
    taught++; for (const a of at) assert.equal(e.height, a.height, `${e.page}: ${a.note}`);
  }
  assert.ok(taught >= 29, `${taught}`);          // 2026-12-29-1320 (deliberate): 30 until the replaced pages were retired
});

test('each page has its caption: its own from captions.json, or the one written in the block', () => {
  // 1314: a page the wizard has pruned to may still wait for its caption: the two scale-building pages (the wizard's report 473)
  for (const e of all) if (!/scale_build_(one|chosen)$/.test(nameOf(e.page))) assert.ok(vault.captions[e.page] || e.caption, e.page);
});

test('names have spaces, and every link finds one note', () => {
  const notes = [...vault.notes, ...Object.keys(files)];
  for (const [note, text] of Object.entries(files)) {
    assert.doesNotMatch(note, /_|-/);
    for (const [, target] of text.matchAll(/\[\[([^\]|]+)/g)) {
      const hits = notes.filter((n) => n === `${target}.md` || path.posix.basename(n, '.md') === target);
      assert.equal(hits.length, 1, `${note}: [[${target}]] finds ${hits.join(', ') || 'nothing'}`);
    }
  }
  const front = files[`${FOLDER}/all widgets.md`];
  for (const note of Object.keys(files)) if (!note.endsWith('/all widgets.md')) assert.ok(front.includes(`[[${path.basename(note, '.md')}]]`), note);
});

test('a page no note shows says so', () => {
  const text = Object.values(files).join('\n'), lonely = all.filter((e) => !vault.shown[e.page]).length;
  assert.ok(lonely >= 1);
  assert.equal(text.split('No note teaches this one yet.').length - 1, lonely);
});

test('variants are one widget with a pick: the first open, the others folded', () => {
  const pages = [T('from_a_scale'), T('from_a_scale_by_degree'), T('kinds')], v = small(pages, { 'a.md': pages.map((p) => [p, 200]) });
  const text = partition(v)[`${FOLDER}/triad widgets.md`];
  assert.equal(text.match(/^## /gm).length, 2);
  assert.deepEqual(text.match(/^> \[!example\][+-]/gm), ['> [!example]+', '> [!example]-']);
  assert.deepEqual(embeds(text).map((e) => e.page), pages);
});

test('a page of no known area goes to the last note, so a new page is never lost', () => {
  const v = small(['new_folder/new_page.html'], { 'a.md': [['new_folder/new_page.html', 300]] });
  assert.deepEqual(Object.keys(partition(v)), [`${FOLDER}/other widgets.md`, `${FOLDER}/all widgets.md`]);
  assert.equal(AREAS.at(-1)[0], 'other widgets');
});

test('it refuses what it would have to guess', () => {
  const p = T('kinds');
  assert.throws(() => plan(small([p])), /no note gives it a height/);
  assert.throws(() => plan(small([p], { 'a.md': [[p, 200]], 'b.md': [[p, 210]] })), /different heights: a\.md 200, b\.md 210/);
  assert.throws(() => plan(small([p], { 'a.md': [[p, 200]] }, {})), /no title/);
  const seven = [...'abcdefg'].map((x) => T(x));
  assert.throws(() => plan(small(seven, { 'a.md': seven.map((x) => [x, 200]) })), /triad widgets: 7 widgets, at most 6/);
  assert.equal(plan(small(seven.slice(1), { 'a.md': seven.map((x) => [x, 200]) }))[0].entries.length, 6);
});

test('a page that takes a # line has a height per line: the note with the same line gives it, the others only teach (2026-12-24-1280)', () => {
  const p = 'chord/resources/html/chord_explorer.html', { hash, height } = OWN.chord_explorer, v = (...list) => ({ pages: [p], captions: {}, notes: [], shown: { [p]: list } }), pick = (x) => plan(x)[0].entries[0].picks[0];
  assert.deepEqual([pick(v({ note: 'a.md', height: 352, hash: '#chord=major&key=C' }, { note: 'b.md', height: 260, hash: '#chord=minor&key=C' }, { note: 'b.md', height: 287, hash: '#free&key=C' }))].map((x) => [x.height, x.hash, x.taught]), [[height, hash, ['a.md', 'b.md']]]);
  assert.equal(pick(v({ note: 'a.md', height: 352, hash: '#chord=major&key=C' }, { note: 'b.md', height: 380, hash })).height, 380); assert.throws(() => pick(v({ note: 'a.md', height: 371, hash }, { note: 'b.md', height: 380, hash })), /different heights/);
});

test('1314: each page once: the first lesson\'s line without `locked`, and every lesson that shows the page in any line; a line a person put there stays, and so does the order', () => {
  const p = 'tuning/resources/html/tuning_keyboard.html', old = 'tuning/resources/html/piano_keyboard_well.html', at = `${FOLDER}/tuning widgets.md`, v = { pages: [old, p], captions: {}, notes: ['tuning/a.md', 'tuning/b.md', 'tuning/c.md'], shown: { [p]: [{ note: 'tuning/a.md', height: 392, hash: '#tuning=equal&locked&example=scale' }, { note: 'tuning/a.md', height: 409, hash: '#tuning=equal&example=wolf&locked' }, { note: 'tuning/b.md', height: 400, hash: '#tuning=well&example=scale&locked' }] } };
  const fresh = partition(v)[at]; assert.deepEqual(embeds(fresh).map((e) => [e.page, e.hash, e.height]), [[p, 'tuning=equal&example=scale', 392]]); assert.match(fresh, /^## Tuning keyboard$/m); assert.match(fresh, /^Taught in \[\[a\]\], \[\[b\]\]\.$/m); assert.match(partition(v)[`${FOLDER}/all widgets.md`], /\[\[tuning widgets\]\]: Tuning \(1 widget\)/);
  const edited = fresh.replace('#tuning=equal&example=scale\n392', '#tuning=well&example=scale\n380').replace('[[a]], [[b]]', '[[b]], [[a]]'), again = partition({ ...v, written: { [at]: edited } })[at]; assert.equal(again, edited.replace('\n380\n', '\n400\n'), 'the chosen line and the order stay, the height is the lesson\'s');
});

test('1314: an old page is listed while a lesson shows it, and the page that has it as a setting only when a lesson shows that; both may stand for a while', () => {
  const page = 'music_instruments/resources/html/instruments.html', old = 'tuning/resources/html/piano_keyboard_meantone.html', other = 'tuning/resources/html/piano_keyboard_well.html', captions = Object.fromEntries([old, other, page].map((x) => [x, { title: nameOf(x), caption: 'c' }])), names = (shown) => plan({ pages: [old, other, page], captions, shown, notes: [] }).flatMap((a) => a.entries.flatMap((e) => e.picks.map((q) => nameOf(q.page))));
  const a = (hash) => [{ note: 'a.md', height: 392, ...(hash ? { hash } : {}) }], line = '#instrument=piano&tuning=meantone&example=scale&locked'; assert.equal(MERGED.get(old).page, page);
  assert.deepEqual(names({ [old]: a(), [other]: a() }), ['piano_keyboard_meantone', 'piano_keyboard_well'], 'nobody has switched'); assert.deepEqual(names({ [page]: a(line), [other]: a() }), ['piano_keyboard_well', 'instruments'], 'one lesson has'); assert.deepEqual(names({ [page]: a(line) }), ['instruments'], 'all have');
});

test('1317: once the twelve blocks of the tuning lessons are lines of the Instruments widget, the note `tuning widgets` is gone, its line in `all widgets` too, and Instruments names the four lessons', () => {
  const page = 'music_instruments/resources/html/instruments.html', keys = 'tuning/resources/html/tuning_keyboard.html', v = readVault(VAULT), switched = structuredClone(v), moved = switched.shown[keys] ?? []; delete switched.shown[keys];
  const twelve = moved.length ? moved.map((a) => ({ ...a, hash: `#instrument=piano&${a.hash.slice(1)}` })) : []; if (twelve.length) { assert.equal(twelve.length, 12); switched.shown[page] = [...switched.shown[page], ...twelve]; }
  const now = partition(switched); assert.equal(now[`${FOLDER}/tuning widgets.md`], undefined); assert.doesNotMatch(now[`${FOLDER}/all widgets.md`], /tuning widgets/);
  const of = (text) => /^Taught in .*$/m.exec(text.slice(text.indexOf(`\n${page}`)))[0]; for (const l of ['equal temperament', 'meantone', 'pythagorean tuning', 'well temperament', 'piano', 'pitch']) assert.ok(of(now[`${FOLDER}/instrument widgets.md`]).includes(`[[${l}]]`), l);
  assert.deepEqual(embeds(now[`${FOLDER}/instrument widgets.md`]).map((e) => nameOf(e.page)), embeds(partition(v)[`${FOLDER}/instrument widgets.md`]).map((e) => nameOf(e.page)));
});

test('1314: no page stands twice in the vault\'s showroom, and the counts of the list are the notes\' own', () => {
  assert.equal(new Set(all.map((e) => e.page)).size, all.length); const front = files[`${FOLDER}/all widgets.md`];
  for (const [note, text] of Object.entries(files)) if (!note.endsWith('/all widgets.md')) { const n = text.match(/^## /gm).length; assert.ok(front.includes(`[[${path.basename(note, '.md')}]]`) && front.includes(`(${n} ${n === 1 ? 'widget' : 'widgets'})`), note); }
});

test('a link is written with its path when two notes share the name', () => {
  const p = T('kinds'), v = small([p], { 'x/chords.md': [[p, 200]], 'y/Chords.md': [] });
  assert.match(partition(v)[`${FOLDER}/triad widgets.md`], /Taught in \[\[x\/chords\|chords\]\]\./);
});

test('its own notes are not read as teaching notes', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'partition-')), p = T('kinds');
  try {
    for (const [f, s] of Object.entries({ [p]: '<p>', 'captions.json': JSON.stringify({ [p]: { title: 't', caption: 'c' } }), 'a.md': `\`\`\`html-embed\n${p}#x=1\n200\n\`\`\`\n`, [`${FOLDER}/old.md`]: `\`\`\`html-embed\n${p}\n999\n\`\`\`\n` })) { fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true }); fs.writeFileSync(path.join(dir, f), s); }
    const v = readVault(dir);
    assert.deepEqual(v.shown, { [p]: [{ note: 'a.md', height: 200, hash: '#x=1' }] });
    assert.deepEqual(v.pages, [p]);
  } finally { fs.rmSync(dir, { recursive: true }); }
});

test('a second run keeps what the wizard wrote: the line of each widget, and the words on top', () => {
  const pages = [T('build_a_triad'), T('kinds')], v = small(pages, { 'a.md': pages.map((p) => [p, 200]) }), at = `${FOLDER}/triad widgets.md`, top = `${FOLDER}/all widgets.md`;
  const first = partition(v);
  assert.deepEqual(partition({ ...v, written: first }), first);
  const edited = { [at]: first[at].replace(`## triad_kinds\n\n${PURPOSE}`, '## triad_kinds\n\nHear the four kinds.\nThen compare two.').replace('Back to [[all widgets]].', 'Back to [[all widgets]].\n\nThree notes at once.'), [top]: first[top].replace('No lessons here', 'Nothing to learn here') };
  assert.notEqual(edited[at], first[at]); assert.notEqual(edited[top], first[top]);
  assert.deepEqual(partition({ ...v, written: edited }), edited);
  const more = small([...pages, T('new')], { 'a.md': [...pages, T('new')].map((p) => [p, 220]) }), again = partition({ ...more, written: edited })[at];
  assert.match(again, /Three notes at once\.\n\n## triad_build_a_triad\n\nTODO\(wizard\)\n/);
  assert.match(again, /## triad_kinds\n\nHear the four kinds\.\nThen compare two\.\n\n```html-embed\n\S+\n220\n/);
  assert.match(again, /## triad_new\n\nTODO\(wizard\)\n/);
});

test('the notes in the vault are what the script writes, but for the lines the wizard fills in', { skip: !fs.existsSync(path.join(VAULT, FOLDER)) && 'the bundled vault has no widgets/ yet' }, () => {
  // 1286 (deliberate): the heights are the wizard's lines too: the numbers of a page change in the teaching note first and in its widgets/ note with the next task (the Time board: 1890 there, 1887 here on 2026-12-24), so a height only has to be a number within 30 px of the script's.
  const plain = (s) => embeds(s).map((e) => `${e.page}#${e.hash}`), heights = (s) => embeds(s).map((e) => +e.height);
  for (const [f, text] of Object.entries(files)) { const note = fs.readFileSync(path.join(VAULT, f), 'utf8'), h = heights(text); assert.deepEqual(plain(note), plain(text), f); heights(note).forEach((n, i) => assert.ok(Math.abs(n - h[i]) <= 30, `${f}: ${n} against ${h[i]}`)); }
});
