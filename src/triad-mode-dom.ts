// 2026-11-05-1188 (Scale Explorer: `mode: triad`) - the DOM half: the SCALE as a score (its 8 notes, each notehead a click target), a row of seven chips under it (the Roman numerals of the scale: the guaranteed, keyboard-reachable route to
// the same pick), the piano (the three triad keys tinted, the root marked, the rest of the scale lightly tinted as in free mode), the triad's OWN staff (one stacked chord, in the scale's spelling), a readout line ("D minor: degrees 2, 4
// and 6 of C major, the ii chord") and the legend line (always visible). On the scale staff the three chosen noteheads are coloured and carry 1, 3, 5 (root, third, fifth), so the person SEES the skipping. No sevenths anywhere.
// Reached through mountScaleExplorer (which dispatches here for `mode: triad`); no `obsidian`, no engine: the staff drawer and the sound are INJECTED, exactly as in scale-explorer-dom.ts and free-mode-dom.ts.
// Picking a note is silent; sound comes only from a press on a Play button (nothing sounds on mount or on a pick).
//
// Notehead hit areas: the engraved SVG's own `g.note` elements are the targets (a click on a notehead bubbles to the staff host); a click on the staff that misses every notehead by a few pixels picks the NEAREST one by its rendered box.
// Nothing is laid over the engraving, so nothing has to be re-placed when the pane is resized. The chips are the route that never depends on the engraving.

import { setSrLabel } from './sr-label-core.ts';
import { scaleFigcap, placeCaptionOut } from './scale-figcap-dom.ts';
import { KEYBOARD_HEIGHT, buildKeyboard, centerXOf, initialScrollLeft, keyboardWidth } from './input-widget-piano.ts';
import { stackedMusicXML } from './chord-names-core.ts';
import { clefFor } from './free-mode-core.ts';
import {
  SCALE_TYPES,
  SCALE_TYPE_LABELS,
  normalizeTonic,
  playEvents,
  scaleMusicXML,
  scaleNotes,
  tonicAfterTypeChange,
  tonicNamesFor,
  type PlayMode,
  type ScaleExplorerOptions,
  type ScaleType,
} from './scale-explorer-core.ts';
import { diatonicChords } from './diatonic-chords-core.ts';
import { DEGREE_WORDS, TRIAD_LEGEND, TRIAD_ROLES, degreeOfStaffIndex, degreeOptionLabels, scaleStaffIndexes, triadOfDegree, triadReadout } from './triad-mode-core.ts';
import { staffNeedsRedraw } from './staff-fit-core.ts';
import type { ScaleExplorerDeps, ScaleExplorerHandle } from './scale-explorer-dom.ts';
import { GUITAR_FRETS, INSTRUMENTS, INSTRUMENT_TUNINGS, neckInlays, positionsOf, type Instrument } from './guitar-core.ts';
import { mountGuitar, neckHostsFor, type GuitarView } from './guitar-dom.ts';

const SVG_NS = 'http://www.w3.org/2000/svg';
/** A click this close (pixels) to a notehead's rendered box, and no closer to another, picks it. */
const NOTEHEAD_SLACK_PX = 12;
const ROLE_NUMBERS = ['1', '3', '5'] as const;
const PLAYS: readonly { mode: PlayMode | 'scale'; label: string }[] = [
  { mode: 'together', label: 'Play together' },
  { mode: 'arpeggio', label: 'Play arpeggio' },
  { mode: 'scale', label: 'Play scale' },
];

/** 2026-12-10-1134: the buttons of the list form's `play` token, in the order drawn. 2026-12-10-1135: their VISIBLE labels are short (the second widget of `building a triad` has four dropdowns, so the buttons must fit its row); the accessible name stays the long words, and `PLAYS` (the chip form) is untouched. */
const LIST_PLAYS: readonly { mode: 'arpeggio' | 'together'; text: string; name: string }[] = [
  { mode: 'arpeggio', text: '▶ Arpeggio', name: 'Play arpeggio' },
  { mode: 'together', text: '▶ Together', name: 'Play together' },
];

/** 2026-12-05-1109z: the words of the list form's selects. */
const INSTRUMENT_WORDS: Readonly<Record<'piano' | Instrument, string>> = { piano: 'Piano', guitar: 'Guitar', mandolin: 'Mandolin', lute: 'Lute' };

