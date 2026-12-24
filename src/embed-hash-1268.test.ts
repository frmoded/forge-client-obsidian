// 2026-12-24-1268 (goal c, stage c1): the first line of an `html-embed` block may carry settings after the page: `score_show.html#locked&key=C&scale=major`. The page reads them in `location.hash`. The path (the file looked up, the caption, the label) is the part before the `#`;
// the hash goes on the frame's address, again after a change of theme (which gives the frame a new blob). A block without a hash is what it was, to the letter. The site's half: theory-site test/convert.test.mjs. Written red first.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';

import { parseHtmlEmbedSource } from './html-embed-view-core.ts';
import { blobId, createSandboxedWidgetIframe, createWidgetThemeFollower } from './widget-iframe-core.ts';

const PAGE = 'scales/resources/html/score_show.html', HASH = '#locked&key=C&scale=major';
let made = 0; const revoked: string[] = [];
(globalThis as { URL: typeof URL }).URL.createObjectURL = (() => `blob:app://obsidian.md/${String(++made).padStart(8, '0')}-1268-aaaa-bbbb`) as typeof URL.createObjectURL;
(globalThis as { URL: typeof URL }).URL.revokeObjectURL = (u: string) => { revoked.push(u); };
function fake() {
  const frame: any = { className: '', style: {}, isConnected: false, sandbox: { add: () => {} }, setAttribute: () => {}, src: '', addEventListener: () => {} };
  return { frame, parent: { ownerDocument: { createElement: () => frame }, appendChild: (el: any) => { el.isConnected = true; return el; } } as unknown as HTMLElement };
}

test('1268.1 the line is split at the `#` after the page; height and caption are read as ever', () => {
  assert.deepEqual(parseHtmlEmbedSource(`${PAGE}${HASH}\n140\ncaption: C major`), { path: PAGE, hash: HASH, heightPx: 140, heightWasExplicit: true, caption: 'C major', captionError: null });
  assert.deepEqual(parseHtmlEmbedSource('A.HTML#x#y\n10').hash, '#x#y', 'the first one splits');
});

test('1268.2 no hash, no change: the same object as before (no `hash` in it), a bare `#` is no setting, and a file name may still hold a `#`', () => {
  assert.deepEqual(parseHtmlEmbedSource(`${PAGE}\n140`), { path: PAGE, heightPx: 140, heightWasExplicit: true, caption: null, captionError: null });
  assert.deepEqual(parseHtmlEmbedSource(`${PAGE}#\n140`), { path: PAGE, heightPx: 140, heightWasExplicit: true, caption: null, captionError: null });
  assert.equal(parseHtmlEmbedSource('take #2/page.html\n10').path, 'take #2/page.html'); assert.equal(parseHtmlEmbedSource('take #2/page.html#a\n10').path, 'take #2/page.html'); assert.equal(parseHtmlEmbedSource('notes.md#a').path, 'notes.md#a');
});

test('1268.3 the frame: the hash stands after the blob address; the address given back to revoke has none; without a hash the address is the blob\'s', () => {
  const a = fake(), r = createSandboxedWidgetIframe(a.parent, '<p>w</p>', '10px', { hash: HASH, trace: () => {} }); assert.equal(a.frame.src, r.blobUrl + HASH); assert.ok(!r.blobUrl.includes('#'));
  const b = fake(), s = createSandboxedWidgetIframe(b.parent, '<p>w</p>', '10px', { trace: () => {} }); assert.equal(b.frame.src, s.blobUrl);
});

test('1268.4 a change of theme keeps the settings: the new address has the hash, and the old BLOB is revoked, not the address with the hash', () => {
  let dark = false; const f = createWidgetThemeFollower({ isDark: () => dark, trace: () => {} }), a = fake(), b = fake();
  const r = createSandboxedWidgetIframe(a.parent, '<p>w</p>', '10px', { appDark: dark, hash: HASH, trace: () => {} }); f.add(a.frame, '<p>w</p>', r.blobUrl, 'a.html', false, HASH);
  const s = createSandboxedWidgetIframe(b.parent, '<p>w</p>', '10px', { appDark: dark, trace: () => {} }); f.add(b.frame, '<p>w</p>', s.blobUrl, 'b.html');
  const before = a.frame.src; dark = true; assert.equal(f.refresh(), 2); assert.notEqual(a.frame.src, before); assert.match(a.frame.src, /^blob:app:\/\/obsidian\.md\/\d{8}-1268-aaaa-bbbb#locked&key=C&scale=major$/); assert.ok(!b.frame.src.includes('#'));
  assert.ok(revoked.includes(r.blobUrl) && revoked.includes(s.blobUrl)); assert.ok(revoked.every((u) => !u.includes('#')));
  dark = false; f.refresh(); assert.ok(a.frame.src.endsWith(HASH)); f.dispose('unload'); assert.ok(revoked.includes(a.frame.src.slice(0, -HASH.length)));
});

test('1268.5 the frame log names the blob of an address with a hash too', () => {
  assert.equal(blobId('blob:app://obsidian.md/12345678-aaaa-bbbb'), '12345678'); assert.equal(blobId(`blob:app://obsidian.md/12345678-aaaa-bbbb${HASH}`), '12345678'); assert.equal(blobId('blob:app://obsidian.md/12345678-aaaa#a/b'), '12345678');
});

test('1268.6 the processor hands the hash to the frame and to the follower, and looks the file, the label and the caption up by the path alone (read in its source: it needs Obsidian to run)', () => {
  const v = fs.readFileSync(path.join(import.meta.dirname, 'html-embed-view.ts'), 'utf8');
  assert.match(v, /createSandboxedWidgetIframe\(host, html, `\$\{parsed\.heightPx\}px`, \{ label: parsed\.path, appDark: appIsDark\(\), measure: music, hash: parsed\.hash \}\)/); assert.match(v, /follower\.add\(iframe, html, blobUrl, parsed\.path, music, parsed\.hash\)/); assert.match(v, /resolveWidgetFile\(plugin\.app, parsed\.path\)/);
});
