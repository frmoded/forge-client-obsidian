// 2026-12-02-1081 - the circle widgets follow the APP's theme, not the OS's. CCQA (Settings, Appearance, Base color scheme Dark, the Mac light): every circle gadget stayed a light block although each ends with an `@media (prefers-color-scheme: dark)` block (1078).
// Cause, from Obsidian's own code (obsidian-1.15.1.asar): it never sets Electron's `nativeTheme.themeSource`, so Chromium's `prefers-color-scheme` follows the OS only; the app's theme is the `theme-dark` class on `body`, which a sandboxed blob frame cannot see. So the renderer, which builds the
// frame from the widget's text, says the app's theme in the text: the media feature becomes always-true or always-false (the website, which has no Obsidian, keeps the real feature), and a theme change rebuilds the live frames. What the real app does with it is CCQA's to check (a dark app on a light OS).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { Window } from 'happy-dom';
import { appIsDark, createSandboxedWidgetIframe, createWidgetThemeFollower, startWidgetThemeFollow, themedWidgetHtml } from './widget-iframe-core.ts';

const ROOT = path.resolve(import.meta.dirname, '..');
const HTML_DIR = path.join(ROOT, 'assets/vaults/music-theory/circle_of_fifths/resources/html');
const GADGETS = fs.readdirSync(HTML_DIR).filter((f) => /^circle_.*\.html$/.test(f)).sort();
const ON = '(min-width: 0px)', OFF = '(min-width: 1000000px)';

test('themedWidgetHtml: the dark feature is always true in a dark app and always false in a light one; the light feature the other way; combined queries stay valid; comments and text that only mention the feature are left alone; nothing to rewrite = the same text', () => {
  const css = '<style>@media (prefers-color-scheme: dark) { a { color: #fff } } @media (prefers-color-scheme:light){ b{} } @media screen and ( prefers-color-scheme : dark ) and (min-width: 300px) { c{} } /* uses `prefers-color-scheme` */</style><p>@media (prefers-color-scheme: dark) in prose</p>';
  const dark = themedWidgetHtml(css, true), light = themedWidgetHtml(css, false);
  assert.match(dark, new RegExp(`@media ${ON.replace(/[()]/g, '\\$&')} \\{ a \\{ color: #fff \\} \\}`)); assert.ok(dark.includes(`@media (prefers-color-scheme:light)`) === false && dark.includes(`@media ${OFF}{ b{} }`));
  assert.ok(dark.includes(`@media screen and ${ON} and (min-width: 300px)`)); assert.ok(light.includes(`@media screen and ${OFF} and (min-width: 300px)`));
  assert.ok(light.includes(`@media ${OFF} { a { color: #fff } }`) && light.includes(`@media ${ON}{ b{} }`));
  for (const t of [dark, light]) { assert.ok(t.includes('/* uses `prefers-color-scheme` */')); assert.ok(t.includes('<p>@media (prefers-color-scheme: dark) in prose</p>'), 'prose is not CSS'); }
  assert.equal(themedWidgetHtml('<p>no queries</p>', true), '<p>no queries</p>'); assert.equal(themedWidgetHtml(dark, true), dark, 'idempotent');
});

for (const name of GADGETS) {
  test(`${name}: in a dark app its one dark block applies (always-true), in a light app it does not (always-false); nothing else of the file changes`, () => {
    const html = fs.readFileSync(path.join(HTML_DIR, name), 'utf8'); const dark = themedWidgetHtml(html, true), light = themedWidgetHtml(html, false);
    const real = (t: string): number => (t.match(/@media\s*\(\s*prefers-color-scheme\s*:\s*(?:dark|light)\s*\)/g) ?? []).length;
    assert.equal(real(html), 1, 'one real media block in the file'); assert.equal(real(dark), 0); assert.equal(real(light), 0);
    assert.equal(dark.split(`@media ${ON}`).length - 1, 1); assert.equal(light.split(`@media ${OFF}`).length - 1, 1);
    assert.equal(dark.replace(`@media ${ON}`, '@media (prefers-color-scheme: dark)'), html); assert.equal(light.replace(`@media ${OFF}`, '@media (prefers-color-scheme: dark)'), html);
  });
}

const blobs: string[] = []; const revoked: string[] = []; let made = 0;
(globalThis as { URL: typeof URL }).URL.createObjectURL = ((b: Blob) => { const id = `blob:app://obsidian.md/${String(++made).padStart(8, '0')}-0000`; (b as any).__id = id; blobs.push(id); texts.set(id, b); return id; }) as typeof URL.createObjectURL;
(globalThis as { URL: typeof URL }).URL.revokeObjectURL = (u: string) => { revoked.push(u); };
const texts = new Map<string, Blob>();
const textOf = (id: string): Promise<string> => texts.get(id)!.text();
function fakeParent() {
  const frames: any[] = [];
  const parent: any = { ownerDocument: { createElement: () => { const f: any = { className: '', style: {}, isConnected: false, sandbox: { add: () => {} }, setAttribute: () => {}, src: '', addEventListener: () => {} }; frames.push(f); return f; } }, appendChild: (el: any) => { el.isConnected = true; return el; } };
  return { parent, frames };
}
const WIDGET = '<style>body { background: #fff } @media (prefers-color-scheme: dark) { body { background: #111 } }</style>';

