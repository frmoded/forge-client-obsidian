// 2026-12-24-1274 - the widget partition (scripts/dev/make-widget-partition.mjs): every page once, at most six widgets a note, the teaching notes' heights, links that resolve. The bundled vault is what ships, so it is the vault read here.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { AREAS, FOLDER, GROUPS, INDEX, LEFT_OUT, MERGED, MOST_LINES, OWN, PURPOSE, SETTINGS, partition, plan, readVault, sameLine, variants, wayOf } from './dev/make-widget-partition.mjs';

const VAULT = fileURLToPath(new URL('../assets/vaults/music-theory', import.meta.url));
const vault = readVault(VAULT), files = partition(vault), nameOf = (p) => path.basename(p, '.html');
const embeds = (text) => [...text.matchAll(/^(?:> )?```html-embed\n(?:> )?(\S+)\n(?:> )?(\d+)\n(?:(?:> )?caption: (.+)\n)?(?:> )?```$/gm)].map((m) => ({ page: m[1].split('#')[0], hash: m[1].split('#')[1] ?? '', height: +m[2], caption: m[3] }));
/** 2026-12-29-1323 (deliberate): one note per widget. `all` is what the notes SHOW, each page once: the block at the top, and the other pages of a widget of several; a line of the same page further down is a variant, one use of it in the lessons. */
const every = Object.entries(files).flatMap(([note, text]) => embeds(text).map((e) => ({ note, ...e }))), all = every.filter((e, i) => every.findIndex((x) => x.page === e.page) === i);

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
  assert.ok(wanted.length >= 20, `${wanted.length} pages`); assert.deepEqual(gone, []);          // 2026-12-29-1320 (deliberate): the replaced pages are retired, none is left in the vault
 
  assert.deepEqual(all.map((e) => e.page).sort(), wanted.sort());
  for (const name of LEFT_OUT) assert.ok(vault.pages.some((p) => nameOf(p) === name), `${name} is no page of the vault any more: take it out of LEFT_OUT`);
});

