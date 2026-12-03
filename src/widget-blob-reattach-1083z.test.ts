// 2026-12-02-1083z - circle widgets went BLANK after Obsidian took a frame out of the document and put it back (CCQA, ClaudeQA, client 1e21064: `blob ... revoked (its frame left the document)` while the frame was back in the document, then `iframe ... loaded`
// from the revoked blob, and a red `Not allowed to load local resource: blob:`). Cause: the 1081 follower ran on EVERY change of the body class (not only a theme change) and revoked the blob of any frame that was detached at that moment;
// Obsidian detaches sections it is not showing (scrolling a long note in Reading view) and re-attaches the same elements, so the frame reloaded its `src`, a revoked blob. Rule now: a blob is revoked only when no frame will load it again: the
// old blob after a frame's `src` is swapped, and every current blob at unload. A detached frame stays tracked; a theme change while it is detached swaps its `src` too, so it comes back in the right theme.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createSandboxedWidgetIframe, createWidgetThemeFollower, themedWidgetHtml } from './widget-iframe-core.ts';

const revoked: string[] = []; let made = 0; const texts = new Map<string, Blob>();
(globalThis as { URL: typeof URL }).URL.createObjectURL = ((b: Blob) => { const id = `blob:app://obsidian.md/${String(++made).padStart(8, '0')}-1083`; texts.set(id, b); return id; }) as typeof URL.createObjectURL;
(globalThis as { URL: typeof URL }).URL.revokeObjectURL = (u: string) => { revoked.push(u); };
const WIDGET = '<style>body { background: #fff } @media (prefers-color-scheme: dark) { body { background: #111 } }</style>';
function frameOf() {
  const frames: any[] = [];
  const parent: any = { ownerDocument: { createElement: () => { const f: any = { className: '', style: {}, isConnected: false, sandbox: { add: () => {} }, setAttribute: () => {}, src: '', addEventListener: () => {} }; frames.push(f); return f; } }, appendChild: (el: any) => { el.isConnected = true; return el; } };
  return { parent, frames };
}

test('a frame that is out of the document when the body class changes (no theme change) keeps its blob and stays tracked: when it comes back it loads a blob that is still alive', () => {
  revoked.length = 0; let dark = false; const f = createWidgetThemeFollower({ isDark: () => dark, trace: () => {} });
  const { parent, frames } = frameOf(); const w = createSandboxedWidgetIframe(parent, WIDGET, '10px', { appDark: false, trace: () => {} }); f.add(frames[0], WIDGET, w.blobUrl, 'x.html');
  frames[0].isConnected = false; assert.equal(f.refresh(), 0); assert.deepEqual(revoked, [], 'nothing revoked'); assert.equal(f.size(), 1, 'still tracked');
  frames[0].isConnected = true; assert.equal(frames[0].src, w.blobUrl); assert.ok(!revoked.includes(frames[0].src), 'the src it reloads is alive');
});

test('a theme change while the frame is out of the document swaps its src too (the old blob is revoked, the new one is not), so it comes back in the new theme', async () => {
  revoked.length = 0; let dark = false; const f = createWidgetThemeFollower({ isDark: () => dark, trace: () => {} });
  const { parent, frames } = frameOf(); const w = createSandboxedWidgetIframe(parent, WIDGET, '10px', { appDark: false, trace: () => {} }); f.add(frames[0], WIDGET, w.blobUrl, 'x.html');
  frames[0].isConnected = false; dark = true; assert.equal(f.refresh(), 1);
  assert.deepEqual(revoked, [w.blobUrl]); assert.notEqual(frames[0].src, w.blobUrl); assert.equal(await texts.get(frames[0].src)!.text(), themedWidgetHtml(WIDGET, true));
  frames[0].isConnected = true; assert.ok(!revoked.includes(frames[0].src));
});

test('the property: over a long run of detach, re-attach, body-class changes and theme toggles, no frame\'s current src is ever a revoked blob; unload revokes every current blob once', () => {
  revoked.length = 0; let dark = false; let seed = 7; const rnd = (): number => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
  const f = createWidgetThemeFollower({ isDark: () => dark, trace: () => {} }); const { parent, frames } = frameOf();
  for (let k = 0; k < 4; k++) { const w = createSandboxedWidgetIframe(parent, WIDGET, '10px', { appDark: dark, trace: () => {} }); f.add(frames[k], WIDGET, w.blobUrl, `f${k}.html`); }
  for (let step = 0; step < 400; step++) {
    const r = rnd(), k = Math.floor(rnd() * frames.length);
    if (r < 0.35) frames[k].isConnected = !frames[k].isConnected; else if (r < 0.7) f.refresh(); else { dark = !dark; f.refresh(); }
    for (const fr of frames) assert.ok(!revoked.includes(fr.src), `step ${step}: a frame points at a revoked blob`);
  }
  const live = frames.map((fr) => fr.src); revoked.length = 0; f.dispose('plugin unload');
  assert.deepEqual([...revoked].sort(), [...live].sort()); assert.equal(f.size(), 0);
});

test('a frame the runtime has collected (Obsidian threw it away) is dropped at the next refresh and only then is its blob revoked', () => {
  revoked.length = 0; const dark = false; const gone = new Set<unknown>();
  const f = createWidgetThemeFollower({ isDark: () => dark, trace: () => {}, ref: (frame) => ({ deref: () => (gone.has(frame) ? undefined : frame) }) });
  const { parent, frames } = frameOf(); const a = createSandboxedWidgetIframe(parent, WIDGET, '10px', { appDark: false, trace: () => {} }); f.add(frames[0], WIDGET, a.blobUrl, 'a.html');
  frames[0].isConnected = false; f.refresh(); assert.deepEqual(revoked, []); gone.add(frames[0]); f.refresh(); assert.deepEqual(revoked, [a.blobUrl]); assert.equal(f.size(), 0);
});
