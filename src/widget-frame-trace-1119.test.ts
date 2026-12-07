// 2026-12-06-1119 item 3 (CCQA: three `Not allowed to load local resource: blob:` on ONE theme toggle with DevTools closed, for ids that had no [forge-widget] line at the time; the history timeline's blob gave two even with DevTools open). The swap path
// (a loaded frame gets a new src, then its old blob is revoked) was measured in real Chrome (scripts/dev/measure-blob-revoke-1119.ts): clean for loaded, pending, detached and re-attached frames, and the new blob is made BEFORE the old is revoked. What
// Chrome DOES refuse is a load that STARTS after the revoke: a frame (or a clone of one, which carries the old `src`) that is inserted or reloaded later. Nothing in the code can show which of those Obsidian does, so this drain ships the trace that names it:
//   * every line carries the time of day (to the millisecond) when it goes to the console, and the last 400 lines are kept (the follower puts them on its window as `__forgeWidgetTrace`), so a run with DevTools closed can be read afterwards;
//   * every frame has a number (frame#N, also the attribute data-forge-frame, which a clone copies): created, set-src (the first and every theme swap: old id, new id, in the document or not), loaded (WHICH blob its src names now, and a WARNING when
//     that blob was revoked), revoked (existing line);
//   * a watch on the document says every iframe with a blob src that enters it or changes its src: its frame number (or "clone of frame#M", or "untracked"), the blob, and a WARNING when that blob was already revoked.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Window } from 'happy-dom';

import { blobId, createSandboxedWidgetIframe, createWidgetThemeFollower, releaseWidgetBlob, startWidgetThemeFollow, widgetTraceLines } from './widget-iframe-core.ts';

let made = 0;
(globalThis as { URL: typeof URL }).URL.createObjectURL = (() => `blob:app://obsidian.md/${String(++made).padStart(8, '0')}-1119-aaaa-bbbb`) as typeof URL.createObjectURL;
(globalThis as { URL: typeof URL }).URL.revokeObjectURL = () => {};
const id = (n: number): string => String(n).padStart(8, '0');

function fake() {
  const listeners: Record<string, Array<() => void>> = {};
  const frame: any = { className: '', style: {}, isConnected: false, sandbox: { add: () => {} }, attrs: {} as Record<string, string>, setAttribute(k: string, v: string) { this.attrs[k] = v; }, getAttribute(k: string) { return this.attrs[k] ?? null; }, src: '', addEventListener: (t: string, fn: () => void) => { (listeners[t] ??= []).push(fn); } };
  const parent: any = { ownerDocument: { createElement: () => frame }, appendChild: (el: any) => { el.isConnected = true; return el; } };
  return { parent, frame, fire: (t: string) => (listeners[t] ?? []).forEach((f) => f()) };
}

test('1119 the default trace puts the time of day on every line, keeps the last 400 lines (widgetTraceLines) and stays at Info level', () => {
  const ring = widgetTraceLines(); ring.length = 0;
  const infos: string[] = []; const orig = { info: console.info, warn: console.warn, error: console.error };
  console.info = (...a: unknown[]) => { infos.push(a.join(' ')); }; console.warn = () => { throw new Error('warn'); }; console.error = () => { throw new Error('error'); };
  try { for (let i = 0; i < 405; i++) releaseWidgetBlob(`blob:app://obsidian.md/${id(9000 + i)}-x`, `n${i}`); }
  finally { console.info = orig.info; console.warn = orig.warn; console.error = orig.error; }
  assert.equal(infos.length, 405);
  assert.match(infos[0], /^\[forge-widget\] \d\d:\d\d:\d\d\.\d{3} blob 00009000 revoked \(n0\)$/);
  assert.equal(ring.length, 400, 'the last 400');
  assert.match(ring[399], /blob 00009404 revoked \(n404\)$/); assert.match(ring[0], /blob 00009005 revoked \(n5\)$/);
});

