// 2026-12-29-1323 - scripts/dev/widget-settings.json lists what each page takes after its `#`. Held to the pages (a listed setting changes the picture, the words, the state or the sound) and to the vault (a line with a setting that is not listed is an error).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { Window } from 'happy-dom';
import { SETTINGS, namesOf, unlisted } from '../scripts/dev/make-widget-partition.mjs';
import { audioStub } from './test-support/web-audio-stub.ts';

const VAULT = path.resolve(import.meta.dirname, '../assets/vaults/music-theory'), PAGES = Object.entries(SETTINGS.pages as Record<string, any>);
const walk = (d = ''): string[] => fs.readdirSync(path.join(VAULT, d), { withFileTypes: true }).filter((e) => !e.name.startsWith('.')).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)])), FILES = walk();
const lines = FILES.filter((f) => f.endsWith('.md')).flatMap((note) => [...fs.readFileSync(path.join(VAULT, note), 'utf8').matchAll(/^(?:> ?)?```html-embed\n(?:> ?)?([^\s#]+)(#\S*)?$/gm)].map((m) => ({ note, page: m[1]!, hash: m[2] ?? '' })));
/** What a person sees and hears of the page with this line: its markup, the choices of its lists, and what its Play starts. */
function seen(page: string, line: string): string {
  const html = fs.readFileSync(path.join(VAULT, page), 'utf8'), errors: string[] = [], win: any = new Window({ url: `http://localhost/${line ? `#${line}` : ''}` }); win.addEventListener('error', (e: any) => errors.push(String(e.message ?? e)));
  const stub = audioStub(); (stub.Ctx.prototype as any).close = () => {}; win.AudioContext = stub.Ctx; win.Float32Array = Float32Array; win.__schedule = () => 1; win.setTimeout = () => 1; win.setInterval = () => 1; win.requestAnimationFrame = () => 1; let z = 7; win.Math.random = win.__earRandom = () => { z = (z * 16807) % 2147483647; return z / 2147483647; };
  win.document.write(html.replace(/<script>[\s\S]*?<\/script>/g, '')); for (const m of html.matchAll(/<script>([\s\S]*?)<\/script>/g)) win.eval(m[1]!); assert.deepEqual(errors, [], `${page}#${line}`);
  const d = win.document, look = d.body.innerHTML + [...d.querySelectorAll('select, input')].map((s: any) => `${s.id}=${s.value}`).join(' '); const play = [...d.querySelectorAll('button')].find((b: any) => /play/i.test(`${b.textContent} ${b.getAttribute('aria-label') ?? ''} ${b.id}`) && !b.disabled) as any; play?.click();
  const out = `${look}\n${stub.all.map((hz, i) => `${hz.toFixed(2)}@${stub.allTimes[i]!.toFixed(4)}`).join(' ')}`; win.happyDOM.abort?.(); return out;
}
for (const [page, { settings }] of PAGES) test(`1323: ${path.basename(page)}: each of its ${settings.length} settings changes what the page shows or plays`, () => {
  assert.ok(FILES.includes(page), page); assert.equal(new Set(settings.map((s: any) => s.name)).size, settings.length);
  for (const s of settings) {
    for (const k of ['name', 'values', 'without', 'does']) assert.ok(typeof s[k] === 'string' && s[k].length > 0 && s[k].length <= 150 && !/[|\n]/.test(s[k]), `${s.name}: ${k}`);
    const [a, b] = s.try as [string, string]; assert.ok(namesOf(b).includes(s.name) || namesOf(a).includes(s.name), `${s.name}: its two lines are about it`); assert.deepEqual([unlisted(page, `#${a}`), unlisted(page, `#${b}`)], [[], []]);
    const one = seen(page, a), two = seen(page, b); assert.equal(seen(page, a), one, `${s.name}: the same line gives the same page`); assert.notEqual(two, one, `${page}: ${s.name} changes nothing: #${a} and #${b}`); assert.doesNotMatch(two, /There is no |This page needs|Nothing to show yet/, `#${b}`);
  }
});
test('1323: a setting the page does not know changes nothing or is refused (so the test above can fail)', () => {
  const p = 'triads/resources/html/triad_page.html'; assert.equal(seen(p, 'tab=scale'), seen(p, 'tab=scale&nothing=here'));
});
test('1323: every setting in an embed line of the vault is in the list, and every page that takes a line has one', () => {
  const used = lines.filter((l) => l.hash); assert.ok(used.length >= 60, `${used.length}`); for (const l of used) assert.deepEqual(unlisted(l.page, l.hash), [], `${l.note}: ${l.page}${l.hash}`);
  assert.deepEqual(unlisted('triads/resources/html/triad_page.html', '#tab=scale&colour=red'), ['colour']); assert.deepEqual(unlisted('scales/resources/html/scale_player.html', '#key=C'), ['key'], 'a page that takes none');
});
test('1323: no page reads its line and is not in the list: `look`, the drawing style, is the only setting of the others', () => {
  const reads = FILES.filter((f) => f.endsWith('.html')).filter((f) => fs.readFileSync(path.join(VAULT, f), 'utf8').split('\n').some((l) => /location\.hash/.test(l) && !/\blook=/.test(l))); assert.deepEqual(reads.sort(), PAGES.map(([p]) => p).sort());
  const looks = FILES.filter((f) => f.endsWith('.html') && /\[#&\]look=/.test(fs.readFileSync(path.join(VAULT, f), 'utf8'))); assert.equal(looks.length, 15); assert.equal(SETTINGS.everywhere[0].name, 'look'); const differ = looks.filter((f) => seen(f, '') !== seen(f, 'look=classic')); assert.ok(differ.length >= 8, `${differ.length}: the others draw their staff only after a press`);
});
