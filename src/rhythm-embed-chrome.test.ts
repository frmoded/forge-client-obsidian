// Drain 2026-10-18-1800 §3 — hide Obsidian's "</>" (Edit this block) button on `forge-rhythm` blocks, and only there.
// 2026-11-03-1157: and on `html-embed` blocks (the gadgets: piano, guitar, monochord, the triad keyboard), and only on those two languages.
// 2026-11-05-1185: and on `forge-scale` blocks (the Scale Explorer: piano, staff, guitar, interval row), the third language; every other code block keeps its button.
// 2026-12-07-1124 (driver: "footers show the embed </> when hovering. Please remove throughout."): ONE more rule, the only one outside the three languages: the HTML BLOCKS (div.cm-html-embed, the note footers; they are not code blocks) lose the button too, but ONLY under the music edition's body class.
// The pin below stays as strict as before: it admits exactly that one selector (HTML_BLOCK_RULE) and its controls reject every broader spelling; every other embed (callout, math, internal embed, image, a plugin's code block) keeps its button.
//
// The class names are verified against the INSTALLED Obsidian (scripts/verify-obsidian-embed-classes.mjs reads the newest obsidian-<version>.asar),
// not memory. The finding worth knowing: the button belongs to Live Preview editor widgets (`addEditButton`); Reading view has none.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';

import { findObsidianBundle, inspectBundle } from '../scripts/verify-obsidian-embed-classes.mjs';
import { RHYTHM_EMBED_LANGUAGE } from './rhythm-embed-core.ts';
import { HTML_EMBED_LANGUAGE } from './html-embed-view-core.ts';
import { SCALE_EXPLORER_LANGUAGE } from './scale-explorer-core.ts';

const CSS = fs.readFileSync(path.resolve(import.meta.dirname, '..', 'styles.css'), 'utf8');
const rules = [...CSS.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({ selectors: m[1].split(',').map((x) => x.trim()), body: m[2] }));
const touching = (re: RegExp) => rules.filter((r) => r.selectors.some((s) => re.test(s)));
/** The block languages whose "</>" button is hidden: the three the plugin renders itself (an iframe widget each, and the Scale Explorer's own DOM). Any other language's block keeps its button. */
const LANGUAGES = [RHYTHM_EMBED_LANGUAGE, HTML_EMBED_LANGUAGE, SCALE_EXPLORER_LANGUAGE];
/** 1124: the one rule outside the three languages: the HTML block's button, only under the music edition's body class (set by src/edition-body-class-core.ts). Matched exactly, not by pattern. */
const HTML_BLOCK_RULE = 'body.forge-music-edition .markdown-source-view.mod-cm6 .cm-html-embed .edit-block-button';
/** 2026-12-10-1139 (deliberate): the same button on an embedded picture, under the same body class (src/hide-image-edit-button-1139.test.ts). Matched exactly. */
const IMAGE_RULE = 'body.forge-music-edition .markdown-source-view.mod-cm6 .internal-embed.image-embed .edit-block-button';
const scopedToOurs = (sel: string): boolean => sel === HTML_BLOCK_RULE || sel === IMAGE_RULE || LANGUAGES.some((l) => new RegExp(`^(?:\\.cm-preview-code-block\\.cm-lang-${l}|\\.block-language-${l})\\s+\\.(?:edit-block-button|embed-actions)$`).test(sel));

