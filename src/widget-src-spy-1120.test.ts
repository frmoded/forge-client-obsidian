// 2026-12-07-1120 part 2 (CCQA's trace of ONE theme toggle: six `Not allowed to load local resource: blob:app://obsidian.md/<id>` errors, all for the NEW blobs the trace itself calls alive; 3, 2 and 1 of them for the three rebuilt frames; none with DevTools open).
// In real Chrome (scripts/dev/measure-blob-second-requester-1120.ts, the real widget texts, the plugin's own follower) each rebuilt blob is asked for ONCE: one Page.frameRequestedNavigation, no second request, no console line, no CSP violation, no page
// error, and an iframe navigation leaves no resource-timing entry (so a PerformanceObserver cannot see one). So the second requester is something only Obsidian has. The one thing JavaScript can still show is WHO touches an iframe's src: a second `src`
// assignment, a `setAttribute('src', ...)`, a `cloneNode` of a frame, an insertion. The spy says each of those for a blob: src, with the caller's stack: a line for every touch, so a touch by anything but this plugin's own three lines is the answer, and no
// extra touch means the second request is made inside Chromium/Electron (console noise; leave it).
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { createSandboxedWidgetIframe, releaseWidgetBlob, startWidgetSrcSpy, startWidgetThemeFollow } from './widget-iframe-core.ts';

let made = 0;
(globalThis as { URL: typeof URL }).URL.createObjectURL = (() => `blob:app://obsidian.md/${String(++made).padStart(8, '0')}-1120-aaaa-bbbb`) as typeof URL.createObjectURL;
(globalThis as { URL: typeof URL }).URL.revokeObjectURL = () => {};
const id = (n: number): string => String(n).padStart(8, '0');

/** A window with the four prototypes the spy patches, each with the real shape: an accessor for `src`, plain methods for the rest. `log` says what the ORIGINALS were called with. */
function fakeWindow() {
  const log: string[] = [];
  class Node { cloneNode(this: any, deep?: boolean) { log.push('cloneNode'); const c = new (this.constructor as any)(); c.attrs = { ...this.attrs }; return c; } appendChild(el: any) { log.push('appendChild'); return el; } insertBefore(el: any) { log.push('insertBefore'); return el; } }
  class Element extends Node { attrs: Record<string, string> = {}; tagName = 'DIV'; setAttribute(k: string, v: string) { log.push(`setAttribute ${k}`); this.attrs[k] = v; } getAttribute(k: string) { return this.attrs[k] ?? null; } }
  class HTMLIFrameElement extends Element { tagName = 'IFRAME'; className = ''; style = {}; isConnected = false; sandbox = { add: () => {} }; get src() { return this.attrs.src ?? ''; } set src(v: string) { log.push('src='); this.attrs.src = v; } }
  const win = { HTMLIFrameElement, Element, Node } as any;
  return { win, log, Iframe: HTMLIFrameElement, Div: Element };
}
const otherPluginSetsSrc = (el: any, v: string): void => { el.src = v; };

test('1120 a src assignment of a blob to an iframe is said, with who made it; the original setter still runs', () => {
  const { win, log, Iframe } = fakeWindow(); const lines: string[] = [];
  const stop = startWidgetSrcSpy(win, (l) => lines.push(l));
  const f = new Iframe(); otherPluginSetsSrc(f, `blob:app://obsidian.md/${id(5001)}-x`);
  assert.deepEqual(log, ['src='], 'the real setter ran once'); assert.equal(f.src, `blob:app://obsidian.md/${id(5001)}-x`);
  assert.equal(lines.length, 1);
  assert.match(lines[0], new RegExp(`^\\[forge-widget\\] spy: src property set on an untracked iframe: blob ${id(5001)}, which is alive; by otherPluginSetsSrc \\(`));
  stop();
});

