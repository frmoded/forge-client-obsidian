// 2026-12-31-1357 - the two pages that build a scale are one, scale_build.html, with both settings: `#scale=major`, `natural_minor` stands for scale_build_one.html (one scale, wrong taps not counted), `#scales=modes_and_minor`, `other`, `common`, `all` for scale_build_chosen.html (a choice, three levels, scores).
// With each line of the older pages the page is the older one, element for element, after every press of a whole build of every scale, wrong keys included, with the same notes at the same times. How it LOOKS (0 different pixels, the same height, light and dark) is measured in real Chrome: scripts/dev/measure-merged-pages.mjs --only "scale build".
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { Window } from 'happy-dom';

import { rng } from './test-support/staff-names-1251.ts';
import { audioStub } from './test-support/web-audio-stub.ts';
import { panelSettings } from '../scripts/dev/dev-panel.mjs';
import { RETIRED, pagePath } from '../scripts/dev/retired-pages.mjs';

const VAULT = path.resolve(import.meta.dirname, '../assets/vaults/music-theory'), DIR = 'scales/resources/html/', PAGE = `${DIR}scale_build.html`, read = (f: string): string => fs.readFileSync(pagePath(path.join(VAULT, f)), 'utf8'), page = read(PAGE), one = read(`${DIR}scale_build_one.html`), chosen = read(`${DIR}scale_build_chosen.html`);
function open(html: string, hash = ''): any {
  const errors: string[] = [], win: any = new Window({ url: `http://localhost/${hash}` }); win.console.error = (...a: unknown[]) => { errors.push(a.map(String).join(' ')); }; win.addEventListener('error', (e: any) => errors.push(String(e.message ?? e)));
  const stub = audioStub(); (stub.Ctx.prototype as any).close = () => {}; win.AudioContext = stub.Ctx; win.Float32Array = Float32Array; const due: any[] = []; win.__schedule = (fn: any, ms: number) => { due.push({ fn, ms }); return due.length; }; win.__unschedule = (id: number) => { if (due[id - 1]) due[id - 1].fn = null; }; win.setTimeout = () => 1; win.__earRandom = rng(1357);
  win.document.write(html.replace(/<script>[\s\S]*?<\/script>/, '')); win.eval(/<script>([\s\S]*?)<\/script>/.exec(html)![1]!); return { win, d: win.document, errors, stub, due };
}
const seen = (p: any): string => p.d.querySelector('.wrap').innerHTML.replace(/\n+/g, '') + [...p.d.querySelectorAll('select, button')].map((e: any) => `\n${e.id} ${e.value} ${e.disabled}`).join(''), heard = (p: any): string => p.stub.all.map((hz: number, i: number) => `${hz.toFixed(4)}@${p.stub.allTimes[i]}`).join(' ') + p.due.map((t: any) => ` ${t.ms}${t.fn ? '' : '-'}`).join('');
const LINES: [string, string, number][] = [[one, '#scale=major', 1], [one, '#scale=natural_minor', 1], [chosen, '#scales=modes_and_minor', 10], [chosen, '#scales=other', 6], [chosen, '#scales=common', 7], [chosen, '#scales=all', 17]];