test('the embed languages the CSS is scoped to are the ones the plugin registers (the html-embed processor registers through the constant the CSS is scoped to)', () => {
  assert.equal(RHYTHM_EMBED_LANGUAGE, 'forge-rhythm');
  assert.equal(HTML_EMBED_LANGUAGE, 'html-embed');
  assert.equal(SCALE_EXPLORER_LANGUAGE, 'forge-scale');
  // pins the MECHANISM (the processor is registered under the constant); if the design moves this SHOULD go red - reassess, don't just rewrite
  assert.match(fs.readFileSync(path.resolve(import.meta.dirname, 'html-embed-view.ts'), 'utf8').replace(/\/\/.*$/gm, ''), /registerMarkdownCodeBlockProcessor\(HTML_EMBED_LANGUAGE,/);
  assert.match(fs.readFileSync(path.resolve(import.meta.dirname, 'scale-explorer-view.ts'), 'utf8').replace(/\/\/.*$/gm, ''), /registerMarkdownCodeBlockProcessor\(SCALE_EXPLORER_LANGUAGE,/);
});

test('Live Preview: the actions container and the edit button inside a forge-rhythm, an html-embed AND a forge-scale widget are hidden', () => {
  const hidden = new Set<string>();
  for (const r of rules) if (/display:\s*none/.test(r.body)) for (const s of r.selectors) hidden.add(s);
  for (const lang of LANGUAGES) {
    for (const sel of [
      `.cm-preview-code-block.cm-lang-${lang} .edit-block-button`, `.cm-preview-code-block.cm-lang-${lang} .embed-actions`,
      `.block-language-${lang} .edit-block-button`, `.block-language-${lang} .embed-actions`,
    ]) assert.ok(hidden.has(sel), `${sel} → display: none`);
  }
});

test('non-vacuity of the scoping: EVERY rule that targets Obsidian\'s edit button or its actions container is scoped to one of OUR three languages (forge-rhythm, html-embed, forge-scale)', () => {
  const rulesTouching = touching(/edit-block-button|embed-actions/);
  assert.ok(rulesTouching.length > 0, 'the premise: the rule exists');
  for (const r of rulesTouching) {
    for (const s of r.selectors) assert.ok(scopedToOurs(s), `"${s}" would hide the button on OTHER code blocks`);
  }
  // the guard can fail: it rejects the unscoped selectors and another language's (mermaid and every other plugin's block keep their button)
  for (const bad of ['.edit-block-button', '.embed-actions', '.cm-preview-code-block .edit-block-button', '.cm-preview-code-block.cm-lang-mermaid .edit-block-button', '.block-language-dataview .embed-actions', '.cm-embed-block .edit-block-button', '.cm-html-embed .edit-block-button', '.markdown-source-view.mod-cm6 .cm-html-embed .edit-block-button', 'body .markdown-source-view.mod-cm6 .cm-html-embed .edit-block-button', 'body.forge-music-edition .cm-embed-block .edit-block-button', 'body.forge-music-edition .markdown-source-view.mod-cm6 .cm-embed-block .edit-block-button', 'body.forge-music-edition .markdown-source-view.mod-cm6 .cm-html-embed .embed-actions', '.cm-preview-code-block.cm-lang-forge-scales .edit-block-button', '.block-language-forge .embed-actions']) {
    assert.equal(scopedToOurs(bad), false, `CONTROL: ${bad} is not one of ours`);
  }
});

test('the hiding is a plain `display: none` on a descendant of the widget — it does not touch the widget itself or the iframe', () => {
  for (const r of touching(/edit-block-button|embed-actions/)) {
    assert.match(r.body, /display:\s*none/);
    assert.doesNotMatch(r.body, /visibility|opacity|pointer-events/, 'no half-hiding: a transparent button would still take the click');
    for (const s of r.selectors) assert.ok(scopedToOurs(s), s);
  }
});

// Verified against the installed Obsidian — skipped (visibly, with the reason) on a machine without one; the facts are in the FEEDBACK.
const bundle = findObsidianBundle();
test('the class names exist in the installed Obsidian, and Reading view has no edit button to hide', { skip: bundle ? false : 'no obsidian-<version>.asar under ~/Library/Application Support/obsidian — set OBSIDIAN_ASAR' }, () => {
  const facts = inspectBundle(fs.readFileSync(bundle!));
  assert.ok(facts.editBlockButton > 0, 'edit-block-button');
  assert.ok(facts.embedActions > 0, 'embed-actions');
  assert.ok(facts.previewCodeBlockRoot > 0, 'cm-preview-code-block … cm-lang-<language> (the Live Preview widget root)');
  assert.ok(facts.addEditButtonCalls > 0, 'addEditButton is called by editor widgets');
  assert.equal(facts.readingViewHasEditBlockButton, false, 'Reading view does not render the button, so there is nothing to hide there');
});
