// 2026-12-24-1275 - bench-frame-core.ts and bench-frame-host.ts: in a score-first vault one widget sounds at a time, and the Beat Box is dark in a dark app. Every other vault gets the pages as they are. The sound itself, real clicks and the colours: scripts/dev/measure-workbench-1275.mjs.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { Window } from 'happy-dom';
import { BOX_DARK, boxThemeCss, frameSoundScript, parseSoundMessage, withBoxTheme, withFrameSound } from './bench-frame-core.ts';
import { boxThemeNow, followBoxTheme, followFrameSound, playback } from './bench-frame-host.ts';

const read = (f: string): string => fs.readFileSync(path.resolve(import.meta.dirname, f), 'utf8');
const BOX = read('../assets/vaults/music-theory/music_instruments/resources/html/rhythm_box.html');
const later = (ms: number): Promise<void> => new Promise((ok) => setTimeout(ok, ms));

/** The script in a page of its own: `button`s, a fake audio node, and what the page told its host. */
function page(...labels: string[]) {
  const win = new Window() as unknown as Window & typeof globalThis, doc = win.document as unknown as Document, told: unknown[] = [], parent = { postMessage: (m: unknown) => told.push(m) };
  const buttons = labels.map((t) => { const b = doc.createElement('button'); b.textContent = t; b.getClientRects = () => [1] as unknown as DOMRectList; doc.body.appendChild(b); return b; });
  class AudioScheduledSourceNode { started = 0; start(): void { this.started++; } }
  class AudioBufferSourceNode extends AudioScheduledSourceNode { override start(): void { this.started += 10; } }
  const fake = { parent, AudioScheduledSourceNode, AudioBufferSourceNode, addEventListener: win.addEventListener.bind(win) };
  new Function('window', 'document', frameSoundScript())(fake, doc);
  const say = (data: unknown, source: unknown = parent): void => { const e = new win.Event('message') as unknown as { data: unknown; source: unknown }; Object.defineProperties(e, { data: { value: data }, source: { value: source } }); win.dispatchEvent(e as unknown as Event); };
  return { buttons, told, say, note: new AudioScheduledSourceNode(), sample: new AudioBufferSourceNode(), close: () => (win as unknown as { happyDOM: { abort(): Promise<void> } }).happyDOM.abort() };
}

test('a run is said once when it starts and once when it is over; the notes still start', async () => {
  const p = page('Play', 'Stop'), stop = p.buttons[1]; stop.disabled = true;
  p.note.start(); await later(10); assert.deepEqual(p.told, [], 'a tapped note is no run: Stop is grey');
  stop.disabled = false; p.note.start(); p.sample.start(); await later(10); p.note.start(); await later(10);
  assert.deepEqual(p.told, [{ forgeFrameSound: true }]);
  assert.deepEqual([p.note.started, p.sample.started], [3, 10]);
  stop.disabled = true; await later(260); assert.deepEqual(p.told, [{ forgeFrameSound: true }, { forgeFrameSound: false }]);
  await p.close();
});

test('told to stop, it presses the page\'s own Stop; from anyone but the host, or with no run, it presses nothing', async () => {
  const p = page('Play', 'Stop', 'Stop the world'), pressed: string[] = []; for (const b of p.buttons) b.addEventListener('click', () => { pressed.push(b.textContent ?? ''); if (b.textContent === 'Stop') b.disabled = true; });
  p.note.start(); await later(10); p.say({ forgeFrameStop: true }, {}); p.say({ forgeFrameStop: 'yes' }); assert.deepEqual(pressed, []);
  p.say({ forgeFrameStop: true }); assert.deepEqual(pressed, ['Stop']); assert.deepEqual(p.told.at(-1), { forgeFrameSound: false });
  p.say({ forgeFrameStop: true }); assert.deepEqual(pressed, ['Stop'], 'a grey Stop is not pressed');
  p.buttons[1].disabled = false; p.note.start(); await later(10); assert.deepEqual(p.told.at(-1), { forgeFrameSound: true }, 'the next run is said again');
  p.buttons[1].disabled = true; await later(260); await p.close();
});

test('the scripts are added once, before the end of the page, and change nothing else in it', () => {
  for (const add of [withFrameSound, (h: string) => withBoxTheme(h, 'x{}')]) {
    const out = add(BOX), at = BOX.lastIndexOf('</body>');
    assert.ok(out.startsWith(BOX.slice(0, at)) && out.endsWith(BOX.slice(at)) && out.length > BOX.length); assert.equal(add(out), out);
  }
});