test('1119 a frame has a number and says it: created, set-src, attached, loaded (naming the blob its src names NOW)', () => {
  const lines: string[] = []; const { parent, frame, fire } = fake();
  const a = createSandboxedWidgetIframe(parent, '<p>w</p>', '10px', { label: 'history_timeline.html', trace: (l) => lines.push(l) });
  const n = Number(/frame#(\d+)/.exec(lines[0])![1]); assert.ok(n >= 1);
  const own = id(made);
  assert.deepEqual(lines, [
    `[forge-widget] blob ${own} created for history_timeline.html (8 chars) as frame#${n}`,
    `[forge-widget] frame#${n} set-src ${own} (first load; in the document: false)`,
    `[forge-widget] iframe ${own} attached (in the document: true) as frame#${n}`,
  ]);
  assert.equal(frame.attrs['data-forge-frame'], String(n), 'the number is on the element: a clone carries it');
  frame.src = a.blobUrl; fire('load');
  assert.equal(lines[3], `[forge-widget] iframe ${own} loaded (frame#${n}; its src names blob ${own}, which is alive)`);
});

test('1119 a theme swap says the frame, the old and the new blob, the theme and whether the frame is in the document; a later load names the NEW blob; the revoke line follows the new blob\'s creation', () => {
  const lines: string[] = []; let dark = false; const f = createWidgetThemeFollower({ isDark: () => dark, trace: (l) => lines.push(l) });
  const { parent, frame, fire } = fake();
  const a = createSandboxedWidgetIframe(parent, '<p>w</p>', '10px', { label: 'x.html', trace: (l) => lines.push(l) }); f.add(frame, '<p>w</p>', a.blobUrl, 'x.html');
  const n = Number(/frame#(\d+)/.exec(lines[0])![1]); const old = id(made); lines.length = 0;
  frame.isConnected = false; dark = true; assert.equal(f.refresh(), 1); const fresh = id(made);
  assert.notEqual(fresh, old);
  assert.equal(lines[0], `[forge-widget] frame#${n} set-src ${fresh} replaces ${old} (the app theme is now dark; in the document: false)`);
  assert.match(lines[1], new RegExp(`^\\[forge-widget\\] blob ${old} revoked \\(the app theme changed \\(its frame is out of the document`));
  assert.equal(lines.length, 3, 'and the existing "1 frame(s) rebuilt" line');
  frame.src = `blob:app://obsidian.md/${fresh}-1119-aaaa-bbbb`; frame.attrs.src = frame.src; frame.isConnected = true; lines.length = 0; fire('load');
  assert.equal(lines[0], `[forge-widget] iframe ${fresh} loaded (frame#${n}; its src names blob ${fresh}, which is alive)`);
});

test('1119 a load whose src names a REVOKED blob is a WARNING with how long ago it was revoked (the line that names the cause)', () => {
  const lines: string[] = []; const { parent, frame, fire } = fake();
  const a = createSandboxedWidgetIframe(parent, '<p>w</p>', '10px', { label: 'x.html', trace: (l) => lines.push(l) });
  releaseWidgetBlob(a.blobUrl, 'test', { trace: (l) => lines.push(l) }); frame.src = a.blobUrl; frame.attrs.src = a.blobUrl; lines.length = 0; fire('load');
  assert.match(lines[0], /loaded \(frame#\d+; its src names blob \d{8}, WARNING: that blob was revoked \d+ ms ago\)$/);
});

function realDom() {
  const win: any = new Window({ url: 'http://localhost/', settings: { disableIframePageLoading: true } });
  return { win, doc: win.document, tick: () => new Promise((r) => setTimeout(r, 5)) };
}
function watched(lines: string[]) {
  const { win, doc, tick } = realDom();
  const registered: Array<() => void> = [];
  startWidgetThemeFollow({ register: (cb) => { registered.push(cb); } }, { doc, Observer: win.MutationObserver, trace: (l) => { if (!/^\[forge-widget\] spy: /.test(l)) lines.push(l); } });          // 1120: the src spy's lines (widget-src-spy-1120.test.ts) are not the watch's
  return { win, doc, tick, registered };
}

test('1119 the watch: a CLONE of a tracked frame inserted after its blob was revoked is named "clone of frame#N" with a WARNING; a tracked frame inserted with a live blob is not a warning; an untracked iframe is named untracked', async () => {
  const lines: string[] = []; const { doc, tick } = watched(lines);
  const host = doc.createElement('div'); doc.body.appendChild(host);
  const a = createSandboxedWidgetIframe(host, '<p>w</p>', '10px', { label: 'history_timeline.html', trace: (l) => lines.push(l) }); await tick();
  const n = Number(/frame#(\d+)/.exec(lines.find((l) => /created for history_timeline/.test(l))!)![1]);
  const blob = blobIdOf(a.blobUrl);
  const copy = a.iframe.cloneNode(false); releaseWidgetBlob(a.blobUrl, 'theme', { trace: (l) => lines.push(l) }); lines.length = 0;
  host.appendChild(copy); await tick();
  assert.equal(lines.length, 1, lines.join('\n'));
  assert.match(lines[0], new RegExp(`^\\[forge-widget\\] an iframe entered the document: clone of frame#${n}, src names blob ${blob}, WARNING: that blob was revoked \\d+ ms ago$`));
  lines.length = 0;
  const stray = doc.createElement('iframe'); stray.setAttribute('src', 'blob:app://obsidian.md/deadbeef-0000'); host.appendChild(stray); await tick();
  assert.match(lines[0], /^\[forge-widget\] an iframe entered the document: untracked, src names blob deadbeef, which is alive$/);
  lines.length = 0; stray.setAttribute('src', a.blobUrl); await tick();
  assert.match(lines[0], new RegExp(`^\\[forge-widget\\] an iframe's src changed: untracked, src names blob ${blob}, WARNING: that blob was revoked \\d+ ms ago$`));
  lines.length = 0; const plain = doc.createElement('iframe'); plain.setAttribute('src', 'https://example.com/x'); host.appendChild(plain); await tick();
  assert.deepEqual(lines, [], 'an iframe that is not a blob frame is not our business');
});

const blobIdOf = blobId;

test('1119 the follower publishes the kept lines on its window as __forgeWidgetTrace (the same array), so DevTools can read them after the toggle', () => {
  const { win, doc } = realDom();
  startWidgetThemeFollow({ register: () => {} }, { doc, Observer: win.MutationObserver, trace: () => {} });
  assert.equal(win.__forgeWidgetTrace, widgetTraceLines());
});

test('1119 the watch is let go with the plugin (register callback), and a host without a DOM still gets a working follower', async () => {
  const lines: string[] = []; const { doc, tick, registered } = watched(lines);
  for (const cb of registered) cb();
  const stray = doc.createElement('iframe'); stray.setAttribute('src', 'blob:app://obsidian.md/cafef00d-0000'); doc.body.appendChild(stray); await tick();
  assert.deepEqual(lines.filter((l) => /entered the document/.test(l)), [], 'no line after the plugin unloaded');
  const idle = startWidgetThemeFollow({ register: () => {} }, { doc: undefined, Observer: undefined, trace: () => {} }); assert.equal(idle.size(), 0);
});
