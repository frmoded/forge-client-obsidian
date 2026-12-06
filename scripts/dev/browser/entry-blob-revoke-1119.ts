// 2026-12-06-1119 item 3: the scenarios of measure-blob-revoke-1119.ts, built on the plugin's own widget code (widget-iframe-core.ts) in a real page. Headless Chrome prints no console line for a refused blob load, so a load is observed
// by what it does: every widget text posts its own TAG to the page when it runs; a frame whose blob was revoked before it loaded never posts.
import { createSandboxedWidgetIframe, createWidgetThemeFollower, releaseWidgetBlob, startWidgetThemeFollow } from '@client/widget-iframe-core.ts';

const w = window as any;
w.__trace = [] as string[]; w.__heard = [] as string[];
window.addEventListener('message', (e) => { if (typeof e.data === 'string' && e.data.startsWith('tag:')) w.__heard.push(e.data.slice(4)); });
const trace = (l: string) => { w.__trace.push(`${Math.round(performance.now())} ${l}`); };
const H = (tag: string) => `<!doctype html><html><body><p>widget ${tag}</p><script>parent.postMessage("tag:${tag}","*")</script></body></html>`;
const host = () => document.getElementById('host') as HTMLElement;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const loaded = (f: HTMLIFrameElement) => new Promise<void>((r) => f.addEventListener('load', () => r(), { once: true }));
const mk = (tag: string, parent: HTMLElement = host()) => createSandboxedWidgetIframe(parent, H(tag), '40px', { label: tag, trace });
const blobOf = (html: string) => URL.createObjectURL(new Blob([html], { type: 'text/html;charset=utf-8' }));
const R = (must: string[], mustNot: string[] = [], note = '', needWarning: string | null = null) => ({ must, mustNot, note, needWarning });
const spacer = () => { const sp = document.createElement('div'); sp.style.height = '3000px'; host().appendChild(sp); };

