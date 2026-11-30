// 2026-11-30-1067zzz (driver 2026-11-30: "Please (always) add hovering behavior to all buttons in top right corner") - every button Forge adds to the top right corner of a note pane keeps what Obsidian gives its own
// buttons there: the class that draws the hover background (`clickable-icon`), and the name in `aria-label`, from which Obsidian draws its tooltip. This reverses, for THESE buttons only, the 2026-11-18 "zero tooltips"
// decision (drain 2026-11-19-0925); everything else the plugin draws stays without tooltips (src/no-tooltip-labels.test.ts).
// The walk runs the REAL plugin and collects the buttons its views add; a button added later is walked when its view is, and the one road to `addAction` is guarded by no-tooltip-labels.test.ts.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { before, test } from 'node:test';
import { Window } from 'happy-dom';

import { musicTabsWorld, realMusicPlugin, type MusicTabsWorld } from './test-support/music-tabs-world.ts';
import type { RealPlugin } from './test-support/bundle-real-plugin.ts';
import { obsidianAddAction } from './test-support/obsidian-header-action.ts';
import { accessibleName } from './test-support/accessible-name.ts';
import { addQuietRibbonIcon } from './sr-label-core.ts';
import { COMPOSITION_VIEW_TYPE } from './composition-core.ts';
import { NEW_COMPOSITION_COMMAND_ID } from './composition-flow-core.ts';
import { NEW_ARRANGEMENT_COMMAND_ID } from './kit-arrangement-flow-core.ts';
import { PHRASE_VIEW_TYPE } from './phrase-core.ts';
import { MARKDOWN_HEADER_ACTIONS } from './header-actions-core.ts';
import { headerActionsFor, RHYTHM_SCORE_VIEW_TYPE } from './rhythm-mode-core.ts';
import { RHYTHM_EDIT_VIEW_TYPE } from './rhythm-edit-core.ts';
import { NEW_MENU_TITLE, NEW_MENU_VIEW_TYPES } from './new-menu-core.ts';
import { FORGE_TITLE } from './forge-button-core.ts';
import { PHRASE_HEADER_TITLE } from './phrase-header-core.ts';

let real: RealPlugin;
before(async () => { real = await realMusicPlugin(); });

interface Seen { where: string; title: string; el: any }
/** What is wrong with one corner button ([] = it hovers like Obsidian's own). */
function wrong(b: Seen): string[] {
  const out: string[] = [], el = b.el;
  const say = (m: string) => out.push(`${b.where}: "${b.title}": ${m}`);
  if (el.getAttribute('aria-label') !== b.title) say(`no tooltip name (aria-label is ${JSON.stringify(el.getAttribute('aria-label'))})`);
  if (accessibleName(el) !== b.title) say(`the accessible name is ${JSON.stringify(accessibleName(el))}`);
  if (el.hasAttribute('aria-labelledby') || el.querySelector('.forge-sr-only')) say('a hidden second name');
  for (const c of ['clickable-icon', 'view-action']) if (!el.classList.contains(c)) say(`lost the class ${c} (the hover background)`);
  for (const a of ['title', 'data-tooltip-position', 'data-tooltip-delay', 'data-tooltip-classes']) if (el.hasAttribute(a)) say(`its own tooltip style (${a})`);
  return out;
}

