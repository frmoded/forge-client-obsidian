// 2026-12-15-1157 - the widget state bridge, the HOST half (src/widget-state-host.ts): one message listener per window, a frame found by the window a message CAME FROM (`event.source`), a get answered to
// that frame only, a set stored, every other sender ignored. Fake windows and frames: the logic is the thing under test, the real browser path is scripts/dev/measure-instruments-1157.mjs.
// P3: a frame that never posts a state message is untouched, and the other gadgets' frames are not changed by the follower.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';

import { createWidgetStateStore } from './widget-state-core.ts';
import { followWidgetState, installWidgetStateStore, widgetStateStore } from './widget-state-host.ts';

const ROOT = path.resolve(import.meta.dirname, '..');
const good = (over: Record<string, unknown> = {}) => ({ instrument: 'guitar', tuning: 'equal', held: { guitar: [[1, 2]], lute: [], mandolin: [], piano: [60] }, ...over });

/** A fake app window: addEventListener keeps the listeners; `deliver` is what the browser does when a frame posts to its parent. */
function fakeApp() {
  const listeners: Array<(e: { data: unknown; source: unknown }) => void> = [];
  const win: any = { addEventListener: (t: string, f: any) => { if (t === 'message') listeners.push(f); }, removeEventListener: () => {} };
  const frame = () => {
    const posted: Array<{ msg: any; origin: string }> = [];
    const contentWindow: any = { postMessage: (msg: any, origin: string) => { posted.push({ msg, origin }); } };
    const attrs: Record<string, string> = {}; const style: Record<string, string> = {};
    const iframe: any = { ownerDocument: { defaultView: win }, contentWindow, setAttribute: (k: string, v: string) => { attrs[k] = v; }, style, attrs };
    return { iframe, contentWindow, posted, attrs, style };
  };
  return { win, listeners, frame, deliver: (data: unknown, source: unknown) => { for (const l of [...listeners]) l({ data, source }); } };
}
const set = (state: unknown, key = 'instruments') => ({ type: 'widget-state', key, state });
const get = (key = 'instruments') => ({ type: 'widget-state-get', key });
const quiet = () => { const lines: string[] = []; return { lines, trace: (l: string) => lines.push(l) }; };

test('1157 H.1 a get from the frame\'s own window is answered to THAT window: null when nothing is stored, the stored state after a set; the answer is the same message type', () => {
  const app = fakeApp(), a = app.frame(), store = createWidgetStateStore(undefined, () => {}), q = quiet();
  followWidgetState(a.iframe, { store, trace: q.trace });
  app.deliver(get(), a.contentWindow);
  assert.equal(a.posted.length, 1); assert.deepEqual(a.posted[0].msg, { type: 'widget-state', key: 'instruments', state: null });
  assert.equal(a.posted[0].origin, '*', 'a blob: frame has an opaque origin: the only target is "*", and the message goes to the one frame');
  app.deliver(set(good()), a.contentWindow); app.deliver(get(), a.contentWindow);
  assert.deepEqual(a.posted[1].msg, { type: 'widget-state', key: 'instruments', state: good() });
  assert.equal(a.posted.length, 2, 'a set is stored, not answered');
});

test('1157 H.2 only the frame the host created counts: a message from another window, from a null source, or from the app itself is ignored (nothing stored, nothing answered)', () => {
  const app = fakeApp(), a = app.frame(), stranger = app.frame(), store = createWidgetStateStore(undefined, () => {}), q = quiet();
  followWidgetState(a.iframe, { store, trace: q.trace });
  app.deliver(set(good()), stranger.contentWindow); app.deliver(set(good()), null); app.deliver(set(good()), undefined); app.deliver(set(good()), app.win); app.deliver(get(), stranger.contentWindow);
  assert.equal(store.get('instruments'), undefined); assert.equal(a.posted.length, 0); assert.equal(stranger.posted.length, 0, 'a stranger is not answered either');
});

test('1157 H.3 a bad message is dropped with one evidence line and no throw: a bad state, an unknown key, an over-sized state, garbage; the stored state stays', () => {
  const app = fakeApp(), a = app.frame(), store = createWidgetStateStore(undefined, () => {}), q = quiet();
  followWidgetState(a.iframe, { store, trace: q.trace });
  app.deliver(set(good()), a.contentWindow);
  for (const bad of [set({ instrument: 'banjo', tuning: 'equal', held: {} }), set(good(), 'other'), set({ x: 'y'.repeat(5000) }), { type: 'widget-state' }, 'text', 42, null, get('other')]) assert.doesNotThrow(() => app.deliver(bad, a.contentWindow));
  assert.deepEqual(store.get('instruments'), good());
  assert.ok(q.lines.some((l) => /^\[forge-widget-state\] .*dropped/.test(l)), q.lines.join('\n'));
  assert.ok(q.lines.every((l) => l.startsWith('[forge-widget-state] ')), 'every evidence line carries the tag');
});

test('1157 H.4 two embeds of the same file (the guitar note and the piano note) share the state: a set from frame A is what frame B is told on its get', () => {
  const app = fakeApp(), a = app.frame(), b = app.frame(), store = createWidgetStateStore(undefined, () => {}), q = quiet();
  followWidgetState(a.iframe, { store, trace: q.trace }); followWidgetState(b.iframe, { store, trace: q.trace });
  assert.equal(app.listeners.length, 1, 'one listener per window, however many frames');
  app.deliver(set(good({ instrument: 'lute' })), a.contentWindow); app.deliver(get(), b.contentWindow);
  assert.equal((b.posted[0].msg.state as { instrument: string }).instrument, 'lute'); assert.equal(a.posted.length, 0, 'the answer goes to B only');
});

