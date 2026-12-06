// 2026-12-04-1108 (plan section 3 "The guarded simplify"; design doc section 0, functions 6 and 7) - `Simplify.` through the REAL controller, composer and dialog (no network, no model): the simplifier runs over the WHOLE Recipe, the engine
// check draws the phrase before and after and compares the MusicXML and bars_data byte for byte; the same, and ONE line and ONE group are added (the person's earlier groups untouched) and Undo puts the long lines back; not the same,
// and it is refused with the difference. The side-effect guard: a new structural line leaves every earlier line and group byte-identical and keeps the same bars. Lean has no engine check: it refuses.
import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';

import { EXTEND, PH, ARR, rig, type Rig } from './test-support/service-lines-rig.ts';
import { readGroups } from './group-note-core.ts';
import { extractDescription } from './v2-note-core.ts';
import { installNoteRender, type NoteRender } from './note-preflight-seam.ts';
import { parse } from './phrase-grammar-core.ts';
import { applyStructureOps } from './bar-structure-core.ts';

const REVERSE_4 = ['Move bar 4 to the start.', 'Move bar 4 after bar 1.', 'Move bar 4 after bar 2.'];          // the four bars backwards, as a model's chain of moves
const lines = (t: string): string[] => extractDescription(t).split('\n').filter((l) => l.trim() !== '').map((l) => l.replace(/^\s*\d+[.)]\s+/, ''));
/** A stand-in for the engine with the engine's one property the check relies on: the Score is a function of the bars the phrase's steps give (so a Reverse line and the moves it shortens draw the same Score). */
const engine = (spoil?: (t: string) => string): NoteRender => async (_path, content) => {
  const r = parse(lines(content).join('\n'), { bars: ['bar_005'], phrases: [] });
  if (!r.ok) return { ok: false, message: 'not drawn' };
  const p = r.params as { bars: number; ops?: unknown[] };
  const o = applyStructureOps(Array.from({ length: p.bars }, (_, i) => i + 1), (p.ops ?? []) as never) as { items: number[] };
  return { ok: true, xml: `<score-partwise><part>${o.items.map((b) => `<measure from="${b}"/>`).join('')}</part></score-partwise>${spoil?.(content) ?? ''}`, bars: JSON.stringify(o.items.map((b) => ({ from: b }))) };
};
afterEach(() => installNoteRender(null));

type R = Rig & { text(): string; groups(): ReturnType<typeof readGroups>['groups']; undo(): Promise<void>; redo(): Promise<void>; last(): string; writes: string[]; groupLines(): string[] };
function dress(r: Rig, path: string): R {
  const writes: string[] = []; const set = r.store.set.bind(r.store);
  r.store.set = (k, v) => { if (k === path && r.store.get(k) !== v) writes.push(v); return set(k, v); };
  return Object.assign(r, {
    writes, text: () => r.store.get(path)!, groups: () => readGroups(r.store.get(path)!).groups,
    groupLines: () => r.store.get(path)!.split('\n').filter((l) => l.startsWith("  - '{")),
    undo: () => r.press({ key: 'z', metaKey: true }), redo: () => r.press({ key: 'z', metaKey: true, shiftKey: true }), last: () => r.texts().at(-1) ?? '',
  });
}
const never = async () => ({ status: 500, json: { ok: false, error: 'the service was asked' } });
/** A phrase of four bars whose last three lines are a long chain of moves (each typed: each its own group). */
async function chain(path = PH): Promise<R> {
  const r = dress(rig({ service: never, drawn: 4, path }), path); await r.ready();
  await r.say(EXTEND.replace('to 4 bars', 'to 4 bars')); for (const l of REVERSE_4) await r.say(l);
  assert.deepEqual(r.list(), [EXTEND, ...REVERSE_4]); assert.equal(r.groups().length, 4);
  return r;
}

test('1108 the typed reader: `Simplify.` and `simplify the description` are the simplify, alone; a sentence that only opens with the word is not', async () => {
  const { readStepText } = await import('./typed-step-core.ts');
  for (const t of ['Simplify.', 'simplify', 'Simplify the description.', 'simplify the recipe', 'Simplify it!']) assert.deepEqual(readStepText(t), { kind: 'simplify' }, t);
  assert.deepEqual(readStepText('simplify the beat in bar 2'), { kind: 'none' });
  assert.equal(readStepText('Simplify. Make it faster.').kind, 'refused');
});

