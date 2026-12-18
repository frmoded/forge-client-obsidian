// 2026-11-04-1170 (Scale Explorer 1 of 4) in real Chrome: the `forge-scale` block (the plugin's own mountScaleBlock + its real Verovio staff drawer, only the SOUND is a test double) under Obsidian's own app.css and the plugin's styles.css, inside the DOM Obsidian's Live Preview
// builds for a code-block widget (div.cm-preview-code-block.cm-embed-block.markdown-rendered.cm-lang-forge-scale > div.block-language-forge-scale), at 640 and 300 px. Each verdict can fail:
//   * the highlighted keys are the scale's (8 = 7 pitch classes + the octave), the root keys are marked and differ in colour from the other highlighted keys and from a plain key, each carries its degree number 1..8 inside its own key;
//   * CONTROL: the same read of D dorian compared with D major's expected keys is false (a wrong scale fails the comparator);
//   * the staff is a real engraving with 8 notes; C# major has 7 sharps in its key signature, F major one flat, C major none (and no accidentals in front of the notes for C# and F);
//   * a REAL click on Play together reaches the sound double with the 8 notes at once; firing the hooks lights the piano keys (colour changes) and the end puts them out; a second click stops;
//   * every highlighted key is inside the piano scroller's visible area at its opening scroll; the piano is 146 px tall (medium); nothing overflows the pane or the page; no page errors;
//   * 1171 chord mode: C major shows C, E, G (the root once, the labels 1 3 5), the name "C major" large above the piano and ONE stacked chord on the staff with no key signature; B-flat dom7 shows 4 notes, the name "Bb7" and two flats; a CONTROL (C major's keys vs Bb7's expected
//     keys differ); Play together and Play arpeggio reach the sound double (all at once / one after the other);
//   * 1172 free mode (+ the diatonic row): REAL clicks on the C, E and G keys give the readout "C major" and "I in C major", the staff one stacked chord of 3, the toggled keys differ in colour from the key's tint; a click on F# gives
//     "F# is not in C major" and no name; a REAL click on the V button replaces the set with G B D, lights those keys and plays them at once; a CONTROL (the V button's keys compared with the IV's expected keys differ); no overflow;
//   * 1173 the guitar view: C major shows every position of its notes (59 dots: the dot at string 5 fret 3 is the root, larger and another colour, labelled 1; a D# on string 4 is absent; every dot's midi is its open string + its fret), the neck is 164 px
//     tall and scrolls horizontally (the last fret is reachable at 300 px), the tab line is 5:3 4:0 4:2 4:3 3:0 3:2 2:0 2:1; in free mode a REAL click on the string 2 fret 1 cell toggles middle C: the piano key 60 and ALL FOUR guitar dots of that pitch light and nothing else;
//   * a bad source shows the inline error naming the bad value, within the pane; `controls: no` has no dropdown and no button.
// Writes shots/scale-explorer-*.png and scale-explorer-measurements.json; exits 1 when a verdict is false. Build and run from the client repo root:
//   OUT=<dir>/harness-scale-explorer.js EDITION=music ENTRY=entry-scale-explorer.ts node scripts/dev/browser/build.mjs      (with app.css and plugin-styles.css = this repo's styles.css in <dir>)
//   node scripts/dev/drain-run.mjs --retry-min 45 -- bash scripts/heavy-guard.sh --what measure -- node scripts/dev/measure-scale-explorer.ts <dir>
import fs from 'node:fs';
import path from 'node:path';
// @ts-ignore
import { openPage, sleep } from './cdp.mjs';
import { scaleNotes } from '../../src/scale-explorer-core.ts';
import { chordNotes } from '../../src/chord-names-core.ts';
import { countVerdicts } from './verdict-count.mjs';
countVerdicts(() => verdicts); // 1142 A.2: the verdict count is printed on every exit, a crash included

const here = process.argv[2];
const SHOTS = path.join(here, 'shots'); fs.mkdirSync(SHOTS, { recursive: true });
const BLOCKS: Record<string, string> = {
  c: '',
  cs: 'tonic: C#',
  f: 'tonic: F',
  d: 'tonic: D\nscale: dorian',
  fixed: 'tonic: A\nscale: harmonic minor\ncontrols: no',
  bad: 'tonic: C\nscale: blues',
  chordC: 'mode: chord',
  chordBb7: 'tonic: Bb\nmode: chord\nchord: dom7',
  chordBad: 'mode: chord\nchord: sus4',
  ebm: 'tonic: Eb\nscale: minor',
  free: 'mode: free\nshow: piano, staff, diatonic',
  gc: 'show: piano, guitar\ntab: yes\noctave: 3',
  gfree: 'mode: free\nshow: piano, guitar\ntab: yes',
};
const page = (w: number) => `<!doctype html><html><head><meta charset=utf-8><link rel=stylesheet href="app.css"><link rel=stylesheet href="plugin-styles.css"><style>body{margin:0}</style></head><body class="theme-light mod-macos">
<div class="markdown-source-view mod-cm6 is-live-preview" style="width:${w}px;padding:12px"><div class="cm-editor"><div class="cm-scroller"><div class="cm-content" id="content" style="width:${w - 24}px;min-width:${w - 24}px">
${Object.keys(BLOCKS).map((id) => `<div class="cm-preview-code-block cm-embed-block markdown-rendered cm-lang-forge-scale" id="wrap-${id}" style="margin:10px 0"><div class="block-language-forge-scale" id="blk-${id}"></div></div>`).join('\n')}
</div></div></div></div><script src="harness-scale-explorer.js"></script></body></html>`;

