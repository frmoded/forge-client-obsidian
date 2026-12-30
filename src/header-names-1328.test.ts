// 2026-12-30-1328 (driver, R2: "add hover that names the action done by a key in the top bar (forge etc)"): every button the plugin puts in a tab's top bar has ONE name, an action in plain words, shown on hover by Obsidian's own tooltip (it draws it from `aria-label`) and read by a screen reader: one source.
// It changes 2026-11-18 (0925, zero tooltips) and 2026-11-30 (1067zzz, only the grey highlight) for these buttons alone; that nothing else in the plugin has a tooltip is src/no-tooltip-labels.test.ts (its allow-list holds the one wrapper). The real thing is scripts/dev/measure-header-hover-1328.mjs, in the real Obsidian.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { before, test } from 'node:test';
import { Window } from 'happy-dom';

import { BEAT_BOX_ACTIONS, MARKDOWN_HEADER_ACTIONS } from './header-actions-core.ts';
import { addHeaderAction, addQuietRibbonIcon } from './sr-label-core.ts';
import { accessibleName } from './test-support/accessible-name.ts';
import { musicTabsWorld, realMusicPlugin } from './test-support/music-tabs-world.ts';
import type { RealPlugin } from './test-support/bundle-real-plugin.ts';

const NEW = 'Make a new phrase, arrangement, composition or bar', FORGE = 'Forge this note', RESTORE = 'Restore to last commit', TEXT = 'Open as Forge note', NOTE = 'Make a new Forge note', EDGES = 'Show or hide the edges panel', SCORE = 'Open as Score', BOX = 'Open as Beat Box', JSON_ = 'Open as JSON';
const ACTION = /^(Forge|Make|Open|Restore|Show) /;
const data = (kind: string): string => `---\ntype: data\ncontent_type: ${kind}\n---\n\n# Description\n\n# Recipe\n\n# Python\n`;
const NOTES = { 'arrangements/arr_001.md': data('arrangement'), 'compositions/comp_001.md': data('composition'), 'play.md': '---\ntype: action\n---\n\n# Description\n\nPlay it.\n' };
/** Obsidian's own tooltip shows for an element with an `aria-label` (and a browser's for a `title`): what an element would show, each once. */
const shows = (el: Element): string[] => [...['aria-label', 'title', 'data-tooltip'].map((a) => el.getAttribute(a)), ...[...el.querySelectorAll('[aria-label], [title], title')].map((x) => x.getAttribute('aria-label') ?? x.getAttribute('title') ?? x.textContent)].filter((x): x is string => !!x);

let real: RealPlugin; before(async () => { real = await realMusicPlugin(); });

test('1328.1 a header button: one hover name, one screen-reader name, the same words; a leftover title or hidden name goes; the ribbon keeps its hidden name and shows nothing', () => {
  const doc = new Window().document as any, made = (): any => { const el = doc.createElement('button'); el.className = 'clickable-icon view-action'; el.setAttribute('title', 'old'); el.setAttribute('aria-labelledby', 'gone'); doc.body.appendChild(el); return el; };
  const a = made(); assert.equal(addHeaderAction({ addAction: () => a }, 'hammer', FORGE, () => {}), a); assert.deepEqual(shows(a), [FORGE]); assert.equal(accessibleName(a), FORGE); assert.ok(!a.hasAttribute('aria-labelledby') && a.querySelector('.forge-sr-only') === null && a.classList.contains('forge-header-action'));
  const r = made(); r.removeAttribute('title'); r.setAttribute('aria-label', 'Forge'); addQuietRibbonIcon({ addRibbonIcon: () => r }, 'package', 'Forge', () => {}); assert.deepEqual(shows(r), []); assert.equal(accessibleName(r), 'Forge');
  assert.equal(addHeaderAction({ addAction: () => undefined as any }, 'x', 'y', () => {}), undefined, 'a host without elements is no error');
});

const PLAIN = 'name = "plain"\nversion = "0.0.1"\ndomains = ["music"]\n';
const TABS: Array<[string, string | undefined, string, string, string[]]> = [
  ['a phrase as a score', undefined, 'forge-phrase', 'phrases/phrase_001.md', [TEXT, RESTORE, FORGE, NEW]], ['an arrangement', undefined, 'forge-arrangement-view', 'arrangements/arr_001.md', [TEXT, RESTORE, FORGE, NEW]], ['a composition', undefined, 'forge-composition-view', 'compositions/comp_001.md', [TEXT, RESTORE, FORGE, NEW]],
  ['a bar as a score', undefined, 'forge-rhythm-score', 'bars/bar_007.md', [JSON_, BOX, RESTORE, NEW]], ['a bar in the Beat Box', undefined, 'forge-rhythm-edit', 'bars/bar_007.md', [JSON_, SCORE, RESTORE, NOTE, NEW]],
  ['an action note', undefined, 'markdown', 'play.md', [RESTORE, NOTE, FORGE]], ['an action note in a vault with no profile', PLAIN, 'markdown', 'play.md', [RESTORE, EDGES, NOTE, FORGE]],
];
for (const [what, toml, type, note, want] of TABS) {
  test(`1328.2 on the real plugin, the top bar of ${what}: each button shows its own name once and nothing else in the tab has a tooltip`, async () => {
    const w = await musicTabsWorld(real, NOTES, toml === undefined ? {} : { toml });
    try {
      const leaf = await w.restoreTab(type, note); await w.settle(400); const view: any = w.viewOf(leaf), actions: Array<{ title: string; el: HTMLElement }> = view.actions ?? [];
      assert.equal(view.getViewType(), type); assert.deepEqual([...new Set(actions.map((a) => a.title))].sort(), [...want].sort());
      for (const a of actions) { assert.deepEqual(shows(a.el), [a.title]); assert.equal(accessibleName(a.el), a.title); assert.match(a.title, ACTION); }
      assert.deepEqual(shows(view.contentEl ?? view.containerEl), [], 'the tab\'s own controls stay free of tooltips');
    } finally { w.done(); }
  });
}

test('1328.3 the table of the header buttons says the same names; every name handed to a header button in the source is an action', () => {
  assert.deepEqual(MARKDOWN_HEADER_ACTIONS.map((a) => a.title), [FORGE, NOTE, EDGES, RESTORE]); for (const a of [...MARKDOWN_HEADER_ACTIONS, ...BEAT_BOX_ACTIONS]) assert.match(a.title, ACTION);
  const src = fs.readdirSync(import.meta.dirname).filter((f) => f.endsWith('.ts') && !/\.(test|generated)\.ts$/.test(f) && f !== 'sr-label-core.ts').map((f) => fs.readFileSync(path.join(import.meta.dirname, f), 'utf8')).join('\n');
  const names = [...src.matchAll(/addHeaderAction\(\w+,\s*'[^']+',\s*'([^']+)'/g)].map((m) => m[1]!); assert.ok(names.length >= 10, String(names.length)); for (const n of names) assert.match(n, ACTION);
});