export function mountTriadMode(el: HTMLElement, options: ScaleExplorerOptions, deps: ScaleExplorerDeps): ScaleExplorerHandle {
  const doc = el.ownerDocument;
  let tonic = options.tonic;
  let scale: ScaleType = options.scale;
  let degree = options.degree;
  let playing: PlayMode | 'scale' | null = null;
  let scaleToken = 0;
  let triadToken = 0;
  let destroyed = false;

  const root = doc.createElement('div');
  root.className = 'forge-scale';
  root.setAttribute('data-mode', 'triad');
  el.appendChild(root);
  const h = <K extends keyof HTMLElementTagNameMap>(tag: K, className?: string, text?: string): HTMLElementTagNameMap[K] => {
    const e = doc.createElement(tag);
    if (className) e.className = className;
    if (text !== undefined) e.textContent = text;
    return e;
  };

  // ---- controls: the key (tonic, scale type) and the three Play buttons ---------------------------------------------------------------------------------------------------------
  let tonicSelect: HTMLSelectElement | null = null;
  let typeSelect: HTMLSelectElement | null = null;
  let degreeSelect: HTMLSelectElement | null = null;
  let instrumentSelect: HTMLSelectElement | null = null;
  const pickers = options.pickers ?? null;
  let staveRow: HTMLElement | null = null;   // 2026-12-09-1129z: the dropdown form's row of the two staves (the scale staff left, the triad's staff right), below the dropdown row (1126's column of dropdowns beside the scale staff is gone)
  /** The instruments the block lists, the piano first, then guitar, mandolin, lute (`show` keeps no order). */
  const shown: ('piano' | Instrument)[] = [...(options.show.piano ? ['piano' as const] : []), ...INSTRUMENTS.filter((i) => options.show[i])];
  /** The list form with an `instrument` token draws ONLY the picked instrument (default: the first listed, the piano if listed); every other form draws all it lists. */
  let pickedInstrument: 'piano' | Instrument | null = pickers?.includes('instrument') && shown.length > 0 ? shown[0] : null;
  const playButtons = new Map<PlayMode | 'scale', HTMLButtonElement>();
  /** 2026-12-10-1135: the list form's buttons: idle visible text and accessible name (the chip form's are in `PLAYS` and carry no hidden name). */
  const listNames = new Map<PlayMode | 'scale', { text: string; name: string; host: HTMLElement; key: string }>();
  const fillTonics = (): void => {
    if (!tonicSelect) return;
    const names = tonicNamesFor(scale);
    if (!names.includes(tonic)) names.push(tonic);
    tonicSelect.textContent = '';
    for (const n of names) { const o = h('option', undefined, n); o.value = n; tonicSelect.appendChild(o); }
    tonicSelect.value = tonic;
  };
  if (options.controls) {
    const bar = h('div', 'forge-scale-controls');
    const tLabel = h('label', 'forge-scale-field', 'Tonic ');
    tonicSelect = h('select', 'forge-scale-tonic');
    setSrLabel(tonicSelect, 'Tonic', { host: bar, key: 'tonic' });
    tLabel.appendChild(tonicSelect);
    const sLabel = h('label', 'forge-scale-field', 'Scale ');
    typeSelect = h('select', 'forge-scale-type');
    setSrLabel(typeSelect, 'Scale type', { host: bar, key: 'type' });
    for (const t of SCALE_TYPES) { const o = h('option', undefined, SCALE_TYPE_LABELS[t]); o.value = t; typeSelect.appendChild(o); }
    typeSelect.value = scale;
    sLabel.appendChild(typeSelect);
    bar.append(tLabel, sLabel);
    for (const { mode, label } of PLAYS) {
      const b = h('button', 'forge-scale-play', label);
      b.type = 'button';
      b.setAttribute('data-mode', mode);
      b.setAttribute('aria-pressed', 'false');
      b.addEventListener('click', () => { onPlayPressed(mode); });
      playButtons.set(mode, b);
      bar.appendChild(b);
    }
    root.appendChild(bar);
    fillTonics();
  } else if (pickers) {
    // 2026-12-05-1109z: the LIST form of `controls:`: one labelled native select per token, in the order written; silent (no Play buttons) and without chips, UNLESS the block writes the token `play` (1134: two buttons in this row). The key's two selects are the ones above (tonic, scale type), the labels in plain words.
    const bar = h('div', 'forge-scale-controls forge-triad-pickers');
    const field = (text: string, select: HTMLSelectElement, name: string, key: string): void => {
      const l = h('label', `forge-scale-field forge-triad-field-${key}`, `${text} `);   // 2026-12-09-1129z: a class per field, the width each takes in the row (styles.css)
      setSrLabel(select, name, { host: bar, key });
      l.appendChild(select);
      bar.appendChild(l);
    };
    for (const token of pickers) {
      if (token === 'tonic') { tonicSelect = h('select', 'forge-scale-tonic'); field('Note', tonicSelect, 'Note', 'tonic'); }
      else if (token === 'scale') {
        typeSelect = h('select', 'forge-scale-type');
        for (const t of SCALE_TYPES) { const o = h('option', undefined, SCALE_TYPE_LABELS[t]); o.value = t; typeSelect.appendChild(o); }
        typeSelect.value = scale;
        field('Scale', typeSelect, 'Scale', 'type');
      } else if (token === 'degree') {
        const sel = h('select', 'forge-triad-degree');
        DEGREE_WORDS.forEach((w, i) => { const o = h('option', undefined, w); o.value = String(i + 1); sel.appendChild(o); });
        sel.value = String(degree);
        degreeSelect = sel;
        field('Scale degree', sel, 'Scale degree', 'degree');
      } else if (token === 'play') {
        // 2026-12-10-1134: the chip form's own two buttons (class forge-scale-play, the same onPlayPressed / playEvents / deps.sound path), drawn in this row where the token is written: Play arpeggio, then Play together (not the scale).
        for (const { mode, text, name } of LIST_PLAYS) {
          const b = h('button', 'forge-scale-play', text);
          b.type = 'button';
          b.setAttribute('data-mode', mode);
          b.setAttribute('aria-pressed', 'false');
          const key = `play-${mode}`;
          setSrLabel(b, name, { host: bar, key });      // 1135: the visible text is short, the name is the full words, in a hidden span the button points at (sr-label-core: the name never goes in the attribute Obsidian turns into a tooltip); the span lives in the ROW so refreshButtons' `textContent =` does not take it away; no title either
          listNames.set(mode, { text, name, host: bar, key });
          b.addEventListener('click', () => { onPlayPressed(mode); });
          playButtons.set(mode, b);
          bar.appendChild(b);
        }
      } else if (shown.length > 1) {          // a block that lists one instrument draws no instrument select
        const sel = h('select', 'forge-triad-instrument');
        for (const i of shown) { const o = h('option', undefined, INSTRUMENT_WORDS[i]); o.value = i; sel.appendChild(o); }
        sel.value = pickedInstrument ?? shown[0];
        instrumentSelect = sel;
        field('Instrument', sel, 'Instrument', 'instrument');
      }
    }
    // 2026-12-09-1129z: the dropdowns are ONE row (`forge-triad-toprow`, which wraps when the frame is too narrow for them), the two staves are ONE row below it (`forge-triad-staves`, side by side when each has a legible width, stacked below that);
    // both sit in `forge-triad-top`, the container the width query reads. A block with no staff has the dropdown row alone.
    const topRow = h('div', 'forge-triad-toprow');
    topRow.appendChild(bar);
    const top = h('div', 'forge-triad-top');
    top.appendChild(topRow);
    if (options.show.staff && deps.renderStaff) { staveRow = h('div', 'forge-triad-staves'); top.appendChild(staveRow); }
    root.appendChild(top);
    fillTonics();
  }

  const { box: figcap, live: caption, out: captionOut } = scaleFigcap(doc, options);   // 2026-12-03-1097: the title line (the legend is its last line), appended last; 2026-12-09-1129z: the note's caption goes under the frame

  // ---- the scale staff, and the row of chips under it ----------------------------------------------------------------------------------------------------------------------------
  const scaleStaffHost = options.show.staff && deps.renderStaff ? h('div', 'forge-scale-staff forge-triad-scale-staff') : null;
  if (scaleStaffHost) (staveRow ?? root).appendChild(scaleStaffHost);
  // 2026-12-06-1117: `numerals: no` draws no Roman numeral anywhere (the legend, "the I chord", the chips' numerals and their aria texts); `yes` (absent) is what it always was.
  const numerals = options.numerals !== false;
  const chipsLabel = numerals ? 'Root of the triad: a degree of the scale, by its Roman numeral' : 'Root of the triad: a degree of the scale, by its chord';
  const degreeChips = h('div', 'forge-triad-chips');
  degreeChips.setAttribute('role', 'group');
  setSrLabel(degreeChips, chipsLabel);
  if (!pickers) root.appendChild(degreeChips);

  // ---- the instruments: the piano, then the necks (guitar, mandolin, lute, each in its own tuning), the triad's three notes on each; mounted and unmounted whole (the list form draws ONLY the picked one) ---------------------------------
  const keyEls = new Map<number, SVGElement>();
  const keys = buildKeyboard();
  const total = keyboardWidth(keys);
  const anchor = doc.createComment('instruments');         // the instruments are inserted before it, so the order (piano, necks, the triad's staff) is the same however they were mounted
  root.appendChild(anchor);
  let pianoHost: HTMLDivElement | null = null;
  let scroller: HTMLDivElement | null = null;
  let pianoWatch: { disconnect(): void } | null = null;
  const scrollToKey = (): void => {
    if (!scroller) return;
    const sc = scaleNotes(tonic, scale, options.octave);
    const mid = (centerXOf(keys, sc[0].midi) + centerXOf(keys, sc[7].midi)) / 2;
    scroller.scrollLeft = initialScrollLeft(mid, scroller.clientWidth ?? 0, total);
  };
  const mountPiano = (): void => {
    pianoHost = h('div', 'forge-scale-piano');
    root.insertBefore(pianoHost, anchor);
    const bar = h('div', 'forge-piano-scroller');
    scroller = bar;
    const svg = doc.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('class', 'forge-piano-svg forge-triad-svg');
    svg.setAttribute('width', String(total));
    svg.setAttribute('height', String(KEYBOARD_HEIGHT));
    svg.setAttribute('viewBox', `0 0 ${total} ${KEYBOARD_HEIGHT}`);
    bar.appendChild(svg);
    pianoHost.appendChild(bar);
    for (const key of [...keys.filter((k) => !k.black), ...keys.filter((k) => k.black)]) {
      const rect = doc.createElementNS(SVG_NS, 'rect');
      rect.setAttribute('x', String(key.x));
      rect.setAttribute('y', '0');
      rect.setAttribute('width', String(key.width));
      rect.setAttribute('height', String(key.height));
      rect.setAttribute('data-midi', String(key.midi));
      rect.setAttribute('data-pitch', key.pitch);
      rect.setAttribute('class', `forge-piano-key ${key.black ? 'forge-piano-key-black' : 'forge-piano-key-white'} forge-triad-key`);
      svg.appendChild(rect);
      keyEls.set(key.midi, rect);
    }
    // 2026-12-05-1109z (R2): a block mounted hidden or detached has no width at mount, the browser ignores the scroll and the keyboard stays at A0: at a narrow width the triad is off-screen and the piano seems to show nothing. Scroll to the scale
    // when the keyboard first gets a width and when its width changes, until the person has moved the keyboard themselves.
    const RO = (doc.defaultView as (Window & { ResizeObserver?: new (cb: () => void) => { observe(t: Element): void; disconnect(): void } }) | null)?.ResizeObserver;
    if (RO) {
      let moved = false, last = bar.clientWidth ?? 0;
      for (const ev of ['pointerdown', 'wheel', 'touchstart']) bar.addEventListener(ev, () => { moved = true; }, { passive: true });
      const watch = new RO(() => {
        const w = bar.clientWidth ?? 0;
        if (destroyed || w === last) return;
        last = w;
        if (!moved && scroller === bar) scrollToKey();
      });
      watch.observe(bar);
      pianoWatch = watch;
    }
  };
  let necks: { tuning: (typeof INSTRUMENT_TUNINGS)[Instrument]; view: GuitarView; host: HTMLElement }[] = [];
  const mountNecks = (which: readonly Instrument[]): void => {
    const only = { guitar: which.includes('guitar'), mandolin: which.includes('mandolin'), lute: which.includes('lute') };
    necks = neckHostsFor(doc, only).map(({ instrument: i, host }) => {
      root.insertBefore(host, anchor);
      return { tuning: INSTRUMENT_TUNINGS[i], host, view: mountGuitar(host, { tuning: INSTRUMENT_TUNINGS[i], inlays: neckInlays(i), onClick: (pos) => { deps.sound.play([{ midi: pos.midi, startMs: 0, durMs: 350 }], { onNoteOn: () => {}, onNoteOff: () => {}, onEnd: () => {} }); } }) };
    });
  };
  const unmountInstruments = (): void => {
    pianoWatch?.disconnect(); pianoWatch = null;
    pianoHost?.remove(); pianoHost = null; scroller = null; keyEls.clear();
    for (const n of necks) { n.view.destroy(); n.host.remove(); }
    necks = [];
  };
  const mountInstruments = (which: readonly ('piano' | Instrument)[]): void => {
    if (which.includes('piano')) mountPiano();
    mountNecks(which.filter((i): i is Instrument => i !== 'piano'));
  };
  mountInstruments(pickedInstrument ? [pickedInstrument] : shown);
  const markNecks = (): void => {
    if (necks.length === 0) return;
    const t = triadOfDegree(tonic, scale, degree, options.octave);
    const pcs = t.midis.map((m) => ((m % 12) + 12) % 12);
    const roles = new Map<number, number>(pcs.map((pc, i) => [pc, Number(ROLE_NUMBERS[i])]));
    const names = new Map<number, string>(pcs.map((pc, i) => [pc, [t.root, t.third, t.fifth][i]]));
    for (const { tuning, view } of necks) view.setDots(positionsOf(pcs, GUITAR_FRETS, { root: pcs[0], degrees: roles, tuning }).map((p) => ({ ...p, label: options.labels === 'degrees' ? String(p.degree) : names.get(p.pc)! })));
  };
  const litMidis = new Set<number>();

  // ---- the triad's own staff, the readout and the legend --------------------------------------------------------------------------------------------------------------------------
  const triadStaffHost = options.show.staff && deps.renderStaff ? h('div', 'forge-scale-staff forge-triad-chord-staff') : null;
  if (triadStaffHost) (staveRow ?? root).appendChild(triadStaffHost);   // 2026-12-09-1129z: in the dropdown form it joins the scale staff in the row of staves, above the instrument pane
  const readout = h('div', 'forge-triad-readout');
  readout.setAttribute('aria-live', 'polite');
  root.appendChild(readout);
  if (numerals) {
    const legend = h('div', 'forge-triad-legend forge-scale-figcap-line', TRIAD_LEGEND);
    legend.setAttribute('aria-description', TRIAD_LEGEND);
    figcap.appendChild(legend);
  }
  // 2026-12-07-1126 (PART 1): in the dropdown form the key line (the readout) and the scale-name line (the live caption, when it is the figcap's visible words) are not DRAWN, they stay in the page as visually hidden text and live regions, so a screen
  // reader still reads them and still hears them change. The legend (1103) and the author's title and caption are not touched; a figcap with nothing visible left takes no margin.
  if (pickers) {
    readout.classList.add('forge-sr-only');
    if (!caption.hidden) caption.classList.add('forge-sr-only');
    if ([...figcap.children].every((c) => (c as HTMLElement).hidden || c.classList.contains('forge-sr-only'))) figcap.classList.add('is-bare');
  }
  root.appendChild(figcap);
  const removeCaptionOut = placeCaptionOut(el, root, captionOut);   // 2026-12-09-1129z: the caption under the frame

  // ---- drawing -------------------------------------------------------------------------------------------------------------------------------------------------------------------
  const drawChips = (): void => {
    if (pickers) return;
    degreeChips.textContent = ''; setSrLabel(degreeChips, chipsLabel);   // the clear takes the hidden name away: put it back
    for (const c of diatonicChords(tonic, scale, false, options.octave)) {
      const b = h('button', 'forge-triad-chip');
      b.type = 'button';
      b.setAttribute('data-degree', String(c.degree));
      if (numerals) b.setAttribute('data-numeral', c.numeral);
      b.setAttribute('aria-pressed', c.degree === degree ? 'true' : 'false');
      setSrLabel(b, numerals ? `${c.numeral}: ${c.label}, degree ${c.degree} of the scale` : `${c.label}, degree ${c.degree} of the scale`);
      const name = h('span', 'forge-triad-chip-name', c.label);
      if (numerals) {
        const numeral = h('span', 'forge-triad-chip-numeral', c.numeral);
        numeral.setAttribute('aria-description', TRIAD_LEGEND);
        b.append(numeral, name);
      } else b.append(name);       // 2026-12-06-1117: `numerals: no` - the chord's symbol only
      b.addEventListener('click', () => { pick(c.degree); });
      degreeChips.appendChild(b);
    }
  };
  const markChips = (): void => {
    for (const b of degreeChips.querySelectorAll<HTMLElement>('.forge-triad-chip')) b.setAttribute('aria-pressed', Number(b.getAttribute('data-degree')) === degree ? 'true' : 'false');
  };

  /** The engraved noteheads of the scale staff, left to right (`g.note`, which Verovio writes in score order). */
  const staffNotes = (): Element[] => (scaleStaffHost ? [...scaleStaffHost.querySelectorAll('g.note')] : []);
  /** Colour the three noteheads of the picked triad and write 1, 3, 5 under them; every other notehead is plain again. */
  const markStaff = (): void => {
    const notes = staffNotes();
    const chosen = scaleStaffIndexes(degree);
    notes.forEach((n, i) => {
      n.classList.remove('is-triad');
      n.removeAttribute('data-role');
      for (const old of [...n.querySelectorAll('text.forge-triad-label')]) old.remove();
      const at = chosen.indexOf(i);
      if (at < 0) return;
      n.classList.add('is-triad');
      n.setAttribute('data-role', TRIAD_ROLES[at]);
      const label = doc.createElementNS(SVG_NS, 'text');
      label.setAttribute('class', 'forge-triad-label');
      label.setAttribute('text-anchor', 'middle');
      label.textContent = ROLE_NUMBERS[at];
      try {
        const head = (n.querySelector('g.notehead') ?? n) as unknown as SVGGraphicsElement;
        const box = head.getBBox();
        const size = Math.max(box.height * 1.9, 1);
        label.setAttribute('x', String(box.x + box.width / 2));
        label.setAttribute('y', String(box.y + box.height + size * 1.05));
        label.setAttribute('font-size', String(size));
      } catch { /* no layout (a test DOM): the label is there, unplaced */ }
      n.appendChild(label);
    });
  };

  const drawScaleStaff = (): void => {
    if (!scaleStaffHost || !deps.renderStaff) return;
    const token = ++scaleToken;
    const host = h('div', 'forge-scale-staff-score');
    scaleStaffHost.textContent = '';
    scaleStaffHost.appendChild(host);
    deps.renderStaff(host, scaleMusicXML(tonic, scale, options.octave)).then(() => { if (token === scaleToken && !destroyed) markStaff(); }, (e: unknown) => {
      if (token !== scaleToken || destroyed) return;
      console.error('Forge: scale explorer (triad mode) - the scale staff could not be drawn:', e);
      host.textContent = `The staff could not be drawn: ${e instanceof Error ? e.message : String(e)}`;
      host.classList.add('forge-scale-staff-error');
    });
  };
  const drawTriadStaff = (): void => {
    if (!triadStaffHost || !deps.renderStaff) return;
    const token = ++triadToken;
    const t = triadOfDegree(tonic, scale, degree, options.octave);
    const host = h('div', 'forge-scale-staff-score');
    triadStaffHost.textContent = '';
    triadStaffHost.appendChild(host);
    deps.renderStaff(host, stackedMusicXML(t.notes, clefFor(t.midis))).catch((e: unknown) => {
      if (token !== triadToken || destroyed) return;
      console.error('Forge: scale explorer (triad mode) - the triad staff could not be drawn:', e);
      host.textContent = `The staff could not be drawn: ${e instanceof Error ? e.message : String(e)}`;
      host.classList.add('forge-scale-staff-error');
    });
  };

  // 2026-12-06-1119: a staff is drawn again for the width its host has now when it was engraved for another (a host with no width at mount, a pane narrowed or widened since): once per host width, never for a host with no width.
  const staffWatches: { disconnect(): void }[] = [];
  const watchStaff = (host: HTMLElement | null, redraw: () => void): void => {
    const RO = (doc.defaultView as (Window & { ResizeObserver?: new (cb: () => void) => { observe(t: Element): void; disconnect(): void } }) | null)?.ResizeObserver;
    if (!host || !RO) return;
    let tried = -1;
    const watch = new RO(() => {
      if (destroyed) return;
      const width = host.clientWidth ?? 0;
      const svg = host.querySelector('svg');
      if (!svg || width === tried) return;
      if (!staffNeedsRedraw(Number.parseFloat(svg.getAttribute('width') ?? ''), width)) return;
      tried = width;
      // not inside the observer's own delivery: emptying the host changes its size there and the browser reports "ResizeObserver loop completed with undelivered notifications" (measured in real Chrome)
      const view = doc.defaultView;
      if (view) view.setTimeout(() => { if (!destroyed) redraw(); }, 0); else redraw();
    });
    watch.observe(host);
    staffWatches.push(watch);
  };
  watchStaff(scaleStaffHost, () => drawScaleStaff());
  watchStaff(triadStaffHost, () => drawTriadStaff());

  /** The scale's keys are lightly tinted (every octave), the three triad keys are strong and the root is marked. */
  const markPiano = (): void => {
    if (!pianoHost) return;
    const t = triadOfDegree(tonic, scale, degree, options.octave);
    const pcs = new Set(scaleNotes(tonic, scale, 4).slice(0, 7).map((n) => ((n.midi % 12) + 12) % 12));
    const on = new Set(t.midis);
    for (const [midi, rect] of keyEls) {
      rect.classList.toggle('is-in-key', pcs.has(((midi % 12) + 12) % 12));
      rect.classList.toggle('is-triad', on.has(midi));
      rect.classList.toggle('is-triad-root', midi === t.midis[0]);
      const at = t.midis.indexOf(midi);
      if (at >= 0) rect.setAttribute('data-role', TRIAD_ROLES[at]); else rect.removeAttribute('data-role');
    }
  };

  const updateText = (): void => {
    const t = triadOfDegree(tonic, scale, degree, options.octave);
    root.setAttribute('data-tonic', tonic);
    root.setAttribute('data-scale', scale);
    root.setAttribute('data-degree', String(degree));
    caption.textContent = `${tonic} ${SCALE_TYPE_LABELS[scale]}: ${scaleNotes(tonic, scale, options.octave).map((n) => n.name.replace(/\d+$/, '')).join(' ')}`;
    readout.textContent = triadReadout(t, tonic, scale, numerals);
    if (degreeSelect) {          // 2026-12-07-1123: "Scale degree" (1133; was "Start counting at") says the numeral of each start in THIS key ("I · 1st degree"), so a new Note or Scale rewrites the seven labels (the values and the pick stay)
      const labels = degreeOptionLabels(tonic, scale, numerals);
      Array.from(degreeSelect.options).forEach((o, i) => { if (o.textContent !== labels[i]) o.textContent = labels[i]; });
    }
  };

  /** A change of the pick: everything that shows the triad, but not the scale staff's engraving (that follows the key only). */
  function pick(next: number): void {
    if (next === degree) return;
    stop();
    degree = next;
    if (degreeSelect) degreeSelect.value = String(degree);
    markChips(); markPiano(); markNecks(); markStaff(); updateText(); drawTriadStaff();
  }
  const redrawAll = (): void => {
    updateText(); drawChips(); markPiano(); markNecks(); drawScaleStaff(); drawTriadStaff();
    scrollToKey();
  };

  // ---- picking a notehead --------------------------------------------------------------------------------------------------------------------------------------------------
  if (scaleStaffHost) {
    scaleStaffHost.addEventListener('click', (e: Event) => {
      const notes = staffNotes();
      if (notes.length === 0) return;
      const target = e.target as Element | null;
      let hit = target?.closest ? target.closest('g.note') : null;
      if (!hit || !notes.includes(hit)) {
        // a click beside a notehead: the nearest one by its rendered box, if close enough
        const mouse = e as MouseEvent;
        let best = -1, bestD = NOTEHEAD_SLACK_PX + 1;
        notes.forEach((n, i) => {
          const r = (n.querySelector('g.notehead') ?? n).getBoundingClientRect();
          if (r.width === 0 && r.height === 0) return;
          const dx = mouse.clientX < r.left ? r.left - mouse.clientX : mouse.clientX > r.right ? mouse.clientX - r.right : 0;
          const dy = mouse.clientY < r.top ? r.top - mouse.clientY : mouse.clientY > r.bottom ? mouse.clientY - r.bottom : 0;
          const d = Math.hypot(dx, dy);
          if (d < bestD) { bestD = d; best = i; }
        });
        hit = best >= 0 ? notes[best] : null;
      }
      if (!hit) return;
      pick(degreeOfStaffIndex(notes.indexOf(hit)));
    });
  }

  // ---- sound: only on a press of a Play button --------------------------------------------------------------------------------------------------------------------------------
  const light = (midi: number, on: boolean): void => {
    keyEls.get(midi)?.classList.toggle('is-playing', on);
    if (on) litMidis.add(midi); else litMidis.delete(midi);
    for (const n of necks) n.view.setLit(litMidis);
  };
  const clearLit = (): void => { for (const k of keyEls.values()) k.classList.remove('is-playing'); litMidis.clear(); for (const n of necks) n.view.setLit(litMidis); };
  const refreshButtons = (): void => {
    for (const { mode, label } of PLAYS) {
      const b = playButtons.get(mode);
      if (!b) continue;
      const on = playing === mode;
      const own = listNames.get(mode);                 // 1135: a list-form button keeps its own short text and name when idle
      b.textContent = on ? 'Stop' : own ? own.text : label;
      if (own) setSrLabel(b, on ? own.name.replace(/^Play/, 'Stop') : own.name, { host: own.host, key: own.key });   // "Stop arpeggio" / "Stop together": the name contains the visible word (the same hidden span, new text)
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    }
  };
  function stop(): void {
    deps.sound.stop();
    clearLit();
    playing = null;
    refreshButtons();
  }
  function onPlayPressed(mode: PlayMode | 'scale'): void {
    if (playing === mode) { stop(); return; }
    stop();
    playing = mode;
    refreshButtons();
    const midis = mode === 'scale' ? scaleNotes(tonic, scale, options.octave).map((n) => n.midi) : triadOfDegree(tonic, scale, degree, options.octave).midis;
    deps.sound.play(playEvents(midis, mode === 'scale' ? 'up' : mode), {
      onNoteOn: (midi) => { light(midi, true); },
      onNoteOff: (midi) => { light(midi, false); },
      onEnd: () => { clearLit(); playing = null; refreshButtons(); },
    });
  }

  const degreeField = degreeSelect, instrumentField = instrumentSelect;
  if (degreeField) {
    degreeField.addEventListener('change', () => {
      const n = Number(degreeField.value);
      if (n >= 1 && n <= 7) pick(n);
    });
  }
  if (instrumentField) {
    instrumentField.addEventListener('change', () => {
      const next = instrumentField.value as 'piano' | Instrument;
      if (!shown.includes(next) || next === pickedInstrument) return;
      stop();
      unmountInstruments();
      pickedInstrument = next;
      mountInstruments([next]);
      markPiano(); markNecks(); scrollToKey();
    });
  }
  tonicSelect?.addEventListener('change', () => {
    const t = normalizeTonic(tonicSelect!.value);
    if (!t) return;
    stop(); tonic = t; redrawAll();
  });
  typeSelect?.addEventListener('change', () => {
    stop();
    const next = typeSelect!.value as ScaleType;
    tonic = tonicAfterTypeChange(tonic, scale, next);
    scale = next;
    fillTonics(); redrawAll();
  });

  redrawAll();
  const raf = (doc.defaultView as (Window & typeof globalThis) | null)?.requestAnimationFrame;
  if (raf) raf.call(doc.defaultView, () => { if (!destroyed) scrollToKey(); });

  return {
    state: () => ({ tonic, scale, degree }),
    stop,
    destroy: () => { destroyed = true; for (const w of staffWatches) w.disconnect(); unmountInstruments(); deps.sound.stop(); root.remove(); removeCaptionOut(); },
  };
}
