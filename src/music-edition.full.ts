// Music edition — FULL implementation of the music-edition seam (see music-edition.ts).
//
// Everything in this file was moved VERBATIM out of output-view.ts / main.ts, where it lived
// until the lean-branch strip (787961d) deleted it: score rendering (Verovio), the MIDI player
// and its teardown, the multi-staff <-> kit view toggle, program-change/lead-in helpers, the
// download bar, the score follower, and the music input-widget registration. The only edits
// are mechanical: former ForgeOutputView private methods are now module functions (their
// `this.` self-references became direct calls), and they are exposed through `musicEdition`.
//
// Bundled ONLY when FORGE_EDITION=music (scripts/build-main.mjs points the seam selector at this
// file). The lean build never reaches this module, so verovio / html-midi-player and their
// transitive audio chain are absent from lean main.js.

import { scoreFailureText } from './score-failure-core.ts';
import { setSrLabel } from './sr-label-core.ts';
import { renderMusicXMLAndMIDI, getTimeForElement, TimeBucket } from './verovio.ts';
import {
  readScoreViewMode,
  toggleScoreViewMode,
  pickDefaultScoreViewMode,
  type ScoreViewMode,
  type ScoreViewModeStorage,
} from './view-mode-core.ts';
import { stopMidiPlayersIn } from './midi-player-teardown-core.ts';
import { guardPlayerSounds } from './player-sounds-core.ts';
import { waitForWidth, COMPACT_SCORE_INSET_PX, MIN_HOST_WIDTH_PX } from './host-width-core.ts';
import { registerWidget } from './input-widget-core.ts';
import { pianoWidget } from './input-widget-piano.ts';
import { guitarFretboardWidget } from './input-widget-guitar-fretboard.ts';
import { chordBuilderWidget } from './input-widget-chord-builder.ts';
import { parseSvgMarkup } from './svg-markup-core.ts';
import type { MusicEdition, RenderOptions } from './music-edition.ts';
import { attachClickToPlay } from './score-click-play-dom.ts';
import { SCORE_ZOOM_LEVELS } from './zoom-memory-core.ts';
import { followerEvidence } from './score-follower-trace-core.ts';
import { paintTempoMarks } from './score-tempo-marks-dom.ts';
import { mountScoreTransport, disposeScoreTransports, type TransportPlayer } from './score-transport-dom.ts';
import { createTransportPlayer, type TransportPlayerHandle } from './score-player-adapter.ts';
import { exportItems, scoreSecondsAt, type ExportItem } from './score-transport-core.ts';
import { registerScaleExplorer } from './scale-explorer-view.ts';
import { registerReviewQueue } from './failed-prompt-view.ts';
import { registerNoteScores } from './run-score-view.ts';
import { scoreClickPlays } from './score-click-policy.ts';
import { applyMusicEditionClass } from './edition-body-class-core.ts';
import { swallowTfPlatformWarning } from './tf-platform-warning-core.ts';

// html-midi-player registers <midi-player> as a custom element on import. We
// load it lazily and guard against re-registration (plugin reload would
// otherwise throw on the second import and crash the whole plugin).
let midiPlayerLoaded = false;
async function ensureMidiPlayerLoaded() {
  if (midiPlayerLoaded || customElements.get('midi-player')) {
    midiPlayerLoaded = true;
    return;
  }
  await swallowTfPlatformWarning(async () => { await import('html-midi-player'); });          // 2026-11-20-1005 (F6): tfjs-core's harmless double platform registration is not logged
  midiPlayerLoaded = true;
}

// We parse MIDI bytes to a NoteSequence ourselves and set player.noteSequence
// directly. The alternative — passing a `data:` URI as src — sends Magenta
// down a fetch() path that the bundled node-fetch can't follow ("Only HTTP(S)
// protocols are supported"). NoteSequence skips the fetch entirely.
async function midiBase64ToNoteSequence(midiBase64: string): Promise<any> {
  const mm: any = await swallowTfPlatformWarning(async () => await import('@magenta/music/esm/core/midi_io'));
  const bytes = Uint8Array.from(atob(midiBase64), c => c.charCodeAt(0));
  const ns = mm.midiToSequenceProto(bytes);
  // Magenta's parser leaves note.program at the default for non-piano
  // instruments, so the SoundFontPlayer only ever loads piano samples. Walk
  // the raw MIDI for program-change events and write the resulting program
  // onto every note that follows on the same channel.
  try {
    applyProgramChangesToNotes(ns, bytes);
  } catch (e) {
    console.error('Forge: applyProgramChangesToNotes threw —', e);
  }
  return ns;
}

interface ProgramEvent {
  ticks: number;
  channel: number;
  program: number;
}

