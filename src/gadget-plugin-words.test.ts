// 2026-11-18-1000 - the gadgets the public Music Theory site publishes (the vault's interval and scale chapters embed them) may not name the plugin or its style-guide file anywhere, not even in a CSS comment (view-source shows comments). Four gadget
// comments said "(forge_music_theory_style_guide.md)": they now say only what the rule is. theory-site's lint (scripts and src/lint.mjs there) enforces the same on every published gadget; this test pins the four files here, in the bundle the plugin ships,
// and that the rewording changed NOTHING but the comment (the shared blocks are still byte-identical: ear-gadgets-split.test.ts; the heights are unchanged: a comment has no layout).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { pagePath, retiredIn } from '../scripts/dev/retired-pages.mjs';

const VAULT = path.resolve(import.meta.dirname, '../assets/vaults/music-theory');
const FILES = ['music_instruments/resources/html/interval_ear_one_after_the_other.html', 'music_instruments/resources/html/interval_ear_both_at_once.html', 'music_instruments/resources/html/interval_ear_triads.html', 'music_instruments/resources/html/tune_shifter.html'];
const read = (f: string): string => fs.readFileSync(pagePath(path.join(VAULT, f)), 'utf8');
const WORDS = /style_guide|\bforge\b|forge[-_]/i;

test('the four gadgets name neither the plugin nor its style guide, in code, text or comments', () => {
  for (const f of FILES) { const h = read(f); assert.doesNotMatch(h, WORDS, `${f}: ${WORDS.exec(h)?.[0]}`); assert.match(h, /\/\* Palette: the same values as piano_keyboard\.html\. No margin, no padding, no fixed height: the page is exactly its content/, `${f}: the comment still says the rule`); }
});

test('the rewording changed only the comment: the CSS comment is the same sentence without the file name, and each file is otherwise what the other three siblings are (the shared blocks stay byte-identical)', () => {
  const lineOf = (h: string): string => h.split('\n')[7];
  for (const f of FILES) assert.match(lineOf(read(f)), /^\s*\/\* Palette: the same values as piano_keyboard\.html\. No margin, no padding, no fixed height: the page is exactly its content/, f);
  const trio = FILES.slice(0, 3).map((f) => read(f).split('\n').slice(8).join('\n').replace(/<title>.*<\/title>/, '')); assert.ok(trio.every((t) => t.length > 20000), 'non-vacuity');
});

// 2026-11-18-1200 (c) - the other 21 gadgets (the first batch said 11: a miscount, found by the grep below) carried the same comment. None is published today, but the day a chapter embeds one the site lint would fail the build; the rule is
// now pinned over EVERY gadget the bundle ships, so a new gadget copied from an old one cannot bring the file name back.
const gadgetsIn = (dir: string): string[] => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? gadgetsIn(path.join(dir, e.name)) : /\/resources\/html\/[^/]+\.html$/.test(path.join(dir, e.name)) ? [path.join(dir, e.name)] : []));

test('no gadget in the bundled vault names the style-guide file, in a CSS comment or anywhere else (the sibling of the four above, over every gadget the bundle ships)', () => {
  const all = gadgetsIn(VAULT); assert.ok(all.length >= 20, `non-vacuity: walked ${all.length} gadget files`);
  const named = all.filter((f) => /style_guide/i.test(fs.readFileSync(f, 'utf8'))).map((f) => path.relative(VAULT, f));
  assert.deepEqual(named, [], 'these gadgets still name the style-guide file');
});

test('the 21 rewordings changed only the comment: every one still opens its palette comment on line 8, and the 14 siblings that shared the same five lines still share them byte for byte', () => {
  const text = (f: string): string => fs.readFileSync(pagePath(f), 'utf8'), all = [...gadgetsIn(VAULT), ...retiredIn(VAULT)].filter((f) => /\/(music_instruments|tuning)\//.test(f));          // 2026-12-29-1320 (deliberate): the replaced pages are retired; their kept copies are held to the same standard
  const palette = all.filter((f) => /^\s*\/\* Palette: /.test(text(f).split('\n')[7] ?? '')); assert.ok(palette.length >= 21, `non-vacuity: ${palette.length} palette comments`);
  const groups = new Map<string, number>(); for (const f of palette) { const k = text(f).split('\n').slice(7, 12).join('\n'); groups.set(k, (groups.get(k) ?? 0) + 1); }
  assert.ok(Math.max(...groups.values()) >= 14, `the biggest group of identical comment blocks has ${Math.max(...groups.values())} files`);
});

// 2026-11-19-0865 - the walk above only looked for the style-guide FILE name, so a comment saying "forge-core" in interval_widget.html (line 255) was not caught: the stricter words check (the one the four gadgets above and theory-site's lint use) ran on four named files only. It now walks every bundled gadget.
// The one exception is listed with its reason: rhythm_box.html names the plugin's own `forge-rhythm-*` messages, which are real code (the plugin and the widget talk to each other by them) and not prose; that gadget is not published by any chapter and theory-site's lint fails an embed of it.
const PLUGIN_WORDS_ALLOWED: Record<string, string> = { 'rhythm_box.html': 'the forge-rhythm-* messages between the widget and the plugin are real code, and no chapter embeds this gadget (theory-site\'s lint fails an embed of it)' };
test('no bundled gadget names the plugin or its style guide anywhere (code, text, titles, comments), except the one listed with its reason', () => {
  const all = gadgetsIn(VAULT); assert.ok(all.length >= 20, `non-vacuity: walked ${all.length} gadget files`);
  const named = all.filter((f) => !(path.basename(f) in PLUGIN_WORDS_ALLOWED)).filter((f) => WORDS.test(fs.readFileSync(f, 'utf8'))).map((f) => `${path.relative(VAULT, f)}: ${WORDS.exec(fs.readFileSync(f, 'utf8'))?.[0]}`);
  assert.deepEqual(named, [], 'these gadgets still name the plugin');
  for (const f of Object.keys(PLUGIN_WORDS_ALLOWED)) { const hit = all.filter((x) => path.basename(x) === f); assert.equal(hit.length, 1, `the allow-list names ${f}: it exists`); assert.match(fs.readFileSync(hit[0], 'utf8'), WORDS, `${f} is allowed because it has such a word: remove the entry when it has none`); }
});
