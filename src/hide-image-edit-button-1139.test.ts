// 2026-12-10-1139 Part C (the driver, R5: the circle of fifths diagram "shows the embed sign"): in Live Preview Obsidian builds an embedded picture (`![[...svg|360]]`, `![[...png]]`) as `div.internal-embed.image-embed` (tabIndex -1) and calls the
// SAME `addEditButton` it calls for HTML blocks: a `div.edit-block-button` with the lucide-code-2 icon, the `</>` the driver asked to remove in 1124 ("footers show the embed </> when hovering. Please remove throughout."). Its app.css shows it whenever
// the picture holds the focus (`body:not(.is-mobile) div.image-embed:focus-within .edit-block-button { opacity: 1 }`): a click on the picture. Read in the installed app's own code (obsidian.asar app.js: the internal-embed widget's initDOM,
// `l instanceof <image> ... this.addEditButton(e, s)`) and app.css. 1124 hid the button on HTML blocks only and named images as kept; this extends the same rule to pictures, in the music edition only (body class), in Live Preview only (Reading
// view draws no such button). The note is not touched; the cursor moving onto the line still opens its source. Obsidian's own focus frame and resize corner are left as they are (a control, not a sign; the FEEDBACK names them).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

import { MUSIC_EDITION_BODY_CLASS } from './edition-body-class-core.ts';

const css = fs.readFileSync(new URL('../styles.css', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const RULE = `body.${MUSIC_EDITION_BODY_CLASS} .markdown-source-view.mod-cm6 .internal-embed.image-embed .edit-block-button`;
const rulesNaming = (re: RegExp) => [...css.matchAll(/([^{}]*)\{([^{}]*)\}/g)].filter((r) => re.test(r[1]));

test('1139 C css: ONE rule hides the `</>` edit button of an embedded picture: the music edition, Live Preview, the picture embed, its button; a plain display: none', () => {
  const rules = rulesNaming(/image-embed[^,{]*edit-block-button/);
  assert.equal(rules.length, 1, `exactly one rule names the button of an image embed: ${rules.map((r) => r[1].trim()).join(' | ')}`);
  assert.equal(rules[0][1].trim(), RULE, 'one selector, no list');
  assert.match(rules[0][2], /^\s*display:\s*none;\s*$/); assert.doesNotMatch(rules[0][2], /visibility|opacity|pointer-events/, 'no half-hiding');
});

test('1139 C css: the rule touches nothing else: no resize corner, no focus frame, no hover, nothing outside the music edition; the 1124 HTML-block rule is still there as it was', () => {
  for (const [, sel] of rulesNaming(/image-resize-corner|image-wrapper::after/)) assert.doesNotMatch(sel, new RegExp(MUSIC_EDITION_BODY_CLASS), 'Obsidian\'s own resize corner and focus frame are not styled');
  for (const [, sel] of rulesNaming(/edit-block-button/)) assert.doesNotMatch(sel, /:hover|:focus/);
  assert.equal(rulesNaming(/cm-html-embed[^,{]*edit-block-button/)[0][1].trim(), `body.${MUSIC_EDITION_BODY_CLASS} .markdown-source-view.mod-cm6 .cm-html-embed .edit-block-button`);
});

const ASAR = process.env.OBSIDIAN_APP_ASAR ?? '/Applications/Obsidian.app/Contents/Resources/obsidian.asar';
test('1139 C fact: the installed Obsidian gives an embedded picture the edit button (the internal-embed widget calls addEditButton for an image), and its app.css shows the button when the picture holds the focus', { skip: fs.existsSync(ASAR) ? false : `no ${ASAR} (set OBSIDIAN_APP_ASAR)` }, () => {
  const buf = fs.readFileSync(ASAR), text = buf.toString('latin1');
  assert.match(text, /else if\(\w+ instanceof \w+\)\{this\.addEditButton\(\w+,\w+\);var \w+=\w+\.containerEl\.find\("img"\)/, 'an image child of an internal embed gets addEditButton');
  assert.match(text, /addEditButton=function\(\w+,\w+\)\{this\.setOwner\(\w+\);var \w+=\w+\.createDiv\("edit-block-button"\);\w+\(\w+,"lucide-code-2"\)/, 'the button is the lucide-code-2 icon');
  assert.match(text, /div\.image-embed:focus-within \.edit-block-button\s*\{[^}]*opacity:\s*1/, 'app.css shows it on a focused picture');
});
