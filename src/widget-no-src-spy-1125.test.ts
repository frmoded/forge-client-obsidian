// 2026-12-07-1125: the blob `spy:` trace of 1120 is removed. CCQA's one run on e7e58b0 (test-reports/2026-12-07-0925-adhoc-1120-spy-run-e7e58b0.md) found NO second requester: every error id has exactly one `spy:` line, the plugin's own
// `Object.refresh`; the six errors are on the NEW alive blobs, the old blobs are revoked without errors, the frames render. The driver chose to leave the six errors as console noise and stop the chase (2026-12-07). So:
//   * the follower no longer wraps ANY prototype of the window (HTMLIFrameElement.src, Element.setAttribute, Node.cloneNode / appendChild / insertBefore) and the module exports no spy;
//   * the OLDER trace stays exactly as it was (1081, 1083z, 1119): created, set-src, loaded, revoked lines, the revoked-blob watch, `__forgeWidgetTrace` on the window.
// The blob errors are closed as "Obsidian-internal, harmless, not fixable from the plugin" (FEEDBACK of 1125); a new symptom reopens them, with a new trace.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Window } from 'happy-dom';

import * as core from './widget-iframe-core.ts';

let made = 0;
(globalThis as { URL: typeof URL }).URL.createObjectURL = (() => `blob:app://obsidian.md/${String(++made).padStart(8, '0')}-1125-aaaa-bbbb`) as typeof URL.createObjectURL;
(globalThis as { URL: typeof URL }).URL.revokeObjectURL = () => {};

const protoState = (win: any) => ({
  src: Object.getOwnPropertyDescriptor(win.HTMLIFrameElement.prototype, 'src'),
  setAttribute: win.Element.prototype.setAttribute, cloneNode: win.Node.prototype.cloneNode, appendChild: win.Node.prototype.appendChild, insertBefore: win.Node.prototype.insertBefore,
});

test('1125 the follower wraps no prototype of the window: src, setAttribute, cloneNode, appendChild, insertBefore are the originals, before, while and after a frame is built and rebuilt', () => {
  const win: any = new Window({ url: 'http://localhost/', settings: { disableIframePageLoading: true } });
  const before = protoState(win);
  const registered: Array<() => void> = [];
  core.startWidgetThemeFollow({ register: (cb) => { registered.push(cb); } }, { doc: win.document, Observer: win.MutationObserver, trace: () => {} });
  const host = win.document.createElement('div'); win.document.body.appendChild(host);
  const a = core.createSandboxedWidgetIframe(host, '<p>w</p>', '10px', { label: 'x.html', trace: () => {} });
  a.iframe.setAttribute('src', a.blobUrl); a.iframe.cloneNode(true);
  const after = protoState(win);
  assert.deepEqual(after.src, before.src, 'iframe src accessor untouched');
  for (const k of ['setAttribute', 'cloneNode', 'appendChild', 'insertBefore'] as const) assert.equal(after[k], before[k], `${k} is the original`);
  for (const stop of registered) stop();
});

test('1125 the module exports no spy (a MECHANISM pin, said so: the spy is gone on purpose; reopen with a new symptom and a new trace, not by reviving this)', () => {
  assert.equal('startWidgetSrcSpy' in core, false);
});

test('1125 the older trace is untouched: a built frame says created / set-src, a revoke says revoked, and the window carries __forgeWidgetTrace', async () => {
  const win: any = new Window({ url: 'http://localhost/', settings: { disableIframePageLoading: true } });
  const lines: string[] = [];
  core.startWidgetThemeFollow({ register: () => {} }, { doc: win.document, Observer: win.MutationObserver, trace: (l) => lines.push(l) });
  const host = win.document.createElement('div'); win.document.body.appendChild(host);
  const a = core.createSandboxedWidgetIframe(host, '<p>w</p>', '10px', { label: 'x.html', trace: (l) => lines.push(l) });
  core.releaseWidgetBlob(a.blobUrl, 'test', { trace: (l) => lines.push(l) });
  assert.ok(lines.some((l) => /created for x\.html/.test(l)), lines.join('\n'));
  assert.ok(lines.some((l) => /revoked/.test(l)), lines.join('\n'));
  assert.equal(lines.filter((l) => /spy:/.test(l)).length, 0, 'no spy line');
  assert.ok(Array.isArray(win.__forgeWidgetTrace), '__forgeWidgetTrace is on the window');
});
