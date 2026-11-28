// 2026-11-27-1053 - the composer UI left the lean bundle and its lean stand-in (list-model.lean.ts `composer.mount`) THROWS. That is only right while no lean pane is ever a composer tab, so this is the REAL plugin (the real onload from the
// real bundle, each edition with its own list model) in a score-first vault with every kind of tab that carries a composer in the music edition: lean draws each tab, mounts no composer and never asks for one; music, in the very same steps,
// mounts one in each (so the lean answer is not vacuous). The bundle side (what lean's main.js carries) is scripts/build-main.test.mjs.
import assert from 'node:assert/strict';
import { after, test } from 'node:test';

import { bundleRealPlugin, type RealPlugin } from './test-support/bundle-real-plugin.ts';
import { musicTabsWorld } from './test-support/music-tabs-world.ts';
import { PHRASE_VIEW_TYPE } from './phrase-core.ts';
import { ARRANGEMENT_VIEW_TYPE, newArrangementNote } from './arrangement-core.ts';
import { COMPOSITION_VIEW_TYPE, newCompositionNote } from './composition-core.ts';
import { RHYTHM_EDIT_VIEW_TYPE } from './rhythm-edit-core.ts';
import { emptyPhraseNote } from './empty-note-core.ts';

const rejections: string[] = [];
const onRejection = (e: unknown): void => { rejections.push(String((e as Error)?.message ?? e)); };
process.on('unhandledRejection', onRejection);
after(() => { process.off('unhandledRejection', onRejection); });

const ARR = 'arrangements/arr_001.md', COMP = 'compositions/comp_001.md', P1 = 'phrases/phrase_001.md', EMPTY = 'phrases/phrase_009.md', BAR = 'bars/bar_007.md';
const EXTRA = {
  [ARR]: newArrangementNote('arr_001', { kind: 'arrangement', tracks: [{ kit: 'rock', phrase: 'phrase_001' }] } as never),
  [COMP]: newCompositionNote('comp_001', { kind: 'composition', sections: [{ source: 'phrases/phrase_001' }] } as never),
  [EMPTY]: emptyPhraseNote('phrase_009'),
};
const TABS: Array<[string, string, string]> = [['phrase', PHRASE_VIEW_TYPE, P1], ['arrangement', ARRANGEMENT_VIEW_TYPE, ARR], ['composition', COMPOSITION_VIEW_TYPE, COMP], ['bar (Beat Box)', RHYTHM_EDIT_VIEW_TYPE, BAR], ['empty phrase', PHRASE_VIEW_TYPE, EMPTY]];

const bundles = new Map<string, Promise<RealPlugin>>();
const bundleOf = (edition: 'lean' | 'music'): Promise<RealPlugin> => bundles.get(edition) ?? bundles.set(edition, bundleRealPlugin(process.cwd(), edition)).get(edition)!;

for (const edition of ['lean', 'music'] as const) {
  test(`[${edition}] every composer tab of a score-first vault, then the focus command, hand edits and a rename: ${edition === 'lean' ? 'no composer is mounted or asked for, the tabs and the strip work' : 'the composer is in each tab (the control)'}`, async () => {
    const w = await musicTabsWorld(await bundleOf(edition), EXTRA);
    try {
      const drawn: Array<{ tag: string; leaf: any }> = [];
      for (const [tag, type, path] of TABS) {
        const leaf = await w.restoreTab(type, path);
        drawn.push({ tag, leaf });
        const el: HTMLElement = w.viewOf(leaf).contentEl;
        assert.ok(el.children.length > 0, `${tag}: the tab drew something`);
        assert.equal(el.querySelectorAll('.forge-chat-panel').length, edition === 'music' ? 1 : 0, `${tag}: composer panels in the tab`);
        assert.equal(w.field(w.viewOf(leaf)) !== null, edition === 'music', `${tag}: a composer field`);
        const focus = w.plugin.commands.get('focus-prompt-box')!;
        (document.activeElement as HTMLElement | null)?.blur?.();
        const offered = focus.checkCallback!(true) === true;                     // the command is offered on a phrase, an arrangement and a composition, in both editions
        assert.equal(offered, type !== RHYTHM_EDIT_VIEW_TYPE, `${tag}: Focus prompt box is offered`);
        if (offered) { focus.checkCallback!(false); await w.settle(60); }
        assert.equal(document.activeElement?.classList.contains('forge-prompt-box-text') ?? false, edition === 'music' && offered, `${tag}: Focus prompt box puts the cursor in the composer (lean: there is none)`);
      }
      // the paths beside the composer in the controller: a hand edit applied (lean: by itself) and one the grammar cannot read
      const sentence = (text: string, line: string): string => text.replace(/(# Description\n+)([\s\S]*?)(\n+# )/, (_m, a: string, _b: string, c: string) => `${a}${line}${c}`);
      const before = w.store.get(P1)!;
      await w.handEdit(P1, (t) => sentence(t, '1. Extend [[bar_007]] to 6 bars, repeating with fills.'));
      await w.handEdit(P1, (t) => sentence(t, '1. Extend [[bar_007]] to 6 bars, repeating with fills.\n2. Nonsense words here.'));
      assert.notEqual(w.store.get(P1), before);
      if (edition === 'lean') assert.match(w.store.get(P1)!, /"bars": 6/, 'the readable hand edit reached the note\'s cache (lean applies it by itself; the music edition waits for Forge)');
      await w.rename(EMPTY, 'phrases/renamed.md');
      assert.equal(w.leaves.reduce((n: number, l: any) => n + (l.view?.contentEl?.querySelectorAll('.forge-chat-panel').length ?? 0), 0), edition === 'music' ? TABS.length : 0);
      assert.equal(drawn.length, TABS.length);
      // (the world's engine stand-in has no MEMFS: the plugin logs that for every modify, in both editions; it is not this test's matter)
      assert.deepEqual(w.errors.map((a) => a.map(String).join(' ')).filter((s) => /composer|is not a function|Cannot read prop/.test(s) && !/\.syncUserVaultFile is not a function/.test(s)), [], 'no composer or type error was logged');
      await new Promise((r) => setImmediate(r));
      assert.deepEqual(rejections, [], 'nothing was thrown off the stack (the lean stand-in was not called)');
    } finally { w.done(); }
  });
}