test('1157 H.5 a stopped follower no longer answers or stores; the other frames are not affected', () => {
  const app = fakeApp(), a = app.frame(), b = app.frame(), store = createWidgetStateStore(undefined, () => {}), q = quiet();
  const stopA = followWidgetState(a.iframe, { store, trace: q.trace }); followWidgetState(b.iframe, { store, trace: q.trace });
  stopA(); app.deliver(set(good()), a.contentWindow); app.deliver(get(), a.contentWindow);
  assert.equal(store.get('instruments'), undefined); assert.equal(a.posted.length, 0);
  app.deliver(set(good()), b.contentWindow); assert.deepEqual(store.get('instruments'), good());
});

test('1157 H.6 P3: following a frame writes nothing on it (no attribute, no style, no sandbox change) and a widget that never posts a state message leaves the store empty', () => {
  const app = fakeApp(), a = app.frame(), store = createWidgetStateStore(undefined, () => {}), q = quiet();
  followWidgetState(a.iframe, { store, trace: q.trace });
  app.deliver({ forgeFrameBox: 1, l: 0, r: 10, b: 20, vw: 30 }, a.contentWindow);   // another gadget's message (the frame-size box) is none of this bridge's business
  assert.deepEqual(a.attrs, {}); assert.deepEqual(a.style, {}); assert.equal(store.get('instruments'), undefined); assert.equal(a.posted.length, 0);
  assert.deepEqual(q.lines, [], 'and it is not even logged');
});

test('1157 H.7 with no persistent store installed the follower keeps an in-memory one (state survives switching notes, not a restart) and says so once; installing the plugin\'s store replaces it', () => {
  installWidgetStateStore(null);
  const app = fakeApp(), a = app.frame(), b = app.frame(), q = quiet();
  followWidgetState(a.iframe, { trace: q.trace }); followWidgetState(b.iframe, { trace: q.trace });
  app.deliver(set(good()), a.contentWindow); app.deliver(get(), b.contentWindow);
  assert.deepEqual(b.posted[0].msg.state, good());
  assert.equal(q.lines.filter((l) => /in memory only/.test(l)).length, 1, q.lines.join('\n'));
  const saved: unknown[] = []; const persistent = createWidgetStateStore(undefined, (s) => saved.push(s)); installWidgetStateStore(persistent);
  assert.equal(widgetStateStore(), persistent);
  const c = app.frame(); followWidgetState(c.iframe, { trace: q.trace });
  app.deliver(set(good({ tuning: 'well' })), c.contentWindow); assert.equal(saved.length, 1, 'the plugin\'s store is the one written');
  installWidgetStateStore(null);
});

test('1157 H.8 a restart: a new store built from what the first one saved answers a new frame with the same state', () => {
  const saved: unknown[] = []; const first = createWidgetStateStore(undefined, (s) => saved.push(s));
  const app = fakeApp(), a = app.frame(), q = quiet(); followWidgetState(a.iframe, { store: first, trace: q.trace });
  app.deliver(set(good({ instrument: 'piano' })), a.contentWindow);
  const restarted = createWidgetStateStore(JSON.parse(JSON.stringify(saved.at(-1))), () => {});
  const app2 = fakeApp(), b = app2.frame(); followWidgetState(b.iframe, { store: restarted, trace: q.trace });
  app2.deliver(get(), b.contentWindow); assert.deepEqual(b.posted[0].msg.state, good({ instrument: 'piano' }));
});

// ---- the wiring (mechanism pins: they say so) ----------------------------------------------------------------------------------------------------------------------------------------------------------------
const read = (f: string) => fs.readFileSync(path.join(ROOT, f), 'utf8');

test('1157 H.9 (a mechanism pin) the embed follows every vault widget frame it builds, main.ts installs the persistent store from the saved settings and saves it through saveSettings, and the sandbox is still allow-scripts only', () => {
  const embed = read('src/html-embed-view.ts'); assert.match(embed, /import \{ followWidgetState \} from '\.\/widget-state-host\.ts'/); assert.match(embed, /followWidgetState\(iframe/);
  const main = read('src/main.ts');
  assert.match(main, /installWidgetStateStore\(createWidgetStateStore\(this\.settings\.widgetState/); assert.match(main, /this\.settings\.widgetState = /);
  assert.match(main, /saveWidgetStateSoon|widgetStateSaveTimer/);
  assert.match(main, /if \(this\.widgetStateSaveTimer !== undefined\) \{ window\.clearTimeout\(this\.widgetStateSaveTimer\)[^\n]*await this\.saveSettings\(\)/, 'unload flushes a pending save');
  const core = read('src/widget-iframe-core.ts'); assert.match(core, /iframe\.sandbox\.add\('allow-scripts'\)/); assert.doesNotMatch(core, /sandbox\.add\('allow-same-origin'\)/);
  assert.match(read('src/settings.ts'), /widgetState\?: Record<string, unknown>/);
});

test('1157 H.10 the host never reads a data.json and never logs a state: the evidence lines name the key, the size and the verdict only', () => {
  const host = read('src/widget-state-host.ts'); assert.doesNotMatch(host, /data\.json|readFile|loadData/);
  const app = fakeApp(), a = app.frame(), store = createWidgetStateStore(undefined, () => {}), q = quiet();
  followWidgetState(a.iframe, { store, trace: q.trace }); app.deliver(set(good()), a.contentWindow); app.deliver(get(), a.contentWindow);
  assert.ok(q.lines.length >= 2); for (const l of q.lines) { assert.doesNotMatch(l, /guitar|lute|mandolin|piano|held|equal|pythagorean/, `no state in the log: ${l}`); }
});
