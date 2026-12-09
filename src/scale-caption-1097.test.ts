// 2026-12-03-1097 (driver: "captions do not match the style guide", the forge-scale blocks in `triads/stacking thirds`): every mode of a `forge-scale` block (scale, chord, free, triad) ends with ONE caption in the circle gadgets'
// style (style guide principles 20 and 22: a title, then one line, below the picture and inside the figure; the gadgets draw it as `.fig-cap .t` 15 px / 19 px, 600 and `.fig-cap .l` 12 px / 17 px, muted). The title is the note's
// `title:` or, with none, the widget's own live words ("C Major (Ionian): C D E ..."); the line is the note's `caption:`; with a title and no caption the live words are the line. The triad legend stays, in the driver's words, as a
// line of the same caption. Earlier decisions kept: zero tooltips (no `title` attribute), hover grey only (no hover rule here), no "quiz" (principle 23), the wizard writes the notes (no note is edited by this change).
// (The layout in real Chrome at 328..800 px, light and dark, is scripts/dev/measure-scale-captions-1097.ts.)
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { Window } from 'happy-dom';

import { parseScaleExplorerSource } from './scale-explorer-core.ts';
import { mountScaleBlock } from './scale-explorer-dom.ts';
import { TRIAD_LEGEND } from './triad-mode-core.ts';

const SVG = 'http://www.w3.org/2000/svg';
const CSS = fs.readFileSync(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'styles.css'), 'utf8');

function mount(source: string) {
  const win: any = new Window({ url: 'http://localhost/' });
  const el = win.document.createElement('div'); win.document.body.appendChild(el);
  const plays: number[][] = [];
  const sound = { play: (events: any[]) => { plays.push(events.map((e) => e.midi)); }, stop: () => {} };
  const renderStaff = async (host: any, xml: string) => {
    const svg = win.document.createElementNS(SVG, 'svg');
    for (let i = 0; i < (xml.match(/<pitch>/g) ?? []).length; i++) {
      const note = win.document.createElementNS(SVG, 'g'); note.setAttribute('class', 'note');
      const head = win.document.createElementNS(SVG, 'g'); head.setAttribute('class', 'notehead');
      note.appendChild(head); svg.appendChild(note);
    }
    host.appendChild(svg);
  };
  const handle = mountScaleBlock(el, source, { sound, renderStaff });
  const q = (sel: string) => el.querySelector(sel) as any;
  const qa = (sel: string) => [...el.querySelectorAll(sel)] as any[];
  const click = (node: any) => node.dispatchEvent(new win.MouseEvent('click', { bubbles: true }));
  const tick = () => new Promise((r) => setTimeout(r, 0));
  const pick = (selector: string, value: string) => { const s = q(selector); s.value = value; s.dispatchEvent(new win.Event('change')); };
  return { el, handle, plays, q, qa, click, tick, pick };
}

const MODES: Record<string, { src: string; live: RegExp }> = {
  scale: { src: '', live: /^C Major \(Ionian\): C D E F G A B C$/ },
  chord: { src: 'mode: chord', live: /^C E G$/ },
  free: { src: 'mode: free', live: /^Key: C major: C D E F G A B$/ },
  triad: { src: 'mode: triad', live: /^C Major \(Ionian\): C D E F G A B/ },
};
const kids = (e: any) => [...e.children].map((c: any) => String(c.className));

test('1097 the parser: `title:` and `caption:` are optional plain text in every mode, kept as typed (a colon inside is kept); none by default', () => {
  for (const [mode, { src }] of Object.entries(MODES)) {
    const none = parseScaleExplorerSource(src);
    assert.ok(none.ok, mode); assert.equal(none.ok && none.options.title, null, mode); assert.equal(none.ok && none.options.caption, null, mode);
    const r = parseScaleExplorerSource(`${src}\ntitle:   Stacking thirds  \ncaption: Each triad: a note, skip one, take one, skip one, take one.`);
    assert.ok(r.ok, `${mode}: ${r.ok ? '' : r.message}`);
    assert.equal(r.ok && r.options.title, 'Stacking thirds');
    assert.equal(r.ok && r.options.caption, 'Each triad: a note, skip one, take one, skip one, take one.');
  }
});

