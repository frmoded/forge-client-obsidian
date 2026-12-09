// 2026-12-09-1132 - the DOM glue of "captions outside the frame, centred, frames as tall as their content": the caption store, the image captioner, the frame follower, and the stylesheet's own promises. The real layout is measured in real Chrome
// (scripts/dev/measure-figures-1132.mjs); these are the fast, browser-free checks of the logic around it.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { Window } from 'happy-dom';

import { createCaptionStore } from './figure-captions-store.ts';
import { followFrameContent } from './frame-measure-host.ts';
import { captionImageEmbeds, startImageCaptions } from './image-captions-dom.ts';
import { parseCaptions } from './figure-caption-core.ts';

const ROOT = path.resolve(import.meta.dirname, '..');
const CAPS = parseCaptions(JSON.stringify({ 'circle_of_fifths/resources/images/a.jpg': { title: 'A title', line: 'A line' }, 'circle_of_fifths/resources/images/b.jpg': { title: 'B title', line: 'B line' } }));
const page = () => { const win: any = new Window({ url: 'http://localhost/', width: 700, height: 900 }); win.document.body.classList.add('forge-music-edition'); return win; };
const reading = (doc: Document, ...srcs: string[]) => { doc.body.innerHTML = `<div class="markdown-preview-view"><p>${srcs.map((s) => `<span class="internal-embed image-embed" src="${s}"><img src="x.jpg"></span>`).join(' ')}</p></div>`; };
const deps = (doc: Document, over: Record<string, unknown> = {}) => ({ doc, captions: async () => CAPS, libraryNames: ['music-theory'], active: () => doc.body.classList.contains('forge-music-edition'), ...over });

test('the caption store reads captions.json once per few seconds, serves the same map between, reads again after the TTL, and a failed or missing read is an empty map, never a throw', async () => {
  let reads = 0, t = 1000; const store = createCaptionStore(async () => { reads++; return JSON.stringify({ 'x.jpg': { title: 'T', line: 'L' } }); }, () => t);
  assert.equal((await store.get()).get('x.jpg')?.title, 'T'); await store.get(); assert.equal(reads, 1, 'the second get within the TTL reads nothing'); t += 6000; await store.get(); assert.equal(reads, 2, 'after the TTL it reads again');
  assert.equal((await createCaptionStore(async () => null).get()).size, 0); assert.equal((await createCaptionStore(async () => { throw new Error('no vault'); }).get()).size, 0); assert.equal((await createCaptionStore(async () => '{ not json').get()).size, 0);
});

test('image captioner: every note-embedded image with an entry gets ONE caption element as the last child of its embed (title and line, text only), the embed is tagged; one without an entry, one in a popover, and every embed when the music edition is off, are left alone; a second pass adds nothing', async () => {
  const win = page(), doc = win.document as Document; reading(doc, 'circle_of_fifths/resources/images/a.jpg', 'circle_of_fifths/resources/images/b.jpg', 'elsewhere/none.jpg');
  assert.equal(await captionImageEmbeds(doc.body, deps(doc)), 2);
  const embeds = [...doc.querySelectorAll('.image-embed')]; assert.deepEqual(embeds.map((e) => e.querySelector(':scope > .forge-fig-caption')?.textContent ?? null), ['A titleA line', 'B titleB line', null]);
  assert.ok(embeds[0].classList.contains('forge-has-fig-caption')); assert.equal(embeds[0].lastElementChild?.className, 'forge-fig-caption', 'last child of the embed'); assert.equal(embeds[0].querySelector('.forge-fig-caption .t')?.textContent, 'A title');
  assert.equal(await captionImageEmbeds(doc.body, deps(doc)), 0, 'idempotent');
  doc.body.innerHTML = '<div class="popover"><div class="markdown-preview-view"><span class="internal-embed image-embed" src="circle_of_fifths/resources/images/a.jpg"></span></div></div>'; assert.equal(await captionImageEmbeds(doc.body, deps(doc)), 0, 'a hover popover is not captioned');
  reading(doc, 'circle_of_fifths/resources/images/a.jpg'); doc.body.classList.remove('forge-music-edition'); assert.equal(await captionImageEmbeds(doc.body, deps(doc)), 0, 'the lean edition: nothing is drawn'); assert.equal(doc.querySelector('.forge-fig-caption'), null);
});

test('image captioner: the vault may resolve the link text to a path (a short name in a note); the text of an entry is never read as markup; a Live Preview div embed is captioned like a Reading view span', async () => {
  const win = page(), doc = win.document as Document; reading(doc, 'a.jpg'); const hostile = parseCaptions(JSON.stringify({ 'circle_of_fifths/resources/images/a.jpg': { title: '<b>x</b>', line: '<img src=x onerror=alert(1)>' } }));
  assert.equal(await captionImageEmbeds(doc.body, deps(doc, { captions: async () => hostile, resolve: (l: string) => (l === 'a.jpg' ? 'circle_of_fifths/resources/images/a.jpg' : null) })), 1);
  assert.equal(doc.querySelector('.forge-fig-caption .t')?.textContent, '<b>x</b>'); assert.equal(doc.querySelector('.forge-fig-caption b'), null); assert.equal(doc.querySelector('.forge-fig-caption img'), null);
  doc.body.innerHTML = '<div class="markdown-source-view mod-cm6 is-live-preview"><div class="cm-content"><div class="cm-line"><div class="internal-embed image-embed cm-widget" src="circle_of_fifths/resources/images/b.jpg"><div class="image-wrapper"><img src="x.jpg"></div></div></div></div></div>';
  assert.equal(await captionImageEmbeds(doc.body, deps(doc)), 1); assert.equal(doc.querySelector('.image-embed > .forge-fig-caption .l')?.textContent, 'B line');
});