function readProgramChanges(bytes: Uint8Array): ProgramEvent[] {
  const out: ProgramEvent[] = [];
  if (bytes.length < 14 || String.fromCharCode(...bytes.slice(0, 4)) !== 'MThd') return out;
  // header chunk: skip
  const headerLen = (bytes[4] << 24) | (bytes[5] << 16) | (bytes[6] << 8) | bytes[7];
  let i = 8 + headerLen;

  while (i < bytes.length) {
    if (i + 8 > bytes.length) break;
    const tag = String.fromCharCode(bytes[i], bytes[i+1], bytes[i+2], bytes[i+3]);
    const trackLen = (bytes[i+4] << 24) | (bytes[i+5] << 16) | (bytes[i+6] << 8) | bytes[i+7];
    i += 8;
    const trackEnd = i + trackLen;
    if (tag !== 'MTrk') { i = trackEnd; continue; }

    let lastStatus = 0;
    let ticks = 0;
    while (i < trackEnd) {
      // var-length delta
      let delta = 0;
      let b = 0;
      do { b = bytes[i++]; delta = (delta << 7) | (b & 0x7F); } while (b & 0x80 && i < trackEnd);
      ticks += delta;
      if (i >= trackEnd) break;
      let status = bytes[i];
      if (status & 0x80) i++; else status = lastStatus;
      lastStatus = status;
      const type = status & 0xF0;
      const channel = status & 0x0F;
      if (status === 0xFF) {
        i++; // meta type
        let len = 0;
        do { b = bytes[i++]; len = (len << 7) | (b & 0x7F); } while (b & 0x80 && i < trackEnd);
        i += len;
      } else if (status === 0xF0 || status === 0xF7) {
        let len = 0;
        do { b = bytes[i++]; len = (len << 7) | (b & 0x7F); } while (b & 0x80 && i < trackEnd);
        i += len;
      } else if (type === 0xC0) {
        out.push({ ticks, channel, program: bytes[i] });
        i += 1;
      } else if (type === 0xD0) {
        i += 1;
      } else {
        // 2-byte channel events
        i += 2;
      }
    }
    i = trackEnd;
  }
  return out;
}

function applyProgramChangesToNotes(ns: any, midiBytes: Uint8Array): void {
  if (!ns?.notes?.length) return;
  const events = readProgramChanges(midiBytes);
  if (events.length === 0) return;

  // Single-program case (the common one — music21 emits one instrument per
  // part): stamp every note with the first program seen on the lowest
  // channel. No reliable tick→seconds mapping for a per-note pairing, so
  // this is the safe simplification for typical Forge snippets.
  const programByChannel = new Map<number, number>();
  for (const ev of events) {
    if (!programByChannel.has(ev.channel)) {
      programByChannel.set(ev.channel, ev.program);
    }
  }
  const defaultProgram = programByChannel.get(Math.min(...programByChannel.keys())) ?? 0;
  for (const note of ns.notes) {
    if (!note.isDrum) note.program = defaultProgram;
  }
}

// Magenta's SoundFont synth has a few tens of ms of startup latency when
// the audio context warms up. Notes scheduled at t=0 can be clipped or lost
// entirely. Shifting every note forward gives the synth a quiet lead-in so
// the first downbeat lands cleanly.
const PLAYBACK_LEAD_IN_SECS = 0.15;

function applyPlaybackLeadIn(ns: any, secs: number): void {
  if (!ns?.notes) return;
  for (const note of ns.notes) {
    if (typeof note.startTime === 'number') note.startTime += secs;
    if (typeof note.endTime === 'number') note.endTime += secs;
  }
  if (typeof ns.totalTime === 'number') ns.totalTime += secs;
}


/** v0.2.150 — wrap localStorage access for view-mode-core. Mirrors
 *  the v0.2.138 expandedStateStorage pattern in main.ts: try/catch
 *  the global, return null on SecurityError or sandbox absence so
 *  the pure-core's defensive default kicks in. */
function scoreViewModeStorage(): ScoreViewModeStorage | null {
  try {
    const ls = globalThis.localStorage;
    if (ls && typeof ls.getItem === 'function'
        && typeof ls.setItem === 'function') {
      return ls as ScoreViewModeStorage;
    }
  } catch {
    // SecurityError under some sandboxing configurations.
  }
  return null;
}

/** v0.2.150 — render a percussion score with a multi-staff ↔ kit
 *  toggle. Initial view comes from the persisted v0.2.143
 *  view-mode-core state (default 'multi_staff'); toggling re-renders
 *  the score area using the other XML and persists the choice. The
 *  MIDI export + click-to-play continue to work per view since
 *  v0.2.146/149 preserved note.id + storedInstrument through the
 *  kit fold. */