test('1097 the parser: an empty or too long title or caption is refused in one sentence; the list of options names both', () => {
  const bad = (s: string) => { const r = parseScaleExplorerSource(s); assert.equal(r.ok, false, s); return r.ok ? '' : r.message; };
  assert.equal(bad('title:'), 'title must be a short line of text (got nothing).');
  assert.equal(bad('caption:   '), 'caption must be a short line of text (got nothing).');
  assert.equal(bad(`title: ${'x'.repeat(61)}`), 'title is at most 60 characters (got 61).');
  assert.ok(parseScaleExplorerSource(`title: ${'x'.repeat(60)}`).ok);
  assert.equal(bad(`caption: ${'y'.repeat(121)}`), 'caption is at most 120 characters (got 121).');
  assert.ok(parseScaleExplorerSource(`caption: ${'y'.repeat(120)}`).ok);
  assert.match(bad('subtitle: x'), /^Unknown option "subtitle" \(supported: .*\btitle\b.*\bcaption\b.*\)\.$/);
  assert.equal(bad('title: a\ntitle: b'), 'The option "title" is given twice.');
});

test('1097 every mode ends with the caption, inside the widget: the title line holds the live words (still aria-live) and nothing else is drawn as caption text above the picture', async () => {
  for (const [mode, { src, live }] of Object.entries(MODES)) {
    const m = mount(src); await m.tick();
    const root = m.q('.forge-scale');
    const cap = root.lastElementChild;
    assert.equal(String(cap.className), 'forge-scale-figcap', `${mode}: the last thing in the widget is the caption (${kids(root).join(' | ')})`);
    const title = cap.firstElementChild;
    assert.equal(String(title.className), 'forge-scale-caption forge-scale-figcap-title', mode);
    assert.match(title.textContent, live, mode);
    assert.equal(title.getAttribute('aria-live'), 'polite', mode);
    assert.equal(m.qa('.forge-scale-caption').length, 1, `${mode}: one live caption`);
    assert.deepEqual(kids(cap), mode === 'triad' ? ['forge-scale-caption forge-scale-figcap-title', 'forge-triad-legend forge-scale-figcap-line'] : ['forge-scale-caption forge-scale-figcap-title'], mode);
  }
});

test('1097 the triad legend is a line of the caption, in the driver\'s words, still described to a screen reader', async () => {
  const m = mount('mode: triad'); await m.tick();
  const legend = m.q('.forge-scale-figcap .forge-triad-legend');
  assert.equal(legend.textContent, TRIAD_LEGEND); assert.equal(legend.getAttribute('aria-description'), TRIAD_LEGEND);
});

