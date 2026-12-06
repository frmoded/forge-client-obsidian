// 2026-12-05-1113 item 6 (CCQA asked: "the Recipe is the music, so why does it list Moves for a Reverse?"). Answer, pinned: the Recipe is the music written step by step, and the engine's one structure operation is the move, so a
// Reverse (typed or simplified to) is written as the moves that make it. The same music gives the same Recipe whichever way it was said: the long chain, `Simplify.` of it, and a typed `Reverse bars 1 to 4.`.
import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';

import { EXTEND, PH, rig } from './test-support/service-lines-rig.ts';
import { extractDescription, extractRecipeSection } from './v2-note-core.ts';
import { installNoteRender, type NoteRender } from './note-preflight-seam.ts';
import { parse } from './phrase-grammar-core.ts';
import { applyStructureOps } from './bar-structure-core.ts';

const REVERSE_4 = ['Move bar 4 to the start.', 'Move bar 4 after bar 1.', 'Move bar 4 after bar 2.'];
const lines = (t: string): string[] => extractDescription(t).split('\n').filter((l) => l.trim() !== '').map((l) => l.replace(/^\s*\d+[.)]\s+/, ''));
const engine: NoteRender = async (_path, content) => {
  const r = parse(lines(content).join('\n'), { bars: ['bar_005'], phrases: [] });
  if (!r.ok) return { ok: false, message: 'not drawn' };
  const p = r.params as { bars: number; ops?: unknown[] };
  const o = applyStructureOps(Array.from({ length: p.bars }, (_, i) => i + 1), (p.ops ?? []) as never) as { items: number[] };
  return { ok: true, xml: `<score-partwise><part>${o.items.map((b) => `<measure from="${b}"/>`).join('')}</part></score-partwise>`, bars: JSON.stringify(o.items.map((b) => ({ from: b }))) };
};
afterEach(() => installNoteRender(null));
const never = async () => ({ status: 500, json: { ok: false, error: 'the service was asked' } });

async function recipeAfter(said: string[]): Promise<{ recipe: string; list: string[] }> {
  installNoteRender(engine);
  const r = rig({ service: never, drawn: 4, path: PH }); await r.ready();
  await r.say(EXTEND); for (const l of said) await r.say(l);
  return { recipe: extractRecipeSection(r.store.get(PH)!) ?? '', list: r.list() };
}

test('1113 the Recipe is the same for the same music: the long chain, Simplify of it, and a typed Reverse; the Reverse is written as the moves that make it', async () => {
  const chain = await recipeAfter(REVERSE_4);
  const simplified = await recipeAfter([...REVERSE_4, 'Simplify.']);
  const typed = await recipeAfter(['Reverse bars 1 to 4.']);
  assert.deepEqual(simplified.list, [EXTEND, 'Reverse bars 1 to 4.']); assert.deepEqual(typed.list, [EXTEND, 'Reverse bars 1 to 4.']);
  assert.ok(chain.recipe.length > 0 && /move/i.test(chain.recipe), `the Recipe names moves: ${JSON.stringify(chain.recipe)}`);
  assert.equal(simplified.recipe, chain.recipe, 'Simplify does not change the Recipe: the music is the same');
  assert.equal(typed.recipe, chain.recipe, 'a typed Reverse gives the same Recipe as the moves it stands for');
});