test('createSandboxedWidgetIframe: with the app theme given, the blob carries it; without it (the Rhythm Box views) the text is exactly the widget\'s own', async () => {
  const { parent, frames } = fakeParent();
  const a = createSandboxedWidgetIframe(parent, WIDGET, '100px', { appDark: true, trace: () => {} }); assert.equal(await textOf(a.blobUrl), themedWidgetHtml(WIDGET, true)); assert.equal(frames[0].src, a.blobUrl);
  const b = createSandboxedWidgetIframe(parent, WIDGET, '100px', { appDark: false, trace: () => {} }); assert.equal(await textOf(b.blobUrl), themedWidgetHtml(WIDGET, false));
  const c = createSandboxedWidgetIframe(parent, WIDGET, '100px', { trace: () => {} }); assert.equal(await textOf(c.blobUrl), WIDGET);
});

test('the follower: a theme change rebuilds every frame from the widget\'s own text and revokes the old blob; an unchanged theme touches nothing; a frame out of the document is kept and rebuilt too (1083z); dispose revokes what is left', async () => {
  let dark = false; const lines: string[] = []; revoked.length = 0;
  const follower = createWidgetThemeFollower({ isDark: () => dark, trace: (l) => lines.push(l) });
  const { parent, frames } = fakeParent();
  const one = createSandboxedWidgetIframe(parent, WIDGET, '100px', { appDark: dark, trace: () => {} }); follower.add(frames[0], WIDGET, one.blobUrl, 'one.html');
  const two = createSandboxedWidgetIframe(parent, WIDGET, '100px', { appDark: dark, trace: () => {} }); follower.add(frames[1], WIDGET, two.blobUrl, 'two.html');
  assert.equal(follower.size(), 2); assert.equal(follower.refresh(), 0, 'same theme: nothing rebuilt'); assert.deepEqual(revoked, []);
  dark = true; frames[1].isConnected = false;
  assert.equal(follower.refresh(), 2, '2026-12-02-1083z (deliberate): a frame out of the document is rebuilt too (Obsidian re-attaches it), never dropped while it exists'); assert.equal(follower.size(), 2);
  assert.ok(revoked.includes(one.blobUrl) && revoked.includes(two.blobUrl));
  assert.notEqual(frames[0].src, one.blobUrl); assert.equal(await textOf(frames[0].src), themedWidgetHtml(WIDGET, true), 'the new frame text says dark');
  assert.equal(follower.refresh(), 0, 'and again: nothing'); dark = false; assert.equal(follower.refresh(), 2); assert.equal(await textOf(frames[0].src), themedWidgetHtml(WIDGET, false));
  const last = [frames[0].src, frames[1].src]; revoked.length = 0; follower.dispose('plugin unload'); assert.deepEqual([...revoked].sort(), [...last].sort()); assert.equal(follower.size(), 0); assert.equal(follower.refresh(), 0);
  assert.ok(lines.every((l) => l.startsWith('[forge-widget]')) && lines.some((l) => /theme/.test(l)), lines.join(' | '));
});

test('the host never reads the widget\'s document: the follower only swaps `src` (the sandbox test pins the rest); the sandbox flags are still exactly allow-scripts', () => {
  const src = fs.readFileSync(path.join(import.meta.dirname, 'widget-iframe-core.ts'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
  assert.doesNotMatch(src, /contentDocument|contentWindow|allow-same-origin/); assert.match(src, /sandbox\.add\('allow-scripts'\)/);
});

test('the plugin wiring: a change of the body class (what Obsidian does for Appearance and for Toggle light/dark mode) rebuilds the live frames; so does `css-change`; both are removed and the blobs revoked when the plugin unloads', async () => {
  const win: any = new Window({ url: 'http://localhost/' }); const doc = win.document; doc.body.className = 'theme-light';
  const registered: Array<() => void> = []; const events: Array<() => void> = []; const refs: unknown[] = []; revoked.length = 0;
  const plugin = { register: (cb: () => void) => { registered.push(cb); }, registerEvent: (r: unknown) => { refs.push(r); }, app: { workspace: { on: (name: string, cb: () => void) => { assert.equal(name, 'css-change'); events.push(cb); return { name }; } } } };
  const follower = startWidgetThemeFollow(plugin, { doc, Observer: win.MutationObserver, trace: () => {} });
  assert.equal(appIsDark(doc), false); assert.deepEqual(refs, [{ name: 'css-change' }]);
  const { parent, frames } = fakeParent(); const w = createSandboxedWidgetIframe(parent, WIDGET, '10px', { appDark: false, trace: () => {} }); follower.add(frames[0], WIDGET, w.blobUrl, 'x.html');
  doc.body.className = 'theme-dark'; await new Promise((r) => setTimeout(r, 30));
  assert.equal(await textOf(frames[0].src), themedWidgetHtml(WIDGET, true), 'the body class alone rebuilt the frame'); assert.ok(revoked.includes(w.blobUrl));
  doc.body.className = 'theme-light'; events[0](); assert.equal(await textOf(frames[0].src), themedWidgetHtml(WIDGET, false), 'css-change alone rebuilt it too');
  const left = frames[0].src; revoked.length = 0; for (const cb of registered) cb(); assert.ok(revoked.includes(left), 'unload revoked the live blob'); assert.equal(follower.size(), 0);
});

test('a host with no workspace and no DOM still gets an idle follower, and the production glue passes the app theme to every frame it builds', () => {
  const idle = startWidgetThemeFollow({ register: () => {} }, { doc: undefined, Observer: undefined, trace: () => {} }); assert.equal(idle.size(), 0); assert.equal(idle.refresh(), 0);
  const glue = fs.readFileSync(path.join(import.meta.dirname, 'html-embed-view.ts'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
  assert.match(glue, /createSandboxedWidgetIframe\((?:el|host), html, [^)]*appDark: appIsDark\(\)/); assert.match(glue, /startWidgetThemeFollow\(plugin\)/); assert.match(glue, /follower\.add\(iframe, html, blobUrl/);
});
