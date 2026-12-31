// 2026-12-31-1346 (stage f10) - the "Settings" panel of a widget page (scripts/dev/dev-panel.mjs): only with `dev` in the line; it offers every setting that widget-settings.json lists for the page, and the line it shows gives the same widget in a note.
// The look in real Chrome: scripts/dev/measure-dev-panel-1346.mjs.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { Window } from 'happy-dom';
import { SETTINGS } from '../scripts/dev/make-widget-partition.mjs';
import { controlOf, panelSettings, withDevPanel, withoutDevPanel } from '../scripts/dev/dev-panel.mjs';
import { audioStub } from './test-support/web-audio-stub.ts';
import { runPage } from './test-support/run-page-1346.ts';
import { undo1346 } from './test-support/undo-1346.ts';

const VAULT = path.resolve(import.meta.dirname, '../assets/vaults/music-theory'), PAGES = Object.keys(SETTINGS.pages), at = (page: string): any => SETTINGS.pages[page];
const read = (f: string) => fs.readFileSync(path.join(VAULT, f), 'utf8'), and = (line: string) => (line ? `${line}&dev` : 'dev');
const walk = (d = ''): string[] => fs.readdirSync(path.join(VAULT, d), { withFileTypes: true }).filter((e) => !e.name.startsWith('.')).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
/** The page, opened with this line. */
const live: any[] = [];
/** Close the windows opened so far; they are freed only when the test pauses (a window of the score is 1 MB, and there are hundreds). */
const rest = async (): Promise<void> => { for (const w of live.splice(0)) await w.happyDOM.close(); await new Promise((go) => setTimeout(go)); };
function open(page: string, line: string) {
  const html = read(page), errors: string[] = [], win: any = new Window({ url: `http://localhost/${line ? `#${line}` : ''}` }); win.addEventListener('error', (e: any) => errors.push(String(e.message ?? e)));
  const stub = audioStub(); win.AudioContext = stub.Ctx; win.__schedule = () => 1; win.setTimeout = () => 1; win.setInterval = () => 1; win.requestAnimationFrame = () => 1; let z = 7; win.Math.random = win.__earRandom = () => { z = (z * 16807) % 2147483647; return z / 2147483647; }; win.__restart = () => { z = 7; };
  live.push(win); const anew = runPage(win, html); assert.deepEqual(errors, [], `${page}#${line}`);
  const d = win.document, panel = () => d.getElementById('dev-panel');
  return { win, d, errors, get panel(): any { return panel(); }, line: () => panel().querySelector('code').textContent as string, control: (n: string) => panel().querySelector(`[data-setting="${n}"]`), anew: () => anew.count,
    widget: () => { panel()?.remove(); return d.body.innerHTML + [...d.querySelectorAll('select, input')].map((s: any) => `${s.id}=${s.value}`).join(' '); } };
}
const firstLine = (page: string): string => new RegExp(`^${page.replace(/[.]/g, '\\.')}(#\\S*)?$`, 'm').exec(walk('widgets').map((f) => read(f)).join('\n'))![1]?.slice(1) ?? '';

test('1346: every page of the list has the panel as the list says it now, one program for all, and no other page has it', () => {
  assert.equal(PAGES.length, 11); const programs = new Set<string>();
  for (const f of walk().filter((x) => x.endsWith('.html'))) { const html = read(f); if (!PAGES.includes(f)) { assert.ok(!html.includes('dev-panel'), f); continue; }
    assert.equal(withDevPanel(html, f), html, `${f}: run node scripts/dev/dev-panel.mjs --vault <vault>`); assert.equal(undo1346(html), withoutDevPanel(html)); assert.notEqual(undo1346(html), html); programs.add(/<script data-settings-panel>[^]*?<\/script>/.exec(html)![0].replace(/^ {2}var PAGE = .*$/m, '')); }
  assert.equal(programs.size, 1);
});
test('1346: the kind of control comes from the words of the list', () => {
  const c = (values: string, without = 'off') => controlOf({ name: 'x', values, without }).slice(1);
  assert.deepEqual(c('on'), ['on']); assert.deepEqual(c('40 to 240', '`100`'), ['number', '100', 40, 240]); assert.deepEqual(c('`a`, `b` or `c`', '`a`'), ['one', 'a', ['a', 'b', 'c']]);
  assert.deepEqual(c('`1` to `7`', '`2`'), ['number', '2', 1, 7]); assert.deepEqual(c('a letter, with `b` or `%23`', '`C`'), ['text', 'C']); assert.deepEqual(c('like `3/4` or `6/8`', '`4/4`'), ['text', '4/4']);
});
for (const page of PAGES) {
  const name = path.basename(page), listed = at(page).settings.map((s: any) => s.name).filter((n: string) => n !== 'dev');
  test(`1346: ${name}: without \`dev\` there is no panel, and the page is never written anew`, async () => {
    for (const line of [firstLine(page), ...at(page).settings.filter((s: any) => s.name !== 'dev').map((s: any) => s.try[1])]) { const p = open(page, line); assert.ok(p.panel === null, line); assert.ok(!p.d.querySelector('#dev-panel, [data-setting]')); assert.equal(p.anew(), 0, 'the page loads as it did'); await rest(); }
  });
  test(`1346: ${name}: with \`dev\` a folded "Settings" with one control for each listed setting, no tooltip, and the line without \`dev\``, async () => {
    const line = firstLine(page), p = open(page, and(line)); assert.equal(p.panel.tagName, 'DETAILS'); assert.equal(p.panel.open, false); assert.equal(p.panel.querySelector('summary').textContent, 'Settings');
    assert.deepEqual([...p.panel.querySelectorAll('[data-setting]')].map((e: any) => e.dataset.setting).slice(0, listed.length), listed, 'a listed setting the panel does not offer'); assert.equal(p.line(), page + (line ? `#${line}` : '')); assert.ok(!p.panel.querySelector('[title], i, em'));
    for (const e of p.panel.querySelectorAll('[data-setting]') as any) assert.ok(e.closest('label').textContent.trim().startsWith(e.dataset.setting), 'the control has its name'); assert.ok(p.d.body.lastElementChild === p.panel, 'under the widget'); await rest();          // elements are compared to true: a failed deepEqual of two would print the whole window
  });
  test(`1346: ${name}: the line it shows gives the same widget, for each setting of the list`, async () => {
    for (const line of [firstLine(page), ...at(page).settings.filter((s: any) => s.name !== 'dev').flatMap((s: any) => s.try)] as string[]) { const p = open(page, and(line)), shown = p.line(); assert.equal(shown, page + (line ? `#${line}` : '')); assert.equal(p.widget(), open(page, shown.slice(page.length + 1)).widget(), line); await rest(); }
  });
  test(`1346: ${name}: each control writes its setting, the widget starts anew as that line gives it in a note, and the panel stays open at that control`, async () => {
    for (const s of panelSettings(page) as any[]) {
      const line = firstLine(page), p = open(page, and(line)), e = p.control(s[0]), had = line.split('&').some((x) => x.split('=')[0] === s[0]), setting = () => p.line().slice(page.length + 1).split('&').filter(Boolean); let part: string; p.panel.open = true;
      if (s[1] === 'on') { e.checked = !had; part = s[0]; } else { const v = s[1] === 'one' ? s[3].find((x: string) => x !== e.value) : s[1] === 'number' ? String(s[3] + 1) : 'F#m&1 %'; e.value = v; part = `${s[0]}=${s[1] === 'text' ? 'F%23m%261%20%25' : v}`; }
      e.dispatchEvent(new p.win.Event('change')); assert.equal(p.anew(), 2, s[0]);
      const others = line.split('&').filter((x) => x && x.split('=')[0] !== s[0]), now = setting(); assert.deepEqual(now.filter((x: string) => x !== part), others, s[0]); assert.equal(now.includes(part), !(s[1] === 'on' && had), s[0]);
      if (s[1] === 'text') { await rest(); continue; } assert.deepEqual(p.errors, [], s[0]); assert.equal(p.d.querySelectorAll('#dev-panel').length, 1); assert.equal(p.panel.open, true); assert.equal(p.d.activeElement?.dataset?.setting, s[0]);
      if (s[1] !== 'on') { const f = p.control(s[0]), was = f.value; f.value = ''; f.dispatchEvent(new p.win.Event('change')); assert.deepEqual(setting(), others, 'an empty control takes the setting out'); const g = p.control(s[0]); g.value = was; g.dispatchEvent(new p.win.Event('change')); }
      const line2 = p.line().slice(page.length + 1); assert.equal(p.widget(), open(page, line2).widget(), `${s[0]}: ${line2}`);
      await rest();
    }
  });
}
test('1346: a setting of the line that has no row of its own (a rhythm row like the kick) gets a control too', () => {
  const p = open('music_instruments/resources/html/rhythm_show.html', 'meter=4/4&kick=x...|x...|x...|x...&snare=....|x...|....|x...&dev'); assert.equal(p.control('snare').value, '....|x...|....|x...');
});
test('1346: a choice in the page\'s own menu of uses (`menu`) is in the line and the controls of the panel too, which stays as open as it was', async () => {
  for (const [page, line, use] of [['circle_of_fifths/resources/html/circle_of_fifths.html', 'menu', 'exercise=inner_ring'], ['scales/resources/html/scale_build_one.html', 'scale=major&menu', 'scale=natural_minor'], ['scales/resources/html/scale_build_chosen.html', 'scales=modes_and_minor&menu', 'scales=all']] as const) for (const stands of [true, false]) {
    const p = open(page, and(line)), menu = p.d.getElementById('use'); p.panel.open = stands; menu.value = use; menu.dispatchEvent(new p.win.Event('change', { bubbles: true })); const now = p.d.getElementById('dev-panel'), [name, value] = use.split('='), q = open(page, `${use}&menu`);
    assert.equal(p.d.querySelectorAll('#dev-panel').length, 1); assert.equal(now.querySelector('code').textContent, `${page}#${use}&menu`); assert.equal(now.querySelector(`[data-setting="${name}"]`).value, value); assert.equal(now.open, stands); assert.equal(p.anew(), 1, 'the page changes itself'); now.remove(); assert.equal(p.widget(), q.widget()); await rest();
  }
});
test('1346: write in a field and press "Copy the line" at once: the press is not lost, the copied line has the new setting, and the widget follows after the press', async () => {
  const page = 'scales/resources/html/score_show.html', p = open(page, 'locked&key=C&scale=major&dev'), field = p.control('key'), later: any[] = [], copied: string[] = []; p.win.setTimeout = (f: any) => { later.push(f); return 1; }; p.panel.open = true;
  const press = (type: string, on: any): void => { on.dispatchEvent(new p.win.Event(type, { bubbles: true })); }, copy = p.panel.querySelector('button'); p.d.execCommand = () => { copied.push(p.d.activeElement.value); return true; };
  press('pointerdown', copy); field.value = 'G'; press('change', field); assert.equal(p.anew(), 1, 'the button stays under the pointer'); press('pointerup', copy); press('click', copy); assert.deepEqual(copied, [`${page}#locked&key=G&scale=major`]);
  assert.equal(p.anew(), 1); for (const f of later.splice(0)) f(); assert.equal(p.anew(), 2); assert.equal(p.panel.querySelector('button').textContent, 'Copied'); assert.equal(p.line(), copied[0]); assert.equal(p.widget(), open(page, 'locked&key=G&scale=major').widget()); await rest();
});
test('1346: in the vault only the example of each of these widgets has `dev`: one box in its note, no lesson', () => {
  const seen: string[] = []; for (const f of walk().filter((x) => x.endsWith('.md'))) for (const m of read(f).matchAll(/^(?:> ?)?([^\s#`|]+\.html)#(\S*)$/gm)) if (m[2]!.split('&').includes('dev')) { assert.match(f, /^widgets\//); assert.ok(m[0].startsWith('> '), f); seen.push(m[1]!); }
  assert.deepEqual(seen.sort(), [...PAGES].sort()); assert.equal(walk('widgets').filter((f) => f !== 'widgets/all widgets.md').length, 27);
});
