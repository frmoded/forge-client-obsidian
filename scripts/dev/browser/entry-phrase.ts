// M5 (drain 2026-10-22-1850): the phrase surface in real Chrome — the REAL phrase DOM (control strip + live Score area), the real music edition (Verovio + html-midi-player), and the REAL engine
// behind /phrase (the bundled Pyodide engine, in Node). Exposes what the measurement needs: mount, the vault stand-in, Verovio's own render (timeMap) for the same XML.
import { mountPhrase } from '@client/phrase-dom.ts';
import { musicEdition } from '@client/music-edition.full.ts';        // the music edition itself (the build's ./music-edition-selected redirect only catches relative imports)
import { renderMusicXMLAndMIDI } from '@client/verovio.ts';
import { messageDelivery } from '@client/score-first-messages-core.ts';
import { scoreClickPlays } from '@client/score-click-policy.ts';
import { SCORE_ZOOM_LEVELS, createZoomMemory } from '@client/zoom-memory-core.ts';
import { registerBarSelectionHost } from '@client/bar-selection-bus.ts';

const proto: any = HTMLElement.prototype;         // the Obsidian DOM helpers the music edition's renderer uses
const apply = (el: HTMLElement, o: any) => {
  if (!o) return el;
  if (o.cls) String(o.cls).split(/\s+/).filter(Boolean).forEach((c) => el.classList.add(c));
  if (o.text != null) el.textContent = o.text;
  if (o.attr) Object.keys(o.attr).forEach((k) => el.setAttribute(k, String(o.attr[k])));
  return el;
};
proto.createEl = function (tag: string, o?: any) { const e = document.createElement(tag); apply(e, o); this.appendChild(e); return e; };
proto.createDiv = function (o?: any) { return this.createEl('div', o); };
proto.createSpan = function (o?: any) { return this.createEl('span', o); };
proto.empty = function () { this.innerHTML = ''; };
proto.addClass = function (c: string) { this.classList.add(c); };
proto.removeClass = function (c: string) { this.classList.remove(c); };
proto.toggleClass = function (c: string, on: boolean) { this.classList.toggle(c, !!on); };
proto.setText = function (t: string) { this.textContent = t; };

