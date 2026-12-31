// 2026-12-28-1311 - the Triad widget: `triad_page.html` has the six triad pages as six tabs, and `#tab=<tab>&locked` stands for each of the older pages. It comes from their own templates (make-triad-page.mjs).
//   * each old page against its tab, both run in a DOM: the same page after every pick of every menu and every press, and the same sounds;
//   * the tabs: one in the document at a time, a tab that is left keeps its state and falls silent; `locked` has no tab row;
//   * the other settings (key, kind, scale, degree) open the page where the old one gets by hand; a word that is not there is refused in one sentence;
//   * at most 130 KB (the driver's limit); the older pages keep their bytes.
// How it LOOKS (the same pixels, the same height) is measured in real Chrome: scripts/dev/measure-merged-pages.mjs.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { Window } from 'happy-dom';

import { TRIAD_FILES, buildTriadGadget } from '../scripts/dev/make-triad-gadgets.mjs';
import { TRIAD_PAGE, TRIAD_TABS, buildTriadPage, needed, statements } from '../scripts/dev/make-triad-page.mjs';
import { TRIAD_PLAYER_FILES, buildTriadPlayer } from '../scripts/dev/make-triad-player.mjs';
import { partition, readVault } from '../scripts/dev/make-widget-partition.mjs';
import { pagePath } from '../scripts/dev/retired-pages.mjs';
import { audioStub } from './test-support/web-audio-stub.ts';

const VAULT = path.resolve(import.meta.dirname, '../assets/vaults/music-theory'), read = (f: string): string => fs.readFileSync(pagePath(path.join(VAULT, f)), 'utf8'), page = (): string => read(TRIAD_PAGE), IDS = Object.keys(TRIAD_TABS), oldOf = (id: string): string => (TRIAD_TABS as any)[id][1];
function open(html: string, hash = ''): any {
  const errors: string[] = [], win: any = new Window({ url: `http://localhost/${hash}` }); win.console.error = (...a: unknown[]) => { errors.push(a.map(String).join(' ')); }; win.addEventListener('error', (e: any) => errors.push(String(e.message ?? e)));
  const stub = audioStub(); let closed = 0; (stub.Ctx.prototype as any).close = () => { closed++; }; win.AudioContext = stub.Ctx; win.Float32Array = Float32Array; win.__schedule = () => 1; win.setTimeout = () => 1;
  let seed = 7; win.__earRandom = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };                      // the exercises ask the same questions on both pages
  win.document.write(html.replace(/<script>[\s\S]*?<\/script>/, '')); win.eval(/<script>([\s\S]*?)<\/script>/.exec(html)![1]!); return { win, d: win.document, errors, stub, closed: () => closed };
}
/** What a tab shows: every thing that has an id, by its name, whatever row it stands in. 2026-12-29-1323a (deliberate): the six tabs share one skeleton, so the rows, the height of the keys and the place of the staff in its drawing are the skeleton's (src/triad-tabs-1323a.test.ts);
 *  2026-12-31-1354 (deliberate): the link to the wheel also says where the wheel goes back to (`back`), which the old page did not.
 *  on the staff a height is counted from its bottom line. Everything else is the old page's, letter by letter. */