w.__scenarios = {
  // the shape the follower has now: a LOADED, attached frame gets a new src, then the old blob is revoked
  async 'loaded frame: swap src, revoke the old' () { const a = mk('S1-old'); await loaded(a.iframe); const next = blobOf(H('S1-new')); a.iframe.src = next; releaseWidgetBlob(a.blobUrl, 'S1', { trace, iframe: a.iframe }); return R(['S1-old', 'S1-new']); },
  // a frame whose first load has not happened yet: the swap and the revoke in the same task
  async 'pending first load: swap src and revoke in the same task' () { const a = mk('S2-old'); const next = blobOf(H('S2-new')); a.iframe.src = next; releaseWidgetBlob(a.blobUrl, 'S2', { trace, iframe: a.iframe }); return R(['S2-new'], ['S2-old'], 'the old one never ran: its navigation was replaced'); },
  async 'lazy frame below the fold: swap src, revoke the old' () { spacer(); const a = mk('S4-old'); await sleep(200); const next = blobOf(H('S4-new')); a.iframe.src = next; releaseWidgetBlob(a.blobUrl, 'S4', { trace, iframe: a.iframe }); a.iframe.scrollIntoView(); await sleep(400); return R(['S4-new'], [], 'headless Chrome does not delay a same-origin lazy frame (the 2026-11-17-2100 drain said so): the old widget ran before the swap, the new one after'); },
  // a frame cloned by someone else (a re-render of a section) carries the old src
  async 'a CLONE of a frame, attached after the old blob was revoked' () { const a = mk('S6-old'); await loaded(a.iframe); const clone = a.iframe.cloneNode(false) as HTMLIFrameElement; a.iframe.src = blobOf(H('S6-new')); releaseWidgetBlob(a.blobUrl, 'S6', { trace, iframe: a.iframe }); host().appendChild(clone); await sleep(300); return R(['S6-new'], [], `the clone ran: ${w.__heard.filter((t: string) => t === 'S6-old').length} times in all (1 = only the original)`); },
  async 'detached frame: src swapped, old revoked, attached later' () { const d = document.createElement('div'); const a = mk('S7-old', d); a.iframe.src = blobOf(H('S7-new')); releaseWidgetBlob(a.blobUrl, 'S7', { trace, iframe: a.iframe }); host().appendChild(d); return R(['S7-new'], ['S7-old']); },
  async 'detached frame: old revoked, src NOT swapped, attached later' () { const d = document.createElement('div'); const a = mk('S8-old', d); releaseWidgetBlob(a.blobUrl, 'S8', { trace, iframe: a.iframe }); host().appendChild(d); return R([], ['S8-old'], '1081\'s bug, kept as the control: Chrome refuses it'); },
  async 'loaded frame removed from the document, then re-attached after a swap' () { const a = mk('S9-old'); await loaded(a.iframe); const parent = a.iframe.parentElement!; a.iframe.remove(); a.iframe.src = blobOf(H('S9-new')); releaseWidgetBlob(a.blobUrl, 'S9', { trace, iframe: a.iframe }); parent.appendChild(a.iframe); return R(['S9-new']); },
  async 'two swaps in a row on a loaded frame' () { const a = mk('S10-old'); await loaded(a.iframe); const b = blobOf(H('S10-mid')); a.iframe.src = b; releaseWidgetBlob(a.blobUrl, 'S10a', { trace }); const c = blobOf(H('S10-new')); a.iframe.src = c; releaseWidgetBlob(b, 'S10b', { trace }); return R(['S10-new'], ['S10-mid']); },
  // the same shape 30 times: how often does a frame that was attached in this task and swapped in this task end with its NEW widget running?
  async 'pending first load x30: swap src and revoke in the same task' () {
    const tags: string[] = [];
    for (let i = 0; i < 30; i++) { const a = mk(`P${i}-old`); tags.push(`P${i}`); a.iframe.src = blobOf(H(`P${i}-new`)); releaseWidgetBlob(a.blobUrl, `P${i}`, { trace, iframe: a.iframe }); }
    await sleep(800);
    const heard: string[] = w.__heard; const newRan = tags.filter((t) => heard.includes(`${t}-new`)).length; const oldRan = tags.filter((t) => heard.includes(`${t}-old`)).length; const neither = tags.filter((t) => !heard.includes(`${t}-new`) && !heard.includes(`${t}-old`)).length;
    return R(tags.map((t) => `${t}-new`), [], `of 30: the new widget ran ${newRan}, the old one ran ${oldRan}, neither ran ${neither}`);
  },
  // the follower's own shape, 20 times: a loaded frame, a frame attached in the same task as the toggle, a detached frame; the outcome of the PENDING one is the question
  async 'the follower x20: a frame attached in the task of the toggle' () {
    const rows: { oldRan: boolean; newRan: boolean }[] = []; const tagsOf: string[] = [];
    for (let i = 0; i < 20; i++) {
      let dark = false; const f = createWidgetThemeFollower({ isDark: () => dark, trace });
      const l = mk(`X${i}L`); f.add(l.iframe, H(`X${i}L-dark`), l.blobUrl, `X${i}L`); await loaded(l.iframe);
      const q = mk(`X${i}Q`); f.add(q.iframe, H(`X${i}Q-dark`), q.blobUrl, `X${i}Q`); tagsOf.push(`X${i}Q`);
      dark = true; f.refresh();
      await sleep(60);
    }
    await sleep(500);
    const heard: string[] = w.__heard; for (const t of tagsOf) rows.push({ oldRan: heard.includes(t), newRan: heard.includes(`${t}-dark`) });
    const lost = rows.filter((r) => !r.newRan).length, oldToo = rows.filter((r) => r.oldRan).length;
    return R([], [], `pending frame of 20: the dark widget never ran ${lost} times; the light (revoked) widget ran ${oldToo} times`);
  },
  // the TRACE in real Chrome: the plugin's own follower + watch (startWidgetThemeFollow) on the real document; a clone of a frame made BEFORE the theme toggle and inserted AFTER it carries the old src: Chrome refuses it, and the watch names it
  async 'TRACE: a clone made before a theme toggle, inserted after it (real follower and watch)' () {
    let stop = (): void => {}; const regs: Array<() => void> = [];
    const f = startWidgetThemeFollow({ register: (cb) => { regs.push(cb); } }, { trace });
    document.body.className = 'theme-light';
    const a = mk('T1-old'); f.add(a.iframe, H('T1-dark'), a.blobUrl, 'T1'); await loaded(a.iframe);
    const clone = a.iframe.cloneNode(false) as HTMLIFrameElement;
    document.body.className = 'theme-dark'; await sleep(200);            // the MutationObserver of the follower rebuilds the frame
    host().appendChild(clone); await sleep(500);
    for (const cb of regs) cb(); stop();
    const lines = (w.__trace as string[]).filter((l) => /clone of frame|WARNING/.test(l));
    document.body.className = 'theme-light';
    return R(['T1-dark'], [], `the trace said: ${lines.join(' | ')}`, 'clone of frame#');
  },
  async 'the follower itself: toggle the theme on loaded, pending and detached frames' () {
    let dark = false; const f = createWidgetThemeFollower({ isDark: () => dark, trace });
    const l = mk('F-loaded'); f.add(l.iframe, H('F-loaded-dark'), l.blobUrl, 'F-loaded'); await loaded(l.iframe);
    const q = mk('F-pending'); f.add(q.iframe, H('F-pending-dark'), q.blobUrl, 'F-pending');
    const d = document.createElement('div'); const x = mk('F-detached', d); f.add(x.iframe, H('F-detached-dark'), x.blobUrl, 'F-detached');
    dark = true; f.refresh(); host().appendChild(d);
    return R(['F-loaded-dark', 'F-pending-dark', 'F-detached-dark'], ['F-detached'], 'the pending frame\'s OLD widget may run too: a navigation already started when the src was swapped completes (measured 2 to 5 of 20); it is never an error');
  },
};