(window as any).__mountPhrase = async (parent: HTMLElement, opts: { phrase: string; bar: string; phrases?: Record<string, string>; barHost?: boolean; plan?: 'score' | 'lean-note'; path?: string; bars?: Record<string, string>; name?: string; noZoomMemory?: boolean; notebook?: boolean; structure?: boolean }) => {
  // 2026-10-26-1100: the zoom a tab keeps across its redraws, as the phrase view gives it; `noZoomMemory` is the red run (every redraw back to 100%, as before)
  const zoom = opts.noZoomMemory ? undefined : createZoomMemory(SCORE_ZOOM_LEVELS, 1.0);
  const PATH = opts.path ?? 'phrases/phrase_001.md';
  const NAME = opts.name ?? 'phrase_001';
  const files = new Map<string, string>([[PATH, opts.phrase], ['bars/bar_005.md', opts.bar]]);
  for (const [n, t] of Object.entries(opts.bars ?? {})) files.set(`bars/${n}.md`, t);       // M7: more bars (a mix reads two)
  for (const [n, t] of Object.entries(opts.phrases ?? {})) files.set(`phrases/${n}.md`, t);       // 2026-11-20-1000: more phrases (a Take reads one)
  (window as any).__files = files;
  let handle: any;
  handle = mountPhrase(parent, {
    path: PATH, title: NAME, plan: opts.plan ?? 'score',
    // 2026-11-15-1217: the inspector's box switch, as PhraseView passes it (2026-12-04-1099: the legacy-controllers switch is gone); `inspector: true` gives the tab the inspector's ports (the pin, the highlight) the way the plugin's view does
    ...((opts as any).showInspector !== undefined ? { showInspector: (opts as any).showInspector } : {}),
    ...((opts as any).inspector ? { inspector: { openNote: (id: string) => { console.info(`[rig] open ${id}`); }, onPin: (pin: unknown) => { ((window as any).__pins ??= []).push(pin ? 'pinned' : 'released'); } } } : {}),
    initial: opts.phrase,                                          // M7: the first surface is the right one for the note's kind
    listBars: () => [...files.keys()].filter((k) => /^bars\/bar_\d+\.md$/.test(k)).map((k) => k.slice(5, -3)).sort(),
    now: () => performance.now(),
    onTiming: (t) => { ((window as any).__timings ??= []).push({ ...t, at: performance.now() }); },   // M7: every render's engine ms and total ms, and WHEN it finished
    readNote: async (p) => { const t = files.get(p); if (t === undefined) throw new Error('File not found'); return t; },
    writePhrase: async (params) => {
      if ((window as any).__refuse) return { ok: false, message: (window as any).__refuse };      // 2026-11-03-1155-9: a refusal the note gives, said by the real strip (the sentence is the plugin's own: set by the measure)
      const { applyPhraseWrite } = await import('@client/phrase-core.ts');
      const w = applyPhraseWrite(files.get(PATH)!, params, (opts as any).describe ? NAME : undefined);      // 2026-11-12-1201: `describe` = a Description-grammar note, written as phrase-view.ts writes it (with the note's name); off = the JSON-era rig, as before
      if (w.ok === false) return w;
      files.set(PATH, w.text);
      queueMicrotask(() => { handle.noteModified(PATH); (window as any).__descCtl?.modified(PATH); });            // Obsidian's vault `modify` for our own write (the tab hears it, and so does the description controller when the rig has one)
      return { ok: true };
    },
    compute: async (data, params, title) => {
      const r = await fetch('/phrase', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ data, params, title }) });
      const out = await r.json();
      if (out.__error) throw new Error(out.__error);
      return out.payload;
    },
    inspector: { openNote: (id) => { ((window as any).__opened ??= []).push(id); } },
    // 2026-10-30-1020: the notebook below the Score (the real DOM, a notebook that makes nothing: the proof is about SELECTING bars)
    notebook: opts.notebook ? {
      notebook: { run: async () => ({ ok: false, message: 'harness' }), runRequest: async () => ({ ok: false, message: 'harness' }), cells: async () => ({ cells: [], problems: [] }), rerun: async () => ({ ok: false, message: 'harness' }), deleteCell: async () => ({ ok: true }) } as any,
      trace: (line) => { ((window as any).__notebookLines ??= []).push(line); },
    } : undefined,
    structure: opts.structure ? { goto: async () => false, onNotesNavigated: () => () => {}, trace: () => {} } : undefined,       // 2026-11-03-1155-93: the chip strip a phrase tab has beside a notes pane
    // M9: the vault side of "Edit this bar" (the harness's files map is the vault)
    fork: {
      listBarBasenames: () => [...files.keys()].filter((k) => /^bars\/bar_\d+\.md$/.test(k)).map((k) => k.slice(5, -3)),
      exists: (p) => files.has(p),
      create: async (p, content) => { files.set(p, content); return { path: p }; },
      notify: (m) => { ((window as any).__notices ??= []).push(m); },
      isAlreadyExists: () => false,
    },   // M6: the lineage links, the bracket and the source link report which note they would open
    renderInto: (host, payload) => musicEdition.renderTaggedMusicXML(host, payload, NAME, { clickToPlay: scoreClickPlays, compact: true, zoom, trace: (line) => { ((window as any).__follower ??= []).push(line); } }),
    stopPlayers: (host) => musicEdition.stopPlayers(host, (m, e) => console.error(m, e)),
    setTimer: (fn, ms) => window.setTimeout(fn, ms),
    clearTimer: (h) => window.clearTimeout(h as number),
  });
  (window as any).__phrase = handle;
  // 2026-11-20-1000: `barHost` = the plugin's bar-selection host (score-first.ts registers it): a click on a bar while the composer has text inserts the bar's word (` bar 3`) through the description controller of the rig
  const registerHost = (): void => {
    if (!(opts as any).barHost) return;
    const c = (): any => (window as any).__descCtl;
    registerBarSelectionHost({ appendLine: (p: string, s: string) => c().appendLine(p, s), makePhrase: async () => ({ ok: true as const, path: 'phrases/phrase_099.md' }), duplicateArmed: (p: string) => c().duplicateArmed(p), duplicateClick: (p: string, id: string | null, bar?: number | null) => c().duplicateClick(p, id, bar) });
  };
  // 2026-11-12-1203: with `describe`, the description controller of the plugin (score-first.ts) beside the tab: it draws the docked prompt box and the strip at the top, and answers the box's Apply with the plugin's own writers
  if ((opts as any).describe) {
    const { createDescriptionController } = await import('@client/description-apply.ts');
    const names = (folder: string) => [...files.keys()].filter((k) => k.startsWith(folder + '/')).map((k) => k.slice(folder.length + 1, -3));
    // 2026-11-13-1211: with `settings` ({ url, token }) the controller is built through descriptionPortsFor, the SAME factory score-first.ts calls, with the plugin's own hooks (main.ts line 786: askPlan always there, planConfigured reads the settings).
    // `plan` is what the stand-in service answers; no real request ever leaves the page.
    const { descriptionPortsFor } = await import('@client/description-wiring.ts');
    const settings = (opts as any).settings as { url?: string; token?: string } | undefined;
    if (settings !== undefined) {
      const hooks = {
        askPlan: async (payload: any) => { ((window as any).__asked ??= []).push(payload.sentence); await new Promise((r) => setTimeout(r, (opts as any).planMs ?? 400)); return { status: 200, json: { ok: true, parsed_ok: true, plan: (opts as any).plan, error: null } }; },
        planConfigured: () => !!settings.url?.trim() && !!settings.token?.trim(),
        ownKey: () => undefined,
      };
      (window as any).__descCtl = createDescriptionController(descriptionPortsFor({
        read: async (p) => { const t = files.get(p); if (t === undefined) throw new Error('gone'); return t; },
        process: async (p, fn) => { await Promise.resolve(); const cur = files.get(p)!; const next = fn(cur); if (next !== cur) { files.set(p, next); queueMicrotask(() => { handle.noteModified(p); (window as any).__descCtl.modified(p); }); } },
        basenamesIn: (folder) => names(folder === 'rhythm_bars' ? 'bars' : folder),
        setTimer: (fn, ms) => window.setTimeout(fn, ms), clearTimer: (h) => window.clearTimeout(h as number),
        trace: (line) => { console.info(line); }, warn: (line) => { console.warn(line); },
        panes: () => [{ path: PATH, contentEl: parent, tab: true }],
      }, hooks));
      (window as any).__descCtl.inspect(PATH);
      registerHost();
      await handle.load();
      return;
    }
    (window as any).__descCtl = createDescriptionController({
      read: async (p) => { const t = files.get(p); if (t === undefined) throw new Error('gone'); return t; },
      process: async (p, fn) => { await Promise.resolve(); const cur = files.get(p)!; const next = fn(cur); if (next !== cur) { files.set(p, next); queueMicrotask(() => { handle.noteModified(p); (window as any).__descCtl.modified(p); }); } },
      vault: () => ({ bars: names('bars'), phrases: names('phrases'), arrangements: [], compositions: [], kits: [] }),
      barNames: () => names('bars'), phraseNames: () => names('phrases'),
      setTimer: (fn, ms) => window.setTimeout(fn, ms), clearTimer: (h) => window.clearTimeout(h as number),
      trace: (line) => { console.info(line); },
      panes: () => [{ path: PATH, contentEl: parent, tab: true }],
      // 2026-12-04-1108: `render: 'differ'` = the guarded simplify's engine check answers that the simplified phrase draws differently (a stand-in: the refusal card is what is measured; the real engine never differs here)
      ...((opts as any).render === 'differ' ? { render: async (_p: string, content: string) => ({ ok: true as const, xml: `<score-partwise>${/Reverse bars|Swap bars/.test(content) ? '<!-- drawn differently -->' : ''}</score-partwise>`, bars: '[]' }) } : {}),
      // 2026-11-12-1204: a stand-in for the sentence service (POST /plan): answers with `opts.plan` after `opts.planMs`, and counts every request in window.__asked (the real service is the driver's: it costs money and needs a token)
      ...((opts as any).plan ? { askPlan: async (payload: any) => { ((window as any).__asked ??= []).push(payload.sentence);
        // 2026-11-13-1209: opt-in, what real Obsidian does while a request is out: `interleaveMs` after the request left the rig fires an `inspect` (a file-open / layout change) and a vault `modify` of the note (the controller hears it and its debounce re-reads the note)
        if ((opts as any).interleaveMs !== undefined) window.setTimeout(() => { (window as any).__descCtl.inspect(PATH); handle.noteModified(PATH); (window as any).__descCtl.modified(PATH); }, (opts as any).interleaveMs);
        await new Promise((r) => setTimeout(r, (opts as any).planMs ?? 400)); return { status: 200, json: { ok: true, parsed_ok: true, plan: (opts as any).plan, error: null } }; }, configured: () => true } : {}),
    });
    (window as any).__descCtl.inspect(PATH);
    registerHost();
  }
  await handle.load();
};
(window as any).__edit = (path: string, text: string) => { (window as any).__files.set(path, text); (window as any).__phrase.noteModified(path); };
(window as any).__verovio = renderMusicXMLAndMIDI;
// 2026-10-23-0030: the published profile flag (what score-first.ts sets in the plugin) and a spy on the Score's <midi-player>: how many times anything called its start(), and where it sits in time.
(window as any).__setScoreFirst = (on: boolean) => messageDelivery.setScoreFirst(on);
(window as any).__spyPlayer = () => {
  const p: any = document.querySelector('midi-player');
  if (!p) return false;
  p.__starts = 0;
  const orig = p.start.bind(p);
  p.start = (...a: unknown[]) => { p.__starts++; try { return orig(...a); } catch { return undefined; } };
  return true;
};