test('1120 setAttribute("src", blob) on an iframe, cloneNode of a tracked frame (the clone carries its number), appendChild and insertBefore of an iframe with a blob src are each said once', () => {
  const { win, log, Iframe } = fakeWindow(); const lines: string[] = [];
  const parent = { ownerDocument: { createElement: () => new Iframe() }, appendChild: (el: any) => el } as any;
  const a = createSandboxedWidgetIframe(parent, '<p>w</p>', '10px', { label: 'w.html', trace: () => {} });          // a tracked frame (a number), made BEFORE the spy
  const stop = startWidgetSrcSpy(win, (l) => lines.push(l));
  const n = Number(a.iframe.getAttribute('data-forge-frame'));
  const f = new Iframe(); f.setAttribute('src', `blob:app://obsidian.md/${id(5002)}-x`);
  const clone = a.iframe.cloneNode(false); (clone as any).attrs['data-forge-frame'] = String(n);
  win.Node.prototype.appendChild.call(new win.Element(), clone); win.Node.prototype.insertBefore.call(new win.Element(), f, null);
  assert.ok(['setAttribute src', 'cloneNode', 'appendChild', 'insertBefore'].every((x) => log.includes(x)), `every original ran: ${log.join(',')}`);
  assert.equal(lines.length, 4, lines.join('\n'));
  assert.match(lines[0], new RegExp(`spy: setAttribute\\("src"\\) on an untracked iframe: blob ${id(5002)}, which is alive; by `));
  assert.match(lines[1], new RegExp(`spy: cloneNode of frame#${n}: blob [0-9]{8}, which is alive; by `));
  assert.match(lines[2], new RegExp(`spy: appendChild of a copy of frame#${n}`)); assert.match(lines[3], /spy: insertBefore of an untracked iframe: blob 00005002, which is alive; by /);
  stop();
});

test('1120 what is not an iframe with a blob src is not said: a div, a plain src, another attribute, a clone of a div', () => {
  const { win, Iframe, Div } = fakeWindow(); const lines: string[] = [];
  const stop = startWidgetSrcSpy(win, (l) => lines.push(l));
  const d = new Div(); d.setAttribute('src', 'blob:app://obsidian.md/00000001-x'); d.cloneNode(false);
  const f = new Iframe(); f.src = 'https://example.com/x'; f.setAttribute('class', 'a'); f.setAttribute('src', 'about:blank'); win.Node.prototype.appendChild.call(new Div(), f);
  assert.deepEqual(lines, []); stop();
});

test('1120 a blob that was already revoked says so, with how long ago', () => {
  const { win, Iframe } = fakeWindow(); const lines: string[] = [];
  const stop = startWidgetSrcSpy(win, (l) => lines.push(l));
  releaseWidgetBlob(`blob:app://obsidian.md/${id(5003)}-x`, 'test', { trace: () => {} });
  const f = new Iframe(); f.src = `blob:app://obsidian.md/${id(5003)}-x`;
  assert.match(lines[0], new RegExp(`blob ${id(5003)}, which was REVOKED \\d+ ms ago; by `)); stop();
});

test('1120 stop puts every original back; a method someone else wrapped on top of ours is left as it is', () => {
  const { win } = fakeWindow();
  const before = { set: Object.getOwnPropertyDescriptor(win.HTMLIFrameElement.prototype, 'src')!.set, set2: win.Element.prototype.setAttribute, clone: win.Node.prototype.cloneNode, app: win.Node.prototype.appendChild, ins: win.Node.prototype.insertBefore };
  const stop = startWidgetSrcSpy(win, () => {});
  assert.notEqual(win.Element.prototype.setAttribute, before.set2); assert.notEqual(win.Node.prototype.appendChild, before.app);
  const theirs = function () {}; win.Node.prototype.insertBefore = theirs;
  stop();
  assert.equal(Object.getOwnPropertyDescriptor(win.HTMLIFrameElement.prototype, 'src')!.set, before.set); assert.equal(win.Element.prototype.setAttribute, before.set2); assert.equal(win.Node.prototype.cloneNode, before.clone); assert.equal(win.Node.prototype.appendChild, before.app);
  assert.equal(win.Node.prototype.insertBefore, theirs, 'not ours any more: not touched');
});

test('1120 a window without those prototypes (a host with no DOM) gets an idle spy, and the follower sets the spy up and stops it with the plugin', () => {
  assert.doesNotThrow(() => startWidgetSrcSpy(undefined, () => {})()); assert.doesNotThrow(() => startWidgetSrcSpy({} as any, () => {})());
  const { win, Iframe } = fakeWindow(); const lines: string[] = []; const regs: Array<() => void> = [];
  const doc: any = { documentElement: {}, body: { classList: { contains: () => false } }, defaultView: win };
  startWidgetThemeFollow({ register: (cb) => regs.push(cb) }, { doc, Observer: undefined, trace: (l) => lines.push(l) });
  const f = new Iframe(); f.src = `blob:app://obsidian.md/${id(5004)}-x`; assert.equal(lines.filter((l) => /spy: src property set/.test(l)).length, 1);
  for (const cb of regs) cb();
  f.src = `blob:app://obsidian.md/${id(5005)}-x`; assert.equal(lines.filter((l) => /spy: /.test(l)).length, 1, 'after the plugin stops, nothing more is said');
});
