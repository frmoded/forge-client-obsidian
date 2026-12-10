// 2026-12-07-1124 (the driver, R2: "footers show the embed </> when hovering. Please remove throughout."): Obsidian 1.15.1 draws a `</>` button (`div.clickable-icon.edit-block-button`, icon lucide-code-2) INSIDE every block-level HTML widget (`div.cm-html-embed.cm-embed-block`):
// read in the installed app's own code (`addEditButton(t, r)` in the HTML embed widget's initDOM) and its app.css (opacity 0, 1 on `.cm-embed-block:not(.cm-table-widget, .cm-lang-base):hover`). The same class is the "edit this block" button of callouts, math, internal embeds, images and CODE BLOCK
// widgets (Forge's `forge-scale` and `html-embed` blocks), which are NOT html embeds and keep theirs. So ONE scoped rule hides the button of `.cm-html-embed` only, and only where the music edition runs: the music edition puts the class `forge-music-edition` on `body` (lean never does, so the
// rule can never match there). The note is not touched: a click on the block (or the cursor moving into it) still opens its source.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

import { MUSIC_EDITION_BODY_CLASS, applyMusicEditionClass } from './edition-body-class-core.ts';
import { musicEdition as lean } from './music-edition.lean.ts';

const css = fs.readFileSync(new URL('../styles.css', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');          // the rules, without the comments that explain them

function fakeBody() { const set = new Set<string>(); return { set, body: { classList: { add: (c: string) => { set.add(c); }, remove: (c: string) => { set.delete(c); } } } }; }

test('1124 css: ONE rule hides `.edit-block-button`, and its selector is scoped to the music edition AND to `.cm-html-embed`', () => {
  const rules = [...css.matchAll(/([^{}]*edit-block-button[^{}]*)\{([^{}]*)\}/g)].filter((r) => /cm-html-embed/.test(r[1]));          // the rules about the HTML widget (the three code-block languages have their own, older rule: next test)
  assert.equal(rules.length, 1, `exactly one rule names the button of .cm-html-embed: ${rules.map((r) => r[1].trim()).join(' | ')}`);
  const [, selector, body] = rules[0];
  assert.match(selector.trim(), new RegExp(`^body\\.${MUSIC_EDITION_BODY_CLASS} \\.markdown-source-view\\.mod-cm6 \\.cm-html-embed(?: >)? \\.edit-block-button$`), 'music edition body class, Live Preview, the html embed, its button');
  assert.match(body, /display:\s*none/);
  assert.doesNotMatch(selector, /cm-preview-code-block|cm-lang|cm-callout|internal-embed|image-embed|math|cm-table-widget|,/, 'not the code blocks, callouts, embeds, images, math or tables, and no selector list');
});
test('1124 css: the older rule that hides the button of Forge\'s own code blocks (forge-rhythm, html-embed, forge-scale: 1157, 1185) is still there, unchanged, and names no .cm-html-embed', () => {
  const old = [...css.matchAll(/([^{}]*edit-block-button[^{}]*)\{([^{}]*)\}/g)].filter((r) => !/cm-html-embed|image-embed/.test(r[1]));          // 2026-12-10-1139 (deliberate): the pictures' rule (image-embed) is pinned in src/hide-image-edit-button-1139.test.ts
  assert.equal(old.length, 1); const sels = old[0][1].split(',').map((x) => x.trim()).filter((x) => x.endsWith('.edit-block-button'));
  assert.deepEqual(sels, ['forge-rhythm', 'html-embed', 'forge-scale'].flatMap((l) => [`.cm-preview-code-block.cm-lang-${l} .edit-block-button`, `.block-language-${l} .edit-block-button`])); assert.match(old[0][2], /display:\s*none/);
});
test('1124 css: nothing else in the stylesheet changed meaning: the class is the one constant the code sets', () => {
  assert.equal(MUSIC_EDITION_BODY_CLASS, 'forge-music-edition'); // 2026-12-09-1132 (deliberate): the 1132 block at the end of the stylesheet puts its centring and caption rules under the same class, so the count is taken BEFORE that block (1124's own meaning: one rule of the 1124 era); the 1132 block is pinned in src/figure-glue-1132.test.ts
  const before1132 = css.slice(0, css.indexOf('.forge-fig-caption {')); assert.ok(before1132.length > 1000, 'the 1132 block marker exists'); assert.equal((before1132.match(new RegExp(MUSIC_EDITION_BODY_CLASS, 'g')) ?? []).length, 1, 'only the one rule uses it');
});
test('1124 core: the class goes on body when the plugin loads, and comes off when it unloads; a second window gets it too; no body and no throw', () => {
  const a = fakeBody(), regs: Array<() => void> = [];
  applyMusicEditionClass({ body: a.body }, { register: (cb) => { regs.push(cb); } });
  assert.deepEqual([...a.set], [MUSIC_EDITION_BODY_CLASS]); assert.equal(regs.length, 1);
  const pop = fakeBody(); applyMusicEditionClass({ body: pop.body }, { register: (cb) => { regs.push(cb); } }); assert.deepEqual([...pop.set], [MUSIC_EDITION_BODY_CLASS]);
  for (const cb of regs) cb(); assert.equal(a.set.size, 0); assert.equal(pop.set.size, 0);
  assert.doesNotThrow(() => applyMusicEditionClass({ body: null }, { register: () => {} })); assert.doesNotThrow(() => applyMusicEditionClass(undefined, { register: () => {} }));
});
test('1124 lean: the lean edition sets no class (the rule can never match there)', () => {
  assert.equal(typeof lean.markMusicEdition, 'function'); const b = fakeBody();
  const real = globalThis as { document?: unknown }; const saved = real.document; real.document = { body: b.body };
  try { lean.markMusicEdition({ register: () => {}, registerEvent: () => {}, app: { workspace: { on: () => ({}) } } } as never); } finally { real.document = saved; }
  assert.equal(b.set.size, 0);
});
test('1124 wiring (a mechanism pin, said so): the music edition calls the core, and main.ts calls the seam once at load', () => {
  const full = fs.readFileSync(new URL('./music-edition.full.ts', import.meta.url), 'utf8'), main = fs.readFileSync(new URL('./main.ts', import.meta.url), 'utf8');
  assert.match(full, /markMusicEdition\(plugin\)\s*\{[\s\S]{0,400}applyMusicEditionClass\(/); assert.equal((main.match(/musicEdition\.markMusicEdition\(this\)/g) ?? []).length, 1);
});