test('1097 a note\'s title and caption: the title replaces the live words in the title line, the caption is the one line (the live words kept up to date, not shown); with a title only, the live words are the line', async () => {
  for (const [mode, { src, live }] of Object.entries(MODES)) {
    const both = mount(`${src}\ntitle: Stacking thirds\ncaption: Every other note of the scale.`); await both.tick();
    const cap = both.q('.forge-scale-figcap');
    const shown = [...cap.children].filter((c: any) => !c.hidden);
    assert.deepEqual(shown.map((c: any) => [String(c.className), c.textContent]).slice(0, 1), [['forge-scale-figcap-title', 'Stacking thirds']], mode);
    assert.equal(shown.filter((c: any) => c.className === 'forge-scale-figcap-line' && c.textContent === 'Every other note of the scale.').length, 0, `${mode}: 2026-12-09-1129z (deliberate; the driver: the caption "should be under the widget, not inside the gray area"): the caption line is no longer in the frame's caption`);
    assert.equal(both.q('.forge-scale-caption-out').textContent, 'Every other note of the scale.', `${mode}: it is the one line under the frame`);
    assert.equal(both.q('.forge-scale-caption').hidden, true, mode); assert.match(both.q('.forge-scale-caption').textContent, live, `${mode}: still kept up to date`);
    const titled = mount(`${src}\ntitle: Stacking thirds`); await titled.tick();
    const c2 = [...titled.q('.forge-scale-figcap').children].filter((c: any) => !c.hidden);
    assert.equal(c2[0].textContent, 'Stacking thirds', mode);
    assert.equal(String(c2[1].className), 'forge-scale-caption forge-scale-figcap-line', mode); assert.match(c2[1].textContent, live, mode);
    const captioned = mount(`${src}\ncaption: Every other note of the scale.`); await captioned.tick();
    assert.deepEqual([...captioned.q('.forge-scale-figcap').children].slice(0, 1).map((c: any) => String(c.className)), ['forge-scale-caption forge-scale-figcap-title'], `${mode}: 2026-12-09-1129z (deliberate; the driver: the caption "should be under the widget, not inside the gray area"): the live words stay the title, the caption is under the frame`);
    assert.equal(captioned.q('.forge-scale-caption-out').textContent, 'Every other note of the scale.', mode);
  }
  const t = mount('title: Stacking thirds'); t.pick('select.forge-scale-tonic', 'D');
  assert.equal(t.q('.forge-scale-figcap-title').textContent, 'Stacking thirds', 'a pick changes the live words, never the note\'s title');
  assert.match(t.q('.forge-scale-caption').textContent, /^D Major \(Ionian\): D E F# G A B C# D$/);
});

test('1097 the caption is drawn as the circle gadgets\' caption: 15 px / 19 px 600 title, 12 px / 17 px muted line, in the theme\'s colours (dark follows the theme); no old caption size is left', () => {
  const rule = (sel: string) => { const m = new RegExp(`(^|\\n)${sel.replace(/[.]/g, '\\.')} \\{([^}]*)\\}`).exec(CSS); assert.ok(m, sel); return m![2]; };
  const title = rule('.forge-scale-figcap-title'), line = rule('.forge-scale-figcap-line'), box = rule('.forge-scale-figcap');
  for (const d of ['font-size: 15px', 'line-height: 19px', 'font-weight: 600', 'color: var(--text-normal)']) assert.ok(title.includes(d), d);
  for (const d of ['font-size: 12px', 'line-height: 17px', 'margin-top: 2px', 'color: var(--text-muted)']) assert.ok(line.includes(d), d);
  assert.ok(box.includes('margin: 12px 0 0'), 'the gadgets\' gap above the caption');
  assert.doesNotMatch(CSS, /\n\.forge-scale-caption \{/, 'the old small caption rule is gone');
  assert.doesNotMatch(CSS, /\n\.forge-triad-legend \{/, 'the old legend rule is gone');
  assert.doesNotMatch(CSS, /forge-scale-figcap[^{]*:hover/, 'no hover rule on the caption');
});

test('1097 zero tooltips and no "quiz" in any mode, with or without a note\'s title', async () => {
  for (const { src } of Object.values(MODES)) {
    for (const extra of ['', '\ntitle: Stacking thirds\ncaption: Every other note.']) {
      const m = mount(src + extra); await m.tick();
      assert.equal(m.qa('[title]').length, 0, `${src}${extra}: no native tooltip`);
      assert.doesNotMatch(m.el.textContent, /quiz/i);
    }
  }
});

test('1097 triad `controls: no` (the stacking-thirds blocks): no tonic or scale select and none of the three Play buttons; a pick by chip or notehead and a click on a key play nothing', async () => {
  const on = mount('mode: triad'); await on.tick();
  assert.deepEqual(on.qa('button.forge-scale-play').map((b) => b.textContent), ['Play together', 'Play arpeggio', 'Play scale']);
  const m = mount('mode: triad\ncontrols: no\ndegree: 2'); await m.tick();
  assert.equal(m.qa('select').length, 0); assert.equal(m.qa('button.forge-scale-play').length, 0); assert.equal(m.q('.forge-scale-controls'), null);
  m.click(m.qa('.forge-triad-chip')[3]); m.click(m.qa('.forge-triad-scale-staff g.note')[4]); for (const k of m.qa('rect[data-midi]').slice(0, 12)) m.click(k);
  assert.deepEqual(m.plays, [], 'nothing sounds');
  assert.equal(m.handle!.state().degree, 5, 'the picks still pick (silently)');
  assert.equal(m.q('.forge-scale').lastElementChild.className, 'forge-scale-figcap');
});