function renderMusicXMLWithToggle(
  entry: HTMLElement,
  multiStaffXml: string,
  kitXml: string,
  snippetId: string,
  engineMidiBase64: string | null = null,
  opts: RenderOptions = {},
) {
  const storage = scoreViewModeStorage();
  // v0.2.226 — default to drum-kit for percussion-domain snippets
  // (path includes /percussion/, /percussion_lab/, or filename
  // starts with drum_/drums_). Per-snippet persisted preference
  // (writeScoreViewMode via the toggle button) still wins over
  // the path heuristic; this only sets the FIRST-render default.
  const initialDefault = pickDefaultScoreViewMode(snippetId);
  let mode: ScoreViewMode = readScoreViewMode(storage, snippetId, initialDefault);

  // Toolbar above the score-host so toggling doesn't tear down the
  // chrome along with the score. v0.2.162 — zoom-bar slot lives in
  // the same toolbar as the kit toggle so the controls are
  // co-located at the top of the score area.
  // 2026-11-05-1189 (compact, score-first tabs): the toolbar IS the one row (the player is put first by renderMusicXML, then the zoom buttons, then this button), so the zoom slot is made BEFORE the button there.
  const compact = opts.compact === true;
  const toolbar = entry.createDiv({ cls: compact ? 'forge-score-toolbar' : 'forge-output-toolbar' });
  const zoomSlotFirst = compact ? toolbar.createDiv({ cls: 'forge-zoom-bar' }) : null;
  const buttonHost = compact ? toolbar.createDiv({ cls: 'forge-kit-pill' }) : toolbar;
  const button = buttonHost.createEl('button', { cls: 'forge-kit-toggle' });
  // 2026-11-19-0925: the name is a hidden span in the button's host (updateLabel below empties the button), pointed at by aria-labelledby: no aria-label, so Obsidian draws no tooltip
  setSrLabel(button, 'Toggle drum notation view', { host: buttonHost, key: 'kit-toggle' });
  const updateLabel = (m: ScoreViewMode) => {
    if (compact) {
      // the icon stays (the driver likes it), the words go in a span a narrow pane hides (styles.css container query); the hidden name (aria-labelledby) carries the meaning at any width
      button.empty();
      button.createSpan({ cls: 'forge-kit-toggle-icon', text: m === 'kit' ? '🎼' : '🥁' });
      button.createSpan({ cls: 'forge-kit-toggle-label', text: m === 'kit' ? 'Multi-staff' : 'Kit' });
    } else {
      button.setText(m === 'kit' ? '🎼 Multi-staff' : '🥁 Kit');
    }
    button.setAttribute('aria-description', m === 'kit'
      ? 'Switch to multi-staff orchestral percussion view'
      : 'Switch to drum-kit single-staff view');
  };
  updateLabel(mode);
  // Zoom-bar slot — renderMusicXML populates it per render.
  // Same .forge-zoom-bar class as the inline (non-toggle) path so
  // child buttons inherit the existing zoom-button styles.
  const zoomBarHost = zoomSlotFirst ?? toolbar.createDiv({ cls: 'forge-zoom-bar' });

  const scoreHost = entry.createDiv({ cls: 'forge-output-musicxml-host' });

  // v0.2.155 — share multi-staff MIDI bytes across both display modes
  // so audio is bit-identical regardless of which mode the user
  // toggles to.
  //
  // v0.2.157 — prefer the engine-provided MIDI bytes (from music21's
  // direct streamToMidiFile export) when the payload carries them.
  // Verovio's renderToMIDI emits every Unpitched percussion note at
  // pitch 60 (High Bongo on channel 10) because it falls back to the
  // default display position instead of honoring per-Part <midi-
  // unpitched>NN</midi-unpitched> from the MusicXML's <midi-
  // instrument> blocks. music21's MIDI export uses each Instrument's
  // percMapPitch directly (kick=35, snare=38, hi-hat=42/44/46, etc.)
  // so SoundFont drums fire the right samples. Falls back to Verovio
  // MIDI when the engine bytes aren't available (older engine).
  let sharedMultiStaffMidi: { midiBase64: string; totalMs: number } | null = null;
  const ensureSharedMidi = async (): Promise<{ midiBase64: string; totalMs: number } | null> => {
    if (sharedMultiStaffMidi) return sharedMultiStaffMidi;
    if (engineMidiBase64) {
      try {
        const ns = await midiBase64ToNoteSequence(engineMidiBase64);
        const totalMs = (ns?.totalTime ?? 0) * 1000;
        sharedMultiStaffMidi = { midiBase64: engineMidiBase64, totalMs };
        return sharedMultiStaffMidi;
      } catch (e) {
        console.error('Forge: engine MIDI parse failed; falling back to Verovio render', e);
      }
    }
    try {
      const r = await renderMusicXMLAndMIDI(multiStaffXml, scoreHost.clientWidth);
      const totalMs = r.timeMap.length ? r.timeMap[r.timeMap.length - 1].ms : 0;
      sharedMultiStaffMidi = { midiBase64: r.midiBase64, totalMs };
    } catch (e) {
      console.error('Forge: shared multi-staff MIDI pre-render failed', e);
    }
    return sharedMultiStaffMidi;
  };

  const renderInto = async (m: ScoreViewMode) => {
    // v0.2.224 — silence any active midi-player on display-mode switch.
    // The kit ↔ multi-staff toggle re-renders into scoreHost; without
    // stopping the prior render's player first, two audio streams
    // would play simultaneously (or the prior one keeps running with
    // no UI to stop it).
    stopMidiPlayersIn(scoreHost, (m, e) => console.error(m, e));
    if (compact) stopMidiPlayersIn(toolbar, (m, e) => console.error(m, e));     // the compact toolbar holds the player; the previous render's goes with its audio
    scoreHost.empty();
    const shared = await ensureSharedMidi();
    // v0.2.155 — both modes use shared multi-staff MIDI bytes. Kit
    // mode displays kit_xml but plays multi-staff audio (canonical
    // routing). Multi-staff mode displays multi-staff XML and plays
    // the SAME bytes (cache hit). If the pre-render failed, fall
    // back to per-mode render (legacy v0.2.151+ behaviour) so the
    // user still gets audio.
    if (m === 'kit') {
      renderMusicXML(scoreHost, kitXml, snippetId, multiStaffXml, shared ?? undefined, zoomBarHost, opts);
    } else {
      renderMusicXML(scoreHost, multiStaffXml, snippetId, undefined, shared ?? undefined, zoomBarHost, opts);
    }
  };
  renderInto(mode);

  button.addEventListener('click', () => {
    mode = toggleScoreViewMode(storage, snippetId);
    updateLabel(mode);
    renderInto(mode);
  });
}

