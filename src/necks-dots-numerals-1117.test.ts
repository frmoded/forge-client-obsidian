// 2026-12-06-1117 (the driver, R1 items 1 to 3 on `triads/stacking thirds`) - two things. A. The necks of a `forge-scale` block draw the position dots of THEIR instrument's own widget in the vault (guitar and lute: single dots at 3 5 7 9 and a double dot
// at 12; mandolin: 3 5 7 10 and a double dot at 12; none of the widgets goes past fret 12 or 15, so 15 stays a single dot on all three), at the widget's size (r 5) and look (the text colour at 0.16, behind the strings, never a click target), in every mode that
// draws a neck. B. `numerals: no` (mode: triad only; yes is the default and draws what it always drew): no Roman numeral anywhere, every other word stays.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { test } from 'node:test';
import { Window } from 'happy-dom';

import { INSTRUMENTS, neckInlays, type Instrument } from './guitar-core.ts';
import { mountScaleBlock } from './scale-explorer-dom.ts';
import { parseScaleExplorerSource } from './scale-explorer-core.ts';
import { TRIAD_LEGEND, triadOfDegree, triadReadout } from './triad-mode-core.ts';

const SVG = 'http://www.w3.org/2000/svg';
function mount(source: string) {
  const win: any = new Window({ url: 'http://localhost/' });
  const el = win.document.createElement('div'); win.document.body.appendChild(el);
  const sound = { play: () => {}, stop: () => {} };
  const renderStaff = async (host: any, xml: string) => {
    const svg = win.document.createElementNS(SVG, 'svg');
    for (let i = 0; i < (xml.match(/<pitch>/g) ?? []).length; i++) { const n = win.document.createElementNS(SVG, 'g'); n.setAttribute('class', 'note'); svg.appendChild(n); }
    host.appendChild(svg);
  };
  mountScaleBlock(el, source, { sound, renderStaff });
  const qa = (sel: string, root: any = el) => [...root.querySelectorAll(sel)] as any[];
  return { win, el, qa, q: (sel: string) => el.querySelector(sel) as any, tick: () => new Promise((r) => setTimeout(r, 0)) };
}
const BLOCKS: Record<string, (i: Instrument) => string> = {
  scale: (i) => `show: piano, ${i}`,
  chord: (i) => `mode: chord\nshow: piano, ${i}`,
  free: (i) => `mode: free\nshow: piano, ${i}`,
  triad: (i) => `mode: triad\nshow: piano, staff, ${i}`,
};

// ---- A. the dots ---------------------------------------------------------------------------------------------------------------------------------------------------------------

test('1117 the plan: guitar and lute 3 5 7 9 15 single (between the 3rd and 4th course from the low one) and a double dot at 12 (the gaps above and below it); mandolin 3 5 7 10 15 and a double at 12 (the top gap and the middle one)', () => {
  const key = (i: Instrument) => neckInlays(i).map((d) => `${d.fret}:${d.gap}`).join(' ');
  assert.equal(key('guitar'), '3:2 5:2 7:2 9:2 12:3 12:1 15:2');
  assert.equal(key('lute'), key('guitar'), 'the lute\'s own widget draws the guitar\'s dots (six courses)');
  assert.equal(key('mandolin'), '3:1 5:1 7:1 10:1 12:2 12:1 15:1');
});