test('1108 the same music: `Simplify.` writes ONE Reverse line and ONE group; every earlier group is byte-identical; no model call; Undo puts the long lines back byte for byte, Redo simplifies again', async () => {
  installNoteRender(engine());
  const r = await chain(); const before = r.text(), earlier = r.groupLines(), n = r.writes.length;
  await r.say('Simplify.');
  assert.deepEqual(r.list(), [EXTEND, 'Reverse bars 1 to 4.']);
  assert.equal(r.writes.length, n + 1, 'one write');
  assert.deepEqual(r.groupLines().slice(0, 4), earlier, 'the earlier groups, byte for byte');
  const g = r.groups(); assert.equal(g.length, 5); assert.equal(g[4].p, 'Simplify.'); assert.deepEqual(g[4].rep.map((x) => x.t), REVERSE_4);
  assert.match(r.last(), /^Simplified: 3 lines are now one line: Reverse bars 1 to 4\. The music is the same \(checked\)\./);
  assert.equal(r.requests.length, 0, 'no model call');
  const simple = r.text();
  await r.undo(); assert.equal(r.text(), before, 'Undo: the long lines and their groups, byte for byte');
  await r.redo(); assert.equal(r.text(), simple);
});

test('1108 different music: the simplify is REFUSED and the difference is shown; nothing is written', async () => {
  installNoteRender(engine((t) => (/Reverse bars/.test(t) ? '<!-- drawn differently -->' : '')));
  const r = await chain(); const before = r.text(), n = r.writes.length;
  await r.say('Simplify.');
  assert.equal(r.text(), before); assert.equal(r.writes.length, n);
  assert.equal(r.last(), 'Refused: Simplify would draw the score differently, so I did not do it. Nothing was changed.');   // 2026-12-05-1112: was the 60 characters of MusicXML on the card; they are in the console now (simplify-refusal-words-1112.test.ts)
  assert.equal(r.kinds().at(-1), 'refused');
});

test('1108 the bars differ: the refusal names the bar', async () => {
  const { renderDifference } = await import('./simplify-line-core.ts');
  assert.equal(renderDifference({ xml: 'a', bars: '[1,2,3]' }, { xml: 'a', bars: '[1,2,3]' }), null);
  assert.equal(renderDifference({ xml: 'a', bars: '[1,2,3]' }, { xml: 'a', bars: '[1,3,2]' }), 'The music would change: bar 2 is not the same bar after simplifying.');
  assert.equal(renderDifference({ xml: 'a', bars: '[1,2,3]' }, { xml: 'a', bars: '[1,2]' }), 'The music would change: 3 bars before, 2 after.');
});

test('1108 music21\'s random Part and Instrument ids are not a difference (the same note drawn twice differs only there); everything else is compared byte for byte, and exchanged parts still differ', async () => {
  const { renderDifference, steadyIds } = await import('./simplify-line-core.ts');
  const A = 'a'.repeat(32), B = 'b'.repeat(32), C = 'c'.repeat(32), D = 'd'.repeat(32);
  const xml = (p1: string, p2: string, i1: string, body = '<note/>') => `<score-part id="P${p1}"><score-instrument id="I${i1}"/></score-part><score-part id="P${p2}"/><part id="P${p1}">${body}</part><part id="P${p2}"/>`;
  assert.equal(steadyIds(xml(A, B, C)), '<score-part id="P1"><score-instrument id="I1"/></score-part><score-part id="P2"/><part id="P1"><note/></part><part id="P2"/>');
  assert.equal(renderDifference({ xml: xml(A, B, C), bars: '[]' }, { xml: xml(C, D, A), bars: '[]' }), null, 'other random ids, the same score');
  assert.match(renderDifference({ xml: xml(A, B, C), bars: '[]' }, { xml: xml(A, B, C, '<rest/>'), bars: '[]' }) ?? '', /^The music would change: the score would be drawn differently\.$/);   // 2026-12-05-1112
  const swapped = `<score-part id="P${A}"><score-instrument id="I${C}"/></score-part><score-part id="P${B}"/><part id="P${B}"><note/></part><part id="P${A}"/>`;
  assert.notEqual(renderDifference({ xml: xml(A, B, C), bars: '[]' }, { xml: swapped, bars: '[]' }), null, 'two parts exchanged are a difference');
});