function renderMusicXML(
  entry: HTMLElement,
  musicxml: string,
  snippetId: string,
  midiSourceXml?: string,
  sharedMidi?: { midiBase64: string; totalMs: number; source?: string },
  externalZoomBar?: HTMLElement,
  opts: RenderOptions = {},
) {
  const host = entry.createDiv({ cls: opts.compact === true ? 'forge-output-musicxml forge-score-compact' : 'forge-output-musicxml' });
  host.setText('Rendering score…');
  // Defer one frame so clientWidth reflects the actual layout width.
  requestAnimationFrame(async () => {
    try {
      // v0.2.151 — split rendering when `midiSourceXml` is provided.
      // v0.2.152 — kit-mode highlight fix: the multi-staff timeMap
      // carries Verovio-internal SVG IDs from the multi-staff render
      // which DON'T match the kit SVG's IDs (Verovio assigns fresh
      // internal IDs per render even when the input MusicXML carries
      // the same xml:id). So for kit mode we build the timeMap from
      // the DISPLAY render (kit XML → kit timeMap with kit SVG IDs)
      // and SCALE the times by (multi_total / kit_total) to roughly
      // align with the multi-staff MIDI player's wall-clock. Linear
      // scale is approximate for pieces with mid-piece tempo changes;
      // good enough for steady-tempo percussion charts which is the
      // current cohort use case.
      // v0.2.155 — when `sharedMidi` is provided (by toggle wrapper),
      // skip the second Verovio MIDI render and use the precomputed
      // multi-staff bytes. Guarantees mode-toggle audio identity by
      // construction.
      const sameXml = midiSourceXml === undefined || midiSourceXml === musicxml;
      const midiXml = midiSourceXml ?? musicxml;
      // M6 rider: a host that has not been laid out yet (a background tab, a pane still opening) measures a few pixels; engrave for the width it will be shown at, not for that.
      const hostWidth = await waitForWidth(host);
      const displayRender = await renderMusicXMLAndMIDI(musicxml, opts.compact === true ? Math.max(MIN_HOST_WIDTH_PX, hostWidth - COMPACT_SCORE_INSET_PX) : hostWidth, { noHeader: opts.compact === true, fit: opts.compact === true });     // 2026-11-15-1217: a score-first tab (compact) engraves for the width of its pane: it wraps into systems
      const svg = displayRender.svg;
      let midiBase64: string;
      let midiTotalMs: number;
      // v0.2.207 — Build-step hardening: tsc caught `midiRender`
      // referenced at line ~698 in the click-to-play handler but
      // its `const midiRender = ...` declaration was inside the
      // `else` block below — out of scope by the time the handler
      // ran. Hoist the binding to function scope so the handler's
      // scaledMs calculation (split-render mode) actually has the
      // MIDI render available. Pre-v0.2.207, click-to-play in
      // split-render mode would have thrown a ReferenceError at
      // every click. The path may have been unreachable for cohort
      // (single-XML mode is the default), but the dead path was
      // a landmine.
      let midiRender: Awaited<ReturnType<typeof renderMusicXMLAndMIDI>> | null = null;
      if (sharedMidi) {
        midiBase64 = sharedMidi.midiBase64;
        midiTotalMs = sharedMidi.totalMs;
      } else {
        midiRender = sameXml
          ? displayRender
          : await renderMusicXMLAndMIDI(midiXml, host.clientWidth);
        midiBase64 = midiRender.midiBase64;
        midiTotalMs = midiRender.timeMap.length
          ? midiRender.timeMap[midiRender.timeMap.length - 1].ms
          : 0;
      }
      // For single-XML renders timeMap comes from displayRender directly.
      // For split renders use the display timeMap (matches the rendered
      // SVG's note IDs) but scale times to the MIDI XML's duration so
      // score-follower highlights track the audible playback.
      let timeMap = displayRender.timeMap;
      if (!sameXml) {
        const displayTotalMs = displayRender.timeMap.length
          ? displayRender.timeMap[displayRender.timeMap.length - 1].ms
          : 0;
        const scale = (displayTotalMs > 0 && midiTotalMs > 0)
          ? midiTotalMs / displayTotalMs
          : 1;
        timeMap = displayRender.timeMap.map(b => ({
          ms: b.ms * scale,
          ids: b.ids,
        }));
      }
      host.empty();

      // 2026-11-05-1189 (compact): the ONE toolbar row. In a percussion Score the kit-toggle wrapper made it (the zoom slot's parent); otherwise it is made here, first in the host.
      const compact = opts.compact === true;
      let toolbar: HTMLElement | null = null;
      if (compact) {
        toolbar = externalZoomBar?.parentElement ?? host.createDiv({ cls: 'forge-score-toolbar' });
        for (const old of Array.from(toolbar.querySelectorAll('.forge-midi-player'))) old.remove();      // a re-render (the kit toggle) replaces the player it had
        disposeScoreTransports(toolbar);                                                                // ... and the row (2026-11-17-2000) with its listeners
      }

      // Download links — always available, even if playback init fails.
      // Downloads the displayed XML + its corresponding MIDI (canonical).
      if (!compact) host.appendChild(makeDownloadBar(snippetId, musicxml, midiBase64));      // 2026-11-17-2000: the compact Score (score-first tabs) has them in the row's Export menu instead

      // Try to mount the player; if it fails, render the SVG without
      // playback rather than dropping the whole entry.
      let player: any = null;
      let transport: TransportPlayerHandle | null = null;
      let scoreMarks: HTMLElement | null = null;                       // 2026-11-19-0975: the engraving the row's tempo control repaints the marks of (set once the Score is on the page)
      try {
        await ensureMidiPlayerLoaded();
        const noteSequence = await midiBase64ToNoteSequence(midiBase64);
        applyPlaybackLeadIn(noteSequence, PLAYBACK_LEAD_IN_SECS);
        player = document.createElement('midi-player');
        // 2026-10-31-1135 (CCQA smoke 10, A): the element loads the soundfont the moment a note sequence is set; a failed fetch used to be an uncaught rejection and a "!" until a reload. Guarded BEFORE the sequence is set: one evidence
        // line, one sentence beside the player, and the next Play loads the sounds again (player-sounds-core.ts).
        const soundsNote = document.createElement('div');
        soundsNote.className = 'forge-player-message'; soundsNote.setAttribute('role', 'status'); soundsNote.hidden = true;
        guardPlayerSounds(player, { log: (line) => { console.error(line); }, say: (message) => { soundsNote.textContent = message ?? ''; soundsNote.hidden = message === null; } });
        player.soundFont = 'https://storage.googleapis.com/magentadata/js/soundfonts/sgm_plus';
        player.noteSequence = noteSequence;
        player.classList.add('forge-midi-player');
        if (compact) player.classList.add('forge-midi-player-headless');                 // 2026-11-17-2000: the element plays the sound; its own button, seek bar and time are not shown (the row below is the control)
        transport = createTransportPlayer(player, noteSequence, PLAYBACK_LEAD_IN_SECS);
        if (toolbar) toolbar.insertBefore(player, toolbar.firstChild); else host.appendChild(player);     // compact: the player is the first thing of the one row
        host.appendChild(soundsNote);
      } catch (e) {
        console.error('renderMusicXML: MIDI player init failed; score will render without playback.', e);
      }

      // 2026-11-17-2000 — the Score's ONE gentle row (score-transport-dom.ts): Play / Pause, Back to the start, tempo, Export. Only in the compact Score of the score-first tabs; every other Score keeps its player and download links.
      if (compact && toolbar) {
        mountScoreTransport(toolbar, {
          player: transport?.player ?? NO_SOUND_PLAYER, playable: transport !== null,
          exportItems: exportItems({ macDesktop: isMacDesktop() }),
          runExport: (id) => { runScoreExport(id, snippetId, musicxml, midiBase64); },
          log: (line) => { opts.trace?.(line); },
          onTempo: (pct) => { if (scoreMarks === null) return; const n = paintTempoMarks(scoreMarks, pct); opts.trace?.(`[forge-score-row] tempo marks at ${pct}%: ${n} painted`); },        // 2026-11-19-0975: the mark above a bar says the tempo that plays (118 at 105 % reads 124)
        });
      }

      // v0.2.152 — zoom controls. Sit above the score so the user
      // can scale the SVG without recomputing.
      // v0.2.162 — when `externalZoomBar` is provided (by the
      // kit-toggle wrapper), mount the zoom controls into the
      // shared top toolbar instead of inline above the score.
      // Empty the slot first so toggling modes doesn't stack
      // duplicate button sets.
      let zoomBar: HTMLElement;
      if (externalZoomBar) {
        externalZoomBar.empty();
        zoomBar = externalZoomBar;
      } else {
        zoomBar = (toolbar ?? host).createDiv({ cls: 'forge-zoom-bar' });
      }
      const ZOOM_LEVELS = SCORE_ZOOM_LEVELS;
      // 2026-10-26-1100: a tab that keeps a zoom memory gets its Score back at the zoom the person chose (every redraw used to start again at 100%)
      let zoomIdx = opts.zoom ? opts.zoom.get() : ZOOM_LEVELS.indexOf(1.0);
      // 2026-11-19-0925: no tooltip of any kind (driver 2026-11-18), not the native `title` the compact row had and not the aria-label Obsidian draws one from: each button is named by a hidden span
      // kept in the zoom bar (the reset button's text changes with the zoom, which would take a span inside it away) and pointed at by aria-labelledby.
      const zoomOutBtn = zoomBar.createEl('button', { text: '−', cls: 'forge-zoom-button' });
      setSrLabel(zoomOutBtn, 'Zoom out', { host: zoomBar, key: 'zoom-out' });
      const zoomLabel = zoomBar.createEl('button', { text: '100%', cls: 'forge-zoom-button forge-zoom-reset' });
      setSrLabel(zoomLabel, 'Reset zoom to 100%', { host: zoomBar, key: 'zoom-reset' });
      const zoomInBtn = zoomBar.createEl('button', { text: '+', cls: 'forge-zoom-button' });
      setSrLabel(zoomInBtn, 'Zoom in', { host: zoomBar, key: 'zoom-in' });
      const scoreWrap = host.createDiv({ cls: 'forge-output-score' });
      scoreWrap.append(...parseSvgMarkup(svg, new DOMParser()));
      scoreMarks = scoreWrap;
      // v0.2.153 — zoom scales the SVG elements' width/height
      // attributes directly. Pre-v0.2.153 used CSS transform: scale
      // on .forge-output-score, but I also set width: 100/z% which
      // INVERTED the scale (z=1.5 → width=66.67% → effective
      // 66.67% * 1.5 = 100% original size, no visual change). Driver
      // smoke against v0.2.152 surfaced that the buttons present but
      // notes didn't grow. Modifying SVG width directly preserves
      // viewBox-based proportional scaling + lets the .forge-output-
      // score's overflow: auto show scrollbars naturally.
      const svgEls = Array.from(scoreWrap.querySelectorAll('svg'));
      const naturalWidths = svgEls.map(svg => {
        const w = svg.getAttribute('width');
        // Verovio sets width="2100" (raw pixels). Strip trailing
        // 'px' if present. Fallback to bounding rect.
        if (w) {
          const n = parseFloat(w);
          if (!isNaN(n) && n > 0) return n;
        }
        return svg.getBoundingClientRect().width;
      });
      const applyZoom = () => {
        const z = ZOOM_LEVELS[zoomIdx];
        svgEls.forEach((svgEl, i) => {
          const w = naturalWidths[i] * z;
          // v0.2.154 — styles.css ships `.forge-output-score svg
          // { max-width: 100% }` which clamps any width above the
          // container's width back to 100%. v0.2.153 set
          // style.width = "Xpx" but the inline width was capped by
          // max-width, so the SVG never grew. The `.forge-zoomable`
          // class (higher specificity than the base rule) lets the
          // explicit width win, and the .forge-output-score
          // wrapper's overflow-x: auto surfaces a horizontal
          // scrollbar. `height: auto` is already the base rule's
          // default, so no inline override is needed for it.
          svgEl.classList.add('forge-zoomable');
          svgEl.style.width = `${w}px`;
        });
        zoomLabel.setText(`${Math.round(z * 100)}%`);
      };
      applyZoom();
      zoomOutBtn.addEventListener('click', () => {
        if (zoomIdx > 0) { zoomIdx -= 1; opts.zoom?.set(zoomIdx); applyZoom(); }
      });
      zoomInBtn.addEventListener('click', () => {
        if (zoomIdx < ZOOM_LEVELS.length - 1) { zoomIdx += 1; opts.zoom?.set(zoomIdx); applyZoom(); }
      });
      zoomLabel.addEventListener('click', () => {
        zoomIdx = ZOOM_LEVELS.indexOf(1.0);
        opts.zoom?.reset();
        applyZoom();
      });

      if (player) {
        // 2026-10-23-0030 — the click handler is score-click-play-dom.ts; `opts.clickToPlay` (score-click-policy.ts) is asked at every click, and a score-first vault answers no.
        attachClickToPlay(scoreWrap, player, {
          allowed: opts.clickToPlay,
          onError: (e) => { console.error('Forge: click-to-play failed', e); },
          timeFor: async (noteId) => {
            // v0.2.152 — click-to-play in split-render mode: the
            // click target lives in the DISPLAY SVG (kit) but the
            // player is on the MIDI XML (multi-staff) timeline.
            // Query the display XML for the clicked note's time,
            // then scale to MIDI-XML wall clock.
            const queryXml = sameXml ? midiXml : musicxml;
            const ms = await getTimeForElement(queryXml, noteId);
            const scaledMs = sameXml
              ? ms
              : ms * (
                  midiRender && midiRender.timeMap.length && displayRender.timeMap.length
                    ? (midiRender.timeMap[midiRender.timeMap.length - 1].ms
                       / Math.max(1, displayRender.timeMap[displayRender.timeMap.length - 1].ms))
                    : 1);
            return transport ? transport.clockForScoreSeconds(scaledMs / 1000) : scaledMs / 1000;       // 2026-11-17-2000: at another tempo the clock runs at another speed
          },
        });

        attachScoreFollower(scoreWrap, player, timeMap, opts.trace, () => transport?.tempoPct() ?? 100);
      }
    } catch (e) {
      console.error('Forge: Verovio render failed', e);
      host.empty();
      host.createEl('p', { text: scoreFailureText(e), cls: 'forge-output-error' });          // 2026-11-23-1022z: the reason, in words (the console has the whole error); the XML stays below for whoever wants to read it
      host.createEl('pre', { text: musicxml, cls: 'forge-output-stdout' });
    }
  });
}