/** Everything read out of one mounted block, in the page. */
const READ = (id: string) => `(() => {
  const blk = document.getElementById('blk-${id}'); const wrap = document.getElementById('wrap-${id}'); const root = blk.querySelector('.forge-scale');
  const r = (e) => { const b = e.getBoundingClientRect(); return { l: b.left, r: b.right, t: b.top, b: b.bottom, w: b.width, h: b.height }; };
  const pane = r(document.getElementById('content'));
  const err = blk.querySelector('.forge-scale-error');
  if (!root) return { id: '${id}', error: err ? { text: err.textContent, rect: r(err), withinPane: r(err).r <= pane.r + 0.5 && r(err).l >= pane.l - 0.5 } : null, wrapRect: r(wrap) };
  const keys = [...root.querySelectorAll('rect[data-midi]')];
  const scale = keys.filter((k) => k.classList.contains('is-scale'));
  const fill = (k) => getComputedStyle(k).fill;
  const sc = root.querySelector('.forge-piano-scroller'); const scr = r(sc);
  const labels = [...root.querySelectorAll('text.forge-scale-degree')].map((t) => { const key = root.querySelector('rect.is-scale[data-degree="' + t.getAttribute('data-degree') + '"]'); const tb = r(t), kb = r(key); const cx = (tb.l + tb.r) / 2, cy = (tb.t + tb.b) / 2; return { text: t.textContent, insideKey: cx >= kb.l && cx <= kb.r && cy >= kb.t && cy <= kb.b, fill: getComputedStyle(t).fill }; });
  const staff = root.querySelector('.forge-scale-staff svg');
  const useIds = (sel) => staff ? [...staff.querySelectorAll(sel + ' use')].map((u) => u.getAttribute('xlink:href') || u.getAttribute('href') || '') : [];
  const keySig = useIds('g.keySig');
  const noteAccids = useIds('g.note g.accid');
  const rootEl = root.getBoundingClientRect();
  return {
    id: '${id}', tonic: root.getAttribute('data-tonic'), scale: root.getAttribute('data-scale'),
    allKeys: keys.length, midis: scale.map((k) => +k.getAttribute('data-midi')).sort((a, b) => a - b), pitchClasses: new Set(scale.map((k) => +k.getAttribute('data-midi') % 12)).size,
    rootMidis: keys.filter((k) => k.classList.contains('is-root')).map((k) => +k.getAttribute('data-midi')).sort((a, b) => a - b),
    scaleFill: scale.filter((k) => !k.classList.contains('is-root')).map(fill)[0], rootFill: keys.filter((k) => k.classList.contains('is-root')).map(fill)[0],
    plainWhiteFill: fill(keys.find((k) => !k.classList.contains('is-scale') && k.classList.contains('forge-piano-key-white'))), plainBlackFill: fill(keys.find((k) => !k.classList.contains('is-scale') && k.classList.contains('forge-piano-key-black'))),
    labels, scrollerScrollLeft: sc.scrollLeft, scrollerScrollable: sc.scrollWidth > sc.clientWidth + 1,
    scaleKeysVisible: scale.every((k) => { const b = r(k); return b.l >= scr.l - 1 && b.r <= scr.r + 1; }),
    pianoHeight: +root.querySelector('svg.forge-scale-svg, svg.forge-free-svg').getAttribute('height'), widgetHeight: rootEl.height, widgetWidth: rootEl.width,
    staff: staff ? { notes: staff.querySelectorAll('g.note').length, keySigSharps: keySig.filter((h) => /E262/.test(h)).length, keySigFlats: keySig.filter((h) => /E260/.test(h)).length, noteAccidentals: noteAccids.length, w: r(staff).w, h: r(staff).h, withinPane: r(staff).r <= pane.r + 0.5 } : null,
    staffError: root.querySelector('.forge-scale-staff-error')?.textContent ?? null,
    tonicSelect: root.querySelector('select.forge-scale-tonic')?.value ?? null, tonicOptions: [...root.querySelectorAll('select.forge-scale-tonic option')].map((o) => o.textContent),
    caption: root.querySelector('.forge-scale-caption').textContent,
    controls: { selects: root.querySelectorAll('select').length, buttons: [...root.querySelectorAll('button')].map((b) => b.textContent) },
    overflow: { root: root.scrollWidth > root.clientWidth + 1, rootRight: rootEl.right > pane.r + 0.5, page: document.documentElement.scrollWidth > innerWidth },
    chordName: (() => { const e = root.querySelector('.forge-scale-chord-name'); const pn = root.querySelector('.forge-scale-piano'); return e ? { text: e.textContent, fontSize: parseFloat(getComputedStyle(e).fontSize), bodyFontSize: parseFloat(getComputedStyle(root).fontSize), bottom: r(e).b, pianoTop: pn ? r(pn).t : null, inside: r(e).r <= pane.r + 0.5 } : null; })(),
    chordStaff: staff ? { chords: staff.querySelectorAll('g.chord').length, noteheads: staff.querySelectorAll('g.notehead').length, headLefts: [...new Set([...staff.querySelectorAll('g.notehead')].map((n) => Math.round(r(n).l)))].length, flats: useIds('g.note g.accid').filter((h) => /E260/.test(h)).length } : null,
    wrapRect: r(wrap),
  };
})()`;