test('the watcher puts the caption back when Obsidian redraws an embed (a new element with no caption), and stops when stopped', async () => {
  const win = page(), doc = win.document as Document; reading(doc, 'circle_of_fifths/resources/images/a.jpg'); const tasks: Array<() => void> = [];
  const stop = startImageCaptions(deps(doc), { Observer: win.MutationObserver as unknown as typeof MutationObserver, raf: (f) => { tasks.push(f); } });
  const flush = async () => { while (tasks.length) { tasks.shift()!(); await new Promise((r) => setTimeout(r, 5)); } };
  await flush(); assert.equal(doc.querySelectorAll('.forge-fig-caption').length, 1);
  reading(doc, 'circle_of_fifths/resources/images/b.jpg'); await new Promise((r) => setTimeout(r, 5)); await flush(); assert.equal(doc.querySelector('.forge-fig-caption .t')?.textContent, 'B title', 'redrawn: the caption is back');
  stop(); reading(doc, 'circle_of_fifths/resources/images/a.jpg'); await new Promise((r) => setTimeout(r, 5)); await flush(); assert.equal(doc.querySelectorAll('.forge-fig-caption').length, 0, 'stopped: nothing more');
});

test('the frame follower sizes ONLY the frame a message came from: the height on the iframe, the width on the figure (when the content is narrower than the column), nothing for a message from another window or a malformed one; stop() ends it', async () => {
  const win: any = page(), doc = win.document as Document; const col = doc.createElement('div'), fig = doc.createElement('div'), a = doc.createElement('iframe'), b = doc.createElement('iframe');
  Object.defineProperty(col, 'clientWidth', { value: 700 }); fig.appendChild(a); col.appendChild(fig); doc.body.appendChild(col); doc.body.appendChild(b);
  const stop = followFrameContent(a as HTMLIFrameElement, fig, col); const fire = (source: unknown, data: unknown) => win.dispatchEvent(Object.assign(new win.MessageEvent('message', { data }), { source }));
  const winA = (a as any).contentWindow, winB = (b as any).contentWindow; assert.ok(winA && winB && winA !== winB);
  fire(winB, { forgeFrameBox: 1, l: 0, r: 300, b: 200, vw: 700 }); assert.equal(a.style.height, '', 'a message from ANOTHER frame changes nothing'); assert.equal(fig.style.width, '');
  fire(winA, { forgeFrameBox: 1, l: 0, r: 360, b: 200, vw: 700 }); assert.equal(a.style.height, '204px'); assert.equal(fig.style.width, '360px');
  fire(winA, { forgeFrameBox: 1, l: 0, r: 695, b: 300, vw: 700 }); assert.equal(a.style.height, '304px'); assert.equal(fig.style.width, '', 'a content that fills the column leaves the figure at the column width');
  fire(winA, { forgeFrameBox: 1, l: 0, r: 'x', b: 1, vw: 1 }); fire(winA, { other: 1 }); assert.equal(a.style.height, '304px', 'malformed and foreign messages are ignored');
  stop(); fire(winA, { forgeFrameBox: 1, l: 0, r: 100, b: 500, vw: 700 }); assert.equal(a.style.height, '304px', 'after stop()');
});

test('the stylesheet: the caption style is the vault\'s (15 px / 600 title, 12 px muted line, centred); every rule that changes layout is under body.forge-music-edition (the lean edition and every other vault are untouched); nothing hovers', () => {
  const css = fs.readFileSync(path.join(ROOT, 'styles.css'), 'utf8'); const at = css.indexOf('2026-12-09-1132 (the driver, after 1129 to 1131'); const block = css.slice(css.lastIndexOf('/*', at)).replace(/\/\*[\s\S]*?\*\//g, '');
  assert.ok(block.length > 500, 'the 1132 block exists'); assert.match(block, /\.forge-fig-caption \{[^}]*text-align: center/); assert.match(block, /\.forge-fig-caption \.t \{[^}]*font-size: 15px;[^}]*font-weight: 600/); assert.match(block, /\.forge-fig-caption \.l \{[^}]*font-size: 12px;[^}]*color: var\(--text-muted\)/);
  assert.doesNotMatch(block, /:hover/); assert.doesNotMatch(block, /\btitle=|tooltip/);
  const rules = [...block.matchAll(/(?:^|\})\s*([^{}@][^{}]*)\{/g)].map((m) => m[1].trim()).filter((s) => s !== '');
  const splitTop = (sel: string): string[] => { const out: string[] = []; let depth = 0, cur = ''; for (const ch of sel) { if (ch === '(') depth++; if (ch === ')') depth--; if (ch === ',' && depth === 0) { out.push(cur.trim()); cur = ''; } else cur += ch; } out.push(cur.trim()); return out; };
  const outside = rules.flatMap(splitTop).filter((s) => !s.startsWith('body.forge-music-edition') && !/^\.forge-fig-caption( \.[tl])?$/.test(s));
  assert.deepEqual(outside, [], 'a selector outside the music edition that is not the caption\'s own');
});