test('1108 nothing to simplify: said, nothing written; a note with no engine check (none installed) is refused, nothing written', async () => {
  installNoteRender(engine());
  const r = dress(rig({ service: never, drawn: 4 }), PH); await r.ready(); await r.say(EXTEND); await r.say('Copy bar 1 and put it at the end.');
  const n = r.writes.length;
  await r.say('Simplify.');
  assert.match(r.last(), /^There is nothing to simplify/); assert.equal(r.writes.length, n);
  installNoteRender(null);
  const s = await chain(); const m = s.writes.length;
  await s.say('Simplify.');
  assert.match(s.last(), /needs the music edition's engine/); assert.equal(s.writes.length, m);
});

test('1108 an arrangement: Simplify is for a phrase; nothing is written', async () => {
  installNoteRender(engine());
  const r = dress(rig({ service: never, path: ARR }), ARR); await r.ready();
  const before = r.text();
  await r.say('Simplify.');
  assert.match(r.last(), /Simplify is for a phrase/); assert.equal(r.text(), before);
});

test('1108 lean: no engine check, so Simplify is refused in a clear sentence (P3)', async () => {
  const { listModel } = await import('./list-model.lean.ts');
  const plan = listModel.simplify.plan([EXTEND, ...REVERSE_4], 'phrase');
  assert.equal(plan.kind, 'refused'); assert.match((plan as { message: string }).message, /needs the music edition/);
});

test('1108 the side-effect guard: a structural line that also changes an earlier line is refused with the difference; one that keeps every earlier line and the bars passes', async () => {
  const { structuralGuard } = await import('./simplify-line-core.ts');
  const before = [EXTEND, 'Copy bar 1 and put it at the end.'];
  assert.equal(structuralGuard(before, [...before, 'Move bar 5 to the start.']), null);
  assert.equal(structuralGuard(before, [...before, 'Make it 20 percent slower.']), null, 'not a structural line: not this guard\'s');
  assert.equal(structuralGuard(before, [EXTEND, 'Delete bar 2.', 'Move bar 4 to the start.']),
    'Refused: this line would also change line 2, which an earlier prompt wrote ("Copy bar 1 and put it at the end." would become "Delete bar 2."). Nothing was changed.');
});

test('1108 the guard in the controller: a typed Move line leaves every earlier group byte-identical (the guard lets it through)', async () => {
  const r = dress(rig({ service: never, drawn: 4 }), PH); await r.ready();
  await r.say(EXTEND); await r.say('Copy bar 1 and put it at the end.');
  const earlier = r.groupLines();
  await r.say('Move bar 5 to the start.');
  assert.deepEqual(r.list(), [EXTEND, 'Copy bar 1 and put it at the end.', 'Move bar 5 to the start.']);
  assert.deepEqual(r.groupLines().slice(0, 2), earlier);
});

test('1108 the REAL engine: the long chain of moves and the one Reverse line draw the same MusicXML and bars_data, byte for byte (so the check passes for real); a different phrase does not', async (t) => {
  const { engine: realEngine, computePhrase, SKIP_REASON } = await import('./test-support/real-rhythm-engine.ts');
  if (SKIP_REASON) { t.skip(SKIP_REASON); return; }
  const { makeNoteRender } = await import('./note-preflight-core.ts');
  const { noteContentFor } = await import('./phrase-core.ts');
  const { readFileSync } = await import('node:fs');
  const py = await realEngine();
  const BAR = readFileSync(new URL('../test/fixtures/score-first/bar_005.md', import.meta.url), 'utf8');
  const render = makeNoteRender({ readNote: async (p) => { if (p.endsWith('bar_005.md')) return BAR; throw new Error('File not found'); }, compute: async (d, p, title) => computePhrase(py, d, p, title), computeArrangement: async () => { throw new Error('none'); }, computeComposition: async () => { throw new Error('none'); } });
  const note = (ops: unknown[]) => noteContentFor('phrase_001', { kind: 'extend', source: 'bar_005', bars: 4, style: 'repeat_with_fills', tempo_change_pct: 0, ops } as never);
  const { parse: p } = await import('./phrase-grammar-core.ts');
  const opsOf = (ls: string[]) => (p([EXTEND.replace('[[bar_005]]', '[[bar_005]]'), ...ls].join('\n'), { bars: ['bar_005'], phrases: [] }) as { params: { ops: unknown[] } }).params.ops;
  const long = await render(PH, note(opsOf(REVERSE_4))), short = await render(PH, note(opsOf(['Reverse bars 1 to 4.']))), other = await render(PH, note(opsOf(['Swap bars 1 and 2.'])));
  assert.equal(long.ok, true, JSON.stringify(long)); assert.equal(short.ok, true);
  const { renderDifference } = await import('./simplify-line-core.ts');
  assert.equal(renderDifference(long as never, short as never), null, 'identical render');
  assert.notEqual(renderDifference(long as never, other as never), null, 'CONTROL: another order is another Score');
});
