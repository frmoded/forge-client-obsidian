// 2026-11-30-1073 (driver 2026-11-30: "only grey hover highlight", then a picture: NO grey square on the plus, the hammer or the clock) - every Forge button in a tab's top right corner carries one shared class, and the plugin's own stylesheet gives it
// the grey square under the pointer. Obsidian's own rule for it sits inside `@media (hover: hover)`; this one does not depend on that. The highlight only: nothing moves (the 2026-11-18 rule stands).
// 2026-12-30-1328 (deliberate; driver: "add hover that names the action done by a key in the top bar"): these buttons now show their name too (src/header-names-1328.test.ts); the grey square stays as it was.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { before, test } from 'node:test';
import { Window } from 'happy-dom';

import * as sr from './sr-label-core.ts';
const { addHeaderAction, addQuietRibbonIcon } = sr;
import { musicTabsWorld, realMusicPlugin } from './test-support/music-tabs-world.ts';
import type { RealPlugin } from './test-support/bundle-real-plugin.ts';

const CSS = fs.readFileSync(path.join(import.meta.dirname, '..', 'styles.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, ' ');
const SELECTOR = '.view-actions .view-action.forge-header-action:hover';

function made(): { el: HTMLElement; host: any } {
  const doc = new Window().document as any, el = doc.createElement('button'); el.className = 'clickable-icon view-action'; el.setAttribute('aria-label', 'Forge');
  return { el, host: { addAction: () => el, addRibbonIcon: () => el } };
}

test('every header button made through addHeaderAction carries the shared class and keeps Obsidian\'s own; it has one name (1328, deliberate: it shows on hover) and no title', () => {
  assert.equal((sr as any).HEADER_ACTION_CLASS, 'forge-header-action');
  const { el, host } = made();
  assert.equal(addHeaderAction(host, 'hammer', 'Forge', () => {}), el);
  assert.deepEqual([...el.classList], ['clickable-icon', 'view-action', 'forge-header-action']);
  assert.ok(el.getAttribute('aria-label') === 'Forge' && !el.hasAttribute('title') && el.querySelector('[title]') === null);
});

test('a ribbon icon is not a header button: it is not given the class', () => {
  const { el, host } = made(); addQuietRibbonIcon(host, 'dice', 'Roll', () => {});
  assert.ok(!el.classList.contains('forge-header-action'));
});

test('styles.css: ONE hover rule, on the shared class: Obsidian\'s grey and its corner radius, nothing else, not inside @media; Obsidian\'s own buttons (the ellipsis) are not styled', () => {
  const rules = [...CSS.matchAll(/([^{}]*:hover[^{}]*)\{([^{}]*)\}/g)].map((m) => ({ selector: m[1].trim().replace(/\s+/g, ' '), body: m[2].split(';').map((d) => d.trim()).filter(Boolean), at: m.index! }));
  assert.deepEqual(rules.map((r) => r.selector), [SELECTOR]);
  assert.deepEqual(rules[0].body, ['background-color: var(--background-modifier-hover)', 'border-radius: var(--clickable-icon-radius)']);
  const before_ = CSS.slice(0, rules[0].at + 1); assert.equal((before_.match(/\{/g) ?? []).length, (before_.match(/\}/g) ?? []).length, 'at the top level of the sheet');
});

let real: RealPlugin;
before(async () => { real = await realMusicPlugin(); });

for (const [view, note] of [['forge-phrase', 'phrases/phrase_001.md'], ['forge-arrangement-view', 'arrangements/arr_001.md']] as const) {
  test(`on the real plugin, every button of a ${view} tab's header carries the class: New, Forge, Restore to last commit, Open as Forge note`, async () => {
    const w = await musicTabsWorld(real, view === 'forge-arrangement-view' ? { 'arrangements/arr_001.md': '---\ntype: data\ncontent_type: arrangement\n---\n\n# Description\n\n# Recipe\n\n# Python\n' } : {});
    try {
      const leaf = await w.restoreTab(view, note); await w.settle(300);
      const actions: Array<{ title: string; el: HTMLElement }> = (w.viewOf(leaf) as any).actions ?? [];
      const titles = actions.map((a) => a.title);
      for (const t of ['Make a new phrase, arrangement, composition or bar', 'Forge this note', 'Restore to last commit', 'Open as Forge note']) assert.ok(titles.includes(t), `${t} in ${titles.join(', ')}`);
      for (const a of actions) { assert.ok(a.el.classList.contains('forge-header-action'), a.title); assert.ok(a.el.getAttribute('aria-label') === a.title && !a.el.hasAttribute('title'), a.title); }
    } finally { w.done(); }
  });
}