function makeDownloadBar(snippetId: string, musicxml: string, midiBase64: string): HTMLElement {
  const bar = document.createElement('div');
  bar.addClass('forge-output-downloads');

  const xmlBlob = new Blob([musicxml], { type: 'application/vnd.recordare.musicxml+xml' });
  const xmlLink = bar.createEl('a', { text: 'MusicXML', cls: 'forge-output-download' });
  xmlLink.href = URL.createObjectURL(xmlBlob);
  xmlLink.download = `${snippetId}.musicxml`;

  const midiBytes = Uint8Array.from(atob(midiBase64), c => c.charCodeAt(0));
  const midiBlob = new Blob([midiBytes], { type: 'audio/midi' });
  const midiLink = bar.createEl('a', { text: 'MIDI', cls: 'forge-output-download' });
  midiLink.href = URL.createObjectURL(midiBlob);
  midiLink.download = `${snippetId}.mid`;

  // v0.2.161 — "Open in GarageBand" button (macOS desktop only).
  // Obsidian on macOS Electron has full Node.js access; we write
  // the MIDI bytes to a temp file and `open -a GarageBand` it.
  // Hidden on iOS/Android (no node), Windows/Linux (no GarageBand).
  // If GarageBand isn't installed, the macOS `open` command surfaces
  // the system error in a notice.
  try {
    const isMacDesktop = (typeof process !== 'undefined')
      && process.platform === 'darwin';
    if (isMacDesktop) {
      const gbBtn = bar.createEl('button', {
        text: 'Open in Garage Band',
        cls: 'forge-output-download',
      });
      gbBtn.addEventListener('click', () => { openMidiInGarageBand(snippetId, midiBase64); });
    }
  } catch (_e) {
    // process global unavailable (e.g., Obsidian mobile) — no button.
  }

  return bar;
}