const ROWS = ['controls', 'top', 'text', 'inst', 'plays'], seen = (p: any): string => [...p.d.querySelectorAll('.wrap [id]')].filter((n: any) => !ROWS.includes(n.id)).map((n: any) => {
  const zero = Number(p.d.querySelector('#staff .staffline')?.getAttribute('y1') ?? 0), low = (v: string): string => (Number(v) - zero).toFixed(2); if (n.id === 'strip') return n.outerHTML.replace(/ (?:height|viewBox)="[^"]*"/g, '');
  return n.id === 'staff' || n.closest('#staff') ? n.outerHTML.replace(/ viewBox="[^"]*"/, '').replace(/ (y|cy|y1|y2)="([^"]*)"/g, (_: string, a: string, v: string) => ` ${a}="${low(v)}"`).replace(/translate\(([^ )]+) ([^)]+)\)/g, (_: string, x: string, y: string) => `translate(${x} ${low(y)})`) : n.outerHTML;
}).sort().join('\n').replace(/>\s+</g, '><').replace(/&amp;back=[^"]*/g, ''), heard = (p: any): string => p.stub.all.map((hz: number, i: number) => `${hz.toFixed(4)}@${p.stub.allTimes[i]}`).join(' ');
/** The same button or chord on the other page: by its id, or by its place in the box that has one. */
const nameOf = (n: any): string => n.id || `${n.closest('[id]').id}/${[...n.parentNode.children].indexOf(n)}`, twin = (p: any, sel: string, n: any): any => [...p.d.querySelectorAll(sel)].find((x: any) => nameOf(x) === nameOf(n));
const change = (p: any, id: string, i: number): void => { const s = p.d.getElementById(id); s.value = s.options[i].value; s.dispatchEvent(new p.win.Event('change', { bubbles: true })); };
const PLAYER: [string, string[], number][] = [['kinds', ['tonic'], 12], ['scale', ['tonic', 'scale', 'instrument'], 26], ['degree', ['tonic', 'scale', 'instrument', 'degree'], 33]];
for (const [id, menus, most] of PLAYER) test(`1311: ${path.basename(oldOf(id))} is triad_page.html#tab=${id}&locked: the same page after every pick and every press, the same sounds`, () => {
  const a = open(read(oldOf(id))), b = open(page(), `#tab=${id}&locked`), both = (f: (p: any) => void, what: string): void => { f(a); f(b); assert.equal(seen(b), seen(a), what); }; assert.deepEqual([a.errors, b.errors], [[], []]); assert.equal(seen(b), seen(a), 'as it opens'); assert.equal(b.d.title, a.d.title);
  assert.deepEqual([...b.d.querySelectorAll('select')].map((s: any) => s.id), menus); let picks = 0;
  const press = (what: string): void => { const n = a.d.querySelectorAll('button').length; for (let i = 0; i < n; i++) both((p) => twin(p, 'button', a.d.querySelectorAll('button')[i]).click(), `${what}: button ${i}`); };
  press('opened'); const keys = a.d.querySelectorAll('.key').length; assert.equal(keys, 25); for (let i = 0; i < keys; i++) both((p) => p.d.querySelectorAll('.key')[i].dispatchEvent(new p.win.MouseEvent('click', { bubbles: true })), `key ${i}`);
  for (const m of menus) for (let i = 0; i < a.d.querySelectorAll(`#${m} option`).length; i++) { both((p) => change(p, m, i), `${m} ${i}`); press(`${m} ${i}`); picks++; if (m === 'instrument' && a.d.querySelector('.dot')) both((p) => p.d.querySelector('.dot').dispatchEvent(new p.win.MouseEvent('click', { bubbles: true })), `${m} ${i}: a dot`); }
  assert.ok(picks >= most, `${picks} picks`); assert.equal(heard(b), heard(a)); assert.ok(b.stub.all.length > 100); assert.deepEqual([a.errors, b.errors], [[], []]);
});
for (const id of ['key', 'build', 'ear']) test(`1311: ${path.basename(oldOf(id))} is triad_page.html#tab=${id}&locked: the same page through 400 presses on the three levels, right and wrong answers, the same sounds`, () => {
  const a = open(read(oldOf(id))), b = open(page(), `#tab=${id}&locked`); assert.deepEqual([a.errors, b.errors], [[], []]); assert.equal(seen(b), seen(a), 'as it opens'); assert.equal(b.d.title, a.d.title);
  let r = 11; const rnd = (n: number): number => { r = (r * 48271) % 2147483647; return r % n; }, words = new Set<string>();
  const SEL = 'button:not([disabled]), .chord', targets = (p: any): any[] => [...p.d.querySelectorAll(SEL)];
  for (let i = 0; i < 400; i++) {
    const n = targets(a).length; assert.equal(targets(b).length, n); const k = i % 7 === 0 ? targets(a).findIndex((x: any) => x.id === 'next') : rnd(n), what = `press ${i}: ${targets(a)[k].id || targets(a)[k].textContent}`;
    const t = targets(a)[k], u = twin(b, SEL, t); assert.ok(u, what); for (const [p, x] of [[a, t], [b, u]]) x.dispatchEvent(new p.win.MouseEvent('click', { bubbles: true })); assert.equal(seen(b), seen(a), what); words.add(a.d.getElementById('sr').textContent.split(/[ .:]/)[0]);
  }
  assert.ok(words.size > 5, [...words].join(' ')); assert.ok(b.stub.all.length > 50); assert.equal(heard(b), heard(a)); assert.deepEqual([a.errors, b.errors], [[], []]);
});
test('1311: the six tabs: one stands in the document at a time, a tab that is left keeps its state and falls silent, and each opens as its old page does', () => {
  const p = open(page()), tabs = (): any[] => [...p.d.querySelectorAll('#tabs button')], on = (): string => tabs().filter((t) => t.getAttribute('aria-selected') === 'true').map((t) => t.textContent).join(), go = (t: string): void => tabs().find((x) => x.textContent === t).click();
  assert.deepEqual(tabs().map((t) => t.textContent), ['Kinds', 'Scale', 'Degree', 'Key', 'Build', 'Ear']); assert.equal(on(), 'Kinds');
  for (const id of IDS) { const label = (TRIAD_TABS as any)[id][0]; go(label); assert.equal(on(), label); assert.equal(p.d.querySelectorAll('.wrap').length, 1); assert.equal(p.d.querySelectorAll('#room > style').length, 1); assert.equal(seen(p), seen(open(read(oldOf(id)))), id); assert.equal(p.d.title, open(read(oldOf(id))).d.title); }
  p.d.getElementById('next').click(); const asked = seen(p), before = p.closed(); go('Scale'); assert.equal(p.closed(), before + 1, 'the ear tab is silent'); change(p, 'tonic', 4); const scale = seen(p); go('Ear'); assert.equal(seen(p), asked); go('Scale'); assert.equal(seen(p), scale); go('Scale'); assert.equal(seen(p), scale);
  p.win.dispatchEvent(new p.win.Event('resize')); assert.equal(seen(p), scale); assert.deepEqual(p.errors, []);
  for (const id of IDS) { const q = open(page(), `#tab=${id}`); assert.equal([...q.d.querySelectorAll('#tabs button')].filter((t: any) => t.getAttribute('aria-selected') === 'true').map((t: any) => t.textContent).join(), (TRIAD_TABS as any)[id][0]); assert.equal(open(page(), `#tab=${id}&locked`).d.getElementById('tabs'), null); }
});
test('1311: the other settings: the page opens where the menus of the old page lead; they belong to the tab the line names', () => {
  const names = (hash: string): string => { const p = open(page(), hash), s = p.win.__tp.state(); assert.deepEqual(p.errors, [], hash); return s.names.join(' '); };
  assert.deepEqual(['', '#tab=scale', '#tab=degree', '#tab=degree&degree=5', '#tab=degree&key=G&scale=minor&degree=3', '#tab=kinds&kind=augmented&key=F%23', '#tab=scale&key=Eb', '#key=Cb&kind=major'].map(names), ['C E♭ G', 'C E G', 'D F A', 'G B D', 'B♭ D F', 'F♯ A♯ C×', 'E♭ G B♭', 'B D♯ F♯']);
  const p = open(page(), '#tab=degree&key=G&scale=minor&degree=3'); assert.deepEqual(['tonic', 'scale', 'degree'].map((id) => p.d.getElementById(id).value), ['4,0', 'minor', '2']);
  p.d.querySelectorAll('#tabs button')[1].click(); assert.deepEqual(['tonic', 'scale'].map((id) => p.d.getElementById(id).value), ['0,0', 'major']);
});
test('1311: a word that is not there is refused in one sentence, and nothing else is shown', () => {
  for (const [hash, want] of [['#tab=toString', 'There is no tab "toString" here. Write tab=kinds, tab=scale, tab=degree, tab=key, tab=build or tab=ear.'], ['#tab=kinds&kind=big', 'There is no kind "big" here. Write kind=major, kind=minor, kind=diminished or kind=augmented.'], ['#tab=scale&locked&scale=blues', 'There is no scale "blues" here. Write scale=major, scale=dorian, scale=phrygian, scale=lydian, scale=mixolydian, scale=minor, scale=locrian, scale=harmonic or scale=melodic.'], ['#tab=degree&degree=8', 'There is no degree "8" here. Write a number from 1 to 7.'], ['#key=H', 'There is no key "H" here. Write a letter from A to G, with # or b.']]) {
    const p = open(page(), hash); assert.equal(p.d.getElementById('room').textContent, want); assert.equal(p.d.querySelectorAll('#tabs button, .wrap').length, 0, hash); assert.deepEqual(p.errors, [], hash);
  }
});
test('1311: the page is what its generator writes, at most 130 KB; the older pages keep their bytes', () => {
  assert.equal(page(), buildTriadPage(VAULT)); assert.ok(Buffer.byteLength(page()) <= 130000, `${Buffer.byteLength(page())} bytes`);
  for (const f of TRIAD_PLAYER_FILES) assert.equal(read(f), buildTriadPlayer(VAULT, f), f); for (const f of TRIAD_FILES) assert.equal(read(f.file), buildTriadGadget(VAULT, f), f.file);
});
test('1311: the generator takes of a core what a tab uses, with what that uses, and no more', () => {
  const list = statements('  // a word\n  var A = 1, B = 2;\n  function f(x) {\n    return g(x) + A;\n  }\n  function g(x) { return x; }\n  function h() { return f(1); }'); assert.deepEqual(list.map((s) => s.names), [['A', 'B'], ['f'], ['g'], ['h']]);
  assert.deepEqual(needed(list, 'f(2)').map((s) => s.names[0]), ['A', 'f', 'g']); assert.deepEqual(needed(list, 'B').map((s) => s.names[0]), ['A']); assert.deepEqual(needed(list, 'nothing'), []);
});
test('1311: the showroom lists the six pages until the lessons switch, then one entry in their place, with every lesson', () => {
  const v: any = readVault(VAULT), note = 'widgets/mt only/triad widget.md', pages = (t: string): string[] => [...t.matchAll(/^(?:> )?(\S+\.html\S*)$/gm)].map((m) => path.basename(m[1]!)), shown: any = { ...v.shown, [TRIAD_PAGE]: [...(v.shown[TRIAD_PAGE] ?? [])] };
  for (const id of IDS) { const f = oldOf(id); for (const a of shown[f] ?? []) shown[TRIAD_PAGE].push({ note: a.note, height: a.height, hash: `#tab=${id}&locked` }); delete shown[f]; }
  const then = (partition({ ...v, shown }) as any)[note], list = pages(then); assert.equal(list.filter((p) => p.startsWith('triad_page')).length, 8, '2026-12-29-1323 (deliberate): at the top, and each of the six tabs alone as a variant; 1346 (deliberate): and the one with its Settings panel'); assert.equal(list.filter((p) => IDS.some((id) => p.startsWith(path.basename(oldOf(id))))).length, 0);
  assert.match(then, /triad_page\.html#tab=scale\n558\ncaption: Six tabs: [^\n]{40,110}\n/, 'with all six tabs, as high as the tallest of them (558 since 1323a and 1330)'); for (const n of ['building a triad', 'hearing triads', 'naming triads']) assert.match(then, new RegExp(`Taught in [^\\n]*\\[\\[${n}\\]\\]`));
});