const expectedChord = (root: string, q: any) => chordNotes(root, q, 4).map((n) => n.midi).sort((a, b) => a - b);
const expectedMidis = (tonic: string, type: any) => scaleNotes(tonic, type, 4).map((n) => n.midi).sort((a, b) => a - b);
const same = (a: number[], b: number[]) => a.length === b.length && a.every((x, i) => x === b[i]);
const out: any = {};
const verdicts: Record<string, boolean> = {};

for (const width of [640, 300]) {
  const key = `w${width}`;
  const p = await openPage({ dir: here, width: width + 40, height: 9000, pageHtml: page(width), routes: {} });
  try {
    await sleep(500);
    for (const [id, src] of Object.entries(BLOCKS)) await p.ev(`window.__mount(document.getElementById('blk-${id}'), ${JSON.stringify(src)})`);
    await sleep(300);
    const m: any = out[key] = {};
    for (const id of Object.keys(BLOCKS)) m[id] = await p.ev(READ(id));
    const c = m.c, cs = m.cs, f = m.f, d = m.d, cc = m.chordC, cb = m.chordBb7;

    verdicts[`${key} C major: the highlighted keys are C D E F G A B C (8 keys, 7 pitch classes), the root marked on both Cs and on no other key`] = same(c.midis, expectedMidis('C', 'major')) && c.pitchClasses === 7 && same(c.rootMidis, [60, 72]);
    verdicts[`${key} the root key's colour differs from the other highlighted keys and both differ from a plain key (${c.rootFill} / ${c.scaleFill} / ${c.plainWhiteFill})`] = c.rootFill !== c.scaleFill && c.scaleFill !== c.plainWhiteFill && c.rootFill !== c.plainWhiteFill;
    verdicts[`${key} degree numbers 1 to 8, each inside its own key`] = c.labels.map((l: any) => l.text).join('') === '12345678' && c.labels.every((l: any) => l.insideKey);
    verdicts[`${key} D dorian: its keys are D dorian's (D E F G A B C D)`] = same(d.midis, expectedMidis('D', 'dorian'));
    verdicts[`${key} CONTROL: D dorian's keys compared with D major's expected keys are NOT equal (a wrong scale fails the comparator)`] = !same(d.midis, expectedMidis('D', 'major'));
    verdicts[`${key} C major staff: a real engraving, 8 notes, no sharps or flats in the key signature, no staff error`] = !!c.staff && c.staff.notes === 8 && c.staff.keySigSharps === 0 && c.staff.keySigFlats === 0 && c.staffError === null;
    verdicts[`${key} C# major staff: 8 notes, 7 sharps in the key signature, no accidental in front of any note`] = !!cs.staff && cs.staff.notes === 8 && cs.staff.keySigSharps === 7 && cs.staff.keySigFlats === 0 && cs.staff.noteAccidentals === 0 && same(cs.midis, expectedMidis('C#', 'major'));
    verdicts[`${key} F major staff: 8 notes, one flat in the key signature, no accidental in front of any note`] = !!f.staff && f.staff.notes === 8 && f.staff.keySigFlats === 1 && f.staff.keySigSharps === 0 && f.staff.noteAccidentals === 0 && same(f.midis, expectedMidis('F', 'major'));
    verdicts[`${key} every highlighted key is inside the piano's visible area at its opening scroll (scrolled to ${c.scrollerScrollLeft} px)`] = [c, cs, f, d].every((b: any) => b.scaleKeysVisible);
    verdicts[`${key} the piano scrolls (88 keys) and is ${c.pianoHeight} px tall (medium: 120 to 150)`] = c.scrollerScrollable && c.pianoHeight >= 120 && c.pianoHeight <= 150;
    verdicts[`${key} nothing overflows the pane or the page, the staff stays inside the pane`] = [c, cs, f, d, m.fixed].every((b: any) => !b.overflow.root && !b.overflow.rootRight && !b.overflow.page) && [c, cs, f].every((b: any) => b.staff.withinPane);
    verdicts[`${key} a bad source shows the inline error naming the bad value, inside the pane, and mounts no explorer`] = !!m.bad.error && /Scale explorer: scale must be one of .*\(got "blues"\)/.test(m.bad.error.text) && m.bad.error.withinPane;
    verdicts[`${key} controls: no draws the picture with no dropdown and no button`] = m.fixed.controls.selects === 0 && m.fixed.controls.buttons.length === 0 && m.fixed.midis.length === 8;
    verdicts[`${key} controls: yes has the two dropdowns and Play up / Play down / Play together`] = c.controls.selects === 2 && c.controls.buttons.join('|') === 'Play up|Play down|Play together';
    verdicts[`${key} chord mode, C major: the keys are C E G, the root is marked once, the labels are 1 3 5 inside their keys`] = same(cc.midis, expectedChord('C', 'major')) && same(cc.rootMidis, [60]) && cc.labels.map((l: any) => l.text).join('') === '135' && cc.labels.every((l: any) => l.insideKey);
    verdicts[`${key} chord mode: the name "${cc.chordName?.text}" is large (${cc.chordName?.fontSize} px against ${cc.chordName?.bodyFontSize}), inside the pane, and sits above the piano`] = !!cc.chordName && cc.chordName.text === 'C major' && cc.chordName.fontSize >= cc.chordName.bodyFontSize * 1.2 && cc.chordName.inside && cc.chordName.bottom <= cc.chordName.pianoTop;
    verdicts[`${key} chord mode, C major staff: ONE chord of 3 stacked notes (the heads share one x), no key signature`] = !!cc.staff && cc.chordStaff.chords === 1 && cc.chordStaff.noteheads === 3 && cc.chordStaff.headLefts <= 2 && cc.staff.keySigSharps === 0 && cc.staff.keySigFlats === 0;
    verdicts[`${key} chord mode, Bb dom7: 4 keys, the name "${cb.chordName?.text}", the labels 1 3 5 7, 4 stacked notes with 2 flats in front of them`] = same(cb.midis, expectedChord('Bb', 'dom7')) && cb.midis.length === 4 && cb.chordName.text === 'Bb7' && cb.labels.map((l: any) => l.text).join('') === '1357' && cb.chordStaff.chords === 1 && cb.chordStaff.noteheads === 4 && cb.chordStaff.flats === 2;
    verdicts[`${key} CONTROL: C major's keys compared with Bb dom7's expected keys are NOT equal (a wrong chord fails the comparator)`] = !same(cc.midis, expectedChord('Bb', 'dom7'));
    verdicts[`${key} chord mode: Play together and Play arpeggio only, a root dropdown and a quality dropdown`] = cc.controls.selects === 2 && cc.controls.buttons.join('|') === 'Play together|Play arpeggio';
    verdicts[`${key} chord mode: nothing overflows, the highlighted keys are visible, the bad chord block shows its error`] = [cc, cb].every((b: any) => !b.overflow.root && !b.overflow.rootRight && !b.overflow.page && b.scaleKeysVisible && b.staff.withinPane) && !!m.chordBad.error && /chord must be one of .*\(got "sus4"\)/.test(m.chordBad.error.text) && m.chordBad.error.withinPane;
    verdicts[`${key} 1171-2, Eb natural minor: the dropdown shows Eb (and offers Eb, not D#), the staff has 6 flats in its key signature and no sign in front of a note, the keys are Eb F Gb Ab Bb Cb Db Eb`] = m.ebm.tonicSelect === 'Eb' && m.ebm.tonicOptions.includes('Eb') && !m.ebm.tonicOptions.includes('D#') && !!m.ebm.staff && m.ebm.staff.notes === 8 && m.ebm.staff.keySigFlats === 6 && m.ebm.staff.keySigSharps === 0 && m.ebm.staff.noteAccidentals === 0 && same(m.ebm.midis, expectedMidis('Eb', 'natural minor'));
    verdicts[`${key} the pane shows the caption naming the scale (${c.caption})`] = c.caption === 'C Major (Ionian): C D E F G A B C';

    // A REAL click on Play together (block c): the sound double hears it, with all 8 notes at once.
    const before = await p.ev('window.__sound.plays.length');
    const btn = await p.ev(`(() => { const b = document.querySelector('#blk-c button[data-mode="together"]'); b.scrollIntoView({ block: 'center' }); const r = b.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, hit: document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2) === b }; })()`);
    await p.click(btn.x, btn.y); await sleep(150);
    const play = await p.ev(`(() => { const s = window.__sound; const e = s.plays[s.plays.length - 1]?.events ?? []; return { plays: s.plays.length, midis: e.map((x) => x.midi).sort((a, b) => a - b), allAtOnce: e.every((x) => x.startMs === 0), label: document.querySelector('#blk-c button[data-mode="together"]').textContent, stops: s.stops }; })()`);
    verdicts[`${key} a real click on Play together starts the sound: 1 play, the 8 notes at once, the button says Stop (target was the button: ${btn.hit})`] = btn.hit && play.plays === before + 1 && same(play.midis, expectedMidis('C', 'major')) && play.allAtOnce && play.label === 'Stop';
    await p.ev(`window.__fire('on', 60); window.__fire('on', 67); 0`); await sleep(100);
    const lit = await p.ev(`(() => { const k = (m) => document.querySelector('#blk-c rect[data-midi="' + m + '"]'); return { lit: [...document.querySelectorAll('#blk-c rect.is-playing')].map((e) => +e.getAttribute('data-midi')), fill60: getComputedStyle(k(60)).fill, fill64: getComputedStyle(k(64)).fill, fill67: getComputedStyle(k(67)).fill }; })()`);
    verdicts[`${key} the playing notes light on the piano (C4 and G4 lit: ${lit.fill60} / ${lit.fill67}, a note not playing keeps ${lit.fill64})`] = lit.lit.join() === '60,67' && lit.fill60 !== c.rootFill && lit.fill67 !== c.scaleFill && lit.fill64 === c.scaleFill && lit.fill60 === lit.fill67;
    await p.shot(path.join(SHOTS, `scale-explorer-${width}-playing.png`), { x: 0, y: await p.ev(`document.getElementById('wrap-c').getBoundingClientRect().top + scrollY - 8`), width: width + 40, height: Math.ceil(c.wrapRect.h) + 16 });
    const widthStop = await p.ev(`document.querySelector('#blk-c button[data-mode="together"]').getBoundingClientRect().width`);
    verdicts[`${key} the button keeps its width when its label becomes Stop (${btn.w.toFixed(1)} px before, ${widthStop.toFixed(1)} px after), so a second click at the same spot lands on it`] = Math.abs(btn.w - widthStop) < 0.5 && (await p.ev(`(() => { const b = document.querySelector('#blk-c button[data-mode="together"]').getBoundingClientRect(); return document.elementFromPoint(${btn.x}, ${btn.y}) === document.querySelector('#blk-c button[data-mode="together"]'); })()`));
    await p.click(btn.x, btn.y); await sleep(150);
    const stopped = await p.ev(`(() => ({ plays: window.__sound.plays.length, stops: window.__sound.stops, label: document.querySelector('#blk-c button[data-mode="together"]').textContent, lit: document.querySelectorAll('#blk-c rect.is-playing').length }))()`);
    verdicts[`${key} a second click stops it: no new play, the sound double was stopped, the lit keys are out, the button says Play together`] = stopped.plays === play.plays && stopped.stops > play.stops && stopped.lit === 0 && stopped.label === 'Play together';

    // Free mode (1172): REAL clicks on piano keys and on the V button of the diatonic row.
    const FREE = `#blk-free`;
    const keyPoint = (midi: number) => p.ev(`(() => { const k = document.querySelector('${FREE} rect[data-midi="${midi}"]'); const sc = document.querySelector('${FREE} .forge-piano-scroller'); k.scrollIntoView({ block: 'center' }); const r = k.getBoundingClientRect(); const black = k.classList.contains('forge-piano-key-black'); const x = r.left + r.width / 2, y = r.top + r.height * (black ? 0.4 : 0.88); const sr = sc.getBoundingClientRect(); return { x, y, hit: document.elementFromPoint(x, y) === k, visible: r.left >= sr.left - 1 && r.right <= sr.right + 1 }; })()`);
    const freeRead = () => p.ev(`(() => { const r = document.querySelector('${FREE}'); const t = (c) => r.querySelector('.forge-scale-readout-' + c)?.textContent ?? ''; const picked = [...r.querySelectorAll('rect.is-picked')].map((k) => +k.getAttribute('data-midi')).sort((a, b) => a - b); const fills = (c) => { const k = r.querySelector('rect.' + c); return k ? getComputedStyle(k).fill : null; }; const rr = (e) => e.getBoundingClientRect(); const pane = rr(document.getElementById('content')); const ro = rr(r.querySelector('.forge-scale-readout')); const staff = r.querySelector('.forge-scale-staff svg'); return { head: t('headline'), roman: t('roman'), outside: t('outside'), also: t('also'), picked, pickedFill: fills('is-picked'), tintFill: fills('is-in-key.forge-piano-key-white:not(.is-picked)'), tinted: r.querySelectorAll('rect.is-in-key').length, readoutInside: ro.right <= pane.right + 0.5, rowBtns: [...r.querySelectorAll('button.forge-scale-diatonic-btn')].map((b) => b.querySelector('.forge-scale-diatonic-label').textContent), numerals: [...r.querySelectorAll('button.forge-scale-diatonic-btn')].map((b) => b.getAttribute('data-numeral')), chords: staff ? staff.querySelectorAll('g.chord').length : -1, heads: staff ? staff.querySelectorAll('g.notehead').length : -1, overflow: r.scrollWidth > r.clientWidth + 1 || document.documentElement.scrollWidth > innerWidth }; })()`);
    const f0 = await freeRead();
    const fclick = async (midi: number) => { const k = await keyPoint(midi); await p.click(k.x, k.y); await sleep(120); return k; };
    const kc = await fclick(60); const ke = await fclick(64); const kg = await fclick(67);
    await sleep(700);                                                          // the staff redraws after each click
    const f3 = await freeRead();
    verdicts[`${key} free mode: at the start the hint shows, nothing is picked, the key's 52 keys are tinted, the row is I ii iii IV V vi vii° = C Dm Em F G Am B°`] = f0.head === 'Click keys to build a chord' && f0.picked.length === 0 && f0.tinted === 52 && f0.numerals.join(' ') === 'I ii iii IV V vi vii°' && f0.rowBtns.join(' ') === 'C Dm Em F G Am B°';
    verdicts[`${key} free mode: REAL clicks on the C, E and G keys (each the click target, each visible) give "${f3.head}", "${f3.roman}" and no outside note`] = kc.hit && ke.hit && kg.hit && kc.visible && ke.visible && kg.visible && same(f3.picked, [60, 64, 67]) && f3.head === 'C major' && f3.roman === 'I in C major' && f3.outside === '';
    verdicts[`${key} free mode: a toggled key differs in colour from a tinted one (${f3.pickedFill} / ${f3.tintFill}), and the staff shows ONE chord of 3 stacked notes`] = f3.pickedFill !== null && f3.tintFill !== null && f3.pickedFill !== f3.tintFill && f3.chords === 1 && f3.heads === 3;
    const plays0 = await p.ev('window.__sound.plays.length');
    const kf = await fclick(66); await sleep(700);
    const f4 = await freeRead();
    verdicts[`${key} free mode: adding the F# key (a black key, the click target) gives "${f4.outside}" and no name and no numeral ("${f4.head}")`] = kf.hit && f4.outside === 'F# is not in C major' && /^No chord name: /.test(f4.head) && f4.roman === '' && same(f4.picked, [60, 64, 66, 67]);
    const rowPoint = (n: number) => p.ev(`(() => { const b = document.querySelectorAll('${FREE} button.forge-scale-diatonic-btn')[${n - 1}]; b.scrollIntoView({ block: 'center' }); const r = b.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, hit: document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2) === b || b.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)) }; })()`);
    const bv = await rowPoint(5); await p.click(bv.x, bv.y); await sleep(700);
    const f5 = await freeRead();
    const vPlay = await p.ev(`(() => { const s = window.__sound; const e = s.plays[s.plays.length - 1].events; return { midis: e.map((x) => x.midi).sort((a, b) => a - b), together: e.every((x) => x.startMs === 0) }; })()`);
    verdicts[`${key} free mode: a REAL click on the V button REPLACES the set with G B D, lights those keys, reads "${f5.head}" / "${f5.roman}" and plays them at once`] = bv.hit && same(f5.picked, [67, 71, 74]) && f5.head === 'G major' && f5.roman === 'V in C major' && same(vPlay.midis, [67, 71, 74]) && vPlay.together;
    verdicts[`${key} free mode CONTROL: the V button's keys compared with the IV's expected keys (F A C) are NOT equal`] = !same(f5.picked, [65, 69, 72]);
    verdicts[`${key} free mode: the readout stays inside the pane and nothing overflows`] = [f0, f3, f4, f5].every((f: any) => f.readoutInside && !f.overflow);
    out[key].freeClicks = { f0, f3, f4, f5, plays0 };
    // The guitar view (1173).
    const gread = (id: string) => p.ev(`(() => { const r = document.getElementById('blk-${id}'); const dots = [...r.querySelectorAll('g.forge-gdot')]; const at = (s, f) => r.querySelector('g.forge-gdot[data-string="' + s + '"][data-fret="' + f + '"]'); const rad = (g) => g ? +g.querySelector('circle').getAttribute('r') : null; const fill = (g) => g ? getComputedStyle(g.querySelector('circle')).fill : null; const sc = r.querySelector('.forge-guitar-scroller'); const svg = r.querySelector('svg.forge-guitar-svg'); const open = [40, 45, 50, 55, 59, 64]; const num = (n) => [...svg.querySelectorAll('text.forge-guitar-fret-number')].find((t) => t.textContent === String(n)); const tr = (e) => e.getBoundingClientRect(); const pane = tr(document.getElementById('content')); return { count: dots.length, roots: dots.filter((d) => d.getAttribute('data-root') === 'true').length, midiOk: dots.every((d) => +d.getAttribute('data-midi') === open[6 - +d.getAttribute('data-string')] + +d.getAttribute('data-fret')), root53: at(5, 3) ? { root: at(5, 3).getAttribute('data-root'), label: at(5, 3).querySelector('text').textContent, r: rad(at(5, 3)), fill: fill(at(5, 3)) } : null, plain55: at(5, 5) ? { r: rad(at(5, 5)), fill: fill(at(5, 5)), label: at(5, 5).querySelector('text').textContent } : null, d41: !!at(4, 1), d40: !!at(4, 0), height: +svg.getAttribute('height'), tab: r.querySelector('.forge-scale-tab')?.textContent ?? null, scrollable: sc.scrollWidth > sc.clientWidth + 1, nibs: { strings: svg.querySelectorAll('line.forge-guitar-string').length, nums: svg.querySelectorAll('text.forge-guitar-fret-number').length, inlays: svg.querySelectorAll('circle.forge-guitar-inlay').length }, scRect: { l: tr(sc).left, r: tr(sc).right }, withinPane: tr(sc).right <= pane.right + 0.5, pageOverflow: document.documentElement.scrollWidth > innerWidth, lastNumVisibleAfterScroll: (() => { sc.scrollLeft = sc.scrollWidth; const n = tr(num(15)); return n.right <= tr(sc).right + 1 && n.left >= tr(sc).left - 1; })() && (() => { sc.scrollLeft = 0; return true; })() }; })()`);
    const g1 = await gread('gc');
    verdicts[`${key} guitar, C major: every position of its notes (59 dots, 8 roots), and every dot sounds its open string + its fret`] = g1.count === 59 && g1.roots === 8 && g1.midiOk;
    verdicts[`${key} guitar: the dot at string 5 fret 3 is the ROOT (labelled ${g1.root53?.label}, radius ${g1.root53?.r} against ${g1.plain55?.r}, another colour ${g1.root53?.fill} / ${g1.plain55?.fill}); a D# on string 4 (fret 1) is absent while the open D is there`] = !!g1.root53 && g1.root53.root === 'true' && g1.root53.label === '1' && g1.root53.r > g1.plain55.r && g1.root53.fill !== g1.plain55.fill && g1.d41 === false && g1.d40 === true;
    verdicts[`${key} guitar: 6 strings, fret numbers 1 to 15, 7 inlay dots, ${g1.height} px tall (medium), scrolls sideways (${g1.scrollable}) and fret 15 is reachable by scrolling, inside the pane, no page overflow`] = g1.nibs.strings === 6 && g1.nibs.nums === 15 && g1.nibs.inlays === 7 && g1.height === 164 && g1.lastNumVisibleAfterScroll && g1.withinPane && !g1.pageOverflow && (width > 400 || g1.scrollable);
    verdicts[`${key} guitar tab: tab: yes writes the run of Play up (C major from C3): ${g1.tab}`] = g1.tab === '5:3 4:0 4:2 4:3 3:0 3:2 2:0 2:1';
    const gcell = (s: number, f: number) => p.ev(`(() => { const r = document.querySelector('#blk-gfree rect.forge-guitar-hit[data-string="${s}"][data-fret="${f}"]'); const sc = document.querySelector('#blk-gfree .forge-guitar-scroller'); r.scrollIntoView({ block: 'center' }); sc.scrollLeft = 0; const b = r.getBoundingClientRect(); const x = b.left + b.width / 2, y = b.top + b.height / 2; const hit = document.elementFromPoint(x, y); return { x, y, hit: hit === r }; })()`);
    const gfreeRead = () => p.ev(`(() => { const r = document.getElementById('blk-gfree'); const key = (m) => r.querySelector('rect.forge-free-key[data-midi="' + m + '"]'); return { picked: [...r.querySelectorAll('rect.forge-free-key.is-picked')].map((k) => +k.getAttribute('data-midi')).sort((a, b) => a - b), dotsLit: [...r.querySelectorAll('g.forge-gdot.is-picked')].map((d) => d.getAttribute('data-string') + ':' + d.getAttribute('data-fret')).sort(), head: r.querySelector('.forge-scale-readout-headline').textContent, tab: r.querySelector('.forge-scale-tab').textContent, dots: r.querySelectorAll('g.forge-gdot').length, tinted: r.querySelectorAll('g.forge-gdot.is-tint').length, hits: r.querySelectorAll('rect.forge-guitar-hit').length }; })()`);
    const gf0 = await gfreeRead();
    const gc21 = await gcell(2, 1); await p.click(gc21.x, gc21.y); await sleep(200);
    const gf1 = await gfreeRead();
    verdicts[`${key} guitar, free mode: ${gf0.hits} clickable intersections, the key's ${gf0.dots} dots tinted, nothing picked at the start`] = gf0.hits === 96 && gf0.dots === 59 && gf0.tinted === 59 && gf0.picked.length === 0;
    verdicts[`${key} guitar, free mode: a REAL click on the string 2 fret 1 cell (the click target) toggles middle C: the piano key 60 is picked and ALL FOUR guitar dots of that pitch light (${gf1.dotsLit.join(' ')}), nothing else; the readout says ${gf1.head}, the tab ${gf1.tab}`] = gc21.hit && gf1.picked.join() === '60' && gf1.dotsLit.join(' ') === '2:1 3:5 4:10 5:15' && gf1.head === 'C4' && gf1.tab === '2:1';
    const gc41 = await gcell(4, 1); await p.click(gc41.x, gc41.y); await sleep(200);
    const gf2 = await gfreeRead();
    verdicts[`${key} guitar, free mode CONTROL: a click on string 4 fret 1 (D#3, outside the key) picks D#3 (piano key 51) and lights only ITS dots (the C dots stay as they were), so the lit set can differ`] = gc41.hit && gf2.picked.join() === '51,60' && gf2.dotsLit.includes('4:1') && gf2.dotsLit.includes('2:1') && gf2.dots > gf0.dots && gf2.dotsLit.length > gf1.dotsLit.length;
    await p.click(gc21.x, gc21.y); await sleep(150); await p.click(gc41.x, gc41.y); await sleep(150);
    const gf3 = await gfreeRead();
    verdicts[`${key} guitar, free mode: clicking the same two cells again switches both pitches off (no dot lit, the extra dot gone, nothing picked)`] = gf3.picked.length === 0 && gf3.dotsLit.length === 0 && gf3.dots === 59;
    // Chord mode: REAL clicks on Play together (all at once) and Play arpeggio (one after the other, upward) of the Bb7 block.
    const clickBtn = async (sel: string) => { const b = await p.ev(`(() => { const e = document.querySelector('${sel}'); e.scrollIntoView({ block: 'center' }); const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, hit: document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2) === e }; })()`); await p.click(b.x, b.y); await sleep(150); return b; };
    const lastPlay = () => p.ev(`(() => { const s = window.__sound; const e = s.plays[s.plays.length - 1].events; return { plays: s.plays.length, midis: e.map((x) => x.midi), starts: e.map((x) => x.startMs) }; })()`);
    const t0 = await p.ev('window.__sound.plays.length');
    const b1 = await clickBtn('#blk-chordBb7 button[data-mode="together"]'); const together = await lastPlay();
    await p.ev(`window.__fire('end'); 0`);
    const b2 = await clickBtn('#blk-chordBb7 button[data-mode="arpeggio"]'); const arp = await lastPlay();
    verdicts[`${key} chord mode: a real click on Play together sounds Bb D F Ab at once, a real click on Play arpeggio sounds them one after the other, upward`] = b1.hit && b2.hit && together.plays === t0 + 1 && arp.plays === t0 + 2 && same([...together.midis].sort((a: number, b: number) => a - b), expectedChord('Bb', 'dom7')) && together.starts.every((x: number) => x === 0) && arp.midis.join() === expectedChord('Bb', 'dom7').join() && arp.starts.every((x: number, i: number) => i === 0 || x > arp.starts[i - 1]);
    verdicts[`${key} no page errors`] = (await p.ev('window.__pageErrors.length')) === 0;
    out[key].pageErrors = await p.ev('window.__pageErrors');
    for (const id of Object.keys(BLOCKS)) {
      const y = await p.ev(`document.getElementById('wrap-${id}').getBoundingClientRect().top + scrollY - 8`); const h = Math.ceil(m[id].wrapRect.h) + 16;
      await p.shot(path.join(SHOTS, `scale-explorer-${width}-${id}.png`), { x: 0, y, width: width + 40, height: h });
    }
  } finally { await p.close?.(); }
}
out.verdicts = verdicts;
fs.writeFileSync(path.join(here, 'scale-explorer-measurements.json'), JSON.stringify(out, null, 2));
for (const [k, v] of Object.entries(verdicts)) console.log(`${v ? 'PASS' : 'FAIL'}  ${k}`);
process.exit(Object.values(verdicts).every(Boolean) ? 0 : 1);