/** The macOS desktop check the Open in GarageBand button has always used (Obsidian on Electron has Node; iOS, Android, Windows and Linux do not show it). */
function isMacDesktop(): boolean {
  try { return (typeof process !== 'undefined') && process.platform === 'darwin'; } catch (_e) { return false; }
}

/** The old button's handler, unchanged, as a function (2026-11-17-2000: the compact Score's Export menu runs it too). */
function openMidiInGarageBand(snippetId: string, midiBase64: string): void {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports -- desktop-only Node builtin, loaded via require so bundlers don't try to resolve it for non-desktop targets.
    const fs = require('fs');
    // eslint-disable-next-line @typescript-eslint/no-require-imports -- desktop-only Node builtin, loaded via require so bundlers don't try to resolve it for non-desktop targets.
    const os = require('os');
    // eslint-disable-next-line @typescript-eslint/no-require-imports -- desktop-only Node builtin, loaded via require so bundlers don't try to resolve it for non-desktop targets.
    const path = require('path');
    // eslint-disable-next-line @typescript-eslint/no-require-imports -- desktop-only Node builtin, loaded via require so bundlers don't try to resolve it for non-desktop targets.
    const { exec } = require('child_process');
    // Sanitize snippetId for filesystem — keep only alnum + dash + underscore.
    const safeId = snippetId.replace(/[^a-zA-Z0-9_-]/g, '_');
    const tmpDir = os.tmpdir();
    const filePath = path.join(tmpDir, `forge-${safeId}.mid`);
    fs.writeFileSync(filePath, Buffer.from(midiBase64, 'base64'));
    exec(`open -a "GarageBand" "${filePath}"`, (err: any) => {
      if (err) {
        // Fall back to default app (Logic, MainStage, QuickTime, etc.)
        // so the user gets *some* app to open in even without GB.
        exec(`open "${filePath}"`, (err2: any) => {
          if (err2) {
            console.error('Forge: failed to open MIDI in any app', err2);
          }
        });
      }
    });
  } catch (e) {
    console.error('Forge: GarageBand open failed', e);
  }
}