for (const [old, hash, count] of LINES) test(`1357: scale_build.html${hash} is the older page with the same line, after every press, with the same notes`, async () => {
  const a = open(old, hash), b = open(page, hash); let presses = 0;
  const both = (what: string, f: (p: any) => void): void => { for (const p of [a, b]) f(p); presses++; assert.equal(seen(b), seen(a), `${hash}: ${what}`); assert.equal(heard(b), heard(a), `${hash}, ${what}: the same sounds`); assert.deepEqual([a.errors, b.errors], [[], []], what); };
  const click = (p: any, e: any): void => { e.dispatchEvent(new p.win.MouseEvent('click', { bubbles: true })); }, keyAt = (i: number) => (p: any): void => click(p, p.d.querySelectorAll('.key')[i]), by = (q: string) => (p: any): void => click(p, p.d.querySelector(q)), slot = (i: number) => (p: any): void => click(p, p.d.querySelectorAll('.slot')[i]);
  both('as it opens', () => {}); assert.equal(b.d.querySelectorAll('template').length, 0); both('a key before anything', keyAt(4));
  const ids = count === 1 ? [null] : [...a.d.querySelectorAll('#scale option')].map((o: any) => o.value), keys = a.d.querySelectorAll('.key').length; assert.equal(ids.length, count);
  for (const [n, id] of ids.entries()) {
    if (id) both(`choose ${id}`, (p) => { const s = p.d.getElementById('scale'); s.value = id; s.dispatchEvent(new p.win.Event('change', { bubbles: true })); });
    both(`${id}: tonic ${n % 12}`, slot(n % 12)); for (let i = 0; i < keys; i++) both(`${id}: key ${i}`, keyAt(i));          // the wrong keys come on the way
    if (count > 1) { const right = [...b.d.querySelectorAll('.key')].flatMap((k: any, i: number) => (/reveal|lit/.test(k.getAttribute('class')) ? [i] : [])); both('New exercise', by('#again')); for (const i of right) both(`${id}: right key ${i}`, keyAt(i)); assert.match(b.d.getElementById('prompt').textContent, /^Exercise done/, id!); }          // over by the wrong keys: the answer is on the keys now
    if (!b.d.getElementById('play').disabled) { both('Play', by('#play')); const due = b.due.length; both('the second note lights', (p) => p.due[due - 7]?.fn?.()); }
    both(`${id}: another tonic`, slot((n + 5) % 12)); for (const m of [...b.d.querySelectorAll('.key')].keys()) if (n % 2) both(`${id}: key ${m} from above`, keyAt(keys - 1 - m)); both(`${id}: the first tonic again`, slot(n % 12)); both(`${id}: and again`, slot(n % 12));
  }
  if (count > 1) for (const level of ['easy', 'hard', 'medium']) { both(level, by(`#level-${level}`)); both('a wrong key or two', keyAt(1)); both('a wrong key or two', keyAt(3)); both('New exercise', by('#again')); both('Random', by('#random')); both('Random', by('#random')); both('tonic', (p) => { const s = p.d.getElementById('tonic'); s.value = '8'; s.dispatchEvent(new p.win.Event('change', { bubbles: true })); }); }
  else for (let t = 0; t < 12; t++) { both(`tonic ${t}`, slot(t)); for (let i = 0; i < keys; i++) both(`tonic ${t}, key ${i}`, keyAt(i)); }
  if (count === 1) assert.match(b.d.getElementById('completed').textContent, /^All twelve built\.$/); else assert.ok(b.d.querySelectorAll('.slot').length === 12);
  both('Reset', by('#reset')); both('a tonic after Reset', slot(3)); assert.ok(presses > 40 * count, `${presses}`); assert.ok(b.stub.all.length > 50); await a.win.happyDOM.close(); await b.win.happyDOM.close();
});
test('1357: without a setting the page is #scale=major; `scales` goes before `scale`; a name that is not there is one plain sentence', async () => {
  const same = async (a: string, b: string): Promise<void> => { const [x, y] = [open(page, a), open(page, b)]; assert.equal(seen(x), seen(y), `${a} ${b}`); assert.deepEqual([x.errors, y.errors], [[], []]); await x.win.happyDOM.close(); await y.win.happyDOM.close(); };
  await same('', '#scale=major'); await same('#locked', '#scale=major'); await same('#scale=major&scales=other', '#scales=other'); await same('#menu&locked&scales=all', '#scales=all');
  for (const [h, want] of [['#scale=toString', 'There is no scale "toString" here. Write scale=major or scale=natural_minor.'], ['#scales', 'There is no set "" here. Write scales=modes_and_minor, scales=other, scales=common or scales=all.'], ['#scales=major', 'There is no set "major" here. Write scales=modes_and_minor, scales=other, scales=common or scales=all.']]) { const p = open(page, h); assert.equal(p.d.querySelector('.wrap').textContent, want); assert.deepEqual(p.errors, []); await p.win.happyDOM.close(); }
});
test('1357: with `menu` the list offers all six, and a pick is the page its line gives', async () => {
  for (const h of ['#scale=major&menu', '#scales=other&menu']) {
    const p = open(page, h), menu = (): any => p.d.getElementById('use'); assert.deepEqual([...menu().options].map((o: any) => o.value), LINES.map(([, l]) => l.slice(1)).sort((x, y) => [...menu().options].findIndex((o: any) => o.value === x) - [...menu().options].findIndex((o: any) => o.value === y))); assert.equal(`#${menu().value}&menu`, h);
    for (const [, line] of [...LINES, ...LINES].reverse()) { menu().value = line.slice(1); menu().dispatchEvent(new p.win.Event('change', { bubbles: true })); const want = open(page, line), bare = (x: any): string => { const w = x.d.querySelector('.wrap').cloneNode(true); w.querySelector('#use')?.closest('.row').remove(); return w.outerHTML.replace(/\n+/g, ''); }; assert.equal(bare(p), bare(want), line); assert.equal(menu().value, line.slice(1)); await want.win.happyDOM.close(); }
    assert.deepEqual(p.errors, []); await p.win.happyDOM.close();
  }
});
test('1357: one engine: one exercise, one drawing, one piano; not much larger than one of the two', () => {
  for (const once of ['function exTap(', 'function drawStaff(', 'function pianoVoice(', 'function render(', 'function drawMini(']) assert.equal(page.split(once).length, 2, once); assert.ok(page.length < chosen.length * 1.05 && page.length < 0.55 * (one.length + chosen.length), `${page.length} of ${chosen.length}`); assert.doesNotMatch(page, /@@/);
});
test('1357: the two pages are retired; the lessons and the one widget note show the new lines at the old heights; the Settings panel offers both settings', () => {
  for (const f of ['scale_build_one', 'scale_build_chosen']) { assert.ok(RETIRED.includes(`${DIR}${f}.html`)); assert.equal(fs.existsSync(path.join(VAULT, DIR, `${f}.html`)), false, f); }
  const text = (n: string): string => fs.readFileSync(path.join(VAULT, n), 'utf8'), shows = (note: string, line: string, height: number, up = ''): void => assert.equal(text(note).split(`\n${up}${PAGE}#${line}\n${up}${height}\n`).length, 2, `${note} ${line}`);
  shows('scales/building scales.md', 'scales=all', 688); shows('scales/modes and minor scales.md', 'scales=modes_and_minor', 759); shows('scales/natural minor scale.md', 'scale=natural_minor', 594); shows('scales/other scales.md', 'scales=other', 759); shows('scales/what a scale is (the major scale).md', 'scale=major', 594);
  const note = 'widgets/mt only/build a scale widget.md'; shows(note, 'scales=modes_and_minor&menu', 742); for (const [l, h] of [['scale=major', 594], ['scale=natural_minor', 594], ['scales=all', 688], ['scales=modes_and_minor', 759], ['scales=other', 759]] as const) shows(note, l, h, '> '); assert.match(text(note), /\| `scale` \|/); assert.match(text(note), /\| `scales` \|/); assert.equal(text(note).split('&dev\n').length, 2);
  for (const gone of ['build one scale widget', 'build a chosen scale widget']) { assert.equal(fs.existsSync(path.join(VAULT, `widgets/mt only/${gone}.md`)), false); assert.doesNotMatch(text('widgets/all widgets.md'), new RegExp(gone)); } assert.match(text('widgets/all widgets.md'), /\[\[build a scale widget/);
  assert.deepEqual(panelSettings(PAGE).map((s: unknown[]) => s[0]), ['scale', 'scales', 'menu', 'locked']);
});