test('1117 the plan IS what the vault\'s own widgets draw (the bundled copies): a drift in a widget fails here', () => {
  const dir = 'assets/vaults/music-theory/music_instruments/resources/html';
  const man = fs.readFileSync(`${dir}/mandolin_fretboard.html`, 'utf8');
  assert.match(man, /var INLAY_FRETS = \[3, 5, 7, 10, 12, 15\];/);
  assert.match(man, /if \(f === 12\) \{ out\.push\(\{ fret: f, between: \[2, 3\] \}\); out\.push\(\{ fret: f, between: \[1, 2\] \}\); \}\s*else out\.push\(\{ fret: f, between: \[1, 2\] \}\);/);
  for (const name of ['guitar', 'lute']) {
    const h = fs.readFileSync(`${dir}/${name}_fretboard.html`, 'utf8');
    assert.match(h, /\[3, 5, 7, 9\]\.forEach\(function \(f\) \{\s*\/\/ single inlay dots\s*el\("circle", \{ cx: posX\(f\), cy: \(stringY\(2\) \+ stringY\(3\)\) \/ 2, r: 5/, `${name}: singles at 3 5 7 9 between courses 2 and 3`);
    assert.match(h, /\[1\.5, 3\.5\]\.forEach\(function \(i\) \{\s*\/\/ double inlay at the octave\s*el\("circle", \{ cx: posX\(12\), cy: TOP \+ i \* GAP, r: 5/, `${name}: the double dot at 12`);
  }
});

for (const [mode, src] of Object.entries(BLOCKS)) for (const inst of INSTRUMENTS) {
  test(`1117 ${mode} mode, ${inst}: the neck draws its instrument's dots at its frets and gaps, r 5, behind the strings, not a click target`, async () => {
    const m = mount(src(inst)); await m.tick();
    const neck = m.q('.forge-scale-guitar'); assert.ok(neck, 'a neck is drawn');
    const svg = neck.querySelector('svg');
    const inlays = m.qa('circle.forge-guitar-inlay', neck);
    assert.equal(inlays.length, neckInlays(inst).length);
    const open = m.qa('text.forge-guitar-open-label', neck).map((t: any) => Number(t.getAttribute('y')) - 4);   // course 0 (the low one) first
    const numberX = new Map(m.qa('text.forge-guitar-fret-number', neck).map((t: any) => [t.textContent, Number(t.getAttribute('x'))]));
    for (const want of neckInlays(inst)) {
      const c = inlays.find((x: any) => x.getAttribute('data-fret') === String(want.fret) && x.getAttribute('data-gap') === String(want.gap));
      assert.ok(c, `fret ${want.fret}, gap ${want.gap}`);
      assert.equal(Number(c.getAttribute('cx')), numberX.get(String(want.fret)), 'centred over its fret');
      assert.ok(Math.abs(Number(c.getAttribute('cy')) - (open[want.gap] + open[want.gap + 1]) / 2) < 0.01, 'between its two courses');
    }
    assert.ok(inlays.every((c: any) => c.getAttribute('r') === '5' && c.getAttribute('pointer-events') === 'none'));
    const kids = [...svg.children];
    const firstString = kids.findIndex((k: any) => k.getAttribute('class') === 'forge-guitar-string');
    assert.ok(inlays.every((c: any) => kids.indexOf(c) < firstString), 'drawn BEFORE the strings, the wires and the dots: behind all of them');
  });
}

test('1117 the look is the widget\'s: the text colour at 0.16 (theme-proof: the border colour of some themes is the background), no stroke, never a click target (styles.css)', () => {
  const css = fs.readFileSync('styles.css', 'utf8');
  const rule = /(?:^|\n)\.forge-guitar-inlay\s*\{([^}]*)\}/.exec(css)?.[1] ?? '';
  assert.match(rule, /fill:\s*var\(--text-normal\)/);
  assert.match(rule, /fill-opacity:\s*0\.16/);
  assert.match(rule, /stroke:\s*none/);
  assert.match(rule, /pointer-events:\s*none/);
});

// ---- B. numerals: no -------------------------------------------------------------------------------------------------------------------------------------------------------

const TRIAD = 'mode: triad\ntonic: C\nscale: major\ndegree: 1\nshow: piano, staff, guitar, mandolin, lute';
const ROMAN = /(?:^|[^A-Za-z])(?:VII|VI|IV|V|III|II|I|vii|vi|iv|v|iii|ii|i)(?:[°+]|(?![A-Za-z]))/;

test('1117 parse: `numerals: no` is read; yes is the default; another value is refused; outside mode: triad it is refused in the sentence style of `degree`; the Unknown-option list names it in every mode', () => {
  const on = parseScaleExplorerSource(`${TRIAD}\nnumerals: yes`), off = parseScaleExplorerSource(`${TRIAD}\nnumerals: no`), bare = parseScaleExplorerSource(TRIAD);
  assert.ok(on.ok && off.ok && bare.ok);
  assert.equal((off as any).options.numerals, false);
  assert.deepEqual((on as any).options, (bare as any).options, 'yes is the default: the same options as no line');
  assert.equal((bare as any).options.numerals, undefined, 'the default options carry no new key: every golden stays as it was');
  assert.deepEqual(parseScaleExplorerSource(`${TRIAD}\nnumerals: maybe`), { ok: false, message: 'numerals must be yes or no (got "maybe").' });
  for (const mode of ['scale', 'chord', 'free']) assert.deepEqual(parseScaleExplorerSource(`mode: ${mode}\nnumerals: no`), { ok: false, message: '"numerals" turns the Roman numerals of a triad off, so the block needs "mode: triad".' }, mode);
  for (const mode of ['scale', 'chord', 'free', 'triad']) { const r = parseScaleExplorerSource(`mode: ${mode}\nbogus: 1`); assert.ok(!r.ok && /supported: .*caption, numerals\)/.test(r.message) || !r.ok && /numerals/.test(r.message), mode); }
});

test('1117 triadReadout: with numerals off the sentence stops after the key ("C major: degrees 1, 3 and 5 of C major"); on, it is what it was ("..., the I chord")', () => {
  const t = triadOfDegree('C', 'major', 1);
  assert.equal(triadReadout(t, 'C', 'major'), 'C major: degrees 1, 3 and 5 of C major, the I chord');
  assert.equal(triadReadout(t, 'C', 'major', false), 'C major: degrees 1, 3 and 5 of C major');
  assert.equal(triadReadout(triadOfDegree('C', 'major', 7), 'C', 'major', false), 'B diminished: degrees 7, 2 and 4 of C major');
});

for (const [form, controls] of [['the list form (the stacking-thirds block)', '\ncontrols: tonic, scale, instrument'], ['the chip form (controls: yes)', ''], ['no controls', '\ncontrols: no']] as const) {
  test(`1117 numerals: no, ${form}: no legend, no numeral in any text, attribute or aria text, in every pick; the other words stay`, async () => {
    const m = mount(`${TRIAD}${controls}\nnumerals: no`); await m.tick();
    assert.equal(m.q('.forge-triad-legend'), null, 'no legend line');
    assert.equal(m.q('.forge-triad-chip-numeral'), null);
    assert.equal(m.qa('[data-numeral]').length, 0);
    assert.equal(m.q('.forge-triad-readout').textContent, 'C major: degrees 1, 3 and 5 of C major');
    assert.ok(m.q('.forge-scale-caption').textContent.startsWith('C Major'), 'the live words stay');
    const texts = (): string[] => [m.el.textContent, ...m.qa('*').flatMap((e: any) => [...e.attributes].filter((a: any) => /^(aria-|data-numeral|alt$)/.test(a.name)).map((a: any) => a.value))];
    for (const t of texts()) assert.doesNotMatch(t.replace(/Scale explorer/g, ''), /Roman|numeral/i);
    assert.ok(!texts().some((t) => t.includes(TRIAD_LEGEND) || /the [IVXivx]+[°+]? chord/.test(t)));
    const chips = m.qa('.forge-triad-chip');
    for (let d = 0; d < chips.length; d++) {
      m.win.document.querySelector('.forge-scale').dispatchEvent(new m.win.Event('x'));   // (no-op: the chips are the route)
      chips[d].dispatchEvent(new m.win.MouseEvent('click', { bubbles: true }));
      await m.tick();
      assert.doesNotMatch(m.q('.forge-triad-readout').textContent, ROMAN, `degree ${d + 1}: ${m.q('.forge-triad-readout').textContent}`);
      for (const c of m.qa('.forge-triad-chip')) assert.doesNotMatch((c.getAttribute('aria-label') ?? '') + c.textContent.replace(/[A-G][#b]?[m°+]?$/, ''), ROMAN);
    }
  });
}

test('1117 the chips with numerals: no still name the chord (the chord symbol) and say the degree for a screen reader', async () => {
  const m = mount(`${TRIAD}\nnumerals: no`); await m.tick();
  const chips = m.qa('.forge-triad-chip');
  assert.equal(chips.length, 7);
  assert.deepEqual(chips.map((c: any) => c.querySelector('.forge-triad-chip-name').textContent), ['C', 'Dm', 'Em', 'F', 'G', 'Am', 'B°']);
  assert.deepEqual(chips.map((c: any) => c.querySelector('.forge-sr-only').textContent), ['C, degree 1 of the scale', 'Dm, degree 2 of the scale', 'Em, degree 3 of the scale', 'F, degree 4 of the scale', 'G, degree 5 of the scale', 'Am, degree 6 of the scale', 'B°, degree 7 of the scale']);
});

test('1117 P3: with numerals absent or `yes` the block is byte for byte what it was (the legend, "the I chord", the chips\' numerals, the aria texts)', async () => {
  const a = mount(TRIAD), b = mount(`${TRIAD}\nnumerals: yes`); await a.tick(); await b.tick();
  const same = (h: string): string => h.replace(/forge-sr-\d+/g, 'forge-sr-N');   // the counter of the hidden labels' ids differs between two mounts
  assert.equal(same(a.el.innerHTML), same(b.el.innerHTML));
  assert.equal(a.q('.forge-triad-legend').textContent, TRIAD_LEGEND);
  assert.equal(a.q('.forge-triad-readout').textContent, 'C major: degrees 1, 3 and 5 of C major, the I chord');
  assert.deepEqual(a.qa('.forge-triad-chip').map((c: any) => c.getAttribute('data-numeral')), ['I', 'ii', 'iii', 'IV', 'V', 'vi', 'vii°']);
});