test('1323: one widget a note, at most 80 lines, one bare placeholder for the sentence', () => {
  const fresh = partition({ ...vault, written: {} }); assert.equal(MOST_LINES, 80); assert.equal(Object.keys(fresh).length, plan({ ...vault, written: {} }).flatMap((a) => a.entries).length + 1); assert.ok(Object.keys(fresh).length >= 20, `${Object.keys(fresh).length}`);
  for (const [note, text] of Object.entries({ ...files, ...fresh })) {
    assert.ok(text.split('\n').length - 1 <= MOST_LINES + (/&dev$|#dev$/m.test(text) ? 8 : 0) + (note === 'widgets/common/instruments widget.md' ? 20 : 0), `${note}: ${text.split('\n').length - 1} lines`); assert.doesNotMatch(text, /^(> )?\*[^*]/m, `${note} has an italic line`); assert.doesNotMatch(text, /^# /m, `${note} repeats its title`); assert.doesNotMatch(text, /\n\n\n/, note);
  }
  for (const [note, text] of Object.entries(fresh)) if (note !== INDEX) { assert.equal(text.split('\n').filter((l) => l === PURPOSE).length, 1, note); assert.match(note, / widget\.md$/); assert.equal(text.split(/^## /m)[0].match(/^```html-embed$/gm).length, 1, `${note}: the widget at the top`); }
});

test('each height is the teaching note\'s', () => {
  let taught = 0;
  for (const e of all) {
    const at = vault.shown[e.page]?.filter((a) => sameLine({ ...a, page: e.page }, e));          // 1280: a page that takes a # line: the notes with this very line
    if (!at?.length) continue;          // 1314: the height a person wrote there, or OWN's
    taught++; for (const a of at) assert.equal(e.height, a.height, `${e.page}: ${a.note}`);
  }
  assert.ok(taught >= 14, `${taught}`);          // 2026-12-31-1356 (deliberate): five progression pages are one; 2026-12-31-1348 (deliberate): 19 now; 2026-12-31-1347 (deliberate): 25 until the three ear pages became settings          // 2026-12-29-1320 (deliberate): 30 until the replaced pages were retired
});

test('each page has its caption: its own from captions.json, or the one written in the block', () => {
  // 1314: a page the wizard has pruned to may still wait for its caption: the two scale-building pages (the wizard's report 473)
  for (const e of all) if (!/scale_build_(one|chosen)$/.test(nameOf(e.page))) assert.ok(vault.captions[e.page] || vault.captions[`${e.page}#${e.hash}`] || e.caption, e.page);          // 1356: a page whose every use has its own caption: the key holds the setting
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
  assert.equal(text.split(/^No note teaches this one yet\.$/m).length - 1, lonely);          // 1330 (deliberate): the line under the widget; the box of its one use says it again, behind `> `
});

test('variants are one widget with a pick: the first at the top, the others folded', () => {
  const pages = [T('from_a_scale'), T('from_a_scale_by_degree'), T('kinds')], v = small(pages, { 'a.md': pages.map((p) => [p, 200]) });
  const now = partition(v), text = now[`${FOLDER}/mt only/a triad from a scale widget.md`]; assert.deepEqual(Object.keys(now), [`${FOLDER}/mt only/a triad from a scale widget.md`, `${FOLDER}/mt only/triad kinds widget.md`, INDEX]);
  assert.deepEqual(text.match(/^(## .*|> \[!example\][+-])/gm), ['## Settings', '## Variants', '> [!example]-']);          // 1330 (deliberate): every note has both sections
  assert.deepEqual(embeds(text).map((e) => e.page), pages.slice(0, 2));
});

test('a page of no known area goes to the last area, so a new page is never lost', () => {
  const v = small(['new_folder/new_page.html'], { 'a.md': [['new_folder/new_page.html', 300]] });
  assert.deepEqual(Object.keys(partition(v)), [`${FOLDER}/mt only/new page widget.md`, INDEX]); assert.match(partition(v)[INDEX], /## MT only widgets\n\n### Others\n\n- \[\[new page widget\]\]\n$/);
  assert.equal(AREAS.at(-1)[0], 'other widgets');
});

test('it refuses what it would have to guess', () => {
  const p = T('kinds');
  assert.throws(() => plan(small([p])), /no note gives it a height/);
  assert.throws(() => plan(small([p], { 'a.md': [[p, 200]], 'b.md': [[p, 210]] })), /different heights: a\.md 200, b\.md 210/);
  assert.throws(() => plan(small([p], { 'a.md': [[p, 200]] }, {})), /no title/);
  assert.throws(() => plan(small([p, p.replace('triads/', 'chord/')], { 'a.md': [[p, 200], [p.replace('triads/', 'chord/'), 200]] })), /two widgets are called "triad kinds widget"/);
  const page = 'triads/resources/html/triad_page.html', odd = small([page], { 'a.md': [[page, 200]] }); odd.shown[page] = [{ note: 'a.md', height: 200, hash: '#key=G' }]; assert.throws(() => partition(odd), /a use with no title/);
});

test('a page that takes a # line has a height per line: the note with the same line gives it, the others only teach (2026-12-24-1280)', () => {
  const p = 'chord/resources/html/chord_explorer.html', { hash, height } = OWN.chord_explorer, v = (...list) => ({ pages: [p], captions: {}, notes: [], shown: { [p]: list } }), pick = (x) => plan(x)[0].entries[0].picks[0];
  assert.deepEqual([pick(v({ note: 'a.md', height: 352, hash: '#chord=major&key=C' }, { note: 'b.md', height: 260, hash: '#chord=minor&key=C' }, { note: 'b.md', height: 287, hash: '#free&key=C' }))].map((x) => [x.height, x.hash, x.taught]), [[height, hash, ['a.md', 'b.md']]]);
  assert.equal(pick(v({ note: 'a.md', height: 352, hash: '#chord=major&key=C' }, { note: 'b.md', height: 380, hash })).height, 380); assert.throws(() => pick(v({ note: 'a.md', height: 371, hash }, { note: 'b.md', height: 380, hash })), /different heights/);
});

test('1314: each page once at the top: the first lesson\'s line without `locked`, and every lesson that shows the page in any line; a line a person put there stays, and so does the order', () => {
  const p = 'music_instruments/resources/html/instruments.html', at = `${FOLDER}/common/instruments widget.md`, L = (x) => `#instrument=piano&tuning=${x}&locked`, captions = { [p]: { title: 'Instruments', line: 'l' }, [`${p}#tuning=equal`]: { title: 'Equal', line: 'e' }, [`${p}#tuning=well`]: { title: 'Well', line: 'w' } };
  const v = { pages: [p], captions, notes: ['tuning/a.md', 'tuning/b.md'], shown: { [p]: [{ note: 'tuning/a.md', height: 392, hash: L('equal') }, { note: 'tuning/b.md', height: 400, hash: L('well'), caption: 'its own words' }] } };
  const fresh = partition(v)[at]; assert.deepEqual(embeds(fresh).map((e) => [e.hash, e.height, e.caption]), [['instrument=piano&tuning=equal', 392, undefined], [L('equal').slice(1), 392, undefined], [L('well').slice(1), 400, 'its own words'], ['instrument=piano&tuning=equal&dev', 420, undefined]]);          // 1346 (deliberate): the last box is the one with the Settings panel
  assert.match(fresh, /^Taught in \[\[a\]\], \[\[b\]\]\.$/m); assert.deepEqual(fresh.match(/^> (\[!example\]- .*|Used in .*)$/gm), ['> [!example]- Equal', '> Used in [[a]].', '> [!example]- Well', '> Used in [[b]].', '> [!example]- With its Settings panel']);
  const edited = fresh.replace('#instrument=piano&tuning=equal\n392', '#instrument=piano&tuning=well\n380').replace('[[a]], [[b]]', '[[b]], [[a]]'), again = partition({ ...v, written: { [at]: edited } })[at]; assert.equal(again, edited.replace('\n380\n', '\n400\n').replace('tuning=equal&dev\n> 420', 'tuning=well&dev\n> 428'), 'the chosen line and the order stay, the height is the lesson\'s');
});
test('1323: the lessons\' lines with other values of the same settings are one variant, which names them all; `ways` and `shapes` part them', () => {
  const p = 'scales/resources/html/score_show.html', way = (h) => wayOf(p, h); assert.deepEqual(['#locked&notes=C4,D4&play', '#locked&notes=C4%2BDb4:1/1', '#locked&notes=C4:1/8', '#time=4/2&notes=C4&locked', '#locked&key=C&scale=major'].map(way), ['notes', 'notes:together', 'notes:one', 'notes:one&time=4/2', 'key&scale']);
  const at = (note, hash) => ({ note, height: 100, hash }), v = { ...vault, notes: ['a.md', 'b.md', 'c.md'], shown: { [p]: [at('a.md', '#locked&notes=C4,D4'), at('b.md', '#locked&notes=C4,D4'), at('c.md', '#locked&notes=G4,A4'), at('c.md', '#locked&key=C&scale=major')] } };
  assert.deepEqual(variants(v, p, '#locked&key=C&scale=major').map((x) => [x.title, x.hash, x.notes, x.more]), [['Notes in a row', '#locked&notes=C4,D4', ['a.md', 'b.md'], ['c.md']]]);
});
test('1323: every line of a lesson stands in its widget\'s note: as the widget at the top, as a variant, or by name in the variant of its way', () => {
  let n = 0; for (const [page, at] of Object.entries(vault.shown)) { const note = all.find((e) => e.page === page), text = files[note.note], mine = every.filter((e) => e.page === page); for (const a of at) { n++; assert.ok(text.includes(`[[${path.basename(a.note, '.md')}`), `${note.note}: ${a.note}`); assert.ok(mine.some((e) => sameLine({ page, hash: `#${e.hash}` }, { page, hash: a.hash }) || wayOf(page, `#${e.hash}`) === wayOf(page, a.hash)), `${a.note}: ${page}${a.hash ?? ''}`); } }
  assert.ok(n >= 85, `${n} lines`);
});
test('1323: a note has the settings table exactly when its page is in widget-settings.json, a row for each setting, and no sound of `look`', () => {
  // 1340 (deliberate): the rows are the note's own now, so a setting may have several and they stand in the note's order
  let n = 0; for (const e of all) { const at = SETTINGS.pages[e.page], rows = files[e.note].match(/^\| `.*$/gm) ?? []; const names = new Set(rows.map((r) => /^\| `([^`]+)`/.exec(r)[1])); if (!at) assert.equal(rows.length, 0, e.note); for (const x of at?.settings ?? []) assert.ok(names.has(x.name), `${e.note}: ${x.name}`); assert.equal(files[e.note].includes('This widget has no settings: it always opens the same way.'), !at, e.note); assert.doesNotMatch(files[e.note], /`look`/); for (const r of rows) assert.equal(r.split(/(?<!\\)\|/).length, 6, r); if (at) n++; }
  assert.equal(n, Object.keys(SETTINGS.pages).length);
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
  const of = (text) => /^Taught in .*$/m.exec(text.slice(text.indexOf(`\n${page}`)))[0]; for (const l of ['equal temperament', 'meantone', 'pythagorean tuning', 'well temperament', 'piano', 'pitch']) assert.ok(of(now[`${FOLDER}/common/instruments widget.md`]).includes(`[[${l}]]`), l);
});

test('1323: the index names each note once, under its folder (1349, deliberate) and its area', () => {
  assert.equal(new Set(all.map((e) => e.page)).size, all.length); const front = files[INDEX], links = [...front.matchAll(/^- \[\[(.+)\]\]$/gm)].map((m) => m[1]); assert.deepEqual([...links].sort(), Object.keys(files).filter((f) => f !== INDEX).map((f) => path.basename(f, '.md')).sort());
  assert.deepEqual(front.match(/^## .*$/gm), [...GROUPS.map(([, says]) => `## ${says}`), '## Count log']); const areas = plan(vault).map((a) => `### ${a.says}`), parts = front.split(/^## /m).slice(1, 3).map((p) => p.match(/^### .*$/gm)); assert.deepEqual(parts.map((p) => areas.filter((a) => p.includes(a))), parts, 'in reading order'); assert.deepEqual(areas.filter((a) => !parts.flat().includes(a)), []);
});

test('a link is written with its path when two notes share the name', () => {
  const p = T('kinds'), v = small([p], { 'x/chords.md': [[p, 200]], 'y/Chords.md': [] });
  assert.match(partition(v)[`${FOLDER}/mt only/triad kinds widget.md`], /Taught in \[\[x\/chords\|chords\]\]\./);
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

test('a second run keeps what a person wrote: the sentence of each widget, the words of the index and its order', () => {
  const pages = [T('build_a_triad'), T('kinds')], v = small(pages, { 'a.md': pages.map((p) => [p, 200]) }), at = `${FOLDER}/mt only/triad kinds widget.md`, first = partition(v); assert.deepEqual(partition({ ...v, written: first }), first);
  const a = '- [[triad build a triad widget]]', b = '- [[triad kinds widget]]', edited = { ...first, [at]: first[at].replace(PURPOSE, 'Hear the four kinds.\nThen compare two.'), [INDEX]: first[INDEX].replace('No lessons here', 'Nothing to learn here').replace(`${a}\n${b}`, `${b}\n${a}`) };
  assert.notEqual(edited[at], first[at]); assert.ok(edited[INDEX].includes(`${b}\n${a}`)); assert.deepEqual(partition({ ...v, written: edited }), edited);
  const more = small([...pages, T('new')], { 'a.md': [...pages, T('new')].map((p) => [p, 220]) }), again = partition({ ...more, written: edited }); assert.match(again[at], /Hear the four kinds\.\nThen compare two\.\n\n```html-embed\n\S+\n220\n/); assert.match(again[`${FOLDER}/mt only/triad new widget.md`], /TODO\(wizard\)/); assert.ok(again[INDEX].includes(`${b}\n${a}\n- [[triad new widget]]`));
});

test('the notes in the vault are what the script writes, but for the lines the wizard fills in', { skip: !fs.existsSync(path.join(VAULT, FOLDER)) && 'the bundled vault has no widgets/ yet' }, () => {
  // 1286 (deliberate): the heights are the wizard's lines too: the numbers of a page change in the teaching note first and in its widgets/ note with the next task (the Time board: 1890 there, 1887 here on 2026-12-24), so a height only has to be a number within 30 px of the script's.
  const plain = (s) => embeds(s).map((e) => `${e.page}#${e.hash}`), heights = (s) => embeds(s).map((e) => +e.height);
  assert.deepEqual(vault.written && Object.keys(vault.written).sort(), Object.keys(files).sort(), 'no note of the old groups is left');
  for (const [f, text] of Object.entries(files)) { const note = fs.readFileSync(path.join(VAULT, f), 'utf8'), h = heights(text); assert.deepEqual(plain(note), plain(text), f); heights(note).forEach((n, i) => assert.ok(Math.abs(n - h[i]) <= 30, `${f}: ${n} against ${h[i]}`)); }
});

test('1330: every note has a Settings and a Variants section; a page with one use shows itself there under the title a person gave it, and the log of the count stays', () => {
  for (const [f, text] of Object.entries(files)) if (f !== INDEX) { assert.equal(text.split('\n## Settings\n').length, 2, f); assert.match(text.split('\n## Variants\n')[1], /^\n> \[!example\]- /, f); }
  const v = small([T('kinds')], { 'a.md': [[T('kinds'), 200]] }), at = `${FOLDER}/mt only/triad kinds widget.md`, first = partition(v); assert.match(first[at], /has no settings[^]*## Variants\n\n> \[!example\]- triad_kinds\n> ```html-embed\n> \S+\n> 200\n> ```\n> Used in \[\[a\]\]\.\n$/);
  const edited = { ...first, [at]: first[at].replace('- triad_kinds', '- The four kinds'), [INDEX]: `${first[INDEX]}\n## Count log\n\n| 1 |\n` }; assert.deepEqual(partition({ ...v, written: edited }), edited);
});

test('2026-12-29-1324: an argument the script does not know (`--help`) writes nothing, also not into its default vault; the ones it knows still work', () => {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'partition-1324-')), root = path.join(home, 'projects/music-theory'), script = fileURLToPath(new URL('./dev/make-widget-partition.mjs', import.meta.url)), run = (...args) => spawnSync(process.execPath, [script, ...args], { encoding: 'utf8', env: { ...process.env, HOME: home } });
  try {
    fs.mkdirSync(root, { recursive: true }); fs.writeFileSync(path.join(root, 'captions.json'), '{}');
    for (const args of [['--help'], ['--vualt', root], [root], ['--check', '--dry-run'], ['--vault']]) { const r = run(...args); assert.equal(r.status, 2, args.join(' ')); assert.match(r.stderr, /^usage: /); assert.ok(!fs.existsSync(path.join(root, FOLDER)), args.join(' ')); }
    assert.equal(run('--check').status, 1); assert.ok(!fs.existsSync(path.join(root, FOLDER)), '--check only looks'); assert.equal(run('--vault', root).status, 0); assert.ok(fs.existsSync(path.join(root, FOLDER)), 'CONTROL: a real run writes');
  } finally { fs.rmSync(home, { recursive: true, force: true }); }
});

test('2026-12-30-1337: every exercise of the wheel is a use of its own, and the uses stay in the order a person gave them; a new one comes last', () => {
  const C = 'circle_of_fifths/resources/html/circle_of_fifths.html', line = (x) => ({ note: `${x}.md`, height: 472, hash: `#exercise=${x}` }), v = { ...small([C]), captions: vault.captions, shown: { [C]: ['middle_ring', 'inner_ring'].map(line) }, notes: ['middle_ring.md', 'inner_ring.md', 'outer_ring.md'] };
  const [at, first] = Object.entries(partition(v)).find(([f]) => f !== INDEX), order = (text) => [...text.matchAll(/^> \S+#exercise=(\w+)$/gm)].map((m) => m[1]);
  const top = /^\S+#exercise=(\w+)$/m.exec(first)?.[1]; assert.deepEqual([top, ...order(first)].sort(), ['inner_ring', 'middle_ring']);
  const wheel = Object.keys(files).find((f) => /circle of fifths widget\.md$/.test(f)), now = files[wheel], boxes = now.split(/^(?=> \[!example\]- )/m), swapped = [boxes[0], ...boxes.slice(1).reverse()].join('').replace(/\n*$/, '\n').replace(/([^\n])\n> \[!example\]/g, '$1\n\n> [!example]');
  assert.deepEqual(order(now), ['sharps_flats', 'inner_ring', 'middle_ring', 'outer_ring']); assert.deepEqual(order(partition({ ...vault, written: { ...vault.written, [wheel]: swapped } })[wheel]), ['outer_ring', 'middle_ring', 'inner_ring', 'sharps_flats']);
  assert.ok(at);
});

test('2026-12-30-1338: the title a person gave a box stays, whatever captions.json says; a box that is new takes its title from there', () => {
  const wheel = Object.keys(files).find((f) => /circle of fifths widget\.md$/.test(f)), titles = (text) => Object.fromEntries([...text.matchAll(/^> \[!example\]- (.+)\n> ```html-embed\n> \S+?(#\S*)?$/gm)].map((m) => [m[2] ?? '', m[1]]));
  const fresh = partition({ ...vault, written: {} })[wheel], hand = { '#exercise=sharps_flats': 'Count the sharps and flats', '#exercise=inner_ring': 'Build the inner ring', '#exercise=middle_ring': 'Build the middle ring', '#exercise=outer_ring': 'Build the outer ring' };
  let edited = fresh; for (const [hash, title] of Object.entries(hand)) edited = edited.replace(`- ${titles(fresh)[hash]}\n`, `- ${title}\n`);
  assert.notEqual(edited, fresh, 'CONTROL: the titles by hand are other ones'); const again = partition({ ...vault, written: { [wheel]: edited } })[wheel];
  assert.deepEqual(titles(again), { ...titles(fresh), ...hand }); assert.equal(partition({ ...vault, written: { [wheel]: again } })[wheel], again, 'a second run changes nothing');
  const gone = edited.replace(/> \[!example\]- Build the outer ring\n(?:> .*\n)*/, ''); assert.equal(titles(partition({ ...vault, written: { [wheel]: gone } })[wheel])['#exercise=outer_ring'], titles(fresh)['#exercise=outer_ring'], 'a box that is not there yet');
  // a widget of several pages: the boxes of its other pages too
  const set = ['equal', 'well'].map((n) => `music_instruments/resources/html/piano_keyboard_${n}_1356.html`);
  // 2026-12-31-1356: no widget of the vault has several pages any more (the progression wheel was the last): two made-up ones of one family
  const own = { ...vault, pages: [...vault.pages, ...set], shown: { ...vault.shown, ...Object.fromEntries(set.map((p) => [p, [{ note: vault.notes[0], height: 300 }]])) } };
  const several = Object.entries(partition(own)).find(([f, t]) => f !== INDEX && new Set([...t.matchAll(/^(?:> )?(\S+\.html)/gm)].map((m) => m[1])).size > 1);
  assert.ok(several, 'CONTROL: a note with several pages'); const [note, text] = several, one = /^> \[!example\]- (.+)$/m.exec(text)[1], named = text.replace(`- ${one}\n`, '- A name by hand\n');
  assert.match(partition({ ...own, written: { ...vault.written, [note]: named } })[note], /^> \[!example\]- A name by hand$/m);
});

test('2026-12-31-1340: a settings row the note has stays as it is, in its place; the data only adds what the note does not have, and a row only the note has is named', () => {
  const wheel = Object.keys(files).find((f) => /circle of fifths widget\.md$/.test(f)), rows = (text) => text.split('\n## Settings\n')[1].split('\n## ')[0].split('\n').filter((l) => l.startsWith('|')).slice(2), first = (text) => rows(text).map((r) => r.split('|').slice(1, 3).map((c) => c.trim()).join(' '));
  const fresh = partition({ ...vault, written: {} })[wheel], put = (list) => fresh.replace(rows(fresh).join('\n'), list.join('\n')), run = (text) => { const own = []; return { text: partition({ ...vault, written: { [wheel]: text } }, (l) => own.push(l))[wheel], own }; };
  const menu = '| `menu` | on | off | a list by hand |', hand = ['sharps_flats', 'inner_ring', 'middle_ring', 'outer_ring'].map((x) => `| \`exercise\` | \`${x}\` | no exercise | by hand: ${x} |`), ring = rows(fresh).find((r) => r.startsWith('| `ring`')), locked = rows(fresh).find((r) => r.startsWith('| `locked`')), dev = rows(fresh).find((r) => r.startsWith('| `dev`'));
  assert.equal(rows(fresh).length, 5, 'CONTROL: the data has one row for the four exercises'); assert.ok(ring && locked && dev);
  const edited = put([menu, ring, locked, dev, ...hand]); assert.deepEqual(run(edited), { text: edited, own: [] }, 'the rows of the wizard: nothing replaced, nothing added, the order stays');
  assert.deepEqual(rows(run(put([menu, ring, locked, dev, ...hand.slice(0, 3)])).text).slice(4, 8).map((r) => r.split('|')[2].trim()), ['`sharps_flats`', '`inner_ring`', '`middle_ring`', '`outer_ring`'], 'only the value that is missing is added, after the last row of its setting');
  assert.deepEqual(first(run(put([locked, menu])).text), ['`locked` on', '`menu` on', '`ring` `diminished`', '`exercise` `sharps_flats`, `inner_ring`, `middle_ring` or `outer_ring`', '`dev` on'], 'settings the note does not have come at the end');
  const mine = '| `colour` | a \\| b | grey | by hand |', kept = run(put([mine, menu, ring, locked, dev, ...hand])); assert.equal(rows(kept.text)[0], mine); assert.equal(kept.own.length, 1); assert.ok(kept.own[0].includes(mine)); assert.equal(run(kept.text).text, kept.text, 'a second run changes nothing');
});

test('2026-12-31-1340: a run over the bundled vault changes no settings table', () => {
  const part = (s) => s.split('\n## Settings\n')[1]?.split('\n## ')[0], notes = Object.keys(vault.written).filter((f) => f !== INDEX); assert.ok(notes.length >= 20, `${notes.length} notes`);
  for (const f of notes) assert.equal(part(files[f]), part(vault.written[f]), f);
});
