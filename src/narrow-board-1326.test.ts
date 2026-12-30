// 2026-12-30-1326 (CCQA card 8): (1) the Time board (circle_to_score.html) in a frame of 216 to 279 px: a one-beat chord name stands inside its bar, whatever the key. The drawing is measured in real Chrome (scripts/dev/measure-narrow-board-1326.mjs: 13 keys, bars of 1, 2 and 4 beats, 24 seats, seven widths);
// here: which name gets which size, and that the sizes the page writes leave room, by the widths Chrome measured. (2) two files of the library that no note shows are gone, and nothing names them.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { Window } from 'happy-dom';

import { undoThrough, undoTo } from './test-support/page-undo-registry.ts';
import { audioStub } from './test-support/web-audio-stub.ts';

const VAULT = path.resolve(import.meta.dirname, '../assets/vaults/music-theory'), HTML = fs.readFileSync(path.join(VAULT, 'circle_of_fifths/resources/html/circle_to_score.html'), 'utf8');
/** The width of a name in font sizes, bold, as Chrome drew it (the widest letters and signs of each kind; the measure asks the real thing). */
const EM = (t: string): number => ({ 2: 1.56, 3: 2.08, 4: 2.6 } as Record<number, number>)[t.length] ?? 0.9;
/** The size and the letter spacing of `sel` in the narrow blocks for a frame of `w` px. */
const rule = (sel: string, w: number): { px: number; gap: number } => {
  let out = { px: 14, gap: 0 };
  for (const limit of [279, 240]) { if (w > limit) continue; const at = HTML.indexOf(`@media (max-width: ${limit}px)`), block = HTML.slice(at, HTML.indexOf('/*', HTML.indexOf('}', at) + 1) > 0 ? HTML.indexOf('\n  @media', at + 10) : undefined).split(limit === 240 ? '/* a beat' : '\n  }\n')[0]!;
    assert.ok(at > 0, `the block for ${limit} px`); for (const m of block.matchAll(/([^{}]*?\.symbol) \{ ([^}]*) \}/g)) { if (m[1]!.trim().split('{').pop()!.trim() !== sel) continue; const px = /font-size: ([\d.]+)px/.exec(m[2]!), ls = /letter-spacing: (-?[\d.]+)px/.exec(m[2]!); out = { px: px ? Number(px[1]) : out.px, gap: ls ? Number(ls[1]) : out.gap }; } }
  return out;
};
function board(html: string): any {
  const win: any = new Window({ url: 'http://localhost/' }), stub = audioStub(); win.AudioContext = stub.Ctx; win.Float32Array = Float32Array;
  const m = /<script>([\s\S]*?)<\/script>/.exec(html)!; win.document.write(html.replace(m[0], '')); win.eval(m[1]!.replace('  mount($("app"), { ask: true });', '  window.__api = mount($("app"), { ask: true });')); return win;
}
const KEYS = ['0', '1', '2', '3', '4', '5', '6', '6g', '7', '8', '9', '10', '11'];

test('1326.1 every name of every key over a one-beat bar fits the bar at 216, 240, 252 and 279 px by its size and class; a longer bar keeps the usual size', () => {
  const w = board(HTML), seen = new Set<string>();
  for (const key of KEYS) for (const beats of [1, 2, 4]) for (let b = 0; b < 3; b++) {
    const s = w.document.getElementById('cs-key'); s.value = key; s.dispatchEvent(new w.Event('change', { bubbles: true }));
    w.__api.setBars(Array.from({ length: 8 }, (_, i) => ({ seat: { ring: b * 8 + i < 12 ? 'major' : 'minor', sector: (b * 8 + i) % 12 }, beats })));
    for (const lane of w.document.querySelectorAll('.cell .lane')) {
      const name = lane.querySelector('.symbol').textContent, kind = lane.className; if (beats > 1) { assert.equal(kind, 'lane', name); continue; }
      assert.equal(kind, name.length > 3 ? 'lane long' : name.length === 3 ? 'lane mid' : 'lane', name); seen.add(`${name}:${kind}`);
    }
  }
  assert.ok([...seen].some((x) => x.endsWith('long')) && [...seen].some((x) => x.endsWith('mid')) && seen.size > 40, String(seen.size));
  for (const px of [216, 240, 241, 252, 279]) for (const one of seen) { const [name, kind] = one.split(':') as [string, string], r = rule(kind === 'lane' ? '.symbol' : `.${kind.slice(5)} .symbol`, px), bar = (px - 7 * 3) / 8, ink = EM(name) * r.px + (name.length - 1) * r.gap; assert.ok(ink <= bar, `${name} at ${px} px: ${ink.toFixed(1)} in ${bar.toFixed(1)}`); }
});

test('1326.2 no harm: the new rules stand in blocks for frames under 280 px only, and the page before comes back byte for byte', () => {
  const now = undoTo(HTML, '1326'), was = undoThrough(HTML, '1326'), css = (h: string): string => /<style>([\s\S]*?)<\/style>/.exec(h)![1]!; assert.notEqual(was, now);
  const added = css(now).split('\n').filter((l) => !css(was).split('\n').includes(l)); assert.equal(added.length, 10, added.join('\n')); assert.match(added[0]!, /^  @media \(max-width: 279px\) \{/); assert.match(added.at(-1)!, /^  @media \(max-width: 240px\) \{/);
  assert.ok(!/1326/.test(was)); assert.ok(was.includes('"lane long" : "lane"'));
});

test('1326.3 the sound and the picture of `pitch class` that no note shows are gone, and nothing in the library names them', () => {
  const files = (d: string): string[] => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.name.startsWith('.') ? [] : e.isDirectory() ? files(path.join(d, e.name)) : [path.join(d, e.name)])), all = files(VAULT);
  assert.ok(all.length > 100); assert.deepEqual(all.filter((f) => /pitch_class(_score\.svg|\.mp3)$/.test(f)), []); assert.ok(all.some((f) => f.endsWith('pitch_class_piano.svg')), 'the picture the note shows stays');
  for (const f of all.filter((x) => /\.(md|json|html|toml)$/.test(x))) assert.ok(!/pitch_class_score|audio\/pitch_class/.test(fs.readFileSync(f, 'utf8')), f);
});