/** One Export menu choice of the compact Score: MusicXML and MIDI download as a file named after the note, GarageBand opens the MIDI. */
function runScoreExport(id: ExportItem['id'], snippetId: string, musicxml: string, midiBase64: string): void {
  try {
    if (id === 'garageband') { openMidiInGarageBand(snippetId, midiBase64); return; }
    const blob = id === 'musicxml'
      ? new Blob([musicxml], { type: 'application/vnd.recordare.musicxml+xml' })
      : new Blob([Uint8Array.from(atob(midiBase64), (c) => c.charCodeAt(0))], { type: 'audio/midi' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = id === 'musicxml' ? `${snippetId}.musicxml` : `${snippetId}.mid`;
    document.body.appendChild(a); a.click(); a.remove();
    window.setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  } catch (e) {
    console.error('Forge: score export failed', e);
  }
}

/** The row's player when the sound could not be mounted (the row then shows only Export). */
const NO_SOUND_PLAYER: TransportPlayer = { playing: false, start() {}, stop() {}, reset() {}, setTempo() {}, onStateChange() { return () => {}; } };

function attachScoreFollower(scoreWrap: HTMLElement, player: any, timeMap: TimeBucket[], trace?: (line: string) => void, tempoPct: () => number = () => 100): void {
  let highlighted: Element[] = [];
  let timer: number | null = null;
  let startedSaid = false;
  const onScreen = (id: string): boolean => scoreWrap.querySelector(`#${CSS.escape(id)}`) !== null;
  // 2026-10-26-1100: evidence for a surface that asks for it (the phrase tab): what the time map knows against what is on screen, and, at the first Play, what the player's clock says (score-follower-trace-core.ts)
  trace?.(followerEvidence({ buckets: timeMap, found: onScreen }));

  const clearHighlights = () => {
    for (const el of highlighted) el.classList.remove('is-playing');
    highlighted = [];
  };

  // Active = the latest bucket whose start time has already elapsed.
  // Notes are highlighted from their start-time forward until the next bucket.
  // This is an approximation; overlapping voices with different start times
  // won't all light up at once, but for monophonic-like passages it's clean.
  const findActiveIds = (currentMs: number): string[] => {
    let active: string[] = [];
    for (const bucket of timeMap) {
      if (bucket.ms > currentMs) break;
      active = bucket.ids;
    }
    return active;
  };

  const highlight = () => {
    // Subtract the same lead-in we added to the noteSequence so timeMap
    // (which is in original Verovio MIDI time) lines up with player time.
    const sec = scoreSecondsAt((player.currentTime ?? 0) as number, tempoPct(), PLAYBACK_LEAD_IN_SECS);       // 2026-11-17-2000: the clock reading, less the lead-in, at the tempo now playing
    if (sec < 0) {
      // Still in the silent lead-in — no notes are sounding yet.
      clearHighlights();
      return;
    }
    const ids = findActiveIds(sec * 1000);
    clearHighlights();
    for (const id of ids) {
      const el = scoreWrap.querySelector(`#${CSS.escape(id)}`);
      if (el) {
        el.classList.add('is-playing');
        highlighted.push(el);
      }
    }
  };

  const start = () => {
    if (!startedSaid) {
      startedSaid = true;
      trace?.(followerEvidence({ buckets: timeMap, found: onScreen, start: { currentSec: (player.currentTime ?? 0) as number, leadInSecs: PLAYBACK_LEAD_IN_SECS } }));
    }
    if (timer === null) timer = window.setInterval(highlight, 33);
  };
  const stop = () => {
    if (timer !== null) {
      window.clearInterval(timer);
      timer = null;
    }
    clearHighlights();
  };

  player.addEventListener('start', start);
  player.addEventListener('stop', stop);
}

export const musicEdition: MusicEdition = {
  id: 'music',
  registerInputWidgets() {
    // Drains 2026-08-05-1500/-1530/-1600 — register the run-input widgets. All three
    // WidgetType names have renderers; an unknown type in frontmatter still gets the
    // fallback text box plus a Notice naming it.
    registerWidget(pianoWidget);
    registerWidget(guitarFretboardWidget);
    registerWidget(chordBuilderWidget);
  },
  registerScaleExplorer(plugin) {
    // 2026-11-04-1170: the forge-scale block + the side view + the command (scale-explorer-view.ts).
    registerScaleExplorer(plugin);
  },
  markMusicEdition(plugin) {
    applyMusicEditionClass(document, plugin);          // 2026-12-07-1124
    const hook = plugin.app?.workspace?.on('window-open', (_w, win) => { applyMusicEditionClass(win.document, plugin); });          // a popout window opened later gets it too
    if (hook !== undefined) plugin.registerEvent(hook);
  },
  registerReviewQueue(plugin, setup) {
    return registerReviewQueue(plugin, setup);          // 2026-11-20-1004
  },
  registerNoteScores(plugin) {
    return registerNoteScores(plugin, {          // 2026-12-30-1329: the phrase tab's own drawer and options
      render: (host, payload, name, zoom) => musicEdition.renderTaggedMusicXML(host, payload, name, { clickToPlay: scoreClickPlays, compact: true, zoom, trace: (line) => console.info(line) }),
      stopPlayers: (host) => { musicEdition.stopPlayers(host, (m, e) => console.error(m, e)); },
    });
  },
  stopPlayers(root, onError) {
    // v0.2.224 — silence audio before tearing down DOM. Removing a <midi-player> from the DOM
    // doesn't dispose its audio context; the music kept playing post-Clear pre-fix.
    stopMidiPlayersIn(root, onError);
  },
  renderMusicXML(entry, musicxml, snippetId) {
    renderMusicXML(entry, musicxml, snippetId);
    return true;
  },
  renderTaggedMusicXML(entry, result, snippetId, opts) {
    // v0.2.150 — dual-XML opt-in. When the engine emits both multi-staff + kit MusicXML
    // (percussion piece), render with the toggle toolbar. Otherwise fall back to the single-XML
    // path (legacy snippets + non-percussion music).
    const r = result;
    if (
      r.has_percussion === true
      && typeof r.kit_content === 'string'
      && typeof r.multi_staff_content === 'string'
    ) {
      // v0.2.157 — engine ships music21-direct MIDI bytes alongside the dual XMLs when a
      // percussion score is detected; used for audio (correct per-instrument percMap pitches on
      // channel 10) instead of Verovio's renderToMIDI (all percussion -> MIDI pitch 60 = bongo).
      const engineMidi = typeof r.multi_staff_midi_base64 === 'string'
        ? r.multi_staff_midi_base64
        : null;
      renderMusicXMLWithToggle(entry, r.multi_staff_content, r.kit_content, snippetId, engineMidi, opts);
    } else {
      renderMusicXML(entry, r.content as string, snippetId, undefined, undefined, undefined, opts);
    }
    return true;
  },
};
