// 2026-11-30-1078 (CCQA, the two chapter notes) - the circle of fifths gadgets follow Obsidian's theme, keep their content off the left edge and sit centred in a wide column; the drawing's labels are readable on a narrow page; the first wheel lights no
// key before a choice. A sandboxed widget sees the app's theme through `prefers-color-scheme` (Obsidian: `.theme-dark { color-scheme: dark }`); what Chrome paints is measured by scripts/dev/measure-circle-gadgets.mjs.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { test } from 'node:test';
import { Window } from 'happy-dom';

const ROOT = path.resolve(import.meta.dirname, '..');
const VAULT = path.join(ROOT, 'assets/vaults/music-theory');
const LIVE = path.join(os.homedir(), 'projects/music-theory');
const source = fs.existsSync(path.join(LIVE, 'captions.json')) ? LIVE : VAULT;
const GADGETS = ['circle_of_fifths', 'circle_exercise_key_to_signature', 'circle_exercise_signature_to_key', 'circle_exercise_neighbours', 'circle_exercise_outer_ring', 'circle_exercise_inner_ring', 'circle_exercise_signature_counts', 'circle_exercise_hear_distance', 'circle_history_timeline'];

let generated: string | null = null;
function read(name: string): string {
  if (!generated) {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'circle-1078-')); process.on('exit', () => { try { fs.rmSync(tmp, { recursive: true, force: true }); } catch { /* the system cleans the temp directory */ } });
    fs.mkdirSync(path.join(tmp, 'scales/resources/html'), { recursive: true }); fs.copyFileSync(path.join(VAULT, 'scales/resources/html/scale_player.html'), path.join(tmp, 'scales/resources/html/scale_player.html')); fs.copyFileSync(path.join(source, 'captions.json'), path.join(tmp, 'captions.json'));
    const r = spawnSync(process.execPath, [path.join(ROOT, 'scripts/dev/make-circle-gadgets.mjs'), '--vault', tmp], { encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr);
    generated = path.join(tmp, 'circle_of_fifths/resources/html');
  }
  return fs.readFileSync(path.join(generated, `${name}.html`), 'utf8');
}
type Rule = { selectors: string[]; decls: Map<string, string> };
const rulesOf = (css: string): Rule[] => [...css.replace(/\/\*[\s\S]*?\*\//g, ' ').matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({ selectors: m[1].trim().split(',').map((s) => s.trim().replace(/\s+/g, ' ')), decls: new Map(m[2].split(';').map((d) => d.split(':').map((x) => x.trim()) as [string, string]).filter((d) => d.length >= 2 && d[0])) }));
/** The page's style text split in two: the one dark block, and everything else (media blocks for width are flattened away). */
function styles(h: string): { light: Rule[]; dark: Rule[]; darkAt: number; lastLightAt: number } {
  const all = [...h.matchAll(/<style>([\s\S]*?)<\/style>/g)];
  const darkOnes = all.filter((m) => /^\s*(\/\*[\s\S]*?\*\/\s*)?@media \(prefers-color-scheme: dark\)\s*\{/.test(m[1]));
  assert.equal(darkOnes.length, 1, 'exactly one dark block, in a style of its own');
  const inner = darkOnes[0][1].replace(/\/\*[\s\S]*?\*\//g, ' ').trim().replace(/^@media \(prefers-color-scheme: dark\)\s*\{/, '').replace(/\}\s*$/, '');
  const light = all.filter((m) => m !== darkOnes[0]).map((m) => m[1].replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/@media[^{]*\{((?:[^{}]*\{[^{}]*\})*)\s*\}/g, '$1'));
  return { light: rulesOf(light.join('\n')), dark: rulesOf(inner), darkAt: darkOnes[0].index!, lastLightAt: Math.max(...all.filter((m) => m !== darkOnes[0]).map((m) => m.index!)) };
}
const luminance = (hex: string): number => { const h = hex.length === 4 ? [...hex.slice(1)].map((c) => c + c).join('') : hex.slice(1); const [r, g, b] = [0, 2, 4].map((i) => { const v = parseInt(h.slice(i, i + 2), 16) / 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const hexIn = (v: string): string | null => /#[0-9A-Fa-f]{6}\b|#[0-9A-Fa-f]{3}\b/.exec(v)?.[0] ?? null;
/** `body .fig-cap .t` in the dark block answers for `.fig-cap .t`. */
const bare = (s: string): string => s.replace(/^:where\(\.counting\) /, '').replace(/^body /, '');          // 1333: `:where()` says where a rule counts and adds no weight: the dark rule for the same thing still wins

for (const name of GADGETS) {
  test(`${name}: dark theme: the page and its words turn, and every light fill or dark ink written as a colour has a dark rule`, () => {
    const { light, dark } = styles(read(name));
    const root = (rules: Rule[]): Map<string, string> => new Map(rules.filter((r) => r.selectors.includes(':root')).flatMap((r) => [...r.decls]));
    const lightVars = root(light), darkVars = root(dark);
    for (const v of ['--paper', '--ink', '--muted', '--axis', '--chip', '--highlight', '--accent', '--wrong']) assert.ok(lightVars.has(v) && darkVars.has(v), `${v} has a dark value`);
    assert.ok(luminance(darkVars.get('--paper')!) < 0.05, 'a dark page'); assert.ok(luminance(darkVars.get('--ink')!) > 0.5, 'light words'); assert.ok(luminance(darkVars.get('--muted')!) > 0.3);
    const darkSelectors = new Set(dark.flatMap((r) => r.selectors.map(bare)));
    const missing: string[] = [];
    for (const r of light) for (const [prop, value] of r.decls) {
      const hex = hexIn(value); if (!hex || r.selectors.includes(':root')) continue;
      const lightFill = /^(fill|background|background-color)$/.test(prop) && luminance(hex) > 0.4, darkInk = /^(color|fill|stroke)$/.test(prop) && luminance(hex) < 0.15;
      if (lightFill || darkInk) for (const s of r.selectors) if (!darkSelectors.has(bare(s))) missing.push(`${s} { ${prop}: ${value} }`);
    }
    assert.deepEqual(missing, []);
    if (/fill: "#2B2B2B"/.test(read(name))) assert.ok(darkSelectors.has('#staff path'), 'the clef is drawn in a fixed ink');
  });
  test(`${name}: the dark block comes after every other style; the content keeps off the left edge and sits centred in a wide column, 460 px wide at most`, () => {
    const h = read(name); const { light, darkAt, lastLightAt } = styles(h);
    assert.ok(darkAt > lastLightAt, 'later rules win: the dark block is last');
    const of = (selector: string): Map<string, string> => new Map(light.filter((r) => r.selectors.includes(selector)).flatMap((r) => [...r.decls]));
    const timeline = name.includes('circle_history_timeline');          // 2026-12-11-1145 (R7, deliberate): the timeline's margins are a third of what they were; the pin below is every other gadget's, and they are unchanged
    if (timeline) { assert.match(h, /\n  body \{ padding: 0 max\(3px, calc\(\(100vw - 460px\) \/ 6\)\); \}[^\n]*\n  @media \(max-width: 400px\) \{ body \{ padding: 0 2px; \} \}[^\n]*\n  @media \(max-width: 219px\) \{ body \{ padding: 0; \} \}/, 'a third of the old margin, 2 px on a phone, none in the narrowest embeds'); assert.equal(of('.wrap').get('max-width'), 'none', 'the strip fills the frame'); }
    const ring = /circle_exercise_(outer|inner)_ring/.test(name);          // 2026-12-11-1146 (driver, fill the block): the panel of the two ring exercises fills its block; its rows keep 460 px, centred
    if (ring) { assert.equal(of('.wrap').get('max-width'), 'none', 'the panel fills its block'); assert.match(h, /\.wrap > #notestrip, \.wrap > #bank, \.wrap > #feedback \{ max-width: 460px; margin-left: auto; margin-right: auto; \}/, 'its rows stay 460 px wide, centred'); assert.match(h, /\n  body \{ padding: 0 10px; \}/); }
    else if (!timeline) { assert.match(h, /\n  body \{ padding: 0 10px; \}[^\n]*\n  @media \(max-width: 400px\) \{ body \{ padding: 0 6px; \} \}[^\n]*\n  @media \(max-width: 219px\) \{ body \{ padding: 0; \} \}/, '10 px, 6 on a phone, none in the narrowest embeds');
      assert.equal(of('.wrap').get('max-width'), '460px', 'the width the embed heights were measured at: wider grows them'); }
    assert.equal(of('.wrap').get('margin'), '0 auto');
    assert.equal(of('body .fig-cap').get('max-width'), '460px'); assert.equal(of('body .fig-cap').get('margin-left'), 'auto'); assert.equal(of('body .fig-cap').get('margin-right'), 'auto');
  });
}

test('the explorer lights no key before a choice, as its words say; a choice lights it, and Play waits for one', () => {
  const h = read('circle_of_fifths'); const errors: string[] = []; const win: any = new Window({ url: 'http://localhost/' });
  win.console.error = (...a: unknown[]) => { errors.push(a.map(String).join(' ')); };
  const m = /<script>([\s\S]*?)<\/script>/.exec(h)!; win.document.write(h.replace(m[0], '')); win.eval(m[1]);
  const doc = win.document; const n = (s: string): number => doc.querySelectorAll(s).length; const words = (id: string): string => doc.getElementById(id).textContent;
  assert.deepEqual(errors, []);
  // 2026-12-23-1234 (deliberate): the explorer draws twelve grey seats outside the two rings now (a picture, `.seg.aug`); the seats of the wheel are the 24 that are not that ring.
  assert.equal(n('.seg.aug'), 12);
  assert.deepEqual([n('.seg') - n('.seg.aug'), n('.seg.lit'), n('.seg.nb'), n('.seg.opp'), n('.key.lit'), n('.key.tonic')], [24, 0, 0, 0, 0, 0]);
  assert.deepEqual([words('change'), words('title'), words('detail'), doc.getElementById('play').disabled], ['Choose a key on the wheel.', '', '', true]);
  assert.equal(n('#staff .staffline'), 5, 'the bare staff'); assert.equal(n('#staff text'), 0);
  doc.querySelector('.seg.major[data-sector="1"]').dispatchEvent(new win.MouseEvent('click', { bubbles: true }));
  assert.deepEqual([n('.seg.major.lit'), n('.key.lit') >= 8, doc.getElementById('play').disabled], [1, true, false]);
  assert.match(words('title'), /^G major, relative minor E minor/); assert.equal(words('change'), 'Choose a key on the wheel.', 'the instruction stays: nothing writes it (2026-11-25-1041)'); assert.match(words('detail'), /^Neighbours: /);
});

test('the drawing of the fifths on a line: on a narrow page every label is at least 10 px (a 360 px page gives it a column of 328 px), and a wide one is as it was', () => {
  const svg = fs.readFileSync(path.join(VAULT, 'circle_of_fifths/resources/images/fifths_on_a_line.svg'), 'utf8');
  const width = Number(/<svg[^>]*\bwidth="(\d+)"/.exec(svg)![1]);
  const labels = [...svg.matchAll(/<text class="(arrowlabel|arrowwhere|keylabel|octave)"[^>]*>/g)];
  assert.ok(labels.length >= 28, `${labels.length} labels`); assert.doesNotMatch(svg, /<style/, 'no style element in the drawing (1041)');
  for (const [tag, cls] of labels.map((m) => [m[0], m[1]])) {
    const written = Number(/ font-size="([\d.]+)"/.exec(tag)![1]); const c = / style="font-size:clamp\(([\d.]+)px,calc\(([\d.]+)px - ([\d.]+)vw\),([\d.]+)px\)"/.exec(tag); assert.ok(c, `${cls}: its own size for narrow pages: ${tag}`);
    const [low, at, slope, high] = c!.slice(1).map(Number); const unitsAt = (column: number): number => Math.min(high, Math.max(low, at - slope * column / 100));          // 1vw inside an <img> is 1 % of the drawn width
    assert.ok(unitsAt(328) * 328 / width >= 10, `.${cls}: ${(unitsAt(328) * 328 / width).toFixed(1)} px at 328`); assert.ok(unitsAt(360) * 360 / width >= 10, `.${cls} at 360`);
    for (const wide of [460, 600, 800]) assert.ok(Math.abs(unitsAt(wide) - written) < 0.05, `.${cls}: ${unitsAt(wide)} at ${wide}, written ${written}`);
  }
});