test('the host: a run stops every other widget, and only those', () => {
  const win = new Window() as unknown as Window & typeof globalThis, doc = win.document as unknown as Document, got: Array<[string, unknown]> = [], stopped: string[] = [];
  const frame = (name: string) => { const f = doc.createElement('iframe') as HTMLIFrameElement, w = { postMessage: (m: unknown) => got.push([name, m]) }; Object.defineProperty(f, 'contentWindow', { value: w }); doc.body.appendChild(f); followFrameSound(f); return w; };
  const say = (source: unknown, data: unknown): void => { const e = new win.Event('message'); Object.defineProperties(e, { data: { value: data }, source: { value: source } }); win.dispatchEvent(e); };
  const wheel = frame('wheel'), staff = frame('staff'); playback.register('box', () => stopped.push('box'));
  say(wheel, { forgeFrameSound: true }); assert.deepEqual([got, stopped], [[], ['box']]);
  playback.setPlaying('box', true); assert.deepEqual(got, [['wheel', { forgeFrameStop: true }]]);
  say(wheel, { forgeFrameSound: false }); playback.setPlaying('box', true); assert.equal(got.length, 1, 'a widget that is over is not told');
  say(staff, { forgeFrameSound: true }); say(wheel, { forgeFrameSound: true }); assert.deepEqual(got.at(-1), ['staff', { forgeFrameStop: true }]);
  say({}, { forgeFrameSound: true }); say(wheel, { forgeFrameSound: 'yes' }); assert.equal(got.length, 2, 'a stranger or an odd message stops nobody');
  assert.deepEqual([parseSoundMessage({ forgeFrameSound: true }), parseSoundMessage(null), parseSoundMessage('x'), parseSoundMessage({})], [true, null, null, null]);
  say(wheel, { forgeFrameSound: false }); say(staff, { forgeFrameSound: false }); playback.unregister('box');
});

test('the dark rules name only colours the Beat Box has, take their values from the theme, and are empty in a light app', () => {
  const css = boxThemeCss(true, (n) => (n === '--text-faint' ? '' : n === '--text-muted' ? 'red; } body { display: none' : `value-of${n}`));
  assert.equal(boxThemeCss(false, () => 'x'), '');
  assert.match(css, /--paper: value-of--background-primary;/); assert.doesNotMatch(css, /--axis:|--muted:|display: none/);
  for (const own of Object.keys(BOX_DARK).filter((n) => n !== '--box-field')) assert.match(BOX, new RegExp(`^ {4}${own}: #`, 'm'), own);
  assert.match(css, /--highlight: color-mix\(in srgb, value-of--text-highlight-bg 75%, var\(--paper\)\);/);
  assert.doesNotMatch(css, /#[0-9a-f]{3,8}\b|\brgb/i, 'no colour of its own');
});

test('the colours follow the app: sent again when the theme changes, never twice the same', async () => {
  const win = new Window() as unknown as Window & typeof globalThis, doc = win.document as unknown as Document, got: string[] = []; doc.body.className = 'theme-light'; doc.body.style.setProperty('--background-primary', '#1e1e1e');
  const frame = { contentWindow: { postMessage: (m: { forgeBoxTheme: string }) => got.push(m.forgeBoxTheme) } } as unknown as HTMLIFrameElement, stop = followBoxTheme(doc, () => frame);
  assert.equal(boxThemeNow(doc), ''); doc.body.classList.add('is-focused'); await later(5); assert.deepEqual(got, []);
  doc.body.className = 'theme-dark'; await later(5); assert.equal(got.length, 1); assert.match(got[0], /--paper: #1e1e1e;/);
  doc.body.className = 'theme-light'; await later(5); assert.deepEqual(got.slice(1), ['']); stop(); doc.body.className = 'theme-dark'; await later(5); assert.equal(got.length, 2);
});

test('P3: every use stands behind the score-first question (1284, deliberate: a frame\'s sound, or the note is one of the course\'s widgets/ notes)', () => {
  const embed = read('html-embed-view.ts'), box = read('rhythm-embed-view.ts'), tab = read('rhythm-edit-view.ts');
  assert.match(embed, /const bench = music && adapter !== undefined && \(await isScoreFirstVault\(\{ adapter \}\) \|\| await isCourseWidgetsNote\(adapter, notePath\)\);/); assert.match(embed, /const html = bench \? withFrameSound\(widget\.html\) : widget\.html;/); assert.match(embed, /if \(bench\) followFrameSound\(iframe\);/);
  assert.match(box, /if \(this\.bench\) widget\.html = withBoxTheme\(widget\.html, boxThemeNow\(document\)\);/); assert.match(box, /if \(this\.bench\) bar\.addClass\('forge-rhythm-embed-bench'\);/);
  assert.match(tab, /if \(plan !== 'none'\) widget\.html = withBoxTheme\(/); assert.match(tab, /if \(plan !== 'none'\) this\.stopTheme = followBoxTheme/);
});