/** Every corner button the real plugin builds on the tabs a person can open. */
async function walk(w: MusicTabsWorld): Promise<Seen[]> {
  const seen = new Map<any, Seen>();
  const take = (where: string, view: any) => { for (const a of view.actions ?? []) seen.set(a.el, { where, title: a.title, el: a.el }); };
  const takeAll = (where: string) => { for (const l of w.leaves) take(`${where} (${w.typeOf(l)})`, l.view); };
  await w.newNote(NEW_COMPOSITION_COMMAND_ID);
  const comp = w.leaves.find((l) => w.typeOf(l) === COMPOSITION_VIEW_TYPE)!; takeAll('a new composition');
  (comp.view.actions as any[]).find((a) => a.title === 'Open as Forge note')?.cb(); await w.settle(1500); takeAll('its text');
  await w.restoreTab(PHRASE_VIEW_TYPE, 'phrases/phrase_001.md'); takeAll('a phrase');
  await w.openFromList('phrases/phrase_002.md', { newTab: true }); takeAll('a phrase from the file list');
  await w.newNote(NEW_ARRANGEMENT_COMMAND_ID); takeAll('a new arrangement');
  await w.openFromList('bars/bar_007.md', { newTab: true }); takeAll('a bar');
  // the Beat Box and the rhythm Score add their buttons when they are built; outside a score-first vault the edges button is there too
  const base = w.real.EditableFileView.prototype as any; const savedRegister = base.register; base.register = () => {};
  try {
    w.real.messageDelivery.resetForTests();                       // `hasBeenScoreFirst` is sticky: a reset, as in score-first-declutter.test.ts
    for (const type of [RHYTHM_EDIT_VIEW_TYPE, RHYTHM_SCORE_VIEW_TYPE]) take(type, w.plugin.views.get(type)!({}) as any);
    const note = w.markdownView({}, w.tf('notes/act.md')); const target = (w.plugin as any).target; target.headerSignatures ??= new WeakMap(); target.syncButtons(note); take('an action note, outside a score-first vault', note);
  } finally { base.register = savedRegister; }
  return [...seen.values()];
}

test('every button Forge puts in the top right corner has Obsidian\'s tooltip name and hover class, on every kind of tab', async () => {
  const w = await musicTabsWorld(real, { 'notes/act.md': '---\ntype: action\n---\n\n# Description\n\nSay hello.\n' });
  try {
    const buttons = await walk(w);
    // non-vacuity: every kind of button the plugin can add to the corner was walked
    const expected = new Set<string>([...MARKDOWN_HEADER_ACTIONS.map((a) => a.title), ...(['json', 'beatbox', 'score'] as const).flatMap((m) => headerActionsFor(m, 'music').map((a) => a.title)),
      NEW_MENU_TITLE, FORGE_TITLE, PHRASE_HEADER_TITLE, 'Open as Forge note']);
    const walked = new Set(buttons.map((b) => b.title));
    assert.deepEqual([...expected].filter((t) => !walked.has(t)), [], `walked only: ${[...walked].sort().join(' | ')}`);
    assert.ok(NEW_MENU_VIEW_TYPES.length > 0 && buttons.length >= 20, `${buttons.length} buttons`);
    assert.deepEqual(buttons.flatMap(wrong), []);
  } finally { w.done(); }
});

test('CONTROL: the check names a button whose tooltip name or hover class was taken away', () => {
  const win: any = new Window({ url: 'http://localhost/' }); const bar = win.document.createElement('div');
  const make = (title: string): Seen => ({ where: 'control', title, el: obsidianAddAction(win.document, bar, 'x', title, () => {}) });
  assert.deepEqual(wrong(make('Good')), []);
  const quiet = make('Quiet'); quiet.el.removeAttribute('aria-label'); assert.match(wrong(quiet).join('\n'), /no tooltip name/);
  const bare = make('Bare'); bare.el.classList.remove('clickable-icon'); assert.match(wrong(bare).join('\n'), /hover background/);
  const styled = make('Styled'); styled.el.setAttribute('data-tooltip-delay', '0'); assert.match(wrong(styled).join('\n'), /own tooltip style/);
});

test('the hover background and the tooltip are left to Obsidian: styles.css has no rule on the header buttons', () => {
  const css = fs.readFileSync(path.resolve(import.meta.dirname, '..', 'styles.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, ' ');
  assert.ok(css.length > 50000, 'non-vacuity');
  assert.deepEqual(css.split('}').map((r) => r.split('{')[0].trim()).filter((sel) => /\.view-actions?\b|--no-tooltip|\.tooltip\b/.test(sel)), []);
});

test('P3: the ribbon icons (the left edge, not the corner) stay without a tooltip', () => {
  const win: any = new Window({ url: 'http://localhost/' });
  const icon = addQuietRibbonIcon({ addRibbonIcon: (_i: string, title: string) => { const el = win.document.createElement('div'); el.setAttribute('aria-label', title); return el; } } as any, 'music', 'Scale explorer', () => {});
  assert.equal(icon.hasAttribute('aria-label'), false); assert.equal(accessibleName(icon), 'Scale explorer');
});
