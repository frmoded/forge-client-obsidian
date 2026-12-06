// 2026-12-05-1112 (CC's 1107/1108 message, recommendation 3) - the Simplify refusal in plain words. When only the MusicXML differs, the card says what happened and that nothing changed, in words a person reads; the technical excerpt (the
// character and 60 characters of MusicXML around it) goes to the console only. When the BARS differ, the card still names the difference in words (1108's prompt asked for "the difference shown"): which bar, or how many bars.
import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';

import { EXTEND, PH, rig } from './test-support/service-lines-rig.ts';
import { extractDescription } from './v2-note-core.ts';
import { installNoteRender, type NoteRender } from './note-preflight-seam.ts';
import { parse } from './phrase-grammar-core.ts';
import { applyStructureOps } from './bar-structure-core.ts';
import { renderDifference, scoreDifferenceDetail } from './simplify-line-core.ts';

const REVERSE_4 = ['Move bar 4 to the start.', 'Move bar 4 after bar 1.', 'Move bar 4 after bar 2.'];
const lines = (t: string): string[] => extractDescription(t).split('\n').filter((l) => l.trim() !== '').map((l) => l.replace(/^\s*\d+[.)]\s+/, ''));
/** The 1108 stand-in engine: the Score is a function of the bars the steps give; `spoil` adds to the MusicXML only (the bars stay), or `bars` changes the bars too. */
const engine = (spoil: (t: string) => string, bars = false): NoteRender => async (_path, content) => {
  const r = parse(lines(content).join('\n'), { bars: ['bar_005'], phrases: [] });
  if (!r.ok) return { ok: false, message: 'not drawn' };
  const p = r.params as { bars: number; ops?: unknown[] };
  const o = applyStructureOps(Array.from({ length: p.bars }, (_, i) => i + 1), (p.ops ?? []) as never) as { items: number[] };
  const items = bars && spoil(content) !== '' ? [...o.items.slice(0, 1), 99, ...o.items.slice(2)] : o.items;
  return { ok: true, xml: `<score-partwise><part>${items.map((b) => `<measure from="${b}"/>`).join('')}</part></score-partwise>${spoil(content)}`, bars: JSON.stringify(items.map((b) => ({ from: b }))) };
};
afterEach(() => installNoteRender(null));
const never = async () => ({ status: 500, json: { ok: false, error: 'the service was asked' } });

async function simplifyWith(render: NoteRender) {
  installNoteRender(render);
  const r = rig({ service: never, drawn: 4, path: PH }); await r.ready();
  await r.say(EXTEND); for (const l of REVERSE_4) await r.say(l);
  const before = r.store.get(PH);
  const logged: string[] = [];
  const info = console.info;
  console.info = (...a: unknown[]) => { logged.push(a.map(String).join(' ')); };
  try { await r.say('Simplify.'); } finally { console.info = info; }
  return { r, before, logged, last: r.texts().at(-1) ?? '' };
}

test('1112 only the MusicXML differs: the card says it in plain words and that nothing changed; no MusicXML, no character number on the card; the excerpt is in the console', async () => {
  const { r, before, logged, last } = await simplifyWith(engine((t) => (/Reverse bars/.test(t) ? '<!-- drawn differently -->' : '')));
  assert.equal(last, 'Refused: Simplify would draw the score differently, so I did not do it. Nothing was changed.');
  assert.doesNotMatch(last, /character|<|score-partwise|measure/);
  assert.equal(r.store.get(PH), before, 'nothing written');
  assert.equal(r.kinds().at(-1), 'refused');
  const line = logged.find((l) => l.startsWith('[forge-simplify]'));
  assert.ok(line !== undefined, `the console has the excerpt: ${JSON.stringify(logged)}`);
  assert.match(line, /the score differs at character \d+ \(before .*, after .*drawn differently.*\)/);
});

test('1112 the BARS differ: the card still names the difference in words (which bar), as 1108 asked; nothing is written', async () => {
  const { r, before, last } = await simplifyWith(engine((t) => (/Reverse bars/.test(t) ? '<!-- other bars -->' : ''), true));
  assert.equal(last, 'Refused: Simplify was not applied. The music would change: bar 2 is not the same bar after simplifying. Nothing was changed.');
  assert.equal(r.store.get(PH), before);
});

test('1112 the core: an XML-only difference is said in plain words (the migration\'s dry run says the same); the detail is the technical sentence of 1108, and only for an XML-only difference', () => {
  const a = { xml: '<a><b/></a>', bars: '[1,2]' }, b = { xml: '<a><c/></a>', bars: '[1,2]' };
  assert.equal(renderDifference(a, b), 'The music would change: the score would be drawn differently.');
  assert.equal(scoreDifferenceDetail(a, b), 'the score differs at character 5 (before "<a><b/></a>", after "<a><c/></a>")');
  assert.equal(scoreDifferenceDetail(a, a), null);
  assert.equal(scoreDifferenceDetail({ xml: 'a', bars: '[1,2,3]' }, { xml: 'b', bars: '[1,3,2]' }), null, 'the bars differ: the card says which bar, there is no excerpt to hide');
  assert.equal(renderDifference({ xml: 'a', bars: '[1,2,3]' }, { xml: 'a', bars: '[1,3,2]' }), 'The music would change: bar 2 is not the same bar after simplifying.');
  assert.equal(renderDifference({ xml: 'a', bars: '[1,2,3]' }, { xml: 'a', bars: '[1,2]' }), 'The music would change: 3 bars before, 2 after.');
  const P = `"P${'a'.repeat(32)}"`, Q = `"P${'b'.repeat(32)}"`;
  assert.equal(scoreDifferenceDetail({ xml: `<p id=${P}/>`, bars: '[]' }, { xml: `<p id=${Q}/>`, bars: '[]' }), null, 'music21\'s random ids are no difference');
});

test('1112 lean: the seam\'s detail answers null (lean never reaches the check: its plan refuses Simplify first)', async () => {
  const { listModel } = await import('./list-model.lean.ts');
  assert.equal(listModel.simplify.detail({ xml: 'a', bars: '[]' }, { xml: 'b', bars: '[]' }), null);
});
